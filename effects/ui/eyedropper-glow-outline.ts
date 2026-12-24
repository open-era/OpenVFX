import { clamp01, defineEffect, ease, fade, keys, TAU, type MeshSpec, type Vec2, type Vec3 } from '../../core/index.ts';
import { disc, ring } from '../../shapes/basic.ts';

type Knob = 'size' | 'lean' | 'lineWidth' | 'pulse' | 'dropSize' | 'fallTime' | 'poolRadius' | 'specks';
type SolidGeometry = Exclude<MeshSpec['geometry'], string>;

const DURATION = 2.2;
/** Hover height of the pipette tip over the picked spot, before the size parameter. */
const TIP = 0.55;
/** The picked spot on the floor, slightly left of the origin so the leaning bulb balances it. */
const SPOT_X = -0.16;
/** Height where the glow outline is cut into its lower and upper band. */
const SPLIT = 1.0;
/** Seconds the droplet swells at the tip before it lets go. */
const DETACH = 0.16;
/** Seconds the landed droplet takes to melt into the floor pool. */
const SETTLE = 0.12;
const POOL_DUR = 0.95;
const OUTLINE_AT = 0.14;
const BAND_DEPTH = 0.085;
/** Gap between the pipette silhouette and the inner edge of its glow outline. */
const BAND_GAP = 0.018;
/** Local heights of the droplet: round bottom below, tapered top above. */
const DROP_TOP = 1.15;
const DROP_BOTTOM = 0.9;

// Lathe profiles of the eyedropper, [radius, height] bottom to top, local units.
const TUBE: readonly Vec2[] = [
  [0, 0], [0.03, 0.02], [0.055, 0.07], [0.072, 0.16], [0.08, 0.3], [0.086, 0.5], [0.092, 0.7], [0.102, 0.84],
  [0.125, 0.895], [0.125, 0.94], [0, 0.955],
];
const COLLAR: readonly Vec2[] = [
  [0, 0.9], [0.152, 0.9], [0.168, 0.925], [0.168, 1.03], [0.15, 1.06], [0, 1.06],
];
const BULB: readonly Vec2[] = [
  [0, 1.02], [0.115, 1.03], [0.132, 1.075], [0.128, 1.12], [0.168, 1.18], [0.215, 1.27], [0.238, 1.35],
  [0.222, 1.42], [0.17, 1.475], [0.085, 1.497], [0, 1.5],
];
const DROPLET: readonly Vec2[] = [
  [0, -0.9], [0.48, -0.83], [0.8, -0.55], [0.9, -0.18], [0.78, 0.2], [0.5, 0.6], [0.2, 0.98], [0, 1.15],
];
// Right-hand silhouette of the whole eyedropper that the glow outline hugs.
const SILHOUETTE: readonly Vec2[] = [
  [0, 0], [0.03, 0.02], [0.055, 0.07], [0.072, 0.16], [0.08, 0.3], [0.086, 0.5], [0.092, 0.7], [0.102, 0.84],
  [0.152, 0.9], [0.168, 0.935], [0.168, 1.0], [0.168, 1.03], [0.15, 1.1], [0.168, 1.18], [0.215, 1.27],
  [0.238, 1.35], [0.222, 1.42], [0.17, 1.475], [0.085, 1.497], [0, 1.5],
];

const TUBE_SOLID: SolidGeometry = { kind: 'lathe', profile: TUBE, segments: 12 };
const COLLAR_SOLID: SolidGeometry = { kind: 'lathe', profile: COLLAR, segments: 12 };
const BULB_SOLID: SolidGeometry = { kind: 'lathe', profile: BULB, segments: 14 };
const DROPLET_SOLID: SolidGeometry = { kind: 'lathe', profile: DROPLET, segments: 12 };

/** Radius of a profile at height h, linearly interpolated; 0 outside it. */
function radiusAt(profile: readonly Vec2[], h: number): number {
  for (let i = 1; i < profile.length; i += 1) {
    const a = profile[i - 1]!;
    const b = profile[i]!;
    if (h >= a[1] && h <= b[1] && b[1] > a[1]) return a[0] + ((b[0] - a[0]) * (h - a[1])) / (b[1] - a[1]);
  }
  return 0;
}

/** The part of a profile between heights h0 and h1, with exact end points. */
function sliceProfile(profile: readonly Vec2[], h0: number, h1: number): Vec2[] {
  const out: Vec2[] = [[radiusAt(profile, h0), h0]];
  for (const p of profile) if (p[1] > h0 + 1e-6 && p[1] < h1 - 1e-6) out.push([p[0], p[1]]);
  out.push([radiusAt(profile, h1), h1]);
  return out;
}

/** Dense sample of a profile polyline for dilating it by a disc. */
function denseProfile(points: readonly Vec2[]): Vec2[] {
  const out: Vec2[] = [];
  for (let i = 1; i < points.length; i += 1) {
    const a = points[i - 1]!;
    const b = points[i]!;
    const n = Math.max(1, Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / 0.025));
    for (let k = 0; k < n; k += 1) out.push([a[0] + ((b[0] - a[0]) * k) / n, a[1] + ((b[1] - a[1]) * k) / n]);
  }
  const last = points[points.length - 1];
  if (last) out.push([last[0], last[1]]);
  return out;
}

/** Outer boundary x at height h of a solid profile expanded by a disc of radius o. */
function expanded(points: readonly Vec2[], h: number, o: number): number {
  let best = 0;
  for (const p of points) {
    const dy = h - p[1];
    const q = o * o - dy * dy;
    if (q > 0) best = Math.max(best, p[0] + Math.sqrt(q));
  }
  return best;
}

/** Right contour of the solid from the tip (bottom cap) up to a flat cut at `split`. */
function sideFromTip(profile: readonly Vec2[], split: number, o: number): Vec2[] {
  const dense = denseProfile(sliceProfile(profile, 0, split));
  const pts: Vec2[] = [];
  const arc = 6;
  for (let k = 0; k <= arc; k += 1) {
    const h = -o * Math.cos((k / arc) * (Math.PI / 2));
    pts.push([expanded(dense, h, o), h]);
  }
  const steps = 12;
  for (let k = 1; k <= steps; k += 1) {
    const h = (split * k) / steps;
    pts.push([expanded(dense, h, o), h]);
  }
  return pts;
}

/** Right contour of the solid from a flat cut at `split` up around the top cap. */
function sideToTop(profile: readonly Vec2[], split: number, o: number): Vec2[] {
  const topH = profile[profile.length - 1]![1];
  const dense = denseProfile(sliceProfile(profile, split, topH));
  const pts: Vec2[] = [];
  const steps = 12;
  for (let k = 0; k <= steps; k += 1) {
    const h = split + ((topH - split) * k) / steps;
    pts.push([expanded(dense, h, o), h]);
  }
  const arc = 6;
  for (let k = 1; k <= arc; k += 1) {
    const h = topH + o * Math.sin((k / arc) * (Math.PI / 2));
    pts.push([expanded(dense, h, o), h]);
  }
  return pts;
}

/** Drop repeated vertices and a closing duplicate, keeping the outline simple. */
function cleanLoop(points: Vec2[]): Vec2[] {
  const out: Vec2[] = [];
  for (const p of points) {
    const prev = out[out.length - 1];
    if (!prev || Math.hypot(prev[0] - p[0], prev[1] - p[1]) >= 1e-5) out.push(p);
  }
  const first = out[0];
  const last = out[out.length - 1];
  if (first && last && out.length > 1 && Math.hypot(first[0] - last[0], first[1] - last[1]) < 1e-5) out.pop();
  return out;
}

/** Simple outline of the glow halo band around the lower or upper part of the silhouette. */
function outlineBand(split: number, w: number, lower: boolean): SolidGeometry {
  const inner = lower ? sideFromTip(SILHOUETTE, split, BAND_GAP) : sideToTop(SILHOUETTE, split, BAND_GAP);
  const outer = lower ? sideFromTip(SILHOUETTE, split, BAND_GAP + w) : sideToTop(SILHOUETTE, split, BAND_GAP + w);
  const pts: Vec2[] = [];
  if (lower) {
    for (let i = outer.length - 1; i >= 0; i -= 1) pts.push([outer[i]![0], outer[i]![1]]);
    for (let i = 1; i < outer.length; i += 1) pts.push([-outer[i]![0], outer[i]![1]]);
    for (let i = inner.length - 1; i >= 0; i -= 1) pts.push([-inner[i]![0], inner[i]![1]]);
    for (let i = 1; i < inner.length; i += 1) pts.push([inner[i]![0], inner[i]![1]]);
  } else {
    for (let i = 0; i < outer.length; i += 1) pts.push([outer[i]![0], outer[i]![1]]);
    for (let i = outer.length - 2; i >= 0; i -= 1) pts.push([-outer[i]![0], outer[i]![1]]);
    for (let i = 0; i < inner.length; i += 1) pts.push([-inner[i]![0], inner[i]![1]]);
    for (let i = inner.length - 2; i >= 0; i -= 1) pts.push([inner[i]![0], inner[i]![1]]);
  }
  return { kind: 'extrude', outline: cleanLoop(pts), depth: BAND_DEPTH };
}

export default defineEffect({
  id: 'ui.eyedropper-glow-outline',
  title: 'Eyedropper glow outline',
  category: 'ui',
  use: 'Play at the spot a colour-picker or tool UI picks with an eyedropper, so a glow traces the dropper and the sampled colour splashes on the floor.',
  find: {
    en: ['eyedropper glow outline', 'glowing pipette outline', 'eyedropper colour sample', 'colour picker eyedropper', 'outlined dropper glow', 'glowing dropper drop'],
    zh: ['滴管发光描边', '吸管取色光晕', '发光滴管轮廓', '滴管取色', '滴管水滴光环'],
  },
  events: ['ui.select'],
  timing: 'once',
  duration: DURATION,
  extent: 1.4,
  extentMax: 1.75,
  center: [-0.14, 0.5],
  kind: 'rim',
  objects: ['dropper'],
  params: {
    size: { default: 1.0, min: 0.8, max: 1.25, about: 'Overall size of the eyedropper.' },
    lean: { default: 0.32, min: 0.08, max: 0.5, about: 'How far the eyedropper leans over the picked spot, in radians.' },
    lineWidth: { default: 0.07, min: 0.04, max: 0.105, about: 'Thickness of the glowing outline band around the dropper.' },
    pulse: { default: 0.6, min: 0, max: 1, about: 'How hard the outline breathes and flashes while it holds; 0 for a still outline.' },
    dropSize: { default: 0.11, min: 0.07, max: 0.14, about: 'Size of the colour droplet that forms at the tip and falls.' },
    fallTime: { default: 0.34, min: 0.2, max: 0.44, about: 'Seconds the droplet takes to fall to the floor.' },
    poolRadius: { default: 0.58, min: 0.4, max: 0.8, about: 'Radius of the colour pool and ripples on the floor.' },
    specks: { default: 24, min: 8, max: 42, about: 'How many sparkle motes rise from the splash and drift off the outline.' },
  },
  variants: {
    neonSign: {
      about: 'A thick pulsing neon outline in hot pink and cyan for a glowing sign-like colour picker.',
      colors: { primary: '#ff3ea5', secondary: '#66108a', accent: '#39efff', core: '#fff6d0' },
      params: { lineWidth: 0.1, pulse: 1, lean: 0.46, specks: 38 },
    },
    quickDip: {
      about: 'A small upright dropper that dips fast and spills a tight pool.',
      params: { size: 0.82, lean: 0.08, dropSize: 0.075, fallTime: 0.2, poolRadius: 0.42, specks: 10, pulse: 0.3 },
      speed: 1.25,
    },
    deepSample: {
      about: 'A large leaning dropper that slowly releases a big drop into a wide pool.',
      params: { size: 1.2, lean: 0.48, dropSize: 0.14, fallTime: 0.44, poolRadius: 0.76, specks: 36, lineWidth: 0.08 },
      speed: 0.85,
    },
    quietEdge: {
      about: 'A thin still outline with few sparkles for a subtle interface highlight.',
      params: { lineWidth: 0.042, pulse: 0, specks: 8, dropSize: 0.085, poolRadius: 0.45 },
    },
  },
  build(fx) {
    const { size, lean, lineWidth, pulse, dropSize, fallTime, poolRadius, specks } = fx.p as Record<Knob, number>;
    const k = Math.sqrt(fx.intensity);
    const phase = fx.rand.range(0, TAU);
    const tilt = lean + fx.rand.range(-0.05, 0.05);
    const spotX = SPOT_X * k * size;
    const tipH = TIP * k * size;
    const R = poolRadius * k;
    const landT = 0.56 + fallTime;
    const dropAt = 0.4;
    const dropDur = DETACH + fallTime + SETTLE;
    const holdA = 0.42;
    const holdB = 1.62;

    /** Quick pop-in scale and settle, in seconds. */
    const pop = (t: number): number => {
      const grow = 0.62 + 0.38 * ease.outCubic(clamp01(t / 0.165));
      const settle = 0.055 * Math.sin(Math.PI * clamp01((t - 0.11) / 0.28));
      return grow + settle;
    };
    /** Breathing pulse while the outline holds, with a bump when the drop lands, in seconds. */
    const breathing = (t: number): number => {
      const win = clamp01((t - holdA) / 0.14) * clamp01((holdB - t) / 0.18);
      const wave = Math.sin(((t - holdA) / (holdB - holdA)) * Math.PI * 2 * 2.5 + phase);
      const hit = Math.exp(-((t - landT) ** 2) / 0.02);
      return 1 + pulse * (0.045 * wave * win + 0.075 * hit);
    };
    const scaleAt = (t: number): number => k * size * pop(t) * breathing(t);
    const propSize = (u: number): number => scaleAt(u * DURATION);
    const propAlpha = keys([0, 0], [0.05, 1], [0.8, 1], [0.94, 0], [1, 0]);
    const prop = {
      pos: [spotX, 0, tipH] as Vec3,
      size: propSize,
      tilt,
      rot: 0.85,
      variation: 0,
      fallback: 'none' as const,
    };

    // The eyedropper: rubber bulb, collar band and glass tube, each a lathe solid leaning over the picked spot.
    fx.mesh({
      ...prop, name: 'dropper', geometry: BULB_SOLID, alpha: propAlpha,
      color: 'primary', color2: 'secondary', color3: 'accent', rim: 0.9, emissive: 0.16,
    });
    fx.mesh({
      ...prop, name: 'dropper', geometry: COLLAR_SOLID, alpha: propAlpha,
      color: 'core', color2: 'secondary', color3: 'core', rim: 0.95, emissive: 0.3,
    });
    fx.mesh({
      ...prop, name: 'dropper', geometry: TUBE_SOLID, alpha: propAlpha,
      color: 'primary', color2: 'secondary', color3: 'core', rim: 0.95, emissive: 0.24,
    });

    // Glow outline: a solid halo band standing round the silhouette, tracing in from the tip with a glowing edge.
    const lowerBand = outlineBand(SPLIT, lineWidth, true);
    const upperBand = outlineBand(SPLIT, lineWidth, false);
    fx.mesh({
      ...prop, name: 'outline', geometry: lowerBand,
      erode: keys([0, 1], [0.2, 0], [0.78, 0], [0.94, 1], [1, 1]),
      color: 'accent', color2: 'primary', color3: 'core', rim: 0.95, emissive: 0.6,
    });
    const upperDur = DURATION - OUTLINE_AT;
    fx.mesh({
      ...prop, name: 'outline', geometry: upperBand, at: OUTLINE_AT, dur: upperDur,
      size: u => scaleAt(OUTLINE_AT + u * upperDur),
      erode: keys([0, 1], [0.05, 1], [0.25, 0], [0.75, 0], [0.94, 1], [1, 1]),
      color: 'accent', color2: 'primary', color3: 'core', rim: 0.95, emissive: 0.6,
    });

    // The colour droplet: swells at the tip, lets go, falls under acceleration and melts into the floor pool.
    const uDetach = DETACH / dropDur;
    const uLand = (DETACH + fallTime) / dropDur;
    const dropScale = (u: number): number => {
      if (u <= uDetach) return 0.06 + 0.94 * ease.outCubic(u / uDetach);
      if (u <= uLand) return 1 + 0.06 * ((u - uDetach) / (uLand - uDetach));
      return Math.max(0, 1.06 * (1 - ((u - uLand) / (1 - uLand)) ** 1.6));
    };
    const dropPos = (u: number): Vec3 => {
      const s = k * dropSize * dropScale(u);
      const hang = tipH - DROP_TOP * s;
      const rest = DROP_BOTTOM * s;
      const q = clamp01((u - uDetach) / (uLand - uDetach));
      return [spotX, 0, hang + (rest - hang) * q * q];
    };
    fx.mesh({
      name: 'drop', geometry: DROPLET_SOLID, at: dropAt, dur: dropDur,
      pos: dropPos, size: u => k * dropSize * dropScale(u), variation: 0, fallback: 'none',
      color: 'accent', color2: 'secondary', color3: 'core', rim: 1, emissive: 0.55,
    });

    // Sampled colour pool on the floor and two expanding ripples.
    const poolPos: Vec2 = [spotX, 0];
    const growDisc = (u: number): number => 0.12 + 0.88 * ease.outCubic(clamp01(u / 0.3));
    fx.shape(disc, {
      name: 'pool', space: 'ground', at: landT, dur: POOL_DUR, pos: poolPos,
      size: (u: number) => (R * growDisc(u)) / 0.8,
      alpha: keys([0, 0], [0.05, 1], [0.4, 0.9], [0.75, 0.55], [1, 0]),
      color: 'secondary', color2: 'accent', glow: 0.3, p: { radius: 0.8, hole: -0.1, bloom: 1 },
    });
    const ripple1 = (u: number): number => 0.2 + 1.12 * ease.outCubic(clamp01(u));
    fx.shape(ring, {
      name: 'pool', space: 'ground', at: landT, dur: 0.8, pos: poolPos,
      size: (u: number) => (R * ripple1(u)) / 0.68,
      alpha: keys([0, 0], [0.06, 1], [0.55, 0.9], [1, 0]),
      color: 'core', color2: 'accent', glow: 0.7,
      p: { radius: 0.68, width: 0.11 },
    });
    const ripple2 = (u: number): number => 0.15 + 0.77 * ease.outCubic(clamp01(u));
    fx.shape(ring, {
      name: 'pool', space: 'ground', at: landT + 0.08, dur: 0.74, pos: poolPos,
      size: (u: number) => (R * ripple2(u)) / 0.68,
      alpha: keys([0, 0], [0.08, 1], [0.6, 0.8], [1, 0]),
      color: 'secondary', color2: 'primary', glow: 0.55,
      p: { radius: 0.68, width: 0.088 },
    });

    // Sparkle motes: a fountain off the landing splash and a drift off the outline, spread in depth.
    const fountainCount = Math.max(2, Math.round(specks * fx.intensity));
    fx.sprites({
      name: 'specks', sprite: 'spark', at: landT, emit: 0.38, count: fountainCount,
      from: { shape: 'disc', r: 0.12 * k, at: [spotX, 0.06 * k] },
      flight: { from3d: { shape: 'sphere', at: [spotX, 0.1 * k, 0], r: 0.14 * k } },
      dir: Math.PI / 2, spread: 1.15, speed: [0.45 * k, 1.25 * k], gravity: -0.5, drag: 1.15,
      life: [0.36, 0.62], size: [0.032 * k, 0.068 * k], aspect: [1.3, 2.2], rot: 'velocity',
      sizeOver: keys([0, 0], [0.12, 1], [0.65, 0.75], [1, 0]),
      alphaOver: fade(0.1, 0.45), color: ['core', 'accent', 'primary'], glow: 0.85,
      depthOffset: p => (p.r[3] - 0.5) * 0.45 * k * p.u,
    });
    const outlineCount = Math.max(2, Math.round(specks * 0.45 * fx.intensity));
    fx.sprites({
      name: 'specks', sprite: 'mote', at: 0.1, emit: 0.6, count: outlineCount,
      from: { shape: 'line', from: [spotX - 0.12 * k, 0.15 * k], to: [spotX + 0.34 * k, 1.15 * k] },
      flight: { from3d: { shape: 'sphere', at: [spotX + 0.1 * k, 0.65 * k, 0], r: 0.35 * k } },
      dir: Math.PI / 2 + 0.25, spread: 0.8, speed: [0.18 * k, 0.5 * k], gravity: -0.22, drag: 1,
      life: [0.4, 0.66], size: [0.022 * k, 0.045 * k], alphaOver: fade(0.15, 0.5),
      color: ['core', 'accent', 'secondary'], glow: 0.8,
      depthOffset: p => (p.r[3] - 0.5) * 0.5 * k * p.u,
      wobble: { amp: 0.015 * k, freq: 5 },
    });

    fx.signal('picked', landT);
    fx.sound('click', { at: 0.05, volume: 0.32, pitch: 1.3 });
    fx.sound('sparkle', { at: 0.4, volume: 0.28, pitch: 1.15 });
    fx.sound('drip', { at: landT, volume: 0.55, pitch: 1.1 });
    fx.sound('chime', { at: landT + 0.04, volume: 0.2, pitch: 1.3 });
  },
});
