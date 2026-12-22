import { clamp01, defineEffect, ease, keys, TAU } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { disc, glow, ring } from '../../shapes/basic.ts';

type Knob = 'rings' | 'maskSize' | 'ringSize' | 'rise' | 'arc' | 'wisp' | 'embers' | 'tilt' | 'puffs';

const DURATION = 3.4;
/** Height of the censer rim in effect units at scale 1. */
const CENSER_SIZE = 0.7;
const MOUTH = CENSER_SIZE;
/** Flat hosts look down 30°: a ground mesh sits at screen y = 0.5*away + 0.866*height. */
const LIFT = Math.sqrt(0.75);

/** Foot, stem, bowl and rim of a small incense censer, turned on the lathe (bottom to top, [radius, height]). */
const CENSER: readonly [number, number][] = [
  [0.42, 0], [0.44, 0.06], [0.2, 0.14], [0.24, 0.26], [0.58, 0.54], [0.64, 0.86], [0.58, 1],
];
const CENSER_SOLID = { kind: 'lathe' as const, profile: CENSER, segments: 8 };

/** A ceremonial face mask cut from a flat outline: pointed chin, rounded brow and two side-cut eye slots. */
const MASK_OUTLINE: readonly [number, number][] = [
  [0, -1], [-0.28, -0.9], [-0.58, -0.66], [-0.78, -0.28], [-0.82, 0.14],
  [-0.22, 0.14], [-0.22, 0.42], [-0.84, 0.42],
  [-0.74, 0.72], [-0.46, 0.92], [0, 1],
  [0.46, 0.92], [0.74, 0.72], [0.84, 0.42],
  [0.22, 0.42], [0.22, 0.14], [0.82, 0.14],
  [0.78, -0.28], [0.58, -0.66], [0.28, -0.9],
];
const MASK_SOLID = { kind: 'extrude' as const, outline: MASK_OUTLINE, depth: 0.16 };

interface MaskSpot {
  i: number;
  scale: number;
  x: number;
  a: number;
  rot: number;
}

function incense(fx: Fx<Knob>, calm: boolean): void {
  const { rings, maskSize, ringSize, rise, arc, wisp, embers, tilt, puffs } = fx.p as Record<Knob, number>;
  const k = Math.sqrt(fx.intensity);
  const flat = fx.look.solid > 0;
  const motion = calm ? 0.45 : 1;
  const seedPhase = fx.rand.angle();
  const n = Math.max(1, Math.min(3, Math.round(rings)));

  // Three masks stand on the floor in a shallow arc around the censer, the middle one a little deeper and taller.
  const spacing = 0.38 + (0.78 + 0.65 * arc) * maskSize;
  const masks: MaskSpot[] = [0, 1, 2].map((i) => {
    const x = (i - 1) * spacing;
    const a = i === 1 ? 0.85 : 0.32;
    const scale = (i === 1 ? 1.12 : 0.93) * maskSize * k;
    return { i, scale, x, a, rot: (i - 1) * arc * 0.45 };
  });
  // The scene dissolves into ash as the last rings disperse.
  const fadeEdges = (u: number): number => ease.inCubic(clamp01((u - 0.8) / 0.17));

  // ---- Censer: a turned bowl standing on the floor, with its soft contact shadow beneath.
  fx.shape(disc, {
    name: 'censer', space: 'ground', pos: [0, 0],
    size: (u) => k * (0.74 + 0.04 * Math.sin(Math.PI * u)),
    color: 'dark', color2: 'dark', color3: 'dark',
    alpha: keys([0, 0], [0.07, 0.46], [0.78, 0.4], [1, 0]),
    glow: 0, p: { radius: 0.88, hole: -0.1, bloom: 0.5 },
  });
  fx.mesh({
    name: 'censer', geometry: CENSER_SOLID, size: CENSER_SIZE * k, pos: [0, 0, 0], rot: 0, tilt: 0,
    erode: (u) => ease.inCubic(clamp01((u - 0.78) / 0.19)),
    color: 'secondary', color2: 'primary', color3: 'accent',
    emissive: flat ? 0.1 : 0.16, rim: 0.5, fallback: 'none',
  });

  // ---- Warm ember glow just inside the rim.
  fx.shape(glow, {
    name: 'glow', pos: [0, MOUTH * k * 0.9],
    size: (u) => k * (0.3 + 0.12 * ease.outCubic(clamp01(u / 0.2))) * (0.88 + 0.12 * Math.sin(TAU * 1.5 * u + seedPhase)),
    color: 'core', color2: 'accent', color3: 'accent',
    alpha: keys([0, 0], [0.08, 0.68], [0.55, 0.52], [0.86, 0.3], [1, 0]),
    glow: 0.6, p: { radius: 1, power: 2.2 },
  });

  // ---- Masks: real solid slabs standing on the floor, swaying a breath as the rings pass.
  for (const m of masks) {
    const sway = seedPhase + m.i * 2.1;
    fx.mesh({
      name: 'masks', geometry: MASK_SOLID, size: m.scale, pos: [m.x, m.a, m.scale],
      rot: (u) => m.rot + 0.03 * motion * Math.sin(TAU * 0.42 * u + sway),
      tilt: (u) => 0.03 * motion * Math.sin(TAU * 0.55 * u + sway + 1.1),
      erode: fadeEdges,
      color: 'accent', color2: 'primary', color3: 'core',
      emissive: flat ? 0.14 : 0.24, rim: 0.78, fallback: 'none',
    });
  }

  // ---- Smoke rings: solid torus meshes that fly from the censer mouth to each mask, wrap it, then rise and thin out.
  for (let j = 0; j < n; j++) {
    const m = masks[j]!;
    const at = 0.08 + j * 0.3;
    const dur = 2.55;
    const arrive = 0.5;
    const R0 = m.scale * 1.05 * ringSize;
    const startR = 0.14 * k;
    const startH = (MOUTH - 0.06) * k;
    const targetH = m.scale * 0.92;
    const sAt = (u: number): number => ease.outCubic(clamp01(u / arrive));
    const upAt = (u: number): number => ease.inOut(clamp01((u - 0.44) / 0.56));
    const posAt = (u: number): [number, number, number] => {
      const ss = sAt(u);
      const lift = upAt(u);
      const h = startH + (targetH - startH) * ss + rise * k * motion * lift;
      const wx = 0.06 * k * motion * Math.sin(TAU * (1.25 * u + j * 0.37) + seedPhase) * ss;
      const wa = 0.05 * k * motion * Math.cos(TAU * (1.1 * u + j * 0.29) + seedPhase) * ss;
      return [m.x * ss + wx, m.a * ss + wa, h];
    };
    const sizeAt = (u: number): number => {
      const grow = startR + (R0 - startR) * ease.outCubic(clamp01(u / arrive));
      const swell = 1 + 0.12 * ease.outCubic(clamp01((u - arrive) / (1 - arrive)));
      const collapse = 1 - ease.inCubic(clamp01((u - 0.84) / 0.16));
      return grow * swell * collapse;
    };
    const erodeAt = (u: number): number => clamp01((u - 0.58) / 0.38);
    const tiltAt = (u: number): number => tilt * motion * (0.55 * Math.sin(TAU * (1.05 * u + j * 0.31) + seedPhase) * sAt(u) + 0.3 * upAt(u));
    fx.mesh({
      name: 'rings', geometry: 'ring3', at, dur,
      pos: posAt, size: sizeAt, erode: erodeAt,
      rot: (u) => seedPhase + j * 1.7 + 0.9 * u, tilt: tiltAt, spin: 0,
      color: 'primary', color2: 'secondary', color3: 'core',
      emissive: flat ? 0.16 : 0.34, rim: 0.8,
      fallback: {
        shape: ring,
        spec: {
          name: 'rings', at, dur,
          pos: (u) => {
            const [x, a, h] = posAt(u);
            return [x, LIFT * h + 0.5 * a];
          },
          size: (u) => sizeAt(u) / 0.82,
          color: 'primary', color2: 'secondary', color3: 'core',
          alpha: keys([0, 0], [0.06, 1], [0.84, 1], [1, 0]),
          glow: flat ? 0 : 0.55,
          p: { radius: 0.82, width: 0.17, bloom: 1 },
        },
      },
    });
    fx.sound('whoosh', { at: at + arrive * dur, volume: 0.22, pitch: 0.72 + j * 0.06 });
  }

  // ---- Incense smoke: soft puffs born in the bowl, rising and curling between the masks in space.
  fx.field({
    name: 'smoke', sprite: 'puff', at: 0.02, emit: 1.45,
    count: Math.max(4, Math.round(puffs * fx.intensity)), life: [0.95, 1.75],
    from: { shape: 'disc', at: [0, LIFT * MOUTH * k * 0.96], r: 0.12 * k },
    from3d: { shape: 'sphere', at: [0, MOUTH * k * 0.96, 0], r: 0.2 * k },
    dir: Math.PI / 2, spread: 0.7, speed: [0.4 * k, 0.95 * k],
    gravity: -0.5 * motion * k, drag: 0.55, dragZ: 0.55,
    size: [0.12 * k, 0.25 * k],
    sizeOver: keys([0, 0.35], [0.2, 1], [0.65, 1.3], [1, 1.45]),
    alphaOver: keys([0, 0], [0.12, 0.8], [0.62, 0.64], [1, 0]),
    spin: [-0.6, 0.6], color: ['secondary', 'primary', 'core'], glow: flat ? 0.05 : 0.25,
  });

  // ---- Thin incense wisps: ribbons that coil up around each mask in space, then thin shut.
  for (const m of masks) {
    const wAt = 0.42 + m.i * 0.2;
    const wDur = 2.4;
    fx.ribbon({
      name: 'wisps', at: wAt, dur: wDur, segments: 18,
      color: ['core', 'primary', 'accent'],
      width: (u) => wisp * k * (0.55 + 0.45 * Math.sin(Math.PI * u)),
      head: (u) => ease.outCubic(clamp01((u - 0.04) / 0.46)),
      tail: (u) => ease.inOut(clamp01((u - 0.22) / 0.78)),
      taper: (s) => Math.pow(Math.sin(Math.PI * s), 0.6),
      alpha: 1, glow: flat ? 0.08 : 0.35,
      path: (s, u): [number, number, number] => {
        const turn = seedPhase + m.i * 2.3 + s * 1.15 * TAU + 0.35 * motion * Math.sin(TAU * (u + s * 0.6));
        const rad = m.scale * (0.74 + 0.12 * s) * (0.92 + 0.08 * Math.sin(Math.PI * u));
        const h = m.scale * (0.16 + 1.92 * s) + 0.35 * m.a;
        return [m.x + rad * Math.cos(turn), h, -m.a + rad * Math.sin(turn)];
      },
    });
  }

  // ---- Buoyant embers lifting off the incense bowl and drifting through the smoke.
  fx.field({
    name: 'embers', sprite: 'mote', at: 0.05, emit: 1.55,
    count: Math.max(3, Math.round(embers * fx.intensity)), life: [0.9, 1.6],
    from: { shape: 'disc', at: [0, LIFT * MOUTH * k * 0.97], r: 0.13 * k },
    from3d: { shape: 'sphere', at: [0, MOUTH * k * 0.97, 0], r: 0.15 * k },
    dir: Math.PI / 2, spread: 0.55, speed: [0.08 * k, 0.36 * k],
    gravity: -0.5 * motion, drag: 0.85, dragZ: 0.85,
    size: [0.03 * k, 0.068 * k],
    sizeOver: keys([0, 0.5], [0.14, 1], [0.7, 0.82], [1, 0]),
    alphaOver: keys([0, 0], [0.12, 1], [0.68, 0.85], [1, 0]),
    spin: [-2, 2], color: ['core', 'accent', 'primary'], glow: flat ? 0.35 : 0.9,
  });

  fx.sound('hiss', { at: 0.02, volume: 0.26 });
  fx.sound('chime', { at: 1.35, volume: 0.13, pitch: 0.85 });
}

export default defineEffect({
  id: 'smoke.incense-mask-rings',
  title: 'Incense rings around masks',
  category: 'smoke',
  use: 'Play on an altar or shrine floor to send incense smoke rings drifting up and wrapping around a trio of standing masks.',
  find: {
    en: ['incense smoke rings around masks', 'incense rings circling masks', 'rising smoke rings round carved masks', 'ceremonial censer rings', 'vortex smoke hoops around faces'],
    zh: ['香炉烟圈环绕面具', '线香烟雾圈', '面具周围升腾的烟环', '祭祀香炉烟圈'],
  },
  events: ['spawn', 'spell.cast'],
  timing: 'once',
  duration: DURATION,
  center: [0, 1.0],
  extent: 1.85,
  extentMax: 2.45,
  kind: 'rings',
  objects: ['censer', 'masks'],
  params: {
    rings: { default: 3, min: 1, max: 3, about: 'How many smoke rings leave the censer, one for each mask.' },
    maskSize: { default: 0.62, min: 0.46, max: 0.76, about: 'Height of the standing masks in effect units.' },
    ringSize: { default: 1, min: 0.75, max: 1.15, about: 'Girth of each smoke ring around its mask.' },
    rise: { default: 0.8, min: 0.35, max: 1.35, about: 'How far a ring climbs above its mask after wrapping it.' },
    arc: { default: 0.62, min: 0.45, max: 0.85, about: 'How wide the arc of masks spreads around the censer.' },
    wisp: { default: 0.2, min: 0.1, max: 0.26, about: 'Thickness of the smoke ribbons coiling around the masks.' },
    embers: { default: 16, min: 6, max: 30, about: 'Glowing embers rising from the bowl.' },
    tilt: { default: 0.18, min: 0, max: 0.44, about: 'Tilt and wobble of the rings as they float up; 0 keeps them level.' },
    puffs: { default: 12, min: 6, max: 24, about: 'Soft incense smoke puffs billowing up from the bowl.' },
  },
  variants: {
    temple: {
      about: 'Large golden rings that climb high and slowly around broad masks in a temple offering.',
      colors: ['#f5c76e', '#7c4a24', '#fff1c8'],
      speed: 0.82,
      params: { maskSize: 0.72, ringSize: 1.1, rise: 1.1, arc: 0.52, wisp: 0.24, embers: 26, tilt: 0.12, puffs: 22 },
    },
    whisper: {
      about: 'Two pale compact rings and thin wisps for a quiet shrine corner.',
      colors: ['#b6d6ff', '#5a6fa8', '#eef7ff'],
      speed: 1.18,
      params: { rings: 2, maskSize: 0.52, ringSize: 0.86, rise: 0.42, arc: 0.8, wisp: 0.12, embers: 8, tilt: 0.32, puffs: 8 },
    },
    duskRite: {
      about: 'Tall violet rings rising far above slender masks at a dusk ritual.',
      colors: ['#c79bff', '#3b2a6b', '#ffe3ff'],
      params: { maskSize: 0.7, ringSize: 1.14, rise: 1.32, arc: 0.46, wisp: 0.25, embers: 22, tilt: 0.26, puffs: 18 },
    },
  },
  build(fx) { incense(fx, false); },
  reduced(fx) { incense(fx, true); },
});
