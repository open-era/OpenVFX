import { clamp01, defineEffect, ease, fade, keys, materialPaint, materialShape } from '../../core/index.ts';
import type { Fx, Particle, Role } from '../../core/index.ts';
import { billow } from '../../shapes/matter.ts';
import { grassBurnBed, grassFlame } from '../../shapes/embers-ignite-grass.ts';

type Params = 'embers' | 'emberSize' | 'wind' | 'fall' | 'spread' | 'blade' | 'catchTime' | 'flame' | 'sparks' | 'smoke';

const DUR = 2.8;
const UP = Math.PI / 2;

/** Smooth in and out envelope over a layer's own 0..1 life: rises over `rise`, then falls from `fallStart` to 1. */
function envelope(rise: number, fallStart: number): (u: number) => number {
  return (u) => ease.outCubic(clamp01(u / rise)) * (1 - ease.in(clamp01((u - fallStart) / (1 - fallStart))));
}

/** Shared builder for the normal and reduced-motion versions (`calm`). */
function make(fx: Fx<Params>, calm: boolean): void {
  const { embers, emberSize, wind, fall, spread, blade, catchTime, flame: flameH, sparks, smoke } = fx.p;
  const n = fx.intensity;
  const soft = fx.look.edge > 0.2;
  const isPixel = fx.look.theme.pixel > 0;
  const flat = fx.look.solid > 0;
  // Counter the flat themes' chunk boost for the small glowing marks so a gust stays a stream of sparks, not a bar.
  const markK = 1 / Math.pow(fx.look.chunk, 0.85);
  const windK = calm ? 0.58 : 1;

  // Patch geometry: a strip of dry grass lying across +x, seeded just left of centre where the gust drops its first embers.
  const reach = 1.32 * spread;
  const R = reach * 1.38;
  const seedX = -0.1 * spread;
  const t0 = 0.4;
  const frontDur = Math.max(0.45, catchTime);
  const coolStart = t0 + frontDur + 0.2;
  const coolEnd = DUR * 0.94;
  const bedDur = coolEnd;
  const grow = (u: number): number => clamp01((u * bedDur - t0) / frontDur);
  const heat = (u: number): number => {
    const age = u * bedDur;
    return age <= coolStart ? 1 : clamp01(1 - (age - coolStart) / (coolEnd - coolStart));
  };
  // Time the fire front reaches a point on the ground at `x` (matches the bed shader's front).
  const arrival = (x: number): number => t0 + frontDur * Math.min(1.05, Math.abs(x - seedX) / (0.881 * reach));

  // ---- 1. Ground burn bed: charred strip with a creeping fire front and cooling ember cracks (space: 'ground', 3D floor).
  fx.shape(grassBurnBed, {
    name: 'bed',
    dur: bedDur,
    space: 'ground',
    pos: [0, 0],
    size: R,
    material: 'fire',
    color: 'core',
    color2: 'primary',
    color3: 'secondary',
    glow: soft ? 0.5 : 0.08,
    p: {
      grow: (u: number) => grow(u),
      heat: (u: number) => heat(u),
      seedX: seedX / R,
      seedY: 0,
      halfLen: 0.62,
      halfDep: 0.21,
      motion: calm ? 0.35 : 1,
    },
  });

  // ---- 2. Dry grass standing across the patch (object part: the fuel; burns away as the front reaches each root).
  for (let row = 0; row < 2; row++) {
    const tufts = row === 0 ? 7 : 4;
    for (let t = 0; t < tufts; t++) {
      const frac = tufts > 1 ? (t / (tufts - 1)) * 2 - 1 : 0;
      const x = (row === 0 ? reach * 0.8 : reach * 0.62) * frac + fx.rand.range(-0.09, 0.09);
      const rootY = row === 0 ? fx.rand.range(-0.02, 0.03) : fx.rand.range(0.02, 0.06);
      const blades = row === 0 ? 5 : 3;
      const hMul = row === 0 ? 1 : 0.62;
      for (let b = 0; b < blades; b++) {
        const length = blade * hMul * fx.rand.range(0.62, 1.06);
        const lean = fx.rand.range(-0.42, 0.46) + 0.1;
        const bend = fx.rand.range(-0.3, 0.42);
        const rootX = x + fx.rand.range(-0.07, 0.07);
        const breadth = (0.05 + 0.07 * length) * (isPixel ? 1.4 : 1) * (row === 0 ? 1 : 0.85);
        const tb = arrival(rootX) + fx.rand.range(-0.03, 0.05);
        const burnDur = 0.3 + 0.12 * fx.rand.next();
        const phase = fx.rand.angle();
        const col: readonly Role[] = b % 3 === 0
          ? ['secondary', 'primary', 'gold']
          : b % 3 === 1 ? ['primary', 'secondary', 'primary'] : ['primary', 'gold', 'secondary'];
        fx.ribbon({
          name: 'grass',
          dur: DUR,
          segments: 6,
          path: (s, u) => {
            const age = u * DUR;
            const gust = (calm ? 0.05 : 0.17) * Math.exp(-(((age - 0.26) / 0.2) ** 2)) * (0.7 + 0.3 * Math.sin(age * 14 + phase));
            const sway = 0.025 * Math.sin(age * 5 + phase + s * 2) * (calm ? 0.4 : 1);
            const t = s * length;
            const dx = t * (lean + s * bend * 0.55 + gust * (0.6 + s)) + sway * s * length;
            const dy = t * (1 - 0.16 * Math.abs(lean) - 0.12 * s * Math.abs(bend)) - s * s * Math.abs(gust) * length * 0.22;
            return [rootX + dx, rootY + dy];
          },
          width: (u) => breadth * (1 - 0.25 * clamp01((u * DUR - tb) / burnDur)),
          taper: (s) => 1 - 0.86 * s,
          head: (u) => 1 - ease.in(clamp01((u * DUR - tb) / burnDur)),
          color: col,
          glow: 0,
        });
      }
    }
  }

  // ---- 3. Flame tongues: short sprite licks (flight.from3d depth) in four regions that catch in turn as the front spreads.
  const edges = [-0.86, -0.44, 0, 0.42, 0.86];
  const pointTipUp = (p: Particle): void => { p.rot += Math.PI; };
  const lickCol: readonly Role[] = ['core', 'accent', 'primary', 'secondary'];
  for (let r = 0; r < 4; r++) {
    const lo = seedX + (edges[r] ?? 0) * reach;
    const hi = seedX + (edges[r + 1] ?? 0) * reach;
    const xc = (lo + hi) * 0.5;
    const regionAt = Math.max(0.05, arrival(xc) - 0.05);
    const regionEnd = Math.min(DUR * 0.86, regionAt + 0.75);
    const emit = Math.max(0.2, regionEnd - regionAt);
    fx.sprites({
      name: 'flames',
      at: regionAt,
      emit,
      count: Math.max(3, Math.round(11 * n)),
      life: [0.26, 0.48],
      from: { shape: 'line', from: [lo, 0.1], to: [hi, 0.12] },
      flight: { from3d: { shape: 'sphere', at: [xc, 0.16, 0], r: 0.32 * spread }, tilt: 0.15, dragZ: 1.2, flowZ: 0.1 },
      sprite: 'drop',
      dir: UP,
      spread: 0.34,
      speed: [0.55 * flameH, 1.25 * flameH],
      gravity: -(2.2 * flameH),
      drag: 1.6,
      size: [0.1 * flameH, 0.175 * flameH],
      aspect: [1.15 + 0.22 * flameH, 1.55 + 0.35 * flameH],
      rot: 'velocity',
      sizeOver: keys([0, 0.5], [0.2, 1.05], [0.74, 0.85], [1, 0]),
      alphaOver: fade(0.05, 0.25),
      wobble: calm ? undefined : { amp: 0.055, freq: 4.5 },
      material: 'fire',
      color: lickCol,
      glow: soft ? 0.85 : 0.16,
      each: pointTipUp,
    });
  }

  // ---- 4. Upright flames: 3D matter volumes with the matter-flame fallback, leaning downwind where the front arrives.
  const colOffsets = [-0.62, -0.26, 0.1, 0.44, 0.76];
  for (const off of colOffsets) {
    const xc = seedX + off * reach;
    const tIgn = arrival(xc) + 0.02;
    const fDur = Math.max(0.35, Math.min(DUR * 0.93 - tIgn, 0.95 + 0.45 * fx.rand.next()));
    if (fDur >= 0.2) {
      const env = envelope(0.14, 0.55);
      const fr = Math.abs(off);
      const hh0 = flameH * (0.5 + 0.19 * blade + 0.19 * (1 - fr * 0.7) + 0.09 * fx.rand.next());
      const hw0 = hh0 * (0.85 + 0.12 * fx.rand.next());
      const ph = fx.rand.angle();
      fx.volume({
        name: 'flames',
        at: tIgn,
        dur: fDur,
        fallback: grassFlame,
        ...materialShape('fire'),
        pos: (u) => [xc + 0.1 * u + 0.09 * Math.sin(u * 7 + ph) * (calm ? 0.3 : 1), 0.74 * hh0 * env(u)],
        size: [(u) => hw0 * env(u), (u) => hh0 * env(u)],
        thickness: 0.8,
        density: 0.9 + 0.2 * fx.rand.next(),
        turbulence: calm ? 0.45 : 0.75,
        flow: calm ? 0.3 : 0.5 + 0.2 * fx.rand.next(),
        glow: soft ? 0.85 : 0.14,
        p: {
          sway: 0.75 + 0.3 * fx.rand.next(),
          width: (u) => 0.46 * (0.8 + 0.2 * env(u)),
          speed: 0.9 + 0.4 * fx.rand.next(),
        },
      });
    }
  }

  // ---- 5. Smoke: billowing 3D volumes with the billow fallback, rising and drifting downwind.
  const smokeCfg = [
    { at: t0 + 0.18, x0: -reach * 0.3, x1: 0.75, y0: 0.5, y1: 1.15, h0: 0.45, h1: 0.78, w0: 0.5, w1: 0.85, age0: 0.08, light: 1.75 },
    { at: t0 + 0.62, x0: reach * 0.12, x1: 0.95, y0: 0.55, y1: 1.02, h0: 0.4, h1: 0.68, w0: 0.46, w1: 0.72, age0: 0.06, light: 1.95 },
  ];
  for (const s of smokeCfg) {
    const dur = Math.max(0.6, DUR * 0.95 - s.at);
    const smokeK = 0.85 + 0.15 * smoke;
    fx.volume({
      name: 'smoke',
      at: s.at,
      dur,
      fallback: billow,
      material: 'smoke',
      color: 'secondary',
      color2: 'primary',
      color3: 'accent',
      pos: (u) => [s.x0 + (s.x1 * spread - s.x0) * u, s.y0 + (s.y1 - s.y0) * u],
      size: [(u) => (s.w0 + (s.w1 - s.w0) * u) * smokeK, (u) => (s.h0 + (s.h1 - s.h0) * u) * smokeK],
      thickness: 0.85,
      density: 1.1 * smoke,
      turbulence: calm ? 0.5 : 0.85,
      flow: calm ? 0.35 : 0.6,
      alpha: keys([0, 0], [0.12, 1], [0.62, 0.9], [1, 0]),
      p: {
        age: (u) => s.age0 + 0.86 * u,
        light: (u) => s.light * (1 - 0.35 * u),
        relief: 1,
      },
    });
  }

  // ---- 6. Windblown embers: a 3D gust blown in from upwind (from3d box), curling and dropping into the grass.
  fx.field({
    name: 'embers',
    at: 0,
    emit: calm ? 0.55 : 0.55,
    count: embers * n,
    life: [0.45, 0.9],
    from3d: { shape: 'box', w: 0.7, h: 0.9, d: 1.05, at: [-(reach + 0.22), 0.78, 0] },
    dir: 0.05,
    spread: 0.32,
    tilt: 0.04,
    speed: [wind * 0.55 * windK, wind * 0.98 * windK],
    gravity: fall * 0.85,
    gravityZ: 0.16,
    drag: 1.55,
    dragZ: 1.1,
    flow: { strength: calm ? 0.12 : 0.6, scale: 0.55, scroll: 1.8 },
    sprite: 'spark',
    size: [emberSize * 0.62 * markK, emberSize * 1.35 * markK],
    aspect: flat ? [1.15, 1.6] : [1.9, 3.2],
    rot: 'velocity',
    sizeOver: keys([0, 0.28], [0.1, 1], [0.6, 0.75], [0.9, 0.2], [1, 0]),
    alphaOver: keys([0, 0], [0.07, 1], [0.55, 0.8], [0.85, 0.15], [1, 0]),
    color: materialPaint('embers'),
    glow: 0.92,
  });

  // ---- 7. A few hot landing embers that reach the grass where the fire starts (3D flight depth).
  fx.sprites({
    name: 'embers',
    at: 0,
    emit: 0.05,
    count: Math.max(2, Math.round(6 * n)),
    life: [0.38, 0.48],
    from: { shape: 'line', from: [-(reach + 0.42), 0.78], to: [-(reach + 0.05), 0.98] },
    flight: { from3d: { shape: 'sphere', at: [-(reach + 0.24), 0.86, 0], r: 0.18 }, tilt: 0.1, dragZ: 1.2, flowZ: 0.18 },
    sprite: 'spark',
    dir: 0.14,
    spread: 0.26,
    speed: [wind * 0.88 * windK, wind * 1.08 * windK],
    gravity: fall * 1.55,
    drag: 1.15,
    size: [emberSize * 1.15 * markK, emberSize * 1.8 * markK],
    aspect: flat ? [1.3, 1.9] : [2, 3.2],
    rot: 'velocity',
    velocityStretch: calm ? 0 : { amount: 0.5, max: 3.4 },
    sizeOver: keys([0, 0.3], [0.15, 1], [0.82, 0.9], [1, 0]),
    alphaOver: keys([0, 0], [0.08, 1], [0.78, 0.9], [1, 0]),
    color: materialPaint('embers'),
    glow: 0.95,
  });

  // ---- 8. Rising sparks and embers torn off the burning grass (flight.from3d depth, buoyant negative gravity).
  fx.sprites({
    name: 'sparks',
    at: t0 + 0.18,
    emit: Math.max(0.25, Math.min(frontDur * 0.85 + 0.35, DUR * 0.62)),
    count: sparks * n,
    life: [0.45, 0.92],
    from: { shape: 'box', w: reach * 1.72, h: 0.24, at: [0, 0.32] },
    flight: { from3d: { shape: 'sphere', at: [0, 0.34, 0], r: 0.34 * spread }, tilt: 0.2, dragZ: 1, flowZ: 0.22 },
    sprite: 'spark',
    dir: UP,
    spread: 0.95,
    speed: [0.55, 1.5 + 0.5 * flameH],
    gravity: -(1.1 + 0.55 * flameH) * (calm ? 0.8 : 1),
    drag: 1.2,
    wobble: calm ? undefined : { amp: 0.09, freq: 5.5 },
    size: [0.024 * markK, 0.056 * markK],
    aspect: flat ? [1.15, 1.6] : [1.35, 2.3],
    rot: 'velocity',
    velocityStretch: calm ? 0 : { amount: 0.45, max: 3.2 },
    sizeOver: keys([0, 0.35], [0.12, 1], [0.7, 0.82], [1, 0]),
    alphaOver: keys([0, 0], [0.08, 1], [0.72, 0.86], [1, 0]),
    color: materialPaint('embers'),
    glow: 0.92,
  });

  // ---- 9. Charred clumps thrown up by the catching grass (3D ground mesh).
  fx.mesh({
    name: 'cinders',
    at: t0 + 0.06,
    dur: 0.75,
    geometry: 'chunks',
    count: Math.max(3, Math.round(12 * n)),
    radius: reach * 0.72,
    size: (u) => 0.078 * (1 - u * u) * (isPixel ? 1.25 : 1),
    speed: 1.5,
    lift: 2.9 * flameH,
    gravity: 7.5,
    drag: 1.1,
    spin: 7,
    variation: 0.55,
    color: 'secondary',
    color2: 'primary',
    color3: 'gold',
    rim: 0.65,
    emissive: 0.6,
    fallback: 'none',
  });

  // ---- 10. Warm light thrown on the ground by the burning patch.
  fx.light({
    name: 'flames',
    at: t0,
    dur: Math.max(0.5, DUR * 0.95 - t0),
    color: 'primary',
    radius: 2.3 * spread,
    pos: [seedX * 0.4, 0.35 + 0.25 * flameH],
    intensity: keys([0, 0], [0.14, 0.55], [0.55, 1], [0.82, 0.5], [1, 0]),
  });

  fx.feel({ at: t0 + 0.04, shake: 0.07 });
  fx.sound('wind', { volume: calm ? 0.44 : 0.55 });
  fx.sound('fire', { at: t0 + 0.05, volume: 0.7 });
}

export default defineEffect({
  id: 'fire.embers-ignite-grass',
  title: 'Windblown embers igniting dry grass',
  category: 'fire',
  use: 'Place on a patch of dry grass when a gust of wind carries embers into it and the grass catches and burns outward.',
  find: {
    en: ['windblown embers ignite dry grass', 'embers setting grass on fire', 'wind carries sparks into dry brush', 'dry grass catching from flying embers', 'grassland fire starting from embers'],
    zh: ['风吹火星点燃枯草', '余烬引燃干草', '风吹余烬起火', '干草丛被火星点燃', '野火从余烬蔓延'],
  },
  events: ['hit.light'],
  timing: 'once',
  duration: DUR,
  extent: 1.95,
  extentMax: 2.45,
  center: [0, 0.08],
  kind: 'flame',
  objects: ['grass'],
  elemental: true,
  params: {
    embers: { default: 26, min: 10, max: 48, about: 'Number of embers carried in on the wind.' },
    emberSize: { default: 0.062, min: 0.042, max: 0.085, about: 'Half width of the brightest flying embers.' },
    wind: { default: 5.6, min: 4, max: 7.4, about: 'Speed of the gust in units per second.' },
    fall: { default: 3.4, min: 1.8, max: 5, about: 'Downward acceleration of the embers in units per second squared.' },
    spread: { default: 1, min: 0.74, max: 1.26, about: 'Half-width of the dry grass patch.' },
    blade: { default: 0.82, min: 0.55, max: 1.1, about: 'Height of the tallest dry grass tufts.' },
    catchTime: { default: 1, min: 0.65, max: 1.35, about: 'Seconds the fire front takes to cross the patch.' },
    flame: { default: 1, min: 0.7, max: 1.35, about: 'Height of the flames.' },
    sparks: { default: 22, min: 8, max: 42, about: 'Number of embers thrown up by the burning grass.' },
    smoke: { default: 0.78, min: 0.3, max: 1, about: 'Density of the rising smoke.' },
  },
  variants: {
    gale: {
      about: 'A hard gust drives a dense low spray of embers and the whole patch goes up fast.',
      speed: 1.12,
      params: { embers: 46, wind: 7.2, fall: 4.6, catchTime: 0.68, flame: 1.28, spread: 1.18, smoke: 0.55 },
    },
    singleSpark: {
      about: 'A few slow embers drift down, one small patch catches and smoulders low.',
      speed: 0.86,
      params: { embers: 12, emberSize: 0.08, wind: 4.2, fall: 2.2, spread: 0.78, blade: 0.72, catchTime: 1.28, flame: 0.76, sparks: 10, smoke: 0.48 },
    },
    blueFlare: {
      about: 'An electric-blue flare races through the grass with tall ghost flames and thin pale smoke.',
      colors: ['#4ab8ff', '#1c3f9c', '#c8f2ff', '#ffffff'],
      params: { flame: 1.32, catchTime: 0.7, sparks: 40, smoke: 0.55, blade: 0.95 },
    },
    smoulder: {
      about: 'Thick dark smoke and a low sullen red burn creep across the patch with many glowing embers.',
      colors: ['#c5311a', '#5a1714', '#ff8c42', '#ffd9a0'],
      speed: 0.92,
      params: { fall: 2.3, catchTime: 1.3, flame: 0.74, smoke: 1, sparks: 36, embers: 38 },
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
