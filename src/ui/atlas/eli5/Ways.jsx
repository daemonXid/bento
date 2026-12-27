// "The fastest way", working: under each stop, what that stop does between two pins you can drag, on the real streets in
// the middle of Paris. Nothing here is drawn by hand: atlas/ways.js works it all out, again on every move.
import { useEffect, useLayoutEffect, useRef, useState } from 'react';

/** @type {(ReturnType<typeof import('../../../atlas/ways.js').ready> & { w: number, h: number, river: number[][] }) | null} */
let town = null;
let coming = null;
/** the streets and their shortcuts, fetched and worked out once: asked for before the first stop, so they're there by then */
export const getTown = () =>
  (coming ??= Promise.all([
    import('../../../atlas/ways.js'),
    import('../../../atlas/paris.js'),
  ]).then(
    ([{ ready }, { PARIS }]) =>
      (town = { ...ready(PARIS), w: PARIS.w, h: PARIS.h, river: PARIS.river }),
    () => {
      coming = null;
    },
  ));

/** where the two pins are, in metres: kept from stop to stop @type {[number, number][]} */
const pins = [
  [680, 330],
  [2950, 900],
];
// (how strongly the streets show at each stop, and at the one before this)
const STREETS = [0.95, 0.35, 0.45, 0.5];
let before = STREETS[0];
// (nobody has moved one yet: they say that they can be)
let untouched = true;

const ease = (k) => 1 - (1 - k) ** 3;
const s = (n) => (n === 1 ? '' : 's');

/** @param {{ at: number, onTouch: () => void }} props at: the stop it's at; onTouch: they've taken over */
export default function Ways({ at, onTouch }) {
  const [here, setHere] = useState(!!town);
  const [without, setWithout] = useState(false);
  const [says, setSays] = useState('');
  const box = useRef(/** @type {HTMLDivElement | null} */ (null));
  const canvas = useRef(/** @type {HTMLCanvasElement | null} */ (null));
  const map = useRef(/** @type {ReturnType<typeof run> | null} */ (null));
  useEffect(() => {
    let live = true;
    if (!town) getTown().then(() => live && setHere(!!town));
    return () => {
      live = false;
    };
  }, []);
  // (before the page is painted: the map doesn't blink from stop to stop)
  useLayoutEffect(() => {
    if (!here || !box.current || !canvas.current) return undefined;
    map.current = run(at, box.current, canvas.current, setSays);
    return () => map.current?.stop();
  }, [here, at]);
  const nudge = (e, i) => {
    const by = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[
      e.key
    ];
    if (!by) return;
    // (the arrows go from stop to stop anywhere else)
    e.preventDefault();
    e.stopPropagation();
    map.current?.nudge(i, by);
  };
  return (
    <div className="e5-hear" onPointerDownCapture={onTouch}>
      <div className="e5-pic e5-ways" ref={box} onClick={(e) => map.current?.tap(e)}>
        <canvas ref={canvas} aria-hidden="true" />
        {['Start', 'End'].map((name, i) => (
          <button
            key={name}
            type="button"
            className={`e5-pin ${here ? 'is-here' : ''}`}
            aria-label={`${name}: drag it, or use the arrow keys`}
            onKeyDown={(e) => nudge(e, i)}
            onPointerDown={(e) => map.current?.hold(e, i)}
            onPointerMove={(e) => map.current?.move(e, i)}
            onPointerUp={() => map.current?.drop()}
            onPointerCancel={() => map.current?.drop()}
          >
            <i />
          </button>
        ))}
        <a
          href="https://www.openstreetmap.org/copyright"
          target="_blank"
          rel="noreferrer"
          onClick={(e) => e.stopPropagation()}
        >
          Paris © OpenStreetMap
        </a>
      </div>
      <div className="e5-ways-row">
        <p className="e5-hear-say">{says}</p>
        {at === 2 && (
          <button
            type="button"
            className="e5-without"
            aria-pressed={without}
            onClick={() => {
              setWithout(!without);
              map.current?.without(!without);
            }}
          >
            No shortcuts
          </button>
        )}
      </div>
    </div>
  );
}

/** the map itself, drawn once a frame and only while something moves
 * @param {number} at @param {HTMLDivElement} box @param {HTMLCanvasElement} canvas @param {(s: string) => void} say */
function run(at, box, canvas, say) {
  const T = /** @type {NonNullable<typeof town>} */ (town);
  const ctx = /** @type {CanvasRenderingContext2D} */ (canvas.getContext('2d'));
  const handles = /** @type {HTMLElement[]} */ ([...box.querySelectorAll('.e5-pin')]);
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const from = before;
  before = STREETS[at];

  let W = 0;
  let H = 0;
  let dpr = 1;
  let zoom = 1;
  let left = 0;
  let top = 0;
  let color = /** @type {Record<string, string>} */ ({});
  let river = canvas;
  let streets = canvas;
  let cuts = canvas;
  let cutsDrawn = 0;

  // metres to the screen, for whoever draws
  const place = (c) => c.setTransform(zoom * dpr, 0, 0, zoom * dpr, left * dpr, top * dpr);
  const trace = (c, line) => {
    c.beginPath();
    line.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y)));
  };
  const layer = (draw) => {
    const el = document.createElement('canvas');
    el.width = canvas.width;
    el.height = canvas.height;
    const c = /** @type {CanvasRenderingContext2D} */ (el.getContext('2d'));
    place(c);
    c.lineCap = c.lineJoin = 'round';
    draw(c);
    return el;
  };
  const fit = (again = true) => {
    const { width, height } = box.getBoundingClientRect();
    if (!width || !height || (!again && width === W && height === H)) return;
    W = width;
    H = height;
    dpr = Math.min(3, devicePixelRatio || 1);
    canvas.width = Math.round(W * dpr);
    canvas.height = Math.round(H * dpr);
    zoom = Math.max(W / T.w, H / T.h);
    left = (W - T.w * zoom) / 2;
    top = (H - T.h * zoom) / 2;
    const css = getComputedStyle(box);
    color = Object.fromEntries(
      ['--e5-1', '--e5-2', '--e5-3', '--e5-4', '--ink', '--ink-4'].map((x) => [
        x,
        css.getPropertyValue(x).trim(),
      ]),
    );
    river = layer((c) => {
      c.strokeStyle = color['--e5-3'];
      c.lineWidth = 95;
      for (const flat of T.river) {
        const line = [];
        for (let i = 0; i < flat.length; i += 2) line.push([flat[i], flat[i + 1]]);
        trace(c, line);
        c.stroke();
      }
    });
    streets = layer((c) => {
      c.strokeStyle = color['--ink-4'];
      T.lines.forEach((line, g) => {
        const size = T.size(g);
        c.globalAlpha = [0.5, 0.65, 0.8][size];
        c.lineWidth = [0.7, 1.2, 1.9][size] / zoom;
        trace(c, line);
        c.stroke();
      });
    });
    cuts = layer(() => {});
    cutsDrawn = 0;
    kick();
  };

  let trip = /** @type {any} */ (null);
  let old = /** @type {{ line: any[], since: number } | null} */ (null);
  let off = false;
  const solve = () => {
    const ends = pins.map(([x, y]) => T.near(x, y));
    const quick = T.quick(ends[0], ends[1]);
    trip = {
      ends,
      quick,
      slow: at === 2 && off ? T.slow(ends[0], ends[1]) : null,
      hops: quick.hops.filter((e) => e.one),
    };
    const checked = off && trip.slow ? trip.slow.seen : [...new Set(quick.seen.flat())];
    const metres = ends.map((e) => Math.max(1, Math.round(e.far)));
    const used = trip.hops.length;
    say(
      [
        untouched
          ? 'Drag a pin, or press anywhere.'
          : `The nearest roads: ${metres[0]} m and ${metres[1]} m away.`,
        `${T.cuts.length.toLocaleString('en')} shortcuts. This trip uses ${used}.`,
        `${checked.length} of ${T.corners.length} corners checked.`,
        used
          ? `${used} shortcut${s(used)}, opened into ${quick.streets} bits of street.`
          : 'So close, it needs no shortcuts.',
      ][at],
    );
  };

  const dots = (all, fill, size) => {
    ctx.fillStyle = fill;
    ctx.beginPath();
    for (const v of all) {
      const [x, y] = T.corners[v];
      ctx.moveTo(x + size / zoom, y);
      ctx.arc(x, y, size / zoom, 0, 7);
    }
    ctx.fill();
  };
  const stroke = (line, how, width) => {
    ctx.strokeStyle = how;
    ctx.lineWidth = width / zoom;
    trace(ctx, line);
    ctx.stroke();
  };
  const sheet = (el, alpha) => {
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.globalAlpha = alpha;
    ctx.drawImage(el, 0, 0);
    ctx.globalAlpha = 1;
    place(ctx);
  };
  const TIME = () => [450, 1300, off ? 1700 : 800, 1200][at];
  let began = performance.now();
  const opened = began;
  const draw = (now) => {
    const k = still ? 1 : Math.min(1, Math.max(0, now - began) / TIME());
    const shift = still ? 1 : ease(Math.min(1, Math.max(0, now - opened) / 450));
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.lineCap = ctx.lineJoin = 'round';
    sheet(river, 0.22);
    sheet(streets, from + (STREETS[at] - from) * shift);
    const [A, B] = [color['--e5-3'], color['--e5-1']];
    const { ends, quick } = trip;
    if (at === 0)
      ends.forEach((e, i) => {
        const c = i ? B : A;
        ctx.globalAlpha = ease(k);
        stroke(T.lines[e.g], c, 4);
        ctx.globalAlpha = 1;
        const [x, y] = pins[i];
        ctx.setLineDash([3 / zoom, 4 / zoom]);
        stroke(
          [
            [x, y],
            [x + (e.x - x) * ease(k), y + (e.y - y) * ease(k)],
          ],
          c,
          1.8,
        );
        ctx.setLineDash([]);
      });
    if (at === 1) {
      const upTo = Math.round(T.cuts.length * k);
      const c = /** @type {CanvasRenderingContext2D} */ (cuts.getContext('2d'));
      c.strokeStyle = color['--e5-2'];
      c.lineWidth = 0.8 / zoom;
      for (; cutsDrawn < upTo; cutsDrawn++) {
        arc(c, T.cuts[cutsDrawn]);
        c.stroke();
      }
      sheet(cuts, 0.42);
      ctx.strokeStyle = color['--ink'];
      ctx.lineWidth = 2.4 / zoom;
      ctx.globalAlpha = Math.max(0, k * 4 - 3);
      for (const e of trip.hops) {
        arc(ctx, e);
        ctx.stroke();
      }
      ctx.globalAlpha = 1;
    }
    if (at === 2 && trip.slow) {
      const { seen } = trip.slow;
      dots(seen.slice(0, Math.ceil(seen.length * k)), A, 2.2);
    } else if (at === 2) {
      quick.seen.forEach((seen, i) =>
        dots(seen.slice(0, Math.ceil(seen.length * k)), i ? B : A, 3.4),
      );
      const ring = Math.max(0, k * 4 - 3);
      if (ring && quick.meet >= 0) {
        const [x, y] = T.corners[quick.meet];
        ctx.globalAlpha = ring;
        ctx.strokeStyle = color['--ink'];
        ctx.lineWidth = 2.2 / zoom;
        ctx.beginPath();
        ctx.arc(x, y, (7 + 8 * (1 - ring)) / zoom, 0, 7);
        ctx.stroke();
        ctx.globalAlpha = 1;
      }
    }
    if (at === 3) {
      ctx.setLineDash([3 / zoom, 5 / zoom]);
      for (const e of trip.hops) stroke([T.corners[e.a], T.corners[e.b]], color['--e5-2'], 1.8);
      ctx.setLineDash([]);
      // (the way it was a moment ago fades, so a new one doesn't jump)
      const gone = old ? (now - old.since) / 220 : 1;
      if (old && gone < 1 && !still) {
        ctx.globalAlpha = 0.45 * (1 - gone);
        stroke(old.line, color['--e5-4'], 4);
        ctx.globalAlpha = 1;
      } else old = null;
      const { line } = quick;
      if (k < 1) {
        const all = line.reduce(
          (sum, p, i) => (i ? sum + Math.hypot(p[0] - line[i - 1][0], p[1] - line[i - 1][1]) : 0),
          0,
        );
        ctx.setLineDash([all * ease(k), all + 100]);
      }
      if (k > 0) stroke(line, color['--e5-4'], 4);
      ctx.setLineDash([]);
    }
    handles.forEach((el, i) => {
      const [x, y] = pins[i];
      el.style.transform = `translate(${x * zoom + left}px, ${y * zoom + top}px)`;
    });
    return k < 1 || shift < 1 || !!old;
  };
  const arc = (c, { a, b }) => {
    const [ax, ay] = T.corners[a];
    const [bx, by] = T.corners[b];
    c.beginPath();
    c.moveTo(ax, ay);
    c.quadraticCurveTo((ax + bx) / 2 + (by - ay) * 0.14, (ay + by) / 2 - (bx - ax) * 0.14, bx, by);
  };

  // one frame at a time, however often the finger moves
  const want = pins.map((p) => /** @type {[number, number]} */ ([...p]));
  let held = -1;
  let last = 0;
  let next = 0;
  const kick = () => {
    if (!next) next = requestAnimationFrame(frame);
  };
  const frame = (now) => {
    next = 0;
    if (!W) return;
    const near = still ? 1 : 1 - Math.exp(-Math.min(40, now - (last || now - 16)) / 55);
    last = now;
    let moved = !trip;
    let gliding = false;
    pins.forEach((p, i) => {
      const dx = want[i][0] - p[0];
      const dy = want[i][1] - p[1];
      if (!dx && !dy) return;
      // (straight under the finger when it's held; otherwise it glides there)
      const go = i === held || Math.hypot(dx, dy) * zoom < 0.4 ? 1 : near;
      p[0] += dx * go;
      p[1] += dy * go;
      moved = true;
      if (go < 1) gliding = true;
    });
    if (moved) {
      const was = trip?.quick;
      if (trip) began = -Infinity;
      solve();
      if (at === 3 && was && was.streets !== trip.quick.streets)
        old = { line: was.line, since: now };
    }
    if (draw(now) || gliding) kick();
    else last = 0;
  };
  const send = (i, x, y) => {
    untouched = false;
    box.classList.remove('is-new');
    const m = 11;
    want[i] = [
      (Math.max(m, Math.min(W - m, x)) - left) / zoom,
      (Math.max(m, Math.min(H - m, y)) - top) / zoom,
    ];
    kick();
  };
  const on = (i) => [want[i][0] * zoom + left, want[i][1] * zoom + top];

  let grab = [0, 0];
  let dragged = false;
  const drop = () => {
    handles[held]?.classList.remove('is-held');
    held = -1;
  };
  const dark = matchMedia('(prefers-color-scheme: dark)');
  const redo = () => fit();
  dark.addEventListener('change', redo);
  const sized = new ResizeObserver(() => fit(false));
  sized.observe(box);
  box.classList.toggle('is-new', untouched);
  fit();
  cancelAnimationFrame(next);
  frame(performance.now());

  return {
    hold(e, i) {
      if (e.button) return;
      e.currentTarget.setPointerCapture(e.pointerId);
      const [x, y] = on(i);
      grab = [x - e.clientX, y - e.clientY];
      held = i;
      dragged = false;
      handles[i].classList.add('is-held');
    },
    move(e, i) {
      if (held !== i) return;
      dragged = true;
      send(i, e.clientX + grab[0], e.clientY + grab[1]);
    },
    drop,
    /** a press on the map: the nearer pin comes to it */
    tap(e) {
      if (dragged || e.target.closest('.e5-pin')) {
        dragged = false;
        return;
      }
      const r = box.getBoundingClientRect();
      const [x, y] = [e.clientX - r.left, e.clientY - r.top];
      const [a, b] = [0, 1].map((i) => Math.hypot(on(i)[0] - x, on(i)[1] - y));
      send(a <= b ? 0 : 1, x, y);
    },
    nudge(i, [dx, dy]) {
      const [x, y] = on(i);
      send(i, x + dx * 12, y + dy * 12);
    },
    without(yes) {
      off = yes;
      began = performance.now();
      solve();
      kick();
    },
    stop() {
      cancelAnimationFrame(next);
      next = 0;
      want.forEach((p, i) => (pins[i] = p));
      sized.disconnect();
      dark.removeEventListener('change', redo);
    },
  };
}
