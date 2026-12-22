import { clamp01, defineEffect, ease, fade, keys, TAU } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { featherGlint, liftingFeather } from '../../shapes/lifting-feather.ts';

type Params = 'rise' | 'length' | 'breadth' | 'sway' | 'waver' | 'trailLength' | 'trailWidth' | 'motes';

const BEND = 0.2;
const BARBS = 12;
/** The feather shape draws inside this share of its quad, leaving room for the soft halo around the body. */
const INSET = 1.28;

function make(fx: Fx<Params>, calm: boolean): void {
  const { rise, length, breadth, sway, waver, trailLength, trailWidth, motes } = fx.p as Record<Params, number>;
  const k = Math.sqrt(fx.intensity);
  const soft = fx.look.edge > 0.2;
  const D = fx.duration;
  // Seeded stance and timing: each play leans, drifts and rocks the feather a little differently.
  const lean = fx.rand.range(-0.16, 0.16);
  const phase = fx.rand.range(-0.11, 0.11);
  const rock = fx.rand.range(0, Math.PI * 2);
  const twinkle = fx.rand.range(0, Math.PI * 2);
  const swayK = calm ? 0.22 : 1;
  const rockK = calm ? 0.04 : 0.17;

  const lift = (u: number): number => { const s = clamp01(u); return s * s * (3 - 2 * s); };
  const drift = (u: number): number => sway * swayK * Math.sin(Math.PI * waver * u + phase);
  // The whole effect travels up the lift path; the feather rides at its origin and the trail follows behind.
  fx.motion((age) => {
    const u = clamp01(age / D);
    return [drift(u), rise * lift(u)];
  });

  const grow = (u: number): number => ease.outCubic(clamp01(u / 0.14));
  const settle = (u: number): number => 1 - ease.inCubic(clamp01((u - 0.80) / 0.16));
  const env = (u: number): number => grow(u) * settle(u);
  const alphaEnv = fade(0.1, 0.16);
  const trailEnv = (u: number): number => ease.outCubic(clamp01(u / 12e-2)) * (1 - ease.inCubic(clamp01((u - 0.80) / 0.16)));
  const trailAlpha = (u: number): number => clamp01(u / 0.1) * (1 - ease.inCubic(clamp01((u - 0.78) / 0.16)));

  const tilt = (u: number): number => lean
    + rockK * Math.sin(Math.PI * waver * u + phase + 0.7)
    + 0.05 * Math.sin(TAU * 1.5 * u + rock);

  const base = length * k;
  const halfH = base * INSET;
  const halfW = halfH * 0.8;

  // The feather itself: the one prop the effect happens to. Its quill base sits on the effect origin so the
  // light thread trails cleanly from beneath it.
  const featherPos = (u: number): [number, number] => {
    const a = tilt(u);
    const by = base * 0.97 * env(u);
    return [-Math.sin(a) * by, Math.cos(a) * by];
  };
  // Crossed upright plume planes give the feather real 3D body around its quill while staying locked to the trail.
  for (const [facing, gMult, rimRole] of [[[1, 0, 0], 0.48, 'accent'], ['upright', 1, 'secondary']] as const) {
    fx.shape(liftingFeather, {
      name: 'feather',
      facing: facing as 'upright' | [number, number, number],
      pos: featherPos,
      size: [(u) => halfW * env(u), (u) => halfH * env(u)],
      rot: tilt,
      color: 'core',
      color2: 'primary',
      color3: rimRole,
      alpha: alphaEnv,
      glow: 0.72 * gMult,
      p: { bend: BEND, breadth, barbs: BARBS },
    });
  }

  // A thin light thread drawn behind the feather along its lift, plus a soft 3D helical ribbon wrapping it in depth.
  if (soft) {
    fx.trail({
      name: 'trail',
      length: trailLength * 1.08,
      width: (u) => trailWidth * 2.5 * trailEnv(u),
      color: ['secondary', 'secondary', 'primary', 'primary', 'accent'],
      alpha: (u) => 0.38 * trailAlpha(u),
      glow: 1,
      segments: 40,
    });
  }
  fx.trail({
    name: 'trail',
    length: trailLength,
    width: (u) => trailWidth * trailEnv(u),
    color: ['secondary', 'primary', 'accent', 'accent', 'accent', 'core'],
    alpha: trailAlpha,
    glow: 0.9,
    segments: 40,
  });
  const spanU = trailLength / D;
  fx.ribbon({
    name: 'trail',
    dur: D,
    segments: 24,
    path: (s, u) => {
      const back = clamp01(u - (1 - s) * spanU);
      const twist = (1 - s) * TAU * 1.1 + u * 2.2 + phase;
      const rad = 0.25 * sway * swayK * (1 - s) * (0.4 + 0.6 * s);
      return [
        drift(back) - drift(u) + Math.cos(twist) * rad * 0.5,
        rise * (lift(back) - lift(u)),
        Math.sin(twist) * rad * 1.6,
      ];
    },
    width: (u) => trailWidth * 0.72 * trailEnv(u),
    taper: (s) => Math.sin(Math.PI * clamp01(s)) ** 0.35 * s,
    color: ['accent', 'accent', 'accent'],
    alpha: (u) => (soft ? 0.75 : 1) * trailAlpha(u),
    glow: soft ? 0.85 : 0,
  });

  // Glowing down motes peel off the feather as it rises and hang in the air behind it.
  const liftTime = D * 0.68;
  const moteLife = Math.max(0.25, Math.min(0.55, D - liftTime - 0.16));
  fx.sprites({
    name: 'motes',
    sprite: 'mote',
    count: motes * fx.intensity,
    emit: liftTime,
    life: [moteLife * 0.5, moteLife],
    from: { shape: 'disc', r: 0.12 * k },
    flight: { from3d: { shape: 'sphere', at: [0, 0, 0], r: 0.28 * k }, tilt: 0.35, dragZ: 1.6, flowZ: 0.16 },
    speed: [0.08, 0.45],
    gravity: -0.55,
    drag: 2.4,
    size: [0.04, 0.085],
    sizeOver: keys([0, 0.1], [0.16, 1], [0.55, 0.75], [1, 0]),
    alphaOver: keys([0, 0], [0.1, 1], [0.55, 0.8], [1, 0]),
    color: ['core', 'accent', 'accent'],
    glow: 0.9,
    world: true,
  });

  // A twinkle rides the feather tip along the same path as the shape.
  const tipX = BEND * (0.75 - 1.35 * 0.81);
  const tipOf = (u: number): [number, number] => {
    const a = tilt(u);
    const c = Math.cos(a);
    const s = Math.sin(a);
    const e = env(u);
    const lx = base * 0.8 * tipX * e;
    const ly = base * 1.92 * e;
    return [lx * c - ly * s, lx * s + ly * c];
  };
  fx.shape(featherGlint, {
    name: 'glint',
    facing: 'camera',
    pos: (u) => {
      const [tx, ty] = tipOf(u);
      return [tx, ty, 0.08 * base * env(u)];
    },
    size: (u) => base * 0.26 * env(u) * (0.72 + 0.28 * Math.sin(TAU * 2.4 * u + twinkle)),
    rot: (u) => lean + 0.5 * u + 0.2 * Math.sin(TAU * u + twinkle),
    color: 'core',
    color2: 'accent',
    color3: 'secondary',
    alpha: alphaEnv,
    glow: 0.9,
    p: { waist: 0.22, haze: calm ? 0.35 : 0.55 },
  });

  fx.sound('rise', { volume: 0.4, pitch: 1.15 });
  fx.sound('sparkle', { at: D * 0.42, volume: 0.24, pitch: 1.3 });
}

export default defineEffect({
  id: 'light.lifting-feather',
  title: 'Lifting feather',
  category: 'light',
  use: 'Play where a single glowing feather should lift away and leave a fine thread of light, such as a feather-light buff or a floating pickup.',
  find: {
    en: ['lifting feather', 'feather with light trail', 'rising glowing quill', 'floating feather light thread', 'feather lifting in light', 'gentle rising feather trail'],
    zh: ['升起的羽毛', '羽毛拖着细光', '发光羽毛上浮', '轻羽光丝', '羽毛光迹'],
  },
  events: ['pickup.item'],
  timing: 'once',
  duration: 2.2,
  extent: 1.85,
  extentMax: 2.9,
  center: [0, 1.5],
  kind: 'trail',
  objects: ['feather'],
  params: {
    rise: { default: 1.6, min: 1, max: 2.4, about: 'Height the feather lifts above where it starts, in units.' },
    length: { default: 0.82, min: 0.55, max: 0.95, about: 'Half-length of the feather in units.' },
    breadth: { default: 0.6, min: 0.36, max: 0.8, about: 'Spread of the feather vanes from the quill.' },
    sway: { default: 0.46, min: 0.12, max: 0.78, about: 'How far the feather drifts side to side as it lifts, in units.' },
    waver: { default: 1.15, min: 0.6, max: 2, about: 'Number of lazy side sways along the lift.' },
    trailLength: { default: 0.78, min: 0.3, max: 1, about: 'Seconds of flight the light trail keeps behind the feather.' },
    trailWidth: { default: 0.15, min: 0.06, max: 0.24, about: 'Width of the thin light thread at its brightest, in units.' },
    motes: { default: 30, min: 6, max: 54, about: 'Number of glowing down motes shed along the lift.' },
  },
  variants: {
    phoenix: {
      about: 'A warm ember-gold feather rises faster with a long fiery light thread and a busy shower of sparks.',
      colors: ['#ff8a2b', '#c02a2f', '#ffe38a', '#fff8dc'],
      speed: 1.25,
      params: { rise: 2.1, length: 0.86, trailLength: 0.9, trailWidth: 0.22, sway: 0.5, motes: 50 },
    },
    moonQuill: {
      about: 'A slender silver-blue quill drifts up slowly, leaving one long cool filament and almost no motes.',
      colors: ['#8fc4ff', '#3f5fa8', '#e8f6ff', '#ffffff'],
      speed: 0.8,
      params: { rise: 1.95, length: 0.88, sway: 0.6, waver: 0.8, trailLength: 1, trailWidth: 0.07, motes: 9 },
    },
    swiftDart: {
      about: 'A small bright feather darts upward in a quick short arc with a short trail and few sparks.',
      colors: ['#00d9a0', '#064e40', '#c9fff2', '#ffffff'],
      speed: 1.5,
      params: { rise: 2, length: 0.68, breadth: 0.48, sway: 0.28, waver: 1.6, trailLength: 0.34, trailWidth: 0.17, motes: 12 },
    },
    rosePetal: {
      about: 'A broad rose-pink plume floats up in slow wide sways with plenty of drifting motes.',
      colors: ['#ff9ecb', '#a62e6b', '#ffe9f4', '#fffaff'],
      speed: 0.9,
      params: { rise: 1.5, length: 0.94, breadth: 0.78, sway: 0.78, waver: 1.85, trailLength: 0.8, trailWidth: 0.11, motes: 52 },
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
