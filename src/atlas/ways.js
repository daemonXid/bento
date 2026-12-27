// Finding the fastest way, for real and small. The method is OSRM's contraction hierarchies: take the corners out one at
// a time, drawing a shortcut wherever the best way ran through one; then search from both ends at once, only ever
// toward corners that were taken out later; then open the shortcuts back up. What "The fastest way" draws
// (ui/atlas/eli5/Ways.jsx) is what this works out, not an illustration of it.

/** @typedef {[number, number]} Spot
 *  @typedef {{ a: number, b: number, w: number, g?: number, back?: boolean, one?: Edge, two?: Edge }} Edge
 *   from a to b in w: along street g, or a shortcut for one and then two
 *  @typedef {{ x: number, y: number, far: number, g: number, i: number, f: number }} Near
 *   the closest point on any street: on street g, before its bend i, f of the way along; far: metres from where you were */

class Queue {
  constructor() {
    /** @type {[number, number][]} */
    this.a = [];
  }
  get next() {
    return this.a.length ? this.a[0][0] : Infinity;
  }
  push(k, v) {
    const { a } = this;
    let i = a.push([k, v]) - 1;
    while (i) {
      const p = (i - 1) >> 1;
      if (a[p][0] <= a[i][0]) break;
      [a[p], a[i]] = [a[i], a[p]];
      i = p;
    }
  }
  pop() {
    const { a } = this;
    const top = a[0];
    const last = /** @type {[number, number]} */ (a.pop());
    if (!a.length) return top;
    a[0] = last;
    for (let i = 0; ;) {
      let c = 2 * i + 1;
      if (c >= a.length) break;
      if (c + 1 < a.length && a[c + 1][0] < a[c][0]) c++;
      if (a[i][0] <= a[c][0]) break;
      [a[c], a[i]] = [a[i], a[c]];
      i = c;
    }
    return top;
  }
}

const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);
const long = (line) => line.reduce((sum, p, i) => (i ? sum + dist(p, line[i - 1]) : 0), 0);

/** Gets a town ready: everything that can be done before anyone asks. @param {typeof import('./paris.js').PARIS} town */
export function ready({ corners, streets }) {
  const n = corners.length;
  /** @type {Spot[][]} */
  const lines = streets.map(([a, b, , , , bends]) => {
    const line = [corners[a]];
    for (let i = 0; i < bends.length; i += 2) line.push([bends[i], bends[i + 1]]);
    return [...line, corners[b]];
  });
  const longs = lines.map(long);

  // the ways out of each corner, and into it
  /** @type {Map<number, Edge>[]} */
  const out = corners.map(() => new Map());
  /** @type {Map<number, Edge>[]} */
  const into = corners.map(() => new Map());
  const tie = (/** @type {Edge} */ e) => {
    const was = out[e.a].get(e.b);
    if (was && was.w <= e.w) return;
    out[e.a].set(e.b, e);
    into[e.b].set(e.a, e);
  };
  streets.forEach(([a, b, w, , way], g) => {
    if (way >= 0) tie({ a, b, w, g });
    if (way <= 0) tie({ a: b, b: a, w, g, back: true });
  });
  const plain = out.map((m) => [...m.values()]);

  // the shortcut maker
  /** @type {Edge[]} */
  const cuts = [];
  /** the shortcuts it would take to do without this corner @returns {Edge[]} */
  const needs = (v) => {
    const all = [];
    for (const [u, one] of into[v]) {
      let far = 0;
      for (const [w, two] of out[v]) if (w !== u) far = Math.max(far, one.w + two.w);
      if (!far) continue;
      // (is there another way round that's as quick?)
      const d = new Map([[u, 0]]);
      const q = new Queue();
      q.push(0, u);
      while (q.next <= far) {
        const [k, x] = q.pop();
        if (k > (d.get(x) ?? 0)) continue;
        for (const [y, e] of out[x])
          if (y !== v && k + e.w < (d.get(y) ?? Infinity)) {
            d.set(y, k + e.w);
            q.push(k + e.w, y);
          }
      }
      for (const [w, two] of out[v])
        if (w !== u && (d.get(w) ?? Infinity) > one.w + two.w)
          all.push({ a: u, b: w, w: one.w + two.w, one, two });
    }
    return all;
  };
  const deep = new Int32Array(n);
  const cost = (v) => 2 * needs(v).length - out[v].size - into[v].size + 2 * deep[v];
  /** @type {Edge[][]} */
  const up = [];
  /** @type {Edge[][]} */
  const down = [];
  const q = new Queue();
  for (let v = 0; v < n; v++) q.push(cost(v), v);
  while (q.next < Infinity) {
    const [, v] = q.pop();
    const now = cost(v);
    if (now > q.next) {
      q.push(now, v);
      continue;
    }
    for (const e of needs(v)) {
      tie(e);
      cuts.push(e);
    }
    up[v] = [...out[v].values()];
    down[v] = [...into[v].values()];
    for (const { b } of up[v]) {
      into[b].delete(v);
      deep[b] = Math.max(deep[b], deep[v] + 1);
    }
    for (const { a } of down[v]) {
      out[a].delete(v);
      deep[a] = Math.max(deep[a], deep[v] + 1);
    }
  }

  /** the road finder @returns {Near} */
  const near = (x, y) => {
    let best = { x, y, far: Infinity, g: 0, i: 1, f: 0 };
    lines.forEach((line, g) => {
      let gone = 0;
      for (let i = 1; i < line.length; i++) {
        const [ax, ay] = line[i - 1];
        const dx = line[i][0] - ax;
        const dy = line[i][1] - ay;
        const all = dx * dx + dy * dy || 1;
        const t = Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / all));
        const px = ax + t * dx;
        const py = ay + t * dy;
        const far = Math.hypot(px - x, py - y);
        const step = Math.sqrt(all);
        if (far < best.far)
          best = { x: px, y: py, far, g, i, f: (gone + t * step) / (longs[g] || 1) };
        gone += step;
      }
    });
    return best;
  };

  // from a point part of the way along a street, the corners it leads to; and the ones that lead to it
  const starts = (/** @type {Near} */ { x, y, g, i, f }, leaving) => {
    const [a, b, w, , way] = streets[g];
    const all = [];
    if (leaving ? way >= 0 : way <= 0)
      all.push({ v: b, w: (1 - f) * w, line: [[x, y], ...lines[g].slice(i)] });
    if (leaving ? way <= 0 : way >= 0)
      all.push({ v: a, w: f * w, line: [[x, y], ...lines[g].slice(0, i).reverse()] });
    return all;
  };
  /** both on one street, and the way along it is allowed */
  const along = (/** @type {Near} */ s, /** @type {Near} */ t) => {
    const [, , w, , way] = streets[s.g];
    if (s.g !== t.g || (t.f >= s.f ? way < 0 : way > 0)) return null;
    const between = t.f >= s.f ? lines[s.g].slice(s.i, t.i) : lines[s.g].slice(t.i, s.i).reverse();
    return {
      w: Math.abs(t.f - s.f) * w,
      line: [[s.x, s.y], ...between, [t.x, t.y]],
    };
  };

  /** the two scouts, and the unfolder @param {Near} s @param {Near} t */
  const quick = (s, t) => {
    const ends = [starts(s, true), starts(t, false)];
    const side = ends.map((all) => {
      const d = new Map();
      const heap = new Queue();
      for (const { v, w } of all)
        if (w < (d.get(v) ?? Infinity)) {
          d.set(v, w);
          heap.push(w, v);
        }
      return { d, heap, by: new Map(), seen: /** @type {number[]} */ ([]) };
    });
    const same = along(s, t);
    let best = same ? same.w : Infinity;
    let meet = -1;
    for (;;) {
      const i = side[0].heap.next <= side[1].heap.next ? 0 : 1;
      if (side[i].heap.next >= best) break;
      const me = side[i];
      const [k, x] = me.heap.pop();
      if (k > me.d.get(x)) continue;
      me.seen.push(x);
      const rest = side[1 - i].d.get(x);
      if (rest != null && k + rest < best) {
        best = k + rest;
        meet = x;
      }
      for (const e of (i ? down : up)[x]) {
        const y = i ? e.a : e.b;
        if (k + e.w >= (me.d.get(y) ?? Infinity)) continue;
        me.d.set(y, k + e.w);
        me.by.set(y, e);
        me.heap.push(k + e.w, y);
      }
    }
    const seen = side.map((x) => x.seen);
    if (meet < 0) return { w: best, meet, seen, hops: [], streets: 1, line: same ? same.line : [] };
    /** @type {Edge[]} */
    const hops = [];
    let from = meet;
    for (let e; (e = side[0].by.get(from)); from = e.a) hops.unshift(e);
    let to = meet;
    for (let e; (e = side[1].by.get(to)); to = e.b) hops.push(e);
    const least = (all, v) => all.filter((x) => x.v === v).sort((a, b) => a.w - b.w)[0].line;
    const line = [...least(ends[0], from)];
    let count = 2;
    const open = (/** @type {Edge} */ e) => {
      if (e.one && e.two) {
        open(e.one);
        open(e.two);
        return;
      }
      const street = lines[/** @type {number} */ (e.g)];
      line.push(...(e.back ? [...street].reverse() : street).slice(1));
      count += 1;
    };
    hops.forEach(open);
    line.push(...[...least(ends[1], to)].reverse().slice(1));
    return { w: best, meet, seen, hops, streets: count, line };
  };

  /** the same, with no shortcuts: outward from the start, corner by corner, until it gets there
   * @param {Near} s @param {Near} t */
  const slow = (s, t) => {
    const d = new Map();
    const heap = new Queue();
    for (const { v, w } of starts(s, true))
      if (w < (d.get(v) ?? Infinity)) {
        d.set(v, w);
        heap.push(w, v);
      }
    const last = starts(t, false);
    let best = along(s, t)?.w ?? Infinity;
    /** @type {number[]} */
    const seen = [];
    while (heap.next < best) {
      const [k, x] = heap.pop();
      if (k > d.get(x)) continue;
      seen.push(x);
      for (const { v, w } of last) if (v === x) best = Math.min(best, k + w);
      for (const e of plain[x])
        if (k + e.w < (d.get(e.b) ?? Infinity)) {
          d.set(e.b, k + e.w);
          heap.push(k + e.w, e.b);
        }
    }
    return { w: best, seen };
  };

  /** 0 a small street, 1 a main one, 2 a big one */
  const size = (g) => streets[g][3];

  return { corners, lines, size, cuts, near, quick, slow };
}
