import { clamp01, defineEffect, ease, keys, ramp } from '../../core/index.ts';
import { ring } from '../../shapes/basic.ts';
import { pressCollar, pressMat, pressRock } from '../../shapes/rock-press-straw-mat.ts';

type Builder = Parameters<Parameters<typeof defineEffect>[0]['build']>[0];
type Param = 'matWidth' | 'matDepth' | 'rockSize' | 'sink' | 'squeeze' | 'reeds' | 'chaff' | 'dust' | 'drop';

const DURATION = 2.3;
const ABOVE = 1.35;
const LEAVE_START = DURATION - 0.68;
const LEAVE_SPAN = 0.58;

/**
 * A heavy boulder drops onto a woven straw mat, presses a deep bowl into the weave and settles there. The straw
 * gathers under it and buckles up in a collar of split blades around the rim, while chaff and dust are squeezed out
 * from under the stone. At the end the mat and boulder shrink away together.
 */
function press(fx: Builder, calm: boolean) {
  const { matWidth, matDepth, rockSize, sink, squeeze, reeds, chaff, dust, drop } = fx.p as Record<Param, number>;
  const K = Math.sqrt(fx.intensity);
  const restY = (rockSize * 0.78 - sink) * K;
  const dentR0 = rockSize * 0.96 * K;
  const above = ABOVE * K;
  const rows = Math.max(2, Math.round(reeds));

  // Seed picks: a slight lean on the boulder and the offset of the collar blades.
  const lean = fx.rand.range(-0.13, 0.13);
  const shove = fx.rand.range(-0.05, 0.05);

  const t = (u: number) => u * DURATION;
  const leave = (u: number) => 1 - ease.smooth(clamp01((t(u) - LEAVE_START) / LEAVE_SPAN));
  const pressAt = (u: number) => {
    const dt = t(u) - drop;
    if (dt <= 0) return 0;
    const rise = ease.outCubic(clamp01(dt / 0.13));
    if (calm) return rise;
    return rise * (1 + 0.14 * Math.exp(-6.5 * dt) * Math.cos(15 * dt));
  };
  const rockLocalY = (u: number) => {
    const time = t(u);
    const dt = time - drop;
    if (dt <= 0) {
      const s = clamp01(time / drop);
      const landDrop = (calm ? 0.04 : 0.10) * K;
      return restY - landDrop + (above + landDrop) * (1 - s * s);
    }
    const rebound = calm ? 0 : 0.10 * Math.exp(-6.5 * dt) * Math.cos(15 * dt);
    return restY - rebound;
  };
  const rockPosY = (u: number) => rockLocalY(u) * leave(u);
  const rockSizeAt = (u: number) => rockSize * K * leave(u);
  const dentRAt = (u: number) => dentR0 * leave(u);
  const shadowAt = (u: number) => clamp01(t(u) / drop) * (1 - 0.35 * clamp01(pressAt(u)));

  // The woven mat, bowing under the boulder.
  fx.shape(pressMat, {
    name: 'mat', dur: DURATION,
    size: [u => matWidth * K * leave(u), u => matDepth * K * leave(u)],
    color: 'primary', color2: 'secondary', color3: 'accent', glow: 0,
    p: {
      press: pressAt,
      dentR: dentRAt,
      dentY: rockPosY,
      reeds: rows,
      hem: 0.095,
      squeeze,
      shadow: shadowAt,
    },
  });

  // Split straw blades buckled up around the rim of the dent.
  fx.shape(pressCollar, {
    name: 'collar', dur: DURATION,
    pos: u => [0, restY * leave(u)],
    size: [u => dentR0 * 2.25 * leave(u), u => dentR0 * 2.25 * leave(u)],
    color: 'primary', color2: 'secondary', color3: 'accent', glow: 0.3,
    p: { press: pressAt, strands: Math.max(8, Math.round(rows * 2.4)), curl: 0.55 + 0.7 * squeeze },
  });

  // The boulder dropping and settling into the mat.
  fx.shape(pressRock, {
    name: 'rock', dur: DURATION,
    pos: u => {
      const drop01 = clamp01(t(u) / drop);
      return [shove * drop01 + 0.05 * (1 - clamp01(pressAt(u))), rockPosY(u)];
    },
    size: rockSizeAt,
    rot: u => {
      const dt = t(u) - drop;
      const settle = dt <= 0 ? 0 : Math.exp(-4.5 * dt) * Math.sin(11 * dt);
      return lean * (1 - 0.55 * clamp01(t(u) / drop)) + (calm ? 0 : 0.05 * settle);
    },
    color: 'primary', color2: 'secondary', color3: 'accent', glow: 0.06,
    p: { sunk: u => clamp01(pressAt(u)) },
  });

  // A short pressure ripple runs out across the weave on impact.
  const ripple = (u: number) => dentR0 * 0.9 + matWidth * K * (0.10 + 0.3 * ease.outCubic(u));
  fx.shape(ring, {
    name: 'shock', at: drop, dur: 0.44, pos: [0, restY],
    size: [ripple, u => ripple(u) * 0.56],
    color: 'accent', color2: 'core', glow: 0.4,
    alpha: keys([0, 0.85], [0.3, 0.55], [1, 0]),
    p: { radius: ramp(0.30, 0.94, ease.outCubic), width: ramp(0.20, 0.02, ease.out), bloom: 0 },
  });

  // Loose straw bits squeezed out from under the rim, tumbling up and falling back.
  const rimR = dentR0 * 1.02;
  const burst = calm ? 0.6 : 1;
  fx.sprites({
    name: 'chaff', sprite: 'shard', at: drop, emit: 0.04,
    count: Math.max(1, Math.round(chaff * fx.intensity)),
    life: [0.38, 0.6],
    from: { shape: 'arc', r: rimR, a0: -0.35, a1: Math.PI + 0.35, at: [0, restY] },
    dir: Math.PI / 2, spread: 3.2,
    speed: [1.7 * burst, 3.7 * burst],
    drag: 2.8, gravity: 8.8,
    size: [0.06, 0.105],
    aspect: [2.3, 4.4],
    sizeOver: keys([0, 0.55], [0.12, 1], [0.78, 0.9], [1, 0]),
    rot: [0, Math.PI * 2], spin: [-8, 8],
    color: ['core', 'accent', 'primary', 'secondary'], glow: 0.25,
  });

  // Dust puffs pushed out around the dent and drifting slowly up.
  fx.sprites({
    name: 'dust', sprite: 'puff', at: drop + 0.01, emit: 0.1,
    count: Math.max(1, Math.round(dust * fx.intensity)),
    life: [0.55, 0.92],
    from: { shape: 'arc', r: rimR * 1.12, a0: -0.3, a1: Math.PI + 0.3, at: [0, restY] },
    dir: Math.PI / 2, spread: 3.1,
    speed: [0.6 * burst, 1.6 * burst],
    drag: 2.6, gravity: -0.35,
    size: [0.14, 0.23],
    sizeOver: keys([0, 0.35], [0.28, 1], [0.72, 0.85], [1, 0]),
    alpha: 0.88,
    alphaOver: keys([0, 0.65], [0.15, 1], [0.66, 0.7], [1, 0]),
    color: ['secondary', 'primary', 'accent'], glow: 0.12,
  });

  fx.sound('whoosh', { at: Math.max(0, drop - 0.32), volume: 0.2, pitch: 0.75 });
  fx.sound('heavy', { at: drop, volume: 0.7, pitch: 0.9 });
  fx.sound('hiss', { at: drop + 0.05, volume: 0.2, pitch: 0.8 });
  fx.feel({ at: drop, shake: calm ? 0.1 : 0.26, hitstop: calm ? 0 : 20, zoom: calm ? 0 : 0.035 });
}

export default defineEffect({
  id: 'earth.rock-pressing-into-straw-mat',
  title: 'Rock pressing into straw mat',
  category: 'earth',
  use: 'Play on a woven straw mat when a heavy stone drops onto it, sinks in and compresses the straw beneath it.',
  find: {
    en: ['rock pressing into straw mat', 'boulder sinking into a woven mat', 'stone crushing a straw rug', 'heavy rock pressing down on a mat', 'compressed straw under a stone'],
    zh: ['石块压入草席', '巨石压陷草编地垫', '石头压出草席凹坑', '石压草垫尘土'],
  },
  events: ['hit.heavy', 'land.heavy'],
  timing: 'once',
  duration: DURATION,
  extent: 2.25,
  extentMax: 2.8,
  kind: 'deform',
  objects: ['mat', 'rock'],
  params: {
    matWidth: { default: 1.95, min: 1.6, max: 2.3, about: 'Half-width of the woven straw mat in units.' },
    matDepth: { default: 1.0, min: 0.84, max: 1.16, about: 'Half-depth of the mat as it lies on the ground.' },
    rockSize: { default: 0.72, min: 0.52, max: 0.92, about: 'Half-size of the boulder that presses into the mat.' },
    sink: { default: 0.44, min: 0.24, max: 0.72, about: 'How far the boulder settles down into the straw.' },
    squeeze: { default: 0.55, min: 0.25, max: 0.85, about: 'How tightly the straw gathers and buckles around the press.' },
    reeds: { default: 15, min: 9, max: 24, about: 'Number of woven straw rows across the mat.' },
    chaff: { default: 16, min: 3, max: 36, about: 'Loose straw bits squeezed out from under the boulder.' },
    dust: { default: 8, min: 2, max: 16, about: 'Dust puffs burst from the rim of the dent.' },
    drop: { default: 0.6, min: 0.38, max: 0.85, about: 'Seconds the boulder takes to drop and hit the mat.' },
  },
  variants: {
    graniteBoulder: {
      about: 'A much larger grey granite boulder drops slowly and sinks deep into the golden mat, throwing a heavy burst of chaff and dust.',
      colors: ['#d6a856', '#6f4a25', '#ffe7ae', '#fff6dc'],
      params: { rockSize: 0.9, sink: 0.66, chaff: 34, dust: 14, drop: 0.78, reeds: 17, squeeze: 0.7 },
      parts: { rock: { colors: ['#9a958c', '#433f3a', '#e8e2d6'] } },
    },
    featherTap: {
      about: 'A small pale stone taps a narrow mat with only a few bits of chaff and a thin dust puff.',
      colors: ['#e4c47a', '#8a6a3a', '#fff0bf'],
      params: { matWidth: 1.62, matDepth: 0.86, rockSize: 0.53, sink: 0.28, chaff: 5, dust: 3, reeds: 10, drop: 0.38, squeeze: 0.35 },
    },
    bareWeight: {
      about: 'The mat dents and buckles under an unseen weight, with no boulder drawn, for a scene with its own rock.',
      params: { sink: 0.52, chaff: 22, dust: 10 },
      parts: { rock: { off: true } },
    },
    mossStone: {
      about: 'A mossy green boulder presses a broad damp mat with many fine rows and slow drifting dust.',
      colors: ['#8fa05e', '#37421f', '#e2efb4', '#f6ffdf'],
      params: { matWidth: 2.12, matDepth: 1.08, rockSize: 0.8, sink: 0.58, reeds: 22, squeeze: 0.75, chaff: 26, dust: 12 },
      speed: 0.9,
      parts: { rock: { colors: ['#7c8a5e', '#343d27', '#cad6a0'] } },
    },
  },
  build(fx) { press(fx, false); },
  reduced(fx) { press(fx, true); },
});
