import { defineEffect, ease, fade, fall, keys, TAU } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { holyArea } from '../../shapes/holy-area.ts';

type Params = 'count' | 'radius' | 'spearLength' | 'spearWidth' | 'slant' | 'ringSize' | 'flashSize' | 'motes';

const DURATION = 1.05;
const GOLDEN = 2.399963229728653;
// Floor depth factor: the sites scatter across an elliptical floor area (x across, this share in depth).
// Kept modest so the 2D projection (plan for ground marks, elevation for upright shafts) still reads aligned.
const DEPTH = 0.32;

interface SpearDrop {
  gx: number;
  gy: number;
  landAt: number;
  ang: number;
  lenScale: number;
  ringScale: number;
  zlean: number;
}

/** Scatter spear landing sites across the ground disc with golden-angle stratification and shuffled arrival times. */
function makeDrops(fx: Fx<Params>, count: number, radius: number, slant: number): SpearDrop[] {
  const baseAng = fx.rand.angle();
  // Shuffle arrival slots deterministically so impacts rain across the area rather than tracing a neat spiral.
  const order = Array.from({ length: count }, (_, i) => i);
  for (let i = count - 1; i > 0; i -= 1) {
    const j = fx.rand.int(i + 1);
    const tmp = order[i]!;
    order[i] = order[j]!;
    order[j] = tmp;
  }
  const drops: SpearDrop[] = [];
  for (let i = 0; i < count; i += 1) {
    const slot = order[i]!;
    const frac = (i + 0.5) / count;
    const theta = baseAng + i * GOLDEN + fx.rand.range(-0.22, 0.22);
    const r = radius * (0.16 + 0.8 * Math.sqrt(frac));
    const gx = Math.cos(theta) * r;
    // Ground-plan y: screen vertical in the 2D projection, floor depth (world -z) in the 3D floor view.
    const gy = Math.sin(theta) * r * DEPTH;
    const arriveFrac = count > 1 ? slot / (count - 1) : 0;
    const landAt = 0.09 + arriveFrac * 0.39 + fx.rand.range(-0.012, 0.012);
    drops.push({
      gx,
      gy,
      landAt: Math.max(0.08, Math.min(0.49, landAt)),
      ang: slant + fx.rand.range(-0.04, 0.04),
      lenScale: fx.rand.range(0.88, 1.12),
      ringScale: fx.rand.range(0.85, 1.15),
      zlean: fx.rand.range(-0.38, 0.38),
    });
  }
  return drops;
}

/** Slim spear silhouette taper along s (0 planted spearhead tip .. 1 slender upper shaft butt). */
function spearTaper(s: number): number {
  if (s < 0.04) return 0.2 + (s / 0.04) * 0.65;
  if (s < 0.14) return 0.85 + ((s - 0.04) / 0.1) * 0.5;
  if (s < 0.25) return 1.35 - ((s - 0.14) / 0.11) * 0.63;
  return 0.72 * Math.max(0.12, 1 - ((s - 0.25) / 0.75) ** 1.1);
}

/** Shared builder for normal and reduced-motion versions. */
function make(fx: Fx<Params>, calm: boolean): void {
  const count = Math.max(4, Math.min(16, Math.round(fx.p.count)));
  const R = fx.p.radius;
  const L = fx.p.spearLength;
  const W = fx.p.spearWidth;
  const slant = fx.p.slant;
  const ringR = fx.p.ringSize;
  const flashS = fx.p.flashSize;
  const k = Math.sqrt(fx.intensity);
  const flat = fx.look.solid > 0;
  const pix = fx.look.theme.pixel > 0;
  const drops = makeDrops(fx, count, R, slant);

  const dropDur = calm ? 0.07 : 0.09;
  const standDur = 0.22;
  const dissolveDur = 0.21;
  const spearDur = dropDur + standDur + dissolveDur;
  const uDrop = dropDur / spearDur;
  const uStand = (dropDur + standDur) / spearDur;

  // ---- 1. Consecrated seal laid flat on the floor as the ground frame of the volley.
  // Contact and area marks lie in the floor plane (space: 'ground'): world plan (x, y) in the 3D floor view,
  // and the same screen x/y in 2D hosts.
  const areaDur = 0.88;
  const areaW = pix ? 0.07 : flat ? 0.055 : 0.042;
  fx.shape(holyArea, {
    name: 'area', space: 'ground', pos: [0, 0, 0.006], at: 0.01, dur: areaDur, size: R * 1.14,
    color: 'secondary', color2: 'primary', color3: 'accent',
    glow: flat ? 0 : 0.55,
    alpha: flat ? 1 : keys([0, 0], [0.08, 0.42], [0.7, 0.34], [1, 0]),
    p: {
      radius: 0.86,
      width: keys([0, 0], [0.08, areaW], [0.68, areaW * 0.85], [0.92, 0]),
      ticks: keys([0, 0], [0.09, 0.1], [0.68, 0.08], [0.9, 0]),
      pool: flat ? 0 : keys([0, 0], [0.12, 0.13], [0.7, 0.09], [1, 0]),
      bloom: 0.8,
    },
  });

  // ---- 2. Landing rings lying on the floor under each spear site (same positions in the 2D plan).
  const ringDur = 0.24;
  const ringW = (flat ? 0.13 : 0.15) * Math.sqrt(fx.look.chunk);
  for (let i = 0; i < count; i += 1) {
    const d = drops[i]!;
    const radMax = ringR * d.ringScale;
    fx.ribbon({
      name: 'rings', space: 'ground', at: d.landAt, dur: ringDur, segments: 20,
      path: (s, u) => {
        const rad = radMax * (0.14 + 0.86 * ease.outCubic(u));
        const a = s * TAU;
        return [d.gx + Math.cos(a) * rad, d.gy + Math.sin(a) * rad];
      },
      tail: keys([0, 0], [0.85, 0], [0.94, 1]),
      width: (u) => ringW * keys([0, 0.75], [0.14, 1], [0.88, 0])(u),
      taper: () => 1,
      color: ['secondary', 'primary', 'secondary'],
      alpha: flat ? 1 : fall(0.2, ease.out),
      glow: flat ? 0 : 0.9,
    });
  }

  // ---- 3. Falling, standing, and upward-dissolving slim light spears + crossguards + four-point impact flashes.
  // The spears are upright shafts standing on the floor at world (gx, 0, -gy), with a real fore/aft lean (zlean)
  // so they occupy space rather than a single card. All consecutive view ribbons batch into 1 RibbonItem.
  const shaftW = 0.27 * W * (flat ? 1.2 : 1.05);
  const guardW = 0.13 * W * (flat ? 1.15 : 1.05);
  const flashW = 0.15 * flashS * (flat ? 1.12 : 1.05);
  const dropDist = calm ? 0.22 : 1.45;

  for (let i = 0; i < count; i += 1) {
    const d = drops[i]!;
    const ux = Math.sin(d.ang);
    const uy = Math.cos(d.ang);
    const rx = uy;
    const ry = -ux;
    const uz = d.zlean;
    const len = L * d.lenScale;
    const sz = -d.gy; // world depth of the floor site (= -ground-plan y)
    const startAt = Math.max(0, d.landAt - dropDur);

    // 3D tip of the spear: on the floor at the site once planted, or raised along its own 3D axis while dropping.
    const tipAt = (u: number): [number, number, number] => {
      if (u >= uDrop) return [d.gx, 0, sz];
      const rem = 1 - ease.in(u / uDrop);
      return [d.gx + ux * dropDist * rem, uy * dropDist * rem, sz + uz * dropDist * rem];
    };

    // Main slim spear shaft: drops at slight angle in 3D, plants upright on the floor and glows, then dissolves
    // upward from the ground. The x/y projection keeps the 2D screen silhouette; z adds floor depth and the 3D lean.
    fx.ribbon({
      name: 'spears', at: startAt, dur: spearDur, segments: 8,
      path: (s, u) => {
        const tip = tipAt(u);
        const stretch = u < uDrop ? 1 + 0.25 * (1 - u / uDrop) : 1;
        const k3 = len * stretch * s;
        return [tip[0] + ux * k3, tip[1] + uy * k3, tip[2] + uz * k3];
      },
      tail: (u) => (u <= uStand ? 0 : ease.in(Math.min(1, (u - uStand) / (0.94 - uStand)))),
      width: (u) => {
        if (u < uDrop) return shaftW * (0.55 + 0.45 * (u / uDrop));
        if (u <= uStand) {
          const st = (u - uDrop) / (uStand - uDrop);
          return shaftW * (1.12 - 0.16 * st + 0.08 * Math.sin(st * TAU));
        }
        const ds = Math.min(1, (u - uStand) / (0.95 - uStand));
        return shaftW * (0.96 * (1 - ease.in(ds)));
      },
      taper: spearTaper,
      color: ['core', 'primary', 'primary', 'secondary'],
      alpha: flat ? 1 : keys([0, 0.65], [uDrop, 1], [uStand, 0.95], [0.96, 0]),
      glow: flat ? 0 : 0.9,
    });

    // Radiant accent cross-guard near the spearhead shoulder, perpendicular to the shaft in space.
    const guardHalf = (0.25 + 0.08 * W) * d.lenScale;
    fx.ribbon({
      name: 'spears', at: startAt, dur: spearDur, segments: 2,
      path: (s, u) => {
        const tip = tipAt(u);
        const kk = len * 0.21;
        const off = (s * 2 - 1) * guardHalf;
        return [tip[0] + ux * kk + rx * off, tip[1] + uy * kk + ry * off, tip[2] + uz * kk];
      },
      tail: (u) => (u <= uStand ? 0 : Math.min(1, (u - uStand) / 0.12) * 0.5),
      head: (u) => (u <= uStand ? 1 : 1 - Math.min(1, (u - uStand) / 0.12) * 0.5),
      width: (u) => {
        if (u < uDrop) return guardW * (0.45 + 0.55 * (u / uDrop));
        if (u <= uStand) return guardW * (1.15 - 0.18 * ((u - uDrop) / (uStand - uDrop)));
        return guardW * Math.max(0, 1 - (u - uStand) / 0.14);
      },
      taper: (s) => Math.sin(Math.PI * s) ** 0.7,
      color: 'accent',
      alpha: flat ? 1 : keys([0, 0.65], [uDrop, 1], [uStand, 0.94], [uStand + 0.16, 0]),
      glow: flat ? 0 : 1,
    });

    // Four-point landing flash: a floor star (x arm and fore/aft arm lying on the floor, the fore/aft one reading
    // as the 2D vertical arm) plus an upright spike standing off the floor.
    const flashDur = 0.18;
    const vArm = 0.82 * flashS;
    const hArm = 0.62 * flashS;
    const flashScale = keys([0, 0.3], [0.16, 1], [0.88, 0]);
    fx.ribbon({
      name: 'flashes', space: 'ground', at: d.landAt, dur: flashDur, segments: 2,
      path: (s, u) => {
        const arm = vArm * (0.45 + 0.55 * ease.outCubic(u));
        return [d.gx, d.gy + (s * 2 - 1) * arm];
      },
      tail: keys([0, 0], [0.85, 0], [0.95, 0.5]),
      head: keys([0, 1], [0.85, 1], [0.95, 0.5]),
      width: (u) => flashW * flashScale(u),
      taper: (s) => Math.sin(Math.PI * s) ** 0.8,
      color: ['accent', 'core', 'accent'],
      alpha: flat ? 1 : fall(0.25, ease.out),
      glow: flat ? 0 : 1,
    });
    fx.ribbon({
      name: 'flashes', space: 'ground', at: d.landAt, dur: flashDur, segments: 2,
      path: (s, u) => {
        const arm = hArm * (0.45 + 0.55 * ease.outCubic(u));
        return [d.gx + (s * 2 - 1) * arm, d.gy];
      },
      tail: keys([0, 0], [0.85, 0], [0.95, 0.5]),
      head: keys([0, 1], [0.85, 1], [0.95, 0.5]),
      width: (u) => flashW * 0.9 * flashScale(u),
      taper: (s) => Math.sin(Math.PI * s) ** 0.8,
      color: ['accent', 'core', 'accent'],
      alpha: flat ? 1 : fall(0.25, ease.out),
      glow: flat ? 0 : 1,
    });
    fx.ribbon({
      name: 'flashes', at: d.landAt, dur: flashDur, segments: 2,
      path: (s, u) => {
        const arm = vArm * (0.45 + 0.55 * ease.outCubic(u));
        return [d.gx, arm * (s * 2 - 1) + arm, sz];
      },
      tail: keys([0, 0], [0.85, 0], [0.95, 0.5]),
      head: keys([0, 1], [0.85, 1], [0.95, 0.5]),
      width: (u) => flashW * 0.85 * flashScale(u),
      taper: (s) => Math.sin(Math.PI * s) ** 0.8,
      color: ['accent', 'core', 'accent'],
      alpha: flat ? 1 : fall(0.25, ease.out),
      glow: flat ? 0 : 1,
    });
  }

  // ---- 4. Impact flares, rising dissolving motes, and landing sparks.
  // 2D hosts keep the planar `from` positions; 3D hosts add `flight.from3d` volumes at the same floor sites.
  for (let i = 0; i < count; i += 1) {
    const d = drops[i]!;
    const ux = Math.sin(d.ang);
    const uy = Math.cos(d.ang);
    const len = L * d.lenScale;
    const sz = -d.gy;
    const uz = d.zlean;

    // Crisp four-point star flare right at each landing point.
    fx.sprites({
      name: 'flashes', sprite: 'flare', at: d.landAt, count: 1, life: 0.18,
      from: { shape: 'point', at: [d.gx, d.gy] }, speed: 0,
      flight: { from3d: { shape: 'sphere', at: [d.gx, 0.05, sz], r: 0.05 } },
      size: 0.25 * flashS, sizeOver: keys([0, 0.45], [0.2, 1], [0.85, 0]),
      alphaOver: pix ? 1 : fall(0.3),
      color: 'accent', glow: flat ? 0 : 1,
    });

    // Small crisp impact sparks popping off the landing point in 3D under real downward gravity.
    fx.sprites({
      name: 'sparks', sprite: 'spark', at: d.landAt, count: Math.max(1, Math.round(2 * k)), emit: 0.02,
      life: [0.16, 0.25],
      from: { shape: 'point', at: [d.gx, d.gy] },
      flight: { from3d: { shape: 'sphere', at: [d.gx, 0.06, sz], r: 0.07 }, tilt: 0.85, dragZ: 2.2 },
      depthOffset: (p) => (p.r[3] - 0.5) * 0.5 * p.u,
      dir: Math.PI / 2, spread: 1.7, speed: calm ? [0.6, 1.3] : [1.3, 2.7],
      gravity: 6.5, drag: 2.2,
      size: [0.052, 0.082], aspect: [2.0, 3.2],
      sizeOver: keys([0, 0.8], [0.2, 1], [0.85, 0]),
      alphaOver: pix ? 1 : fall(0.35),
      color: 'accent', glow: flat ? 0 : 1,
    });

    // Dissolving upward motes peeling off along each spear's slanted shaft in space.
    if (fx.p.motes > 0) {
      const moteAt = d.landAt + standDur * 0.6;
      fx.sprites({
        name: 'motes', sprite: 'mote', at: moteAt, count: Math.round(fx.p.motes * k), emit: 0.14,
        life: [0.2, 0.31],
        from: { shape: 'line', from: [d.gx, 0.06], to: [d.gx + ux * len * 0.92, 0.06 + uy * len * 0.92] },
        flight: {
          from3d: {
            shape: 'sphere', at: [d.gx + ux * len * 0.46, uy * len * 0.46, sz + uz * len * 0.46], r: 0.24 * len,
          },
          tilt: 0.42, dragZ: 0.65,
        },
        depthOffset: (p) => (p.r[3] - 0.5) * 0.55 * p.u,
        dir: Math.PI / 2, spread: 0.45, speed: [0.35, 0.9],
        gravity: -2.4, drag: 0.65,
        wobble: { amp: calm ? 0.03 : 0.09, freq: 1.8 },
        size: [0.06, 0.105],
        sizeOver: keys([0, 0.5], [0.18, 1], [0.75, 0.8], [1, 0]),
        alphaOver: pix ? 1 : fade(0.1, 0.32),
        color: ['core', 'primary', 'secondary'], glow: flat ? 0 : 0.95,
      });
    }
  }

  // ---- 5. Radiant lighting, sound cues, and camera feel.
  fx.light({
    name: 'light', at: 0.08, dur: 0.92, pos: [0, 1.8], color: 'primary',
    intensity: keys([0, 0], [0.1, 1.4], [0.55, 1.15], [1, 0]), radius: R * 2.6 + 1.5,
  });
  fx.sound('whoosh', { at: 0.02, volume: 0.45, pitch: 1.2 });
  fx.sound('sparkle', { at: 0.11, volume: 0.55, pitch: 1.05 });
  fx.sound('hit', { at: 0.24, volume: 0.42, pitch: 1.35 });
  fx.sound('rise', { at: 0.62, volume: 0.45, pitch: 1.15 });
  if (!calm) {
    fx.feel({ at: 0.11, shake: 0.12, zoom: 0.015 });
    fx.feel({ at: 0.34, shake: 0.09 });
  }
}

export default defineEffect({
  id: 'holy.light-spears',
  title: 'Light spears',
  category: 'holy',
  kind: 'drops',
  objects: [],
  use: 'A volley of slim spears of light drops at a slight angle across a ground area, landing with four-point flashes and rings before dissolving upward into motes; play at the centre of the target area.',
  find: {
    en: ['light spears', 'holy spears', 'rain of light', 'divine lances', 'spear rain', 'angelic barrage', 'holy barrage', 'javelin rain'],
    zh: ['光枪', '圣光之枪', '光矛雨', '圣枪齐射', '神圣长矛', '天降光矛'],
  },
  events: ['spell.cast'],
  timing: 'once',
  duration: DURATION,
  extent: 3.0,
  center: [0, 0.9],
  extentMax: 4.9,
  elemental: true,
  params: {
    count: { default: 10, min: 4, max: 16, about: 'Number of light spears falling across the area; rounded to a whole number.' },
    radius: { default: 1.8, min: 0.8, max: 3.0, about: 'Radius of the ground area the spears scatter across, in units.' },
    spearLength: { default: 1.75, min: 1.0, max: 2.5, about: 'Length of each slim spear of light in units.' },
    spearWidth: { default: 1.0, min: 0.55, max: 1.75, about: 'Thickness of the falling spears, as a share of the default width.' },
    slant: { default: 0.18, min: -0.42, max: 0.42, about: 'Angle the spears lean at as they drop, in radians; 0 drops straight down, negative leans left.' },
    ringSize: { default: 0.62, min: 0.25, max: 1.05, about: 'Radius of the ground impact ring each spear raises on landing, in units.' },
    flashSize: { default: 1.0, min: 0.35, max: 1.8, about: 'Size of the four-point flash where each spear strikes, as a share of the default size.' },
    motes: { default: 6, min: 0, max: 10, about: 'Rising motes each spear dissolves into as it fades; 0 for none.' },
  },
  variants: {
    seraphic: {
      about: 'Radiant golden-white angelic lances: twelve tall, slender spears with wide four-point flashes and lush rising motes.',
      colors: ['#ffd95a', '#f08a24', '#fff6cc'],
      params: { count: 12, spearLength: 2.2, flashSize: 1.5, motes: 8 },
    },
    judgement: {
      about: 'Heavy crimson-gold spears dropping straight down in a tight volley with bold impact rings and strong shake.',
      colors: ['#ff5e3a', '#9c1c36', '#ffe066'],
      params: { count: 8, radius: 1.2, spearWidth: 1.6, slant: 0, ringSize: 0.85 },
      shake: 1.6,
    },
    astral: {
      about: 'Cyan-violet starlight javelins slanting sharply across a wide field with brisk speed and crisp rings.',
      colors: ['#5ce1ff', '#6a4cff', '#e6b8ff'],
      speed: 1.25,
      params: { count: 14, radius: 2.5, slant: 0.36, spearWidth: 0.75 },
    },
    sanctuary: {
      about: 'Gentle emerald-gold spears descending slowly with soft rings and no ground boundary seal.',
      colors: ['#69f0ae', '#1f8a70', '#fff08a'],
      speed: 0.78,
      params: { count: 7, slant: -0.16, motes: 9 },
      parts: { area: { off: true } },
    },
    skirmish: {
      about: 'A compact five-spear burst over a small spot with no dissolving motes, for a quick light spell.',
      params: { count: 5, radius: 1.0, spearLength: 1.25, ringSize: 0.35, motes: 0 },
      parts: { area: { off: true } },
      volume: 0.75,
      shake: 0.5,
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
