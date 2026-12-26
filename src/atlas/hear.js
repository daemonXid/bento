// Naming a song from a noisy recording, for real and small: three tunes, a sound picture, its peaks, their pairs, and
// the votes. The method is Dejavu's (dejavu/logic/fingerprint.py), on tunes everybody knows, made here from notes. What
// "Name that song" draws (ui/atlas/eli5/Hear.jsx) is what this works out, not an illustration of it.
export const RATE = 8000;
const SIZE = 512; // samples in one look (64 ms)
const HOP = 256;
const HIGH = 96; // rows kept: up to 1,500 Hz
const BEAT = 0.3;

// notes as [half steps above middle C, beats]
/** @type {Record<string, [number, number][]>} */
const TUNES = {
  'Jingle Bells': [
    [4, 1],
    [4, 1],
    [4, 2],
    [4, 1],
    [4, 1],
    [4, 2],
    [4, 1],
    [7, 1],
    [0, 1],
    [2, 1],
    [4, 4],
    [5, 1],
    [5, 1],
    [5, 1],
    [5, 1],
    [5, 1],
    [4, 1],
    [4, 1],
    [4, 1],
    [4, 1],
    [2, 1],
    [2, 1],
    [4, 1],
    [2, 2],
    [7, 2],
  ],
  'Ode to Joy': [
    [4, 1],
    [4, 1],
    [5, 1],
    [7, 1],
    [7, 1],
    [5, 1],
    [4, 1],
    [2, 1],
    [0, 1],
    [0, 1],
    [2, 1],
    [4, 1],
    [4, 1.5],
    [2, 0.5],
    [2, 2],
    [4, 1],
    [4, 1],
    [5, 1],
    [7, 1],
    [7, 1],
    [5, 1],
    [4, 1],
    [2, 1],
    [0, 1],
    [0, 1],
    [2, 1],
    [4, 1],
    [2, 1.5],
    [0, 0.5],
    [0, 2],
  ],
  'Twinkle Twinkle': [
    [0, 1],
    [0, 1],
    [7, 1],
    [7, 1],
    [9, 1],
    [9, 1],
    [7, 2],
    [5, 1],
    [5, 1],
    [4, 1],
    [4, 1],
    [2, 1],
    [2, 1],
    [0, 2],
    [7, 1],
    [7, 1],
    [5, 1],
    [5, 1],
    [4, 1],
    [4, 1],
    [2, 2],
  ],
};
export const SONGS = Object.keys(TUNES);

/** a tune as sound: each note rings, with a few overtones and a quiet bass under it */
export function play(name) {
  const notes = TUNES[name];
  const beats = notes.reduce((n, [, b]) => n + b, 0);
  const out = new Float32Array(Math.ceil((beats * BEAT + 0.3) * RATE));
  let at = 0;
  for (const [up, b] of notes) {
    const from = Math.round(at * RATE);
    for (const [mult, loud] of [
      [1, 0.5],
      [2, 0.26],
      [3, 0.12],
      [0.5, 0.2],
    ]) {
      const w = (2 * Math.PI * 261.63 * 2 ** (up / 12) * mult) / RATE;
      const n = Math.min(out.length - from, Math.round((b * BEAT + 0.12) * RATE));
      for (let i = 0; i < n; i++)
        out[from + i] +=
          loud *
          Math.sin(w * i) *
          Math.min(1, i / 60) *
          Math.exp((-3.2 * i) / RATE / (b * BEAT + 0.2));
    }
    at += b * BEAT;
  }
  return out;
}

// a Fourier transform of SIZE samples, in place
const COS = Float64Array.from({ length: SIZE / 2 }, (_, i) => Math.cos((2 * Math.PI * i) / SIZE));
const SIN = Float64Array.from({ length: SIZE / 2 }, (_, i) => -Math.sin((2 * Math.PI * i) / SIZE));
const WINDOW = Float64Array.from(
  { length: SIZE },
  (_, i) => 0.5 - 0.5 * Math.cos((2 * Math.PI * i) / SIZE),
);
function transform(re, im) {
  for (let i = 1, j = 0; i < SIZE; i++) {
    let bit = SIZE >> 1;
    for (; j & bit; bit >>= 1) j ^= bit;
    j ^= bit;
    if (i < j) [re[i], re[j]] = [re[j], re[i]];
  }
  for (let len = 2; len <= SIZE; len *= 2)
    for (let i = 0; i < SIZE; i += len)
      for (let k = 0, s = SIZE / len; k < len / 2; k++) {
        const a = i + k;
        const b = a + len / 2;
        const x = re[b] * COS[k * s] - im[b] * SIN[k * s];
        const y = re[b] * SIN[k * s] + im[b] * COS[k * s];
        re[b] = re[a] - x;
        im[b] = im[a] - y;
        re[a] += x;
        im[a] += y;
      }
}

/** the sound as a picture: how loud each pitch is at each moment, in decibels @returns {{ w: number, h: number, v: Float32Array }} */
export function paint(sound) {
  const w = Math.max(0, Math.floor((sound.length - SIZE) / HOP) + 1);
  const v = new Float32Array(w * HIGH);
  const re = new Float64Array(SIZE);
  const im = new Float64Array(SIZE);
  for (let x = 0; x < w; x++) {
    im.fill(0);
    for (let i = 0; i < SIZE; i++) re[i] = sound[x * HOP + i] * WINDOW[i];
    transform(re, im);
    for (let y = 0; y < HIGH; y++)
      v[x * HIGH + y] = 10 * Math.log10(re[y] ** 2 + im[y] ** 2 + 1e-9);
  }
  return { w, h: HIGH, v };
}

/** the dots: louder than everything near them, and loud enough @returns {{ x: number, y: number }[]} */
export function dots({ w, h, v }, near = [4, 7], loud = 14) {
  const out = [];
  for (let x = 0; x < w; x++)
    for (let y = 4; y < h; y++) {
      const me = v[x * h + y];
      if (me < loud) continue;
      let top = true;
      for (let a = Math.max(0, x - near[0]); top && a <= Math.min(w - 1, x + near[0]); a++)
        for (let b = Math.max(0, y - near[1]); b <= Math.min(h - 1, y + near[1]); b++)
          if (v[a * h + b] > me) {
            top = false;
            break;
          }
      if (top) out.push({ x, y });
    }
  return out;
}

/** each dot tied to the next few: two pitches and the time between them @returns {{ a: any, b: any, code: string }[]} */
export function pairs(list, fan = 5) {
  const out = [];
  list.forEach((a, i) => {
    for (const b of list.slice(i + 1, i + 1 + fan))
      if (b.x - a.x <= 60) out.push({ a, b, code: `${a.y}|${b.y}|${b.x - a.x}` });
  });
  return out;
}

/** every song's pairs, by code: worked out once, before anybody asks */
let known;
const library = () => {
  if (known) return known;
  known = new Map();
  SONGS.forEach((_, s) => {
    for (const { a, code } of pairs(dots(paint(play(SONGS[s]))))) {
      if (!known.has(code)) known.set(code, []);
      known.get(code).push([s, a.x]);
    }
  });
  return known;
};

/** the votes: for each song, how many pairs agree on each place in it */
export function vote(list) {
  const lib = library();
  const by = SONGS.map(() => new Map());
  for (const { a, code } of list)
    for (const [s, x] of lib.get(code) || []) by[s].set(x - a.x, (by[s].get(x - a.x) || 0) + 1);
  return by.map((m, s) => ({
    song: SONGS[s],
    best: Math.max(0, ...m.values()),
    at: [...m].sort((p, q) => q[1] - p[1])[0]?.[0] ?? 0,
    places: m,
  }));
}

const HELD = [2.4, 3.6]; // where in the song it's held up, and for how many seconds
const start = Math.round((HELD[0] * RATE) / HOP) * HOP;
/** the few seconds a phone is held up for @param {string} name */
export const take = (name) => play(name).slice(start, start + HELD[1] * RATE);

/** the same, in a room where people talk @param {Float32Array} song @param {Float32Array | null} room @param {number} loud */
export const mix = (song, room, loud) =>
  room && loud ? song.map((x, i) => x + (room[i] || 0) * loud) : song;

/** what each stop makes of it @param {string} name @param {Float32Array | null} [room] @param {number} [loud] */
export function hear(name, room = null, loud = 0) {
  const pic = paint(mix(take(name), room, loud));
  const list = dots(pic);
  const lib = library();
  const tied = pairs(list).map((p) => ({ ...p, hits: lib.get(p.code) || [] }));
  return { pic, dots: list, pairs: tied, votes: vote(tied) };
}
