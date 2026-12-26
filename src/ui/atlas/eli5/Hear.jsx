// "Name that song", working: under each stop, what that stop does to a few real seconds of a tune, with a café you can
// turn up until it can't tell any more. Nothing here is drawn by hand: atlas/hear.js works it all out.
import { useEffect, useId, useMemo, useRef, useState } from 'react';
import { hear, mix, RATE, SONGS, take as clip } from '../../../atlas/hear.js';

const SONG = 'Ode to Joy';
// (how loud the café is at each place on the slider: in the middle, as loud as the tune)
const LOUD = [0, 0.4, 0.8, 1.3, 2, 2.6, 3.2, 4, 6];

/** @param {{ at: number, loud: number, setLoud: (n: number) => void, onTouch: () => void }} props
 *   at: the stop it's at; onTouch: they've taken over */
export default function Hear({ at, loud, setLoud, onTouch }) {
  const id = useId();
  // (a real café, fetched once this is on the screen)
  const [room, setRoom] = useState(/** @type {Float32Array | null} */ (null));
  useEffect(() => {
    let live = true;
    import('../../../atlas/cafe.js').then(
      (m) => live && setRoom(m.cafe()),
      () => {},
    );
    return () => {
      live = false;
    };
  }, []);
  const quiet = useMemo(() => hear(SONG), []);
  const now = useMemo(
    () => (loud && room ? hear(SONG, room, LOUD[loud]) : quiet),
    [loud, quiet, room],
  );
  const { w, h } = now.pic;
  const own = useMemo(() => new Set(quiet.dots.map((d) => `${d.x}.${d.y}`)), [quiet]);
  const kept = now.dots.filter((d) => own.has(`${d.x}.${d.y}`));
  const [first, second] = [...now.votes].sort((a, b) => b.best - a.best);
  const sure = first.best >= 6 && first.best > second.best * 1.5;

  const canvas = useRef(/** @type {HTMLCanvasElement | null} */ (null));
  useEffect(() => {
    const c = canvas.current?.getContext('2d');
    if (!c) return;
    const img = c.createImageData(w, h);
    for (let x = 0; x < w; x++)
      for (let y = 0; y < h; y++) {
        const up = Math.max(0, Math.min(1, (now.pic.v[x * h + y] + 4) / 40));
        const i = ((h - 1 - y) * w + x) * 4;
        img.data.set([240 - 20 * up, 104 - 40 * up, 60, 255 * up ** 1.5], i);
      }
    c.putImageData(img, 0, 0);
  }, [now, at, w, h]);

  // hearing it, only when asked
  const sound = useRef(
    /** @type {{ ctx: AudioContext, src: AudioBufferSourceNode } | null} */ (null),
  );
  const [on, setOn] = useState(false);
  const stop = () => {
    sound.current?.src.stop();
    sound.current?.ctx.close();
    sound.current = null;
  };
  useEffect(() => stop, []);
  const listen = () => {
    if (on) {
      stop();
      return setOn(false);
    }
    const ctx = new AudioContext();
    const src = ctx.createBufferSource();
    const all = mix(clip(SONG), room, LOUD[loud]);
    const top = all.reduce((m, x) => Math.max(m, Math.abs(x)), 0.01);
    src.buffer = ctx.createBuffer(1, all.length, RATE);
    src.buffer.copyToChannel(
      all.map((x) => (x / top) * 0.6),
      0,
    );
    src.connect(ctx.destination);
    src.onended = () => {
      if (sound.current?.src !== src) return;
      stop();
      setOn(false);
    };
    src.start();
    sound.current = { ctx, src };
    setOn(true);
  };

  const Y = (y) => h - y - 0.5;
  const X = (x) => x + 0.5;
  const says = [
    loud ? 'The café is in the picture too.' : `“${SONG}”, as a picture.`,
    loud
      ? `${kept.length} of its ${quiet.dots.length} dots came through.`
      : `${quiet.dots.length} dots. That’s all it keeps.`,
    loud
      ? `${first.song === SONG ? first.best : 0} pairs still match the tune.`
      : `${now.pairs.length} pairs, from ${now.dots.length} dots.`,
    sure ? `It’s “${first.song}”.` : 'Too loud. It can’t tell.',
  ][at];
  const place = now.votes.find((v) => v.song === SONG)?.at;
  return (
    <div className="e5-hear" onPointerDownCapture={onTouch}>
      {at < 3 ? (
        <div className={`e5-pic is-${at}`} role="img" aria-label={says}>
          <canvas ref={canvas} width={w} height={h} />
          {at > 0 && (
            <svg viewBox={`0 0 ${w} ${h}`} preserveAspectRatio="none" aria-hidden="true">
              {at === 2 &&
                now.pairs.map(({ a, b, hits }) => (
                  <path
                    key={`${a.x}.${a.y}.${b.x}.${b.y}`}
                    className={
                      hits.some(([s, x]) => SONGS[s] === SONG && x - a.x === place) ? 'hit' : ''
                    }
                    d={`M${X(a.x)} ${Y(a.y)}L${X(b.x)} ${Y(b.y)}`}
                  />
                ))}
              {now.dots.map((d) => (
                <path
                  key={`${d.x}.${d.y}`}
                  className={`dot ${own.has(`${d.x}.${d.y}`) ? 'own' : ''}`}
                  d={`M${X(d.x)} ${Y(d.y)}h0`}
                />
              ))}
            </svg>
          )}
        </div>
      ) : (
        <ul className="e5-votes">
          {now.votes.map((v) => (
            <li key={v.song} className={sure && v === first ? 'won' : ''}>
              <span>{v.song}</span>
              <i style={{ width: `${(100 * v.best) / Math.max(20, first.best)}%` }} />
              <b>{v.best}</b>
            </li>
          ))}
        </ul>
      )}
      <p className="e5-hear-say">{says}</p>
      <div className="e5-hear-row">
        <button type="button" onClick={listen} aria-label={on ? 'Stop' : 'Hear it'}>
          <svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true">
            <path d={on ? 'M7 7h10v10H7Z' : 'M8 5.5v13l11-6.5Z'} />
          </svg>
          {on ? 'Stop' : 'Hear it'}
        </button>
        <label htmlFor={id}>Café noise</label>
        <input
          id={id}
          className="e5-cafe"
          type="range"
          min="0"
          max={LOUD.length - 1}
          value={loud}
          aria-valuetext={`${loud ? `${loud} of ${LOUD.length - 1}` : 'Quiet'}. ${says}`}
          onChange={(e) => setLoud(Number(e.target.value))}
        />
      </div>
    </div>
  );
}
