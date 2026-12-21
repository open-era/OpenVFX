import { clamp01, defineEffect, ease, fade, keys, TAU } from '../../core/index.ts';
import type { Fx, Role, Vec2 } from '../../core/index.ts';
import { ring } from '../../shapes/basic.ts';
import { flame } from '../../shapes/matter.ts';
import { hangingLantern, lanternLight } from '../../shapes/hanging-lantern-lowering.ts';

type Params =
  | 'drop'
  | 'lowerTime'
  | 'sway'
  | 'lanternSize'
  | 'ropeThickness'
  | 'twist'
  | 'glowSize'
  | 'flicker'
  | 'motes';

/** Where the rope is tied off, in effect units above the floor point the effect is played at. */
const ANCHOR_Y = 3.55;
/** Rope already paid out at the start, so the lantern begins high under the hook. */
const SHORT_ROPE = 0.42;
/** Top of the lantern's bail loop in the lantern shape's quad units. */
const BAIL_TOP = 0.982;

/** Shared builder for the normal and the calm (reduced-motion) versions. */
function draw(fx: Fx, calm: boolean): void {
  const q = fx.p as Record<Params, number>;
  const drop = q.drop!;
  const lower = Math.min(q.lowerTime!, fx.duration - 0.6);
  const lanternSize = q.lanternSize!;
  const ropeThickness = q.ropeThickness!;
  const twists = Math.max(1, Math.round(q.twist!));
  const glowSize = q.glowSize!;
  const flicker = q.flicker! * (calm ? 0.5 : 1);
  const motes = q.motes!;
  const swayAmp = q.sway! * (calm ? 0.3 : 1);

  const T = fx.duration;
  const k = Math.sqrt(fx.intensity);
  const n = fx.intensity;
  const flat = fx.look.solid > 0 ? 1 : 0;
  const soft = fx.look.edge > 0.2;

  const lSize = lanternSize * k;
  const ropeW = ropeThickness * Math.sqrt(k);
  const haloR = glowSize * k;
  const hb = BAIL_TOP * lSize;
  const phase = fx.rand.range(0, TAU);
  const twistPhase = fx.rand.range(0, 1);

  // Descent pays the rope out, then the lantern settles with a small damped swing.
  const payOut = (t: number): number => (t <= 0 ? 0 : t >= lower ? 1 : ease.outCubic(t / lower));
  const swing = (t: number): number => {
    if (t <= 0) return 0;
    if (t <= lower) {
      const w = t / lower;
      return swayAmp * 1.12 * Math.sin(TAU * (2 * w - w * w)) * (1 - 0.22 * w);
    }
    const s = t - lower;
    return swayAmp * 0.5 * Math.exp(-s * 2.6) * Math.sin((TAU * s) / 1.05);
  };
  const ropeLen = (t: number): number => SHORT_ROPE + drop * payOut(t);
  const bailAt = (t: number): Vec2 => {
    const th = swing(t);
    const R = ropeLen(t);
    return [Math.sin(th) * R, ANCHOR_Y - Math.cos(th) * R];
  };
  const centreAt = (t: number): Vec2 => {
    const th = swing(t);
    const L = ropeLen(t) + hb;
    return [Math.sin(th) * L, ANCHOR_Y - Math.cos(th) * L];
  };
  const rest = centreAt(Math.max(lower + 0.9, T * 0.85));

  // Everything shrinks out cleanly over the last third of a second.
  const show = keys([0, 0.32], [0.055, 1], [0.89, 1], [1, 0]);
  const ropeFade = keys([0, 0.55], [0.045, 1], [0.89, 1], [0.98, 0]);

  // Candle flicker wave: always between -1 and 1, steady at flicker 0.
  const wave = (u: number): number =>
    0.62 * Math.sin(TAU * 3 * u + phase) + 0.38 * Math.sin(TAU * 5 * u + 1.3 + phase * 0.6);
  const flick = (u: number, gain: number): number => clamp01(0.5 + 0.5 * wave(u) * Math.min(1, gain * flicker));
  const flickDepth = Math.min(1, 2.2 * flicker);

  // ---- 1. A pool of lantern light on the floor beneath it (lies flat on the ground in 3D).
  const grow = (t: number): number => 0.55 + 0.45 * payOut(t);
  fx.shape(lanternLight, {
    name: 'pool',
    space: 'ground',
    dur: T,
    pos: u => [centreAt(u * T)[0], 0],
    size: [
      u => haloR * 1.06 * grow(u * T) * show(u),
      u => haloR * 0.3 * grow(u * T) * show(u),
    ],
    color: 'secondary',
    color2: 'primary',
    glow: 0.3,
    alpha: u => (0.72 + 0.28 * flick(u, 2.2)) * keys([0, 1], [0.9, 1], [1, 0])(u),
    p: { radius: 0.86, soft: 0.35, power: 1.5, flat },
  });

  // ---- 2. Soft halo of warm light breathing around the lantern heart.
  fx.shape(lanternLight, {
    name: 'glow',
    dur: T,
    pos: u => centreAt(u * T),
    size: u => haloR * show(u),
    color: soft ? 'accent' : 'primary',
    color2: soft ? 'primary' : 'accent',
    glow: 0.45,
    alpha: u => show(u) * (0.35 + 0.65 * flick(u, 2.2)),
    p: { radius: 0.72, soft: 0.45, power: 2.2, flat },
  });

  // ---- 3. A soft point light that travels down with the lantern as it sinks closer to the floor.
  const lightPos: Vec2 = [0, rest[1]];
  fx.light({
    name: 'glow',
    at: lower * 0.35,
    dur: T - lower * 0.35,
    pos: lightPos,
    color: 'primary',
    intensity: u => {
      const s = Math.sin(Math.PI * clamp01(u));
      return 0.95 * s ** 0.55 * (0.72 + 0.28 * flick(u, 2.2));
    },
    radius: 1.55 * haloR,
  });

  // ---- 4. The twisted rope paying out from the hook to the lantern's bail.
  const scroll = (t: number): number => 2.4 * payOut(t) + twistPhase;
  const strand = (t: number, s: number, off: number): Vec2 => {
    const th = swing(t);
    const R = ropeLen(t);
    const dx = Math.sin(th);
    const dy = -Math.cos(th);
    const nx = Math.cos(th);
    const ny = Math.sin(th);
    const bow = ropeW * 0.3 * Math.sin(TAU * (s * twists - scroll(t)) + off);
    return [dx * R * s + nx * bow, ANCHOR_Y + dy * R * s + ny * bow];
  };
  const segs = Math.min(120, Math.max(20, twists * 8));
  fx.ribbon({
    name: 'rope',
    dur: T,
    path: (s, u) => {
      const b = bailAt(u * T);
      return [b[0] * s, ANCHOR_Y + (b[1] - ANCHOR_Y) * s];
    },
    width: u => ropeW * show(u),
    alpha: ropeFade,
    taper: () => 1,
    color: 'secondary',
    glow: 0.12,
    segments: 18,
  });
  fx.ribbon({
    name: 'rope',
    dur: T,
    path: (s, u) => strand(u * T, s, 0),
    width: u => ropeW * 0.46 * show(u),
    alpha: ropeFade,
    taper: () => 1,
    color: 'accent',
    glow: 0.22,
    segments: segs,
  });
  fx.ribbon({
    name: 'rope',
    dur: T,
    path: (s, u) => strand(u * T, s, Math.PI),
    width: u => ropeW * 0.46 * show(u),
    alpha: ropeFade,
    taper: () => 1,
    color: 'accent',
    glow: 0.22,
    segments: segs,
  });
  const anchorPos: Vec2 = [0, ANCHOR_Y];
  fx.shape(ring, {
    name: 'rope',
    dur: T,
    pos: anchorPos,
    size: u => 0.22 * Math.sqrt(k) * show(u),
    color: 'secondary',
    color2: 'accent',
    glow: 0.12,
    p: { radius: 0.5, width: 0.24, bloom: 0.35 },
  });

  // ---- 5. The paper lantern itself, hanging from the bail and tilting with the swing.
  fx.shape(hangingLantern, {
    name: 'lantern',
    dur: T,
    pos: u => centreAt(u * T),
    rot: u => swing(u * T),
    size: u => lSize * show(u),
    color: 'primary',
    color2: 'secondary',
    color3: 'core',
    glow: 0.2,
    p: {
      swell: u => 0.42 + 0.78 * flick(u, 2.4),
      solid: flat,
    },
  });

  // ---- 6. The candle flame inside the heart, upright in 3D with the matter flame shape as its fallback.
  const flamePos = (u: number): Vec2 => {
    const c = centreAt(u * T);
    return [c[0], c[1] - 0.06 * lSize];
  };
  fx.volume({
    name: 'flame',
    material: 'fire',
    fallback: flame,
    dur: T,
    pos: flamePos,
    size: [u => 0.3 * lSize * show(u), u => 0.46 * lSize * show(u)],
    color: 'core',
    color2: 'accent',
    color3: 'primary',
    glow: 0.8,
    p: {
      width: u => 0.42 + 0.1 * flicker * wave(u),
      sway: 0.22 + 0.85 * flicker,
      speed: 0.55 + 0.85 * flicker,
    },
  });

  // ---- 7. Warm embers drifting up off the lantern in 3D, shed along the descent and the hang.
  const moteCol: readonly Role[] = ['core', 'primary', 'accent'];
  const moteSize: readonly [number, number] = [0.05 * k, 0.11 * k];
  const sphereR = 0.3 + 0.42 * lSize;
  const emitDur = Math.max(0.3, 2.2 - lower);
  fx.field({
    name: 'motes',
    sprite: 'mote',
    at: lower,
    dur: emitDur,
    loop: false,
    rate: motes * n,
    life: [0.55, 0.9],
    from3d: { shape: 'sphere', at: [rest[0], rest[1] + 0.05 * lSize, 0.12], r: sphereR },
    speed: [0.3, 1.15],
    dir: Math.PI / 2,
    spread: 1.5,
    tilt: 0.55,
    gravity: -1.5,
    gravityZ: 0.35,
    drag: 0.45,
    flow: { strength: 0.22, scale: 0.55, scroll: 1.4, z: 0.18 },
    size: moteSize,
    aspect: [1.0, 1.8],
    spin: [-2.2, 2.2],
    sizeOver: keys([0, 0.55], [0.18, 1], [1, 0.28]),
    alphaOver: fade(0.12, 0.45),
    color: moteCol,
    glow: 0.85,
  });
  for (const frac of [0.32, 0.58, 0.82]) {
    const t0 = lower * frac;
    const c = centreAt(t0);
    fx.field({
      name: 'motes',
      sprite: 'mote',
      at: t0,
      dur: 0.9,
      loop: false,
      count: Math.round(motes * n * 0.32),
      life: [0.5, 0.85],
      from3d: { shape: 'sphere', at: [c[0], c[1] + 0.05 * lSize, 0.12], r: sphereR * 0.8 },
      speed: [0.2, 0.9],
      dir: Math.PI / 2,
      spread: 1.6,
      tilt: 0.55,
      gravity: -1.3,
      gravityZ: 0.3,
      drag: 0.6,
      flow: { strength: 0.2, scale: 0.5, scroll: 1.3, z: 0.15 },
      size: moteSize,
      aspect: [1.0, 1.7],
      spin: [-2, 2],
      sizeOver: keys([0, 0.5], [0.18, 1], [1, 0.25]),
      alphaOver: fade(0.12, 0.45),
      color: moteCol,
      glow: 0.7,
    });
  }

  fx.sound('wind', { at: 0.02, volume: 0.24, pitch: 0.78 });
  fx.sound('click', { at: lower, volume: 0.26, pitch: 0.86 });
  fx.sound('shimmer', { at: lower + 0.05, volume: 0.14, pitch: 1.12 });
  fx.sound('pop', { at: T - 0.42, volume: 0.18, pitch: 1.18 });
}

export default defineEffect({
  id: 'ambient.hanging-lantern-lowering',
  title: 'Hanging lantern lowering on a rope',
  category: 'ambient',
  use: 'Place at a ceiling hook or winch when a rope pays out to lower a glowing lantern into the scene.',
  find: {
    en: [
      'hanging lantern lowering on rope',
      'lantern lowered on a paying-out rope',
      'rope paying out lowering a lantern',
      'descending lantern on a hanging cord',
      'winch lowering a glowing lantern',
    ],
    zh: [
      '挂在绳上缓缓下降的灯笼',
      '绳索放线降下灯笼',
      '吊绳降下灯笼',
      '灯笼沿绳下落',
      '绞盘放下吊灯',
    ],
  },
  events: ['spawn'],
  timing: 'once',
  duration: 3.2,
  center: [0, 1.65],
  extent: 2.2,
  extentMax: 2.5,
  kind: 'cord',
  objects: ['rope', 'lantern'],
  params: {
    drop: { default: 1.25, min: 0.7, max: 1.75, about: 'How far the rope pays out to lower the lantern, in units.' },
    lowerTime: { default: 1.5, min: 0.9, max: 1.9, about: 'Seconds the rope takes to pay out and lower the lantern.' },
    sway: { default: 0.18, min: 0, max: 0.26, about: 'Pendulum swing of the lantern in radians; 0 for a straight vertical hang.' },
    lanternSize: { default: 0.62, min: 0.44, max: 0.72, about: 'Half-height of the paper lantern body, in units.' },
    ropeThickness: { default: 0.125, min: 0.075, max: 0.17, about: 'Width of the braided rope paying the lantern out.' },
    twist: { default: 7, min: 3, max: 12, about: 'Number of braid twists along the paying-out rope.' },
    glowSize: { default: 1.2, min: 0.75, max: 1.5, about: 'Reach of the lantern halo and its pool of light on the floor.' },
    flicker: { default: 0.22, min: 0, max: 0.5, about: 'Depth of candle flicker on the flame and halo; 0 for a steady glow.' },
    motes: { default: 16, min: 0, max: 36, about: 'Embers drifting up off the lantern per second; 0 for none.' },
  },
  variants: {
    festival: {
      about: 'A large warm festival paper lantern drifting down slowly with a broad halo and a thick stream of embers.',
      colors: ['#ffb347', '#8a3d1a', '#ffe28a', '#fff6d6'],
      speed: 1.05,
      params: { lanternSize: 0.72, glowSize: 1.45, sway: 0.21, motes: 28 },
    },
    quickDrop: {
      about: 'A fast heavy drop: the rope pays out quickly, the lantern swings wide and lands early.',
      colors: ['#ffcf5a', '#c25a1c', '#ffe9a8', '#fffbe8'],
      speed: 1.1,
      params: { lowerTime: 0.9, drop: 1.72, sway: 0.26, twist: 11, motes: 8 },
    },
    coolVigil: {
      about: 'A small cold-blue lantern lowered a short way that hangs almost still with a faint steady glow.',
      colors: ['#9fe6ff', '#31559c', '#e6fbff', '#ffffff'],
      speed: 0.85,
      params: { glowSize: 0.8, lanternSize: 0.44, drop: 0.85, sway: 0.04, flicker: 0.06, motes: 4 },
    },
    emberBeacon: {
      about: 'A tall bright beacon lantern on a thick braided rope with deep flicker and a plume of rising embers.',
      colors: ['#ff8a2c', '#7e2410', '#ffd166', '#fff4c8'],
      scale: 1.15,
      params: { drop: 1.7, lanternSize: 0.68, glowSize: 1.5, ropeThickness: 0.165, twist: 10, motes: 34, flicker: 0.38 },
    },
  },
  build(fx) {
    draw(fx, false);
  },
  reduced(fx) {
    draw(fx, true);
  },
});
