import { clamp01, defineEffect, ease, keys, lerp, TAU } from '../../core/index.ts';
import type { Fx, Vec3 } from '../../core/index.ts';
import { disc } from '../../shapes/basic.ts';

type Params = 'radius' | 'steps' | 'trail' | 'arcWidth' | 'needleLength' | 'snap' | 'rimSpan' | 'weight';

const TOP = Math.PI / 2;
const DURATION = 3;

// Solid dial plate, turned around the viewer axis in the view plane: outline radius 1, thickness 0.15.
const PLATE_SOLID = {
  kind: 'lathe' as const,
  segments: 28,
  profile: [
    [0, -0.075],
    [1, -0.035],
    [1, 0.045],
    [0.93, 0.075],
    [0, 0.075],
  ] as const,
};

// Raised central hub that pins the needle.
const HUB_SOLID = {
  kind: 'lathe' as const,
  segments: 16,
  profile: [
    [0, -0.06],
    [1, 0],
    [1, 0.14],
    [0, 0.2],
  ] as const,
};

/** Shared builder for the normal and the calm (reduced-motion) play, so parts, colours and sounds never drift apart. */
function make(fx: Fx<Params>, calm: boolean): void {
  const p = fx.p;
  const k = Math.sqrt(fx.intensity);
  const soft = fx.look.edge > 0.2;
  const R = p.radius * k;
  const weight = p.weight;
  const N = Math.max(2, Math.round(p.steps));
  const T = Math.max(1, Math.min(N, Math.round(p.trail)));
  const stepAngle = TAU / N;
  // Each play mounts the tick ring at a slightly different angle and starts the needle on a different step.
  const startTick = fx.rand.int(N);
  const tilt = fx.rand.range(-0.14, 0.14) * stepAngle;

  const tickAngle = (idx: number): number => TOP + tilt - idx * stepAngle;

  const snap = clamp01(p.snap);
  const posAt = (u: number): number => {
    if (calm) return u * N;
    const t = u * N;
    const idx = Math.floor(t);
    return idx + ease.outCubic(clamp01((t - idx) / snap));
  };

  // A soft beat that starts at zero on each tick and is gone before the next: continuous across the loop seam.
  const pulseAt = (u: number): number => {
    const t = u * N;
    const f = t - Math.floor(t);
    return f < 0.82 ? Math.sin(Math.PI * (f / 0.82)) ** 1.4 : 0;
  };

  // Radii and heights in the dial's own plane (z is toward the viewer, in front of the plate face).
  const rFace = R * 0.97;
  const rBezel = R * 0.985;
  const rArc = R * 0.855;
  const tickIn = R * 0.64;
  const tickOut = R * 0.78;
  const rTip = R * p.needleLength;
  const rTail = -R * 0.16;
  const rHub = R * 0.085;
  const wBezel = R * 0.075 * weight;
  const wTick = R * 0.058 * weight;
  const wArc = R * 0.085 * weight;
  const wRim = R * 0.13 * weight;
  const wNeedle = R * 0.1 * weight;
  const zBezel = R * 0.085;
  const zTick = R * 0.095;
  const zArc = R * 0.125;
  const zRim = R * 0.112;
  const zNeedle = R * 0.15;
  const zHub = R * 0.162;

  const close = {
    size: keys([0, 1], [0.06, 1], [0.5, 0], [1, 0]),
    alpha: keys([0, 1], [0.22, 1], [0.55, 0], [1, 0]),
  };

  // 1. The dial: a solid turned plate standing upright in space, its face toward the viewer.
  fx.mesh({
    name: 'dial',
    space: 'view',
    geometry: PLATE_SOLID,
    size: rFace,
    color: 'secondary',
    color2: 'primary',
    color3: 'accent',
    rim: 0.5,
    emissive: soft ? 0.06 : 0.02,
    close,
    fallback: {
      shape: disc,
      spec: {
        size: rFace * 1.033,
        color: 'secondary',
        color2: 'primary',
        color3: 'accent',
        glow: soft ? 0.06 : 0,
        p: { radius: 0.94, hole: -0.1, bloom: 0.25 },
        close,
      },
    },
  });

  // 2. The bezel ring around the rim of the plate.
  fx.ribbon({
    name: 'bezel',
    segments: 40,
    path: (s): Vec3 => {
      const a = -TOP + s * TAU;
      return [Math.cos(a) * rBezel, Math.sin(a) * rBezel, zBezel];
    },
    width: (u) => wBezel * (0.92 + 0.16 * pulseAt(u)),
    taper: () => 1,
    color: 'accent',
    glow: soft ? 0.32 : 0,
    close,
  });

  // 3. The tick marks around the dial, as tapered radial spindles on the face of the plate.
  fx.ribbon({
    name: 'ticks',
    segments: N * 4,
    path: (s): Vec3 => {
      const c = Math.min(N - 1e-9, s * N);
      const idx = Math.floor(c);
      const q = c - idx;
      if (q <= 0.5) {
        const r = lerp(tickIn, tickOut, q * 2);
        const a = tickAngle(idx);
        return [Math.cos(a) * r, Math.sin(a) * r, zTick];
      }
      const f = (q - 0.5) / 0.5;
      const a = tickAngle(idx + f);
      const r = lerp(tickOut, tickIn, f);
      return [Math.cos(a) * r, Math.sin(a) * r, zTick];
    },
    width: (u) => wTick * (0.78 + 0.4 * pulseAt(u)),
    taper: (s) => {
      const c = s * N;
      const q = c - Math.floor(c);
      return q <= 0.5 ? Math.pow(Math.sin(Math.PI * q * 2), 0.55) : 0;
    },
    color: 'accent',
    glow: soft ? 0.45 : 0,
    close,
  });

  // 4. The needle: a pointed blade with a counterweight tail, snapped one step around on each tick.
  fx.ribbon({
    name: 'needle',
    segments: 8,
    path: (s, u): Vec3 => {
      const a = tickAngle(startTick + posAt(u));
      const r = lerp(rTail, rTip, s);
      return [Math.cos(a) * r, Math.sin(a) * r, zNeedle];
    },
    width: wNeedle,
    taper: (s) => Math.min(1, s / 0.12) * Math.pow(1 - s, 0.42),
    color: ['accent', 'core'],
    glow: soft ? 0.6 : 0,
    close,
  });

  // 5. A fixed bright rim arc that stays at twelve o'clock while the needle moves; it breathes on every tick.
  const rimHalf = p.rimSpan / 2;
  fx.ribbon({
    name: 'rimArc',
    segments: 12,
    path: (s): Vec3 => {
      const a = TOP + rimHalf - s * p.rimSpan;
      const rr = R * 0.995;
      return [Math.cos(a) * rr, Math.sin(a) * rr, zRim];
    },
    width: (u) => wRim * (0.86 + 0.28 * pulseAt(u)),
    taper: (s) => Math.pow(Math.sin(Math.PI * s), 0.45),
    color: ['accent', 'core', 'accent'],
    glow: soft ? 0.7 : 0,
    close,
  });

  // 6. Short arcs that step one tick around the dial on every tick, with a short trail behind the newest arc.
  const arcSpan = p.arcWidth * stepAngle;
  const arcHalf = arcSpan / 2;
  const span = (T - 1) * stepAngle + arcSpan;
  fx.ribbon({
    name: 'stepArcs',
    segments: T * 10,
    path: (s, u): Vec3 => {
      const a = tickAngle(startTick + posAt(u)) + (T - 1) * stepAngle + arcHalf - s * span;
      return [Math.cos(a) * rArc, Math.sin(a) * rArc, zArc];
    },
    width: wArc,
    taper: (s) => {
      let best = 0;
      for (let j = 0; j < T; j += 1) {
        const c = ((T - 1 - j) * stepAngle + arcHalf) / span;
        const d = Math.abs(s - c) / (arcHalf / span);
        if (d < 1) {
          const e = Math.cos(d * Math.PI / 2);
          if (e > best) best = e;
        }
      }
      return Math.pow(best, 0.45);
    },
    color: ['accent', 'accent', 'core'],
    glow: soft ? 0.65 : 0,
    close,
  });

  // 7. The hub that pins the needle, a raised boss in front of the plate face.
  fx.mesh({
    name: 'hub',
    space: 'view',
    geometry: HUB_SOLID,
    size: rHub,
    pos: [0, 0, zHub],
    color: 'core',
    color2: 'accent',
    color3: 'primary',
    rim: 0.6,
    emissive: soft ? 0.28 : 0.08,
    close,
    fallback: {
      shape: disc,
      spec: {
        pos: [0, 0],
        size: rHub * 1.111,
        color: 'core',
        color2: 'accent',
        color3: 'primary',
        glow: soft ? 0.2 : 0,
        p: { radius: 0.9, hole: -0.1, bloom: 0.3 },
        close,
      },
    },
  });

  for (let i = 0; i < N; i += 1) {
    fx.sound('tick', { at: (i * DURATION) / N, pitch: i % 2 ? 1.12 : 0.96, volume: 0.2 });
  }
}

export default defineEffect({
  id: 'ui.ticking-dial-arcs',
  title: 'Ticking dial arcs',
  category: 'ui',
  use: 'Place at the centre of a gauge or clock dial to frame a ticking needle with short arcs stepping around the rim.',
  find: {
    en: ['arcs ticking around a dial', 'stepping arcs around gauge', 'dial with short arcs and needle', 'ticking rim arcs', 'clock dial stepping segments'],
    zh: ['绕着表盘跳动的弧线', '表盘短弧依次跳动', '指针表盘刻度弧', '仪表盘跳动弧段'],
  },
  events: ['objective', 'ui.target'],
  timing: 'loop',
  duration: DURATION,
  release: 0.6,
  extent: 1.5,
  extentMax: 2,
  kind: 'hud',
  objects: ['dial', 'bezel', 'ticks', 'hub'],
  params: {
    radius: { default: 1.35, min: 1, max: 1.75, about: 'Half-size of the dial face in effect units.' },
    steps: { default: 12, min: 6, max: 18, about: 'Number of tick marks, and of steps the needle takes in one turn.' },
    trail: { default: 4, min: 1, max: 7, about: 'How many short arcs trail behind the newest arc; 1 leaves a single stepping arc.' },
    arcWidth: { default: 0.55, min: 0.25, max: 0.8, about: 'Length of each short arc as a share of the gap between two ticks.' },
    needleLength: { default: 0.62, min: 0.42, max: 0.8, about: 'How far the needle reaches toward the ticks, as a share of the dial radius.' },
    snap: { default: 0.3, min: 0.12, max: 0.62, about: 'Share of each tick the needle takes to snap to the next mark; the rest it holds.' },
    rimSpan: { default: 0.8, min: 0.45, max: 1.2, about: 'Angular width in radians of the rim arc that stays at twelve o clock.' },
    weight: { default: 1, min: 0.7, max: 1.45, about: 'Thickness of the bezel, tick marks, arcs and needle.' },
  },
  variants: {
    stopwatch: {
      about: 'A stripped stopwatch with eight heavy ticks, a wide rim arc and a short two-arc trail.',
      colors: ['#9fd8ff', '#15366b', '#6ee7ff', '#ffffff'],
      params: { steps: 8, trail: 2, arcWidth: 0.7, needleLength: 0.78, rimSpan: 0.7, weight: 1.35 },
    },
    midnight: {
      about: 'A slower, deep-blue gauge with a long fading trail of short arcs.',
      colors: ['#7fb0ff', '#101f52', '#3aa0ff', '#dfefff'],
      speed: 0.75,
      params: { trail: 6, arcWidth: 0.42, rimSpan: 1.1, snap: 0.5, weight: 0.9 },
    },
    thin: {
      about: 'A sparse thin-lined dial with no bezel, ticks or hub, leaving only the stepping arcs and needle.',
      parts: { bezel: { off: true }, ticks: { off: true }, hub: { off: true } },
      params: { weight: 0.72, trail: 3, arcWidth: 0.4, rimSpan: 0.55 },
    },
    rapid: {
      about: 'A fast sweep of eighteen close ticks with a tight three-arc trail and a long needle.',
      speed: 1.5,
      params: { steps: 18, trail: 3, snap: 0.2, needleLength: 0.8, weight: 0.9 },
    },
  },
  build(fx) { make(fx, false); },
  reduced(fx) { make(fx, true); },
});
