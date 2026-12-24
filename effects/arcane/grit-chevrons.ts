import { clamp01, defineEffect, ease, keys, TAU } from '../../core/index.ts';
import type { Fx, Vec2, Vec3 } from '../../core/index.ts';
import { ring } from '../../shapes/basic.ts';

type Param = 'radius' | 'count' | 'spin' | 'tighten' | 'gritSize' | 'chevronSize' | 'chevronGap' | 'snapAt' | 'sparks';

// Chevron cut from the [right, up] plane, pointing along +x: outer tip, then the inner notch.
const CHEVRON: readonly Vec2[] = [
  [-0.9, 0.95], [0.82, 0], [-0.9, -0.95], [-0.9, -0.58], [0.34, 0], [-0.9, 0.58],
];
const CHEVRON_SOLID = { kind: 'extrude' as const, outline: CHEVRON, depth: 0.4, bevel: 0.04 };

function buildGritChevrons(fx: Fx<Param>, calm: boolean): void {
  const { radius, count, spin, tighten, gritSize, chevronSize, chevronGap, snapAt, sparks } = fx.p;
  const D = fx.duration;
  const k = Math.sqrt(fx.intensity);
  const spinRate = spin * (calm ? 0.3 : 1);
  const lift = calm ? 0.78 : 1;
  const phase = fx.rand.range(0, TAU);
  const snapTime = Math.min(snapAt, D - 0.5);
  const meshFade = keys([0, 1], [0.62, 1], [0.88, 0]);
  const lightPulse = keys([0, 0], [0.14, 1.4], [0.55, 0.9], [1, 0]);

  // Grit swirl: grains orbit over the floor and pull in to the centre, rising into a funnel that feeds the chevrons.
  fx.sprites({
    name: 'grit',
    space: 'ground',
    sprite: 'mote',
    count: Math.round(count * fx.intensity),
    life: [0.54, 0.8],
    emit: Math.max(0.08, snapTime * 0.7),
    from: { shape: 'ring', r: radius },
    speed: [0.02, 0.22],
    drag: 0.6,
    orbit: [spinRate * 0.78, spinRate * 1.22],
    pull: { to: [0, 0], over: (u) => Math.pow(clamp01(u / tighten), 1.35) },
    depthOffset: (p) => {
      const t = Math.pow(clamp01(p.u / tighten), 1.15);
      return (0.03 + (0.44 + 0.26 * p.r[3]) * t) * lift;
    },
    size: [gritSize * 0.55, gritSize * 1.1],
    aspect: [0.8, 1.35],
    wobble: { amp: 0.03, freq: 5 },
    sizeOver: (u) => 1 - 0.45 * clamp01((u - 0.68) / 0.32),
    alphaOver: (u) => Math.min(1, u * 10) * (1 - ease.inCubic(clamp01((u - 0.56) / 0.44))),
    color: ['secondary', 'primary', 'accent', 'core', 'accent'],
    glow: 0.55,
  });

  // Floor contact: a spiral trail and a contracting ring show where the swirl bites into the ground.
  const turns = 2.15;
  const spiralPath = (s: number, u: number): Vec3 => {
    const shrink = 1 - 0.52 * ease.smooth(clamp01(u / 0.82));
    const rad = (0.06 + (1 - s) * radius * shrink) * k;
    const ang = phase + s * turns * TAU + u * TAU * 1.15 * (calm ? 0.3 : 1);
    return [Math.cos(ang) * rad, Math.sin(ang) * rad, 0.012];
  };
  fx.ribbon({
    name: 'swirlMarks',
    space: 'ground',
    dur: Math.min(0.95, D * 0.58),
    segments: 52,
    glow: 0.65,
    path: spiralPath,
    head: (u) => ease.outCubic(clamp01(u / 0.3)),
    tail: (u) => ease.inOut(clamp01((u - 0.24) / 0.68)),
    width: (u) => 0.11 * k * (1 - 0.5 * clamp01((u - 0.35) / 0.65)),
    taper: (s) => 0.2 + 0.8 * Math.pow(s, 0.6),
    color: ['core', 'accent', 'primary', 'secondary'],
    alpha: (u) => 1 - ease.inCubic(clamp01((u - 0.5) / 0.5)),
  });
  fx.shape(ring, {
    name: 'swirlMarks',
    space: 'ground',
    dur: Math.min(0.98, D * 0.6),
    size: (u) => radius * 1.1 * k * (0.92 + 0.14 * u),
    color: 'primary',
    color2: 'accent',
    alpha: (u) => 1 - ease.inCubic(clamp01((u - 0.4) / 0.6)),
    glow: 0.75,
    p: {
      radius: (u) => 0.68 - 0.56 * ease.inCubic(u),
      width: (u) => 0.13 * Math.min(1, u / 0.12) * (1 - 0.72 * ease.inCubic(u)),
      bloom: 0.5,
    },
  });

  // Glowing chevrons: three solid extruded chevrons standing in space at different depths, igniting in turn.
  const stagger = 0.115;
  for (let i = 0; i < 3; i += 1) {
    const start = snapTime + stagger * i;
    fx.mesh({
      name: 'chevrons',
      space: 'view',
      geometry: CHEVRON_SOLID,
      pos: [0.1 + chevronGap * i, 0.34 + 0.055 * i, 0.36 - 0.32 * i],
      at: start,
      size: (u) => chevronSize * k * (u < 0.22 ? ease.outBack(clamp01(u / 0.22)) : 1 - ease.inCubic(clamp01((u - 0.5) / 0.36))),
      color: 'secondary',
      color2: 'primary',
      color3: 'core',
      rim: 0.65,
      emissive: 0.45,
      alpha: (u) => (fx.look.solid > 0 ? 1 : meshFade(u)),
      fallback: 'none',
    });
  }
  fx.light({
    name: 'chevrons',
    at: snapTime,
    color: 'accent',
    pos: [0.42, 0.55, 0.05],
    radius: 2.3 * k,
    intensity: lightPulse,
  });

  // Hot sparks flung off the funnel top as the chevrons snap on.
  fx.sprites({
    name: 'sparks',
    sprite: 'spark',
    at: snapTime + 0.03,
    count: Math.round(sparks * fx.intensity),
    life: [0.28, 0.54],
    from: { shape: 'disc', r: 0.12, at: [0.08, 0.36] },
    flight: { from3d: { shape: 'sphere', at: [0.08, 0.42, 0.02], r: 0.2 }, tilt: 0.34, dragZ: 1.5, flowZ: 0.2 },
    speed: [0.9, 2.9],
    gravity: 3.4,
    drag: 1.6,
    size: [0.04, 0.07],
    aspect: [2.2, 3.8],
    sizeOver: (u) => (0.4 + 0.6 * Math.min(1, u * 6)) * (1 - 0.7 * clamp01((u - 0.35) / 0.65)),
    alphaOver: (u) => Math.min(1, u * 12) * (1 - ease.inCubic(u)),
    color: ['core', 'accent', 'primary', 'secondary'],
    glow: 0.9,
  });

  fx.feel({ at: snapTime, shake: calm ? 0.04 : 0.14, zoom: 0.02 });
  fx.sound('whoosh', { volume: calm ? 0.35 : 0.55, pitch: 0.92 });
  fx.sound('sweep', { at: 0.12, volume: calm ? 0.2 : 0.32, pitch: 1.12 });
  fx.sound('chime', { at: snapTime, volume: 0.7, pitch: 1.08 });
  fx.sound('sparkle', { at: snapTime + 0.14, volume: calm ? 0.3 : 0.45, pitch: 1.2 });
}

export default defineEffect({
  id: 'arcane.grit-chevrons',
  title: 'Grit swirling into glowing chevrons',
  category: 'arcane',
  use: 'Place on the floor at the centre of a spell cast or rune trigger as loose grit spirals up and snaps into three glowing chevrons that march to the right.',
  find: {
    en: ['grit swirls into glowing chevrons', 'grit swirl becoming glowing chevrons', 'sand spiral into chevron arrows', 'glowing chevron glyph from dust', 'swirling grains into glowing chevrons'],
    zh: ['沙砾旋成发光箭头', '尘土漩涡凝成发光 V 形', '沙砾卷成发光 V 形箭头', '发光箭纹从沙砾漩涡中浮现'],
  },
  events: ['spell.cast', 'spawn'],
  timing: 'once',
  duration: 1.6,
  center: [0.22, 0.16],
  extent: 1.5,
  extentMax: 2,
  kind: 'vortex',
  objects: [],
  params: {
    radius: { default: 1.12, min: 0.82, max: 1.5, about: 'Radius of the grit swirl on the floor.' },
    count: { default: 300, min: 150, max: 520, about: 'Number of grit grains in the swirl.' },
    spin: { default: 6.8, min: 4.2, max: 9.6, about: 'Spin speed of the grit swirl in radians per second.' },
    tighten: { default: 0.72, min: 0.45, max: 0.94, about: 'Share of a grain life spent spiralling in to the centre.' },
    gritSize: { default: 0.055, min: 0.038, max: 0.08, about: 'Half-width of a grit grain in units.' },
    chevronSize: { default: 0.46, min: 0.36, max: 0.68, about: 'Size of each glowing chevron.' },
    chevronGap: { default: 0.55, min: 0.42, max: 0.74, about: 'Distance between the three chevrons.' },
    snapAt: { default: 0.56, min: 0.42, max: 0.74, about: 'Seconds before the first chevron ignites and the sparks fly.' },
    sparks: { default: 32, min: 12, max: 56, about: 'Number of sparks flung off when the chevrons snap on.' },
  },
  variants: {
    emberstorm: {
      about: 'A hot, fast, wide whirl of coals that snaps into large ember-coloured chevrons.',
      colors: ['#ff7a1a', '#7a2a00', '#ffd27a', '#fff1c9'],
      params: { count: 480, spin: 9.2, radius: 1.32, gritSize: 0.066, tighten: 0.66, chevronSize: 0.56, chevronGap: 0.58, snapAt: 0.52, sparks: 46 },
    },
    quietScript: {
      about: 'A small slow drift of fine grit that settles into a neat compact trio of chevrons.',
      colors: ['#7fd8ff', '#1b4f8c', '#c7f4ff', '#f4fdff'],
      params: { count: 170, spin: 4.6, radius: 0.92, gritSize: 0.042, tighten: 0.84, chevronSize: 0.4, chevronGap: 0.44, snapAt: 0.66, sparks: 14 },
    },
    tripleSurge: {
      about: 'A dense fast swirl whose three chevrons blaze wide and bright in quick succession.',
      colors: ['#7cff6b', '#116b2e', '#e9ff9c', '#ffffff'],
      params: { count: 450, spin: 8.4, radius: 1.2, gritSize: 0.058, tighten: 0.5, chevronSize: 0.62, chevronGap: 0.66, snapAt: 0.46, sparks: 40 },
    },
  },
  build(fx) {
    buildGritChevrons(fx, false);
  },
  reduced(fx) {
    buildGritChevrons(fx, true);
  },
});
