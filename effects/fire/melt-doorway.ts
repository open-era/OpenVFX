import { defineEffect, ease, fall, fade, keys, materialShape, ramp } from '../../core/index.ts';
import type { Fx, Role } from '../../core/index.ts';
import { disc } from '../../shapes/basic.ts';
import { meltDoorway, meltFlame } from '../../shapes/melt-doorway.ts';

type Controls = 'width' | 'meltTime' | 'flame' | 'grain' | 'fracture' | 'drip' | 'steam' | 'shards' | 'embers';

const H = 1.238;
const QH = 1.3;

function melt(fx: Fx<Controls>, calm: boolean) {
  const { width, meltTime, flame: fire, grain, fracture, drip, steam, shards, embers } = fx.p;
  const w = width / 2;
  const k = Math.sqrt(fx.intensity);
  const aspect = w / QH;
  const yBot = -H - 0.15;
  const yTop = H + 0.14;
  const yLintel = H + 0.125;
  const frameTime = 0.05 + meltTime + 0.28;
  const collapse = fall(0.8, ease.inOut);
  const drift = calm ? 0.55 : 1;

  // A timber frame stands around the sealed passage, then thins away once the barrier has cleared.
  const rail = (ax: number, ay: number, bx: number, by: number, thick: number, color: Role) =>
    fx.ribbon({ name: 'doorframe', dur: frameTime, segments: 2, taper: () => 1,
      path: s => [ax + (bx - ax) * s, ay + (by - ay) * s],
      width: u => thick * collapse(u), color, glow: 0 });
  for (const side of [-1, 1]) {
    rail(side * (w + 0.125), yBot, side * (w + 0.125), yTop, 0.25, 'secondary');
    rail(side * (w + 0.028), yBot + 0.10, side * (w + 0.028), yLintel, 0.055, 'accent');
    rail(side * (w + 0.14), yBot - 0.04, side * (w + 0.14), yBot + 0.20, 0.34, 'primary');
    rail(side * (w + 0.14), H + 0.015, side * (w + 0.14), H + 0.095, 0.31, 'primary');
  }
  rail(-(w + 0.31), yLintel, w + 0.31, yLintel, 0.25, 'primary');
  rail(-(w + 0.34), H + 0.26, w + 0.34, H + 0.26, 0.055, 'accent');
  rail(-(w + 0.28), -H - 0.115, w + 0.28, -H - 0.115, 0.18, 'primary');
  rail(-(w + 0.31), -H - 0.205, w + 0.31, -H - 0.205, 0.055, 'accent');

  // The frozen barrier, melting open from the fire at its base.
  const cracks = keys([0, 0.35], [0.32, 1], [1, 1]);
  fx.shape(meltDoorway, {
    name: 'ice', at: 0, dur: meltTime, size: [w, QH],
    color: 'primary', color2: 'secondary', color3: 'accent', glow: 0.06,
    p: {
      span: 0.976 * aspect, aspect, grain, heat: 0.85,
      melt: keys([0, 0], [0.1, 0.05], [0.3, 0.22], [0.55, 0.5], [0.8, 0.86], [1, 1.1]),
      crack: u => fracture * cracks(u),
    },
  });

  // Meltwater pools on the threshold while the face runs.
  const puddleDur = frameTime - 0.25;
  const puddle = (u: number) => Math.min(ease.outCubic(Math.min(1, u / 0.55)),
    1 - ease.inCubic(Math.max(0, (u - 0.78) / 0.22)));
  fx.shape(disc, {
    name: 'meltwater', space: 'ground', at: 0.25, dur: puddleDur, pos: [0, -H - 0.10],
    size: (u: number) => (0.3 + 0.44 * w) * (calm ? 0.92 : 1) * puddle(u),
    color: 'primary', color2: 'secondary', glow: 0.05,
    p: { radius: 0.82, hole: -0.1, bloom: 0.6 },
  });

  // Chips of ice crack loose from the face and tumble away.
  fx.sprites({
    name: 'shards', at: 0.14, emit: 0.05 + 0.66 * meltTime, sprite: 'shard',
    count: Math.max(1, Math.round(shards * fx.intensity)),
    from: { shape: 'box', at: [0, 0.15], w: w * 0.9, h: 1 },
    dir: 0, spread: Math.PI * 2, speed: [0.1, 1.05], gravity: 5.5, drag: 0.7, spin: [-8, 8],
    life: [0.28, 0.45], size: [0.05, 0.1], aspect: [1.25, 2.15],
    sizeOver: fall(0.32), color: ['primary', 'accent', 'secondary'], alphaOver: fall(0.3), glow: 0.1,
  });

  // Steam boils off the melting face and rises out of the passage.
  fx.sprites({
    name: 'steam', at: 0.12, emit: 0.05 + 0.5 * meltTime, sprite: 'puff',
    count: Math.max(1, Math.round(steam * fx.intensity)),
    from: { shape: 'box', at: [0, -0.2], w: w * 0.86, h: 1.1 },
    dir: Math.PI / 2, spread: 0.8, speed: [0.4 * drift, 1.1 * drift], gravity: -1.6, drag: 0.8,
    life: [0.4, 0.72], size: [0.09, 0.17], sizeOver: ramp(0.4, 1.35, ease.out),
    rot: [0, Math.PI * 2], spin: [-0.5, 0.5],
    color: ['secondary', 'primary', 'core'], alphaOver: fade(0.12, 0.42), glow: 0.1,
  });
  fx.sprites({
    name: 'steam', at: 0.05 + meltTime * 0.8, emit: 0.1, sprite: 'puff',
    count: Math.max(1, Math.round(steam * 0.5 * fx.intensity)),
    from: { shape: 'disc', at: [0, 0.05], r: w * 0.55 },
    dir: Math.PI / 2, spread: 1.5, speed: [0.8 * drift, 1.9 * drift], gravity: -1.8, drag: 1.0,
    life: [0.3, 0.5], size: [0.1, 0.2], sizeOver: ramp(0.45, 1.4, ease.out),
    rot: [0, Math.PI * 2], spin: [-0.5, 0.5],
    color: ['secondary', 'primary', 'core'], alphaOver: fade(0.1, 0.5), glow: 0.12,
  });

  // Flame tongues rooted at the sill, licking the ice, then sinking as the fuel spends.
  const flameDur = frameTime;
  const env = (u: number) => Math.min(ease.outCubic(Math.min(1, u / 0.14)),
    1 - ease.inCubic(Math.max(0, (u - 0.72) / 0.28)));
  const tongues = [
    { x: 0, h: 0.9, half: 0.8, at: 0, sway: 0.65, w: 0.42, speed: 1.25 },
    { x: -w * 0.38, h: 0.6, half: 0.62, at: 0.05, sway: 0.95, w: 0.4, speed: 1.05 },
    { x: w * 0.4, h: 0.66, half: 0.64, at: 0.03, sway: 0.85, w: 0.41, speed: 1.15 },
    { x: -w * 0.7, h: 0.4, half: 0.5, at: 0.08, sway: 1.1, w: 0.37, speed: 0.95 },
    { x: w * 0.72, h: 0.36, half: 0.46, at: 0.1, sway: 1.05, w: 0.35, speed: 0.9 },
  ] as const;
  for (const t of tongues) {
    const jx = fx.rand.range(-0.05, 0.05);
    const js = fx.rand.range(0.88, 1.12);
    const h0 = t.h * fire * js * k;
    const x = t.x + jx;
    fx.shape(meltFlame, {
      name: 'flames', at: t.at, dur: flameDur - t.at, ...materialShape('fire'), glow: 0.24,
      pos: u => [x, -H + 0.02 + 0.80 * h0 * env(u)],
      size: [u => t.half * Math.sqrt(fire) * js * k * env(u), u => h0 * env(u)],
      p: { width: t.w, sway: t.sway * (calm ? 0.3 : 1), speed: t.speed * (calm ? 0.65 : 1) },
    });
  }
  fx.light({ name: 'flames', color: 'primary', at: 0, dur: flameDur, radius: 2.6 * Math.sqrt(fire),
    intensity: u => 0.9 * fire * env(u) });

  // Meltwater drops fall from the melting rim.
  fx.sprites({
    name: 'meltwater', at: 0.14, emit: 0.75 * meltTime, sprite: 'drop',
    count: Math.max(1, Math.round(drip * fx.intensity)),
    from: { shape: 'box', at: [0, -0.25], w: w * 0.95, h: 0.6 },
    dir: -Math.PI / 2, spread: 2.2, speed: [0.1, 0.6], gravity: 7, drag: 1,
    life: [0.28, 0.42], size: [0.04, 0.075], aspect: [1.2, 1.9],
    sizeOver: keys([0, 1], [0.72, 0.85], [1, 0]), velocityStretch: 0.35,
    color: ['core', 'primary', 'secondary'], alphaOver: fade(0.06, 0.3), glow: 0.5,
  });

  // Sparks lift off the fire.
  fx.sprites({
    name: 'embers', at: 0.06, emit: 0.55 * frameTime, sprite: 'spark',
    count: Math.max(1, Math.round(embers * fx.intensity)),
    from: { shape: 'box', at: [0, -1.0], w: w * 1.15, h: 0.34 },
    dir: Math.PI / 2, spread: 1.15, speed: [0.5 * drift, 1.9 * drift], gravity: -3.2, drag: 0.8,
    life: [0.38, 0.75], size: [0.042, 0.085], aspect: [1.6, 2.8],
    sizeOver: keys([0, 0.7], [0.2, 1], [1, 0]), velocityStretch: 0.45,
    color: ['core', 'primary', 'secondary'], alphaOver: fade(0.08, 0.5), glow: 0.72,
  });

  const giveWay = 0.05 + meltTime * 0.86;
  fx.feel({ at: giveWay, shake: 0.05 });
  fx.sound('fire', { volume: 0.7 });
  fx.sound('hiss', { at: 0.24, volume: 0.55 });
  fx.sound('drip', { at: 0.05 + meltTime * 0.5, volume: 0.42, pitch: 1.25 });
  fx.sound('sweep', { at: giveWay, volume: 0.45, pitch: 0.86 });
}

export default defineEffect({
  id: 'fire.melt-doorway',
  title: 'Fire melting an icy doorway',
  category: 'fire',
  use: 'Place at the centre of a frozen doorway when fire burns away the ice barrier blocking the passage.',
  find: {
    en: ['fire melts icy doorway barrier', 'fire thawing frozen door', 'burn ice seal off doorway',
      'flame melts ice blockade', 'melt frozen doorway with fire'],
    zh: ['火焰融化门口冰屏障', '火烤化冰封的门', '火烧开冰封入口', '烈焰融化冰墙', '火融化冰冻门'],
  },
  events: ['spell.cast'],
  timing: 'once', duration: 2.2, elemental: true,
  extent: 1.95, extentMax: 2.0, center: [0, 0.05],
  kind: 'flame', objects: ['doorframe'],
  params: {
    width: { default: 1.68, min: 1.24, max: 2.04, about: 'Clear width between the two doorposts.' },
    meltTime: { default: 1.42, min: 0.95, max: 1.65, about: 'Seconds the ice barrier takes to melt open.' },
    flame: { default: 1, min: 0.66, max: 1.44, about: 'Height and breadth of the fire licking the ice.' },
    grain: { default: 3.2, min: 2, max: 4.8, about: 'Higher values cut the ice into smaller facets and denser cracks.' },
    fracture: { default: 0.7, min: 0.25, max: 1, about: 'How strongly fracture seams show across the ice.' },
    drip: { default: 18, min: 6, max: 34, about: 'Meltwater drops that run off the melting rim.' },
    steam: { default: 14, min: 6, max: 28, about: 'Steam puffs boiling off the melting face.' },
    shards: { default: 16, min: 6, max: 30, about: 'Frozen chips that crack loose and fall.' },
    embers: { default: 18, min: 6, max: 34, about: 'Sparks that lift off the flames.' },
  },
  variants: {
    forgeBlast: {
      about: 'A roaring furnace gout swallows a wide doorway in a rush of steam and sparks.',
      params: { width: 1.96, meltTime: 0.98, flame: 1.4, steam: 26, embers: 28, drip: 10 },
      parts: { shards: { off: true } },
      speed: 0.95,
    },
    slowThaw: {
      about: 'A low candle fire warms the ice slowly, with heavy drips and little debris.',
      params: { width: 1.4, meltTime: 1.62, flame: 0.68, steam: 9, embers: 7, shards: 8, drip: 32, fracture: 0.45 },
      speed: 0.88,
    },
    blueThaw: {
      about: 'Cold blue fire melts the barrier gently through a veil of thick mist.',
      colors: ['#4fc3ff', '#2b5ce6', '#a8f0ff', '#effcff'],
      params: { flame: 0.9, steam: 24, embers: 8, fracture: 0.9, grain: 2.4 },
      parts: { shards: { off: true } },
    },
    crackedSeal: {
      about: 'A brittle seal splits apart under a fierce torch, throwing many chips.',
      params: { width: 1.84, flame: 1.15, shards: 30, fracture: 1, grain: 4.6, embers: 20, steam: 8 },
      parts: { steam: { off: true } },
    },
  },
  build(fx) { melt(fx, false); },
  reduced(fx) { melt(fx, true); },
});
