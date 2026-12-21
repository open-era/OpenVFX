import { defineEffect, ease, keys, ramp, TAU } from '../../core/index.ts';
import type { Fx, Vec2 } from '../../core/index.ts';
import { burst, ring } from '../../shapes/basic.ts';
import { plasterCracks, plasterWall, sledgeHammer } from '../../shapes/hammer-plaster.ts';

type Params =
  | 'wallSize'
  | 'patchSize'
  | 'courses'
  | 'cracks'
  | 'chips'
  | 'dust'
  | 'speed'
  | 'jagged';

/** Total play length, in seconds. */
const DURATION = 1.55;
/** Seconds the struck wall panel stays up before it leaves. */
const WALL_DUR = 1.45;
/** Seconds the hammer swing lasts. */
const HAMMER_DUR = 0.7;
/** Seconds from the start to the moment the hammer head meets the wall. */
const IMPACT = 0.084;

/** Shared builder for the full play and the calm reduced-motion version. */
function make(fx: Fx<Params>, calm: boolean): void {
  const { wallSize, patchSize, courses, cracks, chips, dust, speed, jagged } = fx.p;
  const k = Math.sqrt(fx.intensity);
  const flat = fx.look.solid > 0;
  const wall = wallSize * k;
  const holeUv = Math.min(0.8, patchSize / wallSize);
  const reachUv = Math.min(0.62, (patchSize * 1.15) / wallSize);
  const rows = Math.max(3, Math.round(courses));
  const crackCount = Math.max(1, Math.round(cracks));

  // The wall is intact until the blow lands, bursts open, holds, then leaves cleanly before the end.
  const uHit = IMPACT / WALL_DUR;
  const reveal = keys(
    [0, 0], [uHit * 0.85, 0], [uHit + 0.015, 0.45], [uHit + 0.05, 0.85], [uHit + 0.1, 1], [1, 1],
  );
  const wallAlpha = keys([0, 1], [0.76, 1], [0.97, 0], [1, 0]);

  // 1. Wall panel (object): plaster face breaking open to expose staggered brick courses.
  fx.shape(plasterWall, {
    name: 'wall', dur: WALL_DUR, size: wall,
    color: 'primary', color2: 'secondary', color3: 'accent',
    glow: flat ? 0.03 : 0.08, alpha: wallAlpha,
    p: { hole: (u) => holeUv * reveal(u), jag: jagged, rows },
  });

  // 2. Cracks (effect): fractures racing out from the rim of the broken patch.
  const crackGrow = keys(
    [0, 0], [uHit * 0.9, 0], [uHit + 0.02, 0.4], [uHit + 0.06, 0.85], [uHit + 0.12, 1], [1, 1],
  );
  fx.shape(plasterCracks, {
    name: 'cracks', dur: WALL_DUR, size: wall,
    color: 'accent', color2: 'secondary', color3: 'core',
    glow: 0, alpha: wallAlpha,
    p: {
      hole: (u) => holeUv * reveal(u), jag: jagged, count: crackCount, reach: reachUv,
      grow: crackGrow, thick: 0.034 * (2.25 / wallSize),
    },
  });

  // 3. Hammer (object): swings in from the upper left, strikes the origin, recoils and leaves.
  const H0 = 1.05 * k;
  const hRot = calm
    ? () => -0.78
    : keys([0, -0.28], [0.05, -0.56], [0.09, -0.86], [0.12, -0.98], [0.17, -0.8], [0.3, -0.72], [0.55, -0.6], [0.8, -0.52], [1, -0.48]);
  const hx = calm
    ? () => -0.34
    : keys([0, -1.12], [0.05, -0.74], [0.09, -0.28], [0.12, 0.0], [0.17, -0.06], [0.3, -0.42], [0.55, -0.9], [0.8, -1.15], [1, -1.28]);
  const hy = calm
    ? () => 0.4
    : keys([0, 1.02], [0.05, 0.66], [0.09, 0.25], [0.12, 0.0], [0.17, 0.1], [0.3, 0.5], [0.55, 0.95], [0.8, 1.15], [1, 1.25]);
  const hSize = calm
    ? keys([0, 0.95], [0.5, 0.95], [1, 0])
    : keys([0, 0.88], [0.09, 0.98], [0.12, 1], [0.17, 0.99], [0.8, 0.92], [1, 0]);
  const hammerPos = (u: number): Vec2 => {
    const a = hRot(u);
    const H = H0 * hSize(u);
    return [hx(u) - 0.62 * H * Math.cos(a), hy(u) - 0.62 * H * Math.sin(a)];
  };
  fx.shape(sledgeHammer, {
    name: 'hammer', dur: HAMMER_DUR, pos: hammerPos, rot: hRot, size: (u) => H0 * hSize(u),
    color: 'secondary', color2: 'core', color3: 'accent', glow: flat ? 0.02 : 0.06, alpha: 1,
  });

  // 4. Impact burst: a hot star and an expanding shock ring at the contact point.
  const burstAt = Math.max(0, IMPACT - 0.014);
  const burstSize = (0.55 + 0.45 * patchSize) * k;
  fx.shape(burst, {
    name: 'burst', at: burstAt, dur: 0.34, size: burstSize,
    color: 'accent', color2: 'core', glow: 0.55,
    alpha: keys([0, 0.95], [0.08, 1], [0.45, 1], [1, 0]),
    p: { radius: keys([0, 0.15], [0.2, 1.0], [1, 0.55]), spikes: 9, sharp: 1.5, inner: 0.16, jitter: 0.6 },
  });
  fx.shape(ring, {
    name: 'burst', at: burstAt, dur: 0.36, size: (0.95 + 0.55 * patchSize) * k,
    color: 'core', color2: 'primary', glow: 0.5,
    alpha: keys([0, 1], [0.42, 1], [1, 0]),
    p: { radius: ramp(0.18, 0.94, ease.outCubic), width: ramp(0.14, 0.015, ease.out), bloom: 0.5 },
  });
  fx.light({
    name: 'burst', at: burstAt, dur: 0.3, color: 'accent',
    intensity: keys([0, 0], [0.2, 0.85], [1, 0]), radius: 2.2 * k,
  });

  // 5. Broken plaster chunks torn from the wall, falling under real gravity.
  const chunkCount = Math.max(2, Math.round(chips * fx.intensity));
  fx.sprites({
    name: 'chunks', sprite: 'shard', count: chunkCount, at: IMPACT, emit: 0.035,
    life: [0.46, 0.84], from: { shape: 'disc', r: patchSize * 0.52 * k },
    speed: [speed * 0.45, speed * 0.98], drag: 2.4, gravity: 4.4,
    size: [0.075, 0.155], aspect: [1.15, 2.0], rot: [0, TAU],
    spin: calm ? [-2, 2] : [-5.5, 5.5],
    sizeOver: keys([0, 0.72], [0.14, 1], [0.72, 0.88], [1, 0]),
    alphaOver: keys([0, 1], [0.72, 1], [0.95, 0], [1, 0]),
    color: ['core', 'primary', 'secondary'], glow: 0.12,
  });

  // 6. Dust puffs billowing out of the hole and settling.
  const dustCount = Math.max(2, Math.round(dust * fx.intensity));
  fx.sprites({
    name: 'dust', sprite: 'puff', count: dustCount, at: IMPACT, emit: 0.11,
    life: [0.55, 1.02], from: { shape: 'disc', r: patchSize * 0.55 * k },
    speed: [0.7, 2.2], drag: 3.0, gravity: 0.85,
    wobble: calm ? undefined : { amp: 0.1, freq: 1.5 },
    size: [0.15, 0.30], rot: [0, TAU], spin: [-1.2, 1.2],
    sizeOver: keys([0, 0.55], [0.2, 1], [0.72, 1.35], [1, 1.15]),
    alphaOver: keys([0, 0], [0.12, 0.7], [0.55, 0.5], [1, 0]),
    color: ['core', 'primary', 'accent'], glow: 0.04,
  });

  // 7. Fine grit and plaster motes flung out with the chunks.
  const gritCount = Math.max(4, Math.round(chips * 1.6 * fx.intensity));
  fx.sprites({
    name: 'grit', sprite: 'mote', count: gritCount, at: IMPACT - 0.002, emit: 0.045,
    life: [0.32, 0.68], from: { shape: 'disc', r: patchSize * 0.45 * k },
    speed: [speed * 0.42, speed * 0.95], drag: 1.7, gravity: 5.2,
    size: [0.032, 0.07], aspect: [1.1, 2.2], rot: 'velocity',
    sizeOver: keys([0, 0.7], [0.2, 1], [0.85, 0.7], [1, 0]),
    alphaOver: keys([0, 1], [0.6, 1], [1, 0]),
    color: ['core', 'accent', 'primary'], glow: 0.2,
  });

  // 8. A thin trickle of dust sifting down from the broken rim while the wall holds.
  const trickleCount = Math.max(2, Math.round(dust * 0.7 * fx.intensity));
  fx.sprites({
    name: 'dust', sprite: 'mote', count: trickleCount, at: IMPACT + 0.12, emit: 0.45,
    life: [0.34, 0.66], from: { shape: 'ring', r: patchSize * 0.8 * k },
    speed: [0.05, 0.3], drag: 1.0, gravity: 2.6,
    size: [0.03, 0.058], sizeOver: keys([0, 0.8], [0.2, 1], [0.85, 0.6], [1, 0]),
    alphaOver: keys([0, 0], [0.12, 0.8], [0.6, 0.6], [1, 0]),
    color: ['core', 'primary', 'secondary'], glow: 0.1,
  });

  fx.feel({ at: IMPACT, shake: 0.24, hitstop: 26, zoom: 0.02 });
  fx.sound('heavy', { at: IMPACT, volume: 0.9 });
  fx.sound('pop', { at: IMPACT, pitch: 0.72, volume: 0.55 });
  fx.sound('wind', { at: 0.22, pitch: 0.9, volume: 0.28 });
}

export default defineEffect({
  id: 'destruction.hammer-plaster-shatter',
  title: 'Hammer plaster shatter',
  category: 'destruction',
  use: 'Place on a plastered wall at the point where a hammer blow knocks a patch of plaster away and exposes the brickwork behind it.',
  find: {
    en: [
      'hammer shatters plaster revealing brick',
      'hammer smashes plaster wall',
      'sledge blow breaks plaster to bricks',
      'plaster knocked off brick wall',
      'wall plaster shattered by hammer',
    ],
    zh: ['锤子砸碎灰泥露出砖块', '锤击墙面灰泥碎裂见砖', '砸墙露出砖块', '灰泥剥落砖墙'],
  },
  events: ['hit.heavy', 'attack.heavy'],
  timing: 'once',
  duration: DURATION,
  extent: 3.0,
  extentMax: 4.2,
  kind: 'debris',
  objects: ['wall', 'hammer'],
  params: {
    wallSize: { default: 2.25, min: 1.9, max: 2.8, about: 'Half-size of the plaster wall panel.' },
    patchSize: { default: 0.9, min: 0.55, max: 1.3, about: 'Radius of the plaster patch knocked away to show the bricks.' },
    courses: { default: 7, min: 4, max: 11, about: 'Number of brick courses revealed in the hole, rounded to a whole row.' },
    cracks: { default: 8, min: 3, max: 12, about: 'Number of fracture lines spreading from the hole, rounded to a whole count.' },
    chips: { default: 18, min: 6, max: 38, about: 'Number of plaster chunks broken off the wall.' },
    dust: { default: 16, min: 6, max: 32, about: 'Number of dust puffs billowing out of the hole.' },
    speed: { default: 4.4, min: 2.8, max: 6.2, about: 'How fast the broken plaster is thrown out.' },
    jagged: { default: 0.85, min: 0.3, max: 1.1, about: 'How rough the broken edge and fractures are.' },
  },
  variants: {
    quickTap: {
      about: 'A light, fast tap that knocks off a small patch with a thin spurt of dust.',
      scale: 0.9, speed: 1.3,
      params: { wallSize: 2.05, patchSize: 0.62, courses: 6, cracks: 4, chips: 9, dust: 9, speed: 5.8, jagged: 0.6 },
    },
    heavyBlow: {
      about: 'A huge sledge blow that tears a wide hole, deep cracks and a heavy shower of debris.',
      scale: 1.08, speed: 0.82,
      params: { wallSize: 2.75, patchSize: 1.28, courses: 10, cracks: 12, chips: 36, dust: 30, speed: 5.8, jagged: 1.08 },
    },
    bareBrick: {
      about: 'Only the revealed brickwork and falling plaster, for a game that swings its own hammer.',
      parts: { hammer: { off: true }, cracks: { off: true } },
      params: { patchSize: 1.12, courses: 9, chips: 22, dust: 12 },
    },
    dustyCrumbled: {
      about: 'A slow, dusty crumble with thick pale dust clouds and only a few flying chips.',
      speed: 0.72, colors: ['#e8d4ae', '#a4693f', '#8f3b2c'],
      params: { chips: 8, dust: 32, speed: 3.0, patchSize: 1.05, jagged: 1.05 },
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
