import { clamp01, defineEffect, keys, type Curve, type Fx } from '../../core/index.ts';
import { dawnPool, dawnWash, rulerFace, rulerFlare, rulerGlint, rulerShadow } from '../../shapes/dawn-ruler-glint.ts';

type Control = 'length' | 'width' | 'thickness' | 'ticks' | 'band' | 'slant' | 'sweep' | 'dawn' | 'motes' | 'flare';

const DURATION = 2.2;
/** Face-window fractions the painted shader and the quad size share. */
const PX = 0.80;
const PY = 0.86;

/** The steel bar outline in local units: chamfered rectangle, comb-notched tick edge on the right. */
function barOutline(hw: number, n: number): [number, number][] {
  const ch = hw * 0.16;
  const pts: [number, number][] = [[-hw + ch, 0], [hw - ch, 0], [hw, ch]];
  for (let i = 0; i < n; i += 1) {
    const z = n > 1 ? 0.08 + 0.84 * (i / (n - 1)) : 0.5;
    const major = i % 5 === 0;
    const depth = hw * (major ? 0.62 : 0.34);
    pts.push([hw, z - 0.008], [hw - depth, z], [hw, z + 0.008]);
  }
  pts.push([hw, 1 - ch], [hw - ch, 1], [-hw + ch, 1], [-hw, 1 - ch], [-hw, ch]);
  return pts;
}

/** The raised metal cap clipped over the top end of the bar. */
function capOutline(hw: number): [number, number][] {
  const w = hw * 1.12;
  return [[-w, 0.94], [w, 0.94], [w, 1.01], [w - hw * 0.12, 1.03], [-w + hw * 0.12, 1.03], [-w, 1.01]];
}

function scene(fx: Fx<Control>, calm: boolean): void {
  const { length, width, thickness, ticks, band, slant, sweep, dawn, motes, flare } = fx.p;
  const k = Math.sqrt(fx.intensity);
  // Slight seeded yaw so the ruler turns in depth and fresh seeds give fresh frames.
  const rise = fx.rand.range(-0.05, 0.05);
  const seed = fx.rand.range(1, 37);
  const sunOff = fx.rand.range(-0.05, 0.05);
  // Turned to the left so the 0° and 45° views show the ruler face and its thick side very differently.
  const R = -0.42 + rise;
  const sinR = Math.sin(R);
  const cosR = Math.cos(R);

  // Flat themes (toon, pixel and flat mixes) get crisp solid shapes instead of soft see-through glow.
  const flat = fx.look.solid > 0;
  const flatFlag = flat ? 1 : 0;
  const len = length * k;
  const wid = width * k;
  const thk = thickness * k;
  const W2 = wid / 2;
  const n = Math.max(2, Math.round(ticks));
  const hwL = width / (2 * length);
  const depthL = thickness / length;

  // Everything unfolds, holds, then draws back to nothing before the play ends.
  const open = keys([0, 0], [0.07, 0.85], [0.14, 1], [0.80, 1], [0.90, 0.72], [0.98, 0]);
  const S = (u: number) => len * open(u);
  const tW = (u: number) => thk * open(u);

  // The glint slides from below the foot to above the head; the flare peaks where it crosses the polished streak.
  const bandPos = (u: number): number => {
    if (calm) return 0.16;
    const t = clamp01((u - 0.15) / sweep);
    return -1.3 + 2.6 * (t * t * (3 - 2 * t));
  };
  const flareK = (u: number): number => {
    if (calm) return 0.65;
    const c = Math.max(0, 1 - Math.abs(bandPos(u) - 0.12) / 0.62);
    return c * c;
  };
  const peakU = 0.15 + sweep * 0.55;
  const peakT = peakU * DURATION;

  /** A point on the ruler's front face: off along the face normal, qx across the width, qy along the length. */
  const faceAt = (u: number, extra: number, qx = 0, qy = 0): [number, number, number] => {
    const off = tW(u) / 2 + (0.010 + extra) * k * open(u);
    const wx = qx * W2 * open(u);
    return [
      off * sinR + wx * cosR,
      S(u) * (0.5 + 0.5 * qy),
      off * cosR - wx * sinR,
    ];
  };

  const barSolid = { kind: 'extrude' as const, outline: barOutline(hwL, n), depth: depthL, bevel: 0.0026 };
  const capSolid = { kind: 'extrude' as const, outline: capOutline(hwL), depth: depthL * 1.25, bevel: 0.0026 };

  // 1. The steel ruler: bar and cap stand upright on the floor, turned in depth.
  fx.mesh({
    name: 'ruler', at: 0, dur: DURATION, geometry: barSolid,
    size: (u: number) => S(u), pos: [0, 0, 0], rot: R, variation: 0,
    color: 'primary', color2: 'secondary', color3: 'accent', rim: 0.5, emissive: 0.12,
    fallback: 'none',
  });
  fx.mesh({
    name: 'ruler', at: 0, dur: DURATION, geometry: capSolid,
    size: (u: number) => S(u), pos: [0, 0, 0], rot: R, variation: 0,
    color: 'accent', color2: 'primary', color3: 'core', rim: 0.68, emissive: 0.2,
    fallback: 'none',
  });

  // 2. The painted steel face on the front of the bar: brushed metal, ticks, end cap and hanging hole.
  const faceQuad: [Curve, Curve] = [(u: number) => W2 * open(u) / PX, (u: number) => S(u) / (2 * PY)];
  fx.shape(rulerFace, {
    name: 'ruler', at: 0, dur: DURATION,
    pos: (u: number) => faceAt(u, 0),
    facing: [sinR, 0, cosR],
    size: faceQuad,
    color: 'primary', color2: 'secondary', color3: 'accent',
    glow: 0.08,
    p: {
      panelx: PX, panely: PY, ticks: n, seed, ratio: width / length,
      edge: 0.024 + thickness * 0.26, dawn: 0.5 + 0.5 * dawn,
    },
  });

  // 3. The travelling dawn glint band on the face.
  fx.shape(rulerGlint, {
    name: 'glint', at: 0, dur: DURATION,
    pos: (u: number) => faceAt(u, 0.006),
    facing: [sinR, 0, cosR],
    size: faceQuad,
    color: 'core', color2: 'accent', color3: 'primary',
    glow: 0.55,
    p: {
      panelx: PX, panely: PY, ticks: n, seed: seed + 3.7, flat: flatFlag,
      travel: (u: number) => bandPos(u), width: band, slant, hot: (u: number) => flareK(u),
    },
  });

  // 4. The four-point flare riding the band across the polished streak.
  fx.shape(rulerFlare, {
    name: 'glint', at: 0, dur: DURATION,
    pos: (u: number) => faceAt(u, 0.016, -0.40, bandPos(u)),
    size: (u: number) => Math.max(1e-4, flare * k * open(u) * flareK(u) / 0.92),
    color: 'core', color2: 'accent', color3: 'primary',
    glow: 0.72,
    p: { radius: 1, waist: 0.2, turn: (u: number) => 0.35 + 0.12 * bandPos(u) },
  });

  // 5. The low dawn wash behind the ruler and the warm light pool on the floor.
  const dawnK = dawn * k;
  fx.shape(dawnWash, {
    name: 'dawn', at: 0, dur: DURATION,
    pos: [-0.38 * dawnK, 0.70 * k, -0.55 * k],
    size: [1.0 * dawnK, 1.0 * dawnK],
    color: 'accent', color2: 'core', color3: 'primary',
    glow: 0.5,
    alpha: (u: number) => open(u),
    p: {
      sunx: sunOff, rays: 7, seed: seed * 0.13, flat: flatFlag,
      open: flat ? 1 : (u: number) => 0.75 + 0.25 * flareK(u),
    },
  });
  fx.shape(dawnPool, {
    name: 'dawn', at: 0, dur: DURATION, space: 'ground',
    pos: [-0.14 * k, -0.06 * k], rot: 0.12,
    size: [(u: number) => 0.95 * dawnK * open(u), (u: number) => 0.55 * dawnK * open(u)],
    color: 'accent', color2: 'core', glow: 0.55,
    alpha: (u: number) => open(u) * (0.46 + 0.10 * flareK(u)),
    p: { radius: 1, power: 2.2, flat: flatFlag },
  });
  fx.light({
    name: 'dawn', at: 0, dur: DURATION,
    color: 'accent', radius: 1.35 * dawnK, pos: [0, len * 0.42],
    intensity: (u: number) => open(u) * (0.32 + 0.55 * flareK(u)),
  });

  // 6. The ruler's contact shadow on the floor, kept under its foot.
  fx.shape(rulerShadow, {
    name: 'shadow', at: 0, dur: DURATION, space: 'ground',
    pos: [0.02 * k, -0.02 * k], rot: R,
    size: [(u: number) => (W2 * 1.3 + 0.03 * k) * open(u), (u: number) => (thk * 0.5 + 0.09 * k) * open(u)],
    color: 'dark', color2: 'dark', glow: 0,
    alpha: (u: number) => 0.46 * open(u),
    p: { flat: flatFlag },
  });

  // 7. Dust motes drifting through the dawn light around the ruler, spread in depth.
  fx.field({
    name: 'motes', sprite: 'mote', at: 0.06, emit: 0.92,
    count: Math.max(1, Math.round(motes * fx.intensity)),
    life: [0.5, 0.95],
    from3d: { shape: 'box', at: [0, len * 0.48, 0.08 * k], w: 0.9 * k, h: len * 0.34, d: 0.5 * k },
    from: { shape: 'box', at: [0, len * 0.48], w: 0.9 * k, h: len * 0.34 },
    dir: Math.PI / 2, spread: 1.0, tilt: 0.35,
    speed: [0.05 * k, 0.2 * k], gravity: -0.32, drag: 0.4, dragZ: 0.6,
    flow: { strength: 0.10 * k, scale: 0.6 * k, scroll: 0.5 },
    size: [0.022 * k, 0.052 * k],
    sizeOver: keys([0, 0.35], [0.16, 1], [0.68, 0.85], [1, 0]),
    alphaOver: keys([0, 0], [0.1, 1], [0.68, 0.8], [1, 0]),
    color: ['core', 'accent', 'primary'], glow: 0.75, spin: [-2, 2],
  });

  fx.sound('sweep', { at: (0.15 + sweep * 0.42) * DURATION, volume: 0.3, pitch: 1.08 });
  fx.sound('sparkle', { at: peakT, volume: 0.22, pitch: 1.26 });
  fx.signal('glintPeak', peakT);
}

export default defineEffect({
  id: 'light.dawn-ruler-glint',
  title: 'Dawn glint across metal ruler',
  category: 'light',
  use: 'Place on a steel ruler standing on the ground as low dawn light glows behind it and a bright glint sweeps up its ticked face.',
  find: {
    en: ['dawn light glinting across a metal ruler', 'morning glow sweeping a steel ruler', 'sunrise reflection on a steel rule', 'glint traveling up a ticked metal ruler'],
    zh: ['晨光扫过钢尺', '金属尺上的黎明反光', '日出光泽划过钢尺', '钢尺移动高光'],
  },
  events: ['ui.select'],
  timing: 'once',
  duration: DURATION,
  extent: 1.5,
  extentMax: 2.0,
  center: [0, 0.85],
  kind: 'sweep',
  objects: ['ruler'],
  params: {
    length: { default: 2.15, min: 1.7, max: 2.6, about: 'Full height of the standing steel ruler in units.' },
    width: { default: 0.46, min: 0.34, max: 0.62, about: 'Full width across the ruler face.' },
    thickness: { default: 0.14, min: 0.08, max: 0.2, about: 'Front-to-back depth of the steel bar and the width of its bevel rim.' },
    ticks: { default: 14, min: 6, max: 22, about: 'Number of comb-notched tick marks along the marked edge.' },
    band: { default: 0.17, min: 0.08, max: 0.3, about: 'Half-width of the sliding glint band on the face.' },
    slant: { default: 0.2, min: -0.5, max: 0.5, about: 'Lean of the glint band across the ruler; negative tilts it the other way.' },
    sweep: { default: 0.6, min: 0.34, max: 0.68, about: 'Share of the play the glint takes to travel the whole ruler.' },
    dawn: { default: 0.9, min: 0.35, max: 1.35, about: 'Size and reach of the low dawn glow and its light pool.' },
    motes: { default: 26, min: 6, max: 46, about: 'How many dust motes drift in the dawn light.' },
    flare: { default: 0.32, min: 0.18, max: 0.52, about: 'Reach of the four-point flare where the glint crosses the polished streak.' },
  },
  variants: {
    roseDawn: {
      about: 'A broad, slow rose-gold dawn sweeps a warm glint up a polished steel ruler.',
      colors: ['#f0b070', '#704a64', '#ffd8a8', '#fff7ea'],
      params: { band: 0.22, slant: -0.3, sweep: 0.68, dawn: 1.15, flare: 0.4, motes: 34 }, speed: 0.82,
    },
    coldSteel: {
      about: 'A tight blue-white glint flicks quickly up a narrow ruler under a small steely dawn.',
      colors: ['#9fb9cc', '#2f4258', '#d8f2ff', '#ffffff'],
      params: { width: 0.38, thickness: 0.1, band: 0.1, slant: 0.38, sweep: 0.38, dawn: 0.55, motes: 12, flare: 0.24, ticks: 19 },
      speed: 1.3,
    },
    wideRuler: {
      about: 'A big broad ruler with a wide slow sheen and a tall glowing dawn behind it.',
      params: { length: 2.45, width: 0.6, thickness: 0.18, band: 0.28, sweep: 0.66, ticks: 20, dawn: 1.25, motes: 42, flare: 0.46 },
      speed: 0.78,
    },
  },
  build(fx) { scene(fx, false); },
  reduced(fx) { scene(fx, true); },
});
