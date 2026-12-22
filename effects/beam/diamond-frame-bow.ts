import { clamp01, defineEffect, ease, keys } from '../../core/index.ts';
import { burst, glow, ring } from '../../shapes/basic.ts';
import { gussetPlate } from '../../shapes/diamond-frame-gusset.ts';

type P = 'span' | 'thickness' | 'bow' | 'squash' | 'loadTime' | 'rebound' | 'sparks' | 'dust';
type Builder = Parameters<Parameters<typeof defineEffect>[0]['build']>[0];

const DUR = 3;
/** Seconds for the frame to spring up from the floor at the start. */
const OPEN = 0.16;
/** Seconds the frame shrinks away at the end. */
const EXIT = 0.45;
/** Seconds the frame holds its bent shape at full load before it springs back. */
const HOLD = 0.14;
/** Octagon radius of gussetPlate, as a fraction of its quad half-size. */
const GUSSET_RADIUS = 0.86;

/** A regular octagonal gusset plate: outline in right/up, real thickness along away. */
function octagon(): { kind: 'extrude'; outline: readonly [number, number][]; depth: number; bevel: number } {
  const outline: [number, number][] = [];
  for (let i = 0; i < 8; i += 1) {
    const a = ((i + 0.5) * Math.PI) / 4;
    outline.push([Math.cos(a), Math.sin(a)]);
  }
  return { kind: 'extrude', outline, depth: 0.82, bevel: 0.07 };
}
const PLATE = octagon();

const smooth = (t: number): number => ease.smooth(clamp01(t));

/** Shared by build and reduced so parts, colours and sounds never drift apart. */
function make(fx: Builder, calm: boolean): void {
  const { span, thickness, bow, squash, loadTime, rebound, sparks, dust } = fx.p as Record<P, number>;
  const k = Math.sqrt(fx.intensity);
  const soft = fx.look.edge > 0.2;

  // Frame measurements in effect units. R is the half diagonal at rest; the bottom plate rests on the floor.
  const R = span * k;
  const barW = thickness * k;
  const plateR = barW * 0.72;
  const foot = plateR * 0.93;
  const CY = foot + R;
  const shiver = fx.rand.range(0.8, 1.25);
  const phase = fx.rand.range(0, Math.PI * 2);

  // The frame springs up from the floor at the start and shrinks away to nothing at the end.
  const env = (t: number): number => ease.outCubic(clamp01(t / OPEN)) * smooth((DUR - t) / EXIT);
  const leave = (t: number): number => smooth((DUR - t) / (EXIT * 1.15));

  // Load strain: 0 at rest, 1 at full load, briefly below 0 as the frame springs past its rest shape.
  const strain = (t: number): number => {
    if (t <= 0) return 0;
    if (t < loadTime) {
      const p = smooth(t / loadTime);
      const tremble = calm ? 0 : 0.02 * shiver * Math.sin(t * 36 + phase) * p * p * p;
      return p + tremble;
    }
    const tau = t - loadTime;
    if (tau < HOLD) {
      const h = tau / HOLD;
      return calm ? 1 : 1 + 0.014 * shiver * Math.sin(t * 52 + phase) * (1 - 0.4 * h);
    }
    const rel = tau - HOLD;
    if (calm) return Math.exp(-4.2 * rel);
    const decay = 2.4 + 4.6 * (1 - rebound);
    const freq = 2.2 + 6.6 * rebound;
    const osc = Math.exp(-decay * rel) * Math.cos(freq * rel);
    return osc < 0 ? osc * 0.55 : osc;
  };

  // Corners clockwise from the top: top, right, bottom, left. The bottom corner stays planted on the floor.
  const corners = (t: number): readonly (readonly [number, number])[] => {
    const s = strain(t);
    const h = R * (1 - squash * s);
    const L = Math.SQRT2 * R;
    const w = Math.sqrt(Math.max(0.05 * R * R, L * L - h * h));
    return [[0, foot + 2 * h], [w, foot + h], [0, foot], [-w, foot + h]];
  };

  // One point of a beam: the straight side between two corners, bowed outward in the frame plane and arched
  // toward the viewer in depth. Returns [right, height, toward viewer].
  const beam = (side: number, q: number, t: number): [number, number, number] => {
    const c = corners(t);
    const A = c[side]!;
    const B = c[(side + 1) % 4]!;
    const inv = 1 / (Math.SQRT2 * R);
    const dx = (B[0] - A[0]) * inv;
    const dy = (B[1] - A[1]) * inv;
    const s = strain(t);
    const mid = Math.sin(Math.PI * q);
    const flex = mid * mid;
    const out = bow * k * s * flex;
    const arch = bow * k * 0.85 * s * flex;
    const e = env(t);
    return [
      (A[0] + (B[0] - A[0]) * q - dy * out) * e,
      (A[1] + (B[1] - A[1]) * q + dx * out) * e,
      arch * e,
    ];
  };

  const joint = (i: number, t: number): [number, number, number] => {
    const c = corners(t)[i]!;
    const e = env(t);
    return [c[0] * e, c[1] * e, 0];
  };
  const topAt = (t: number): [number, number, number] => joint(0, t);

  // 1. The diamond frame: four solid beams flexing in space, joined by extruded gusset plates at its corners.
  for (let side = 0; side < 4; side += 1) {
    fx.ribbon({
      name: 'frame', segments: 20, dur: DUR,
      path: (q, u) => beam(side, q, u * DUR),
      width: (u) => barW * env(u * DUR),
      alpha: (u) => leave(u * DUR),
      taper: (q) => 0.86 + 0.14 * Math.sin(Math.PI * q),
      color: ['secondary', 'primary', 'accent', 'primary', 'secondary'],
      glow: soft ? 0.36 : 0.12,
    });
  }
  for (let i = 0; i < 4; i += 1) {
    fx.mesh({
      name: 'joints', geometry: PLATE, size: (u) => plateR * env(u * DUR),
      pos: (u) => {
        const p = joint(i, u * DUR);
        return [p[0], 0, p[1]];
      },
      variation: 0, rot: 0, tilt: 0,
      color: 'primary', color2: 'secondary', color3: 'accent',
      rim: 0.5, emissive: soft ? 0.09 : 0.03,
      fallback: {
        shape: gussetPlate,
        spec: {
          dur: DUR,
          pos: (u) => {
            const p = joint(i, u * DUR);
            return [p[0], p[1]];
          },
          size: (u) => (plateR * env(u * DUR)) / GUSSET_RADIUS,
          color: 'primary', color2: 'secondary', color3: 'accent',
          glow: soft ? 0.22 : 0.05,
          p: { radius: GUSSET_RADIUS, rim: 0.58, hub: 0.2 },
        },
      },
    });
  }

  // 2. Pressure: a flare of force at the top corner where the load lands, at the moment the frame yields.
  const pressAt = Math.max(0.01, loadTime - 0.07);
  const pressDur = 0.5;
  fx.shape(burst, {
    name: 'pressure', at: pressAt, dur: pressDur,
    pos: (u) => topAt(pressAt + u * pressDur),
    size: (u) => k * (0.26 + 0.36 * ease.outCubic(clamp01(u / 0.32))) * (1 - smooth((u - 0.42) / 0.58)),
    rot: (u) => 0.25 + u * 0.35,
    color: 'core', color2: 'accent', glow: soft ? 0.8 : 0.2,
    p: { radius: (u) => 0.34 + 0.6 * ease.outCubic(clamp01(u / 0.36)), spikes: 9, sharp: 1.45, inner: 0.3, jitter: 0.45 },
  });
  if (soft) {
    fx.shape(glow, {
      name: 'pressure', at: pressAt, dur: pressDur + 0.12,
      pos: (u) => topAt(pressAt + Math.min(1, u) * 0.42),
      size: (u) => k * 0.72 * Math.sin(Math.PI * clamp01(u)) ** 0.7,
      color: 'accent', color2: 'core', glow: 0.9,
      alpha: (u) => 0.8 * Math.sin(Math.PI * clamp01(u)),
    });
  }
  fx.light({
    name: 'pressure', color: 'core', radius: (span * 2.4 + 0.7) * k,
    pos: [0, foot + R * 1.42, 0.22],
    intensity: (u) => {
      const t = u * DUR;
      if (t < loadTime) return 0.55 * smooth((t - 0.05) / Math.max(0.12, loadTime - 0.05)) * k;
      const tau = (t - loadTime) / 0.42;
      return tau >= 1 ? 0 : (1 - tau) ** 2 * 2.4 * k;
    },
  });

  // 3. Stress sparks flung off the bending frame through space.
  fx.sprites({
    name: 'stress', sprite: 'spark',
    count: Math.max(1, Math.round(sparks * fx.intensity)), at: loadTime, emit: 0.42, life: [0.32, 0.62],
    from: { shape: 'ring', r: R * 1.02, at: [0, CY] },
    flight: { from3d: { shape: 'sphere', at: [0, CY, 0], r: R * 0.85 } },
    dir: Math.PI / 2, spread: 2.5, speed: [0.45 * k, 1.45 * k], drag: 1.7, gravity: 0.6 * k,
    size: [0.05 * k, 0.095 * k], aspect: [2.1, 3.4],
    sizeOver: keys([0, 1], [0.55, 0.72], [1, 0]),
    alphaOver: keys([0, 0.95], [0.5, 0.72], [1, 0]),
    color: ['core', 'accent', 'primary'], glow: 0.95,
  });

  // 4. Dust and chips shaken off the base and the frame, lifted as the load gives.
  fx.sprites({
    name: 'dust', sprite: 'puff',
    count: Math.max(1, Math.round(dust * fx.intensity)), at: Math.max(0.02, loadTime - 0.05), emit: 0.46, life: [0.4, 0.64],
    from: { shape: 'arc', r: R * 0.42, a0: 0.12, a1: Math.PI - 0.12, at: [0, 0.04] },
    flight: { from3d: { shape: 'sphere', at: [0, 0.18 * k, 0], r: 0.15 * k } },
    dir: Math.PI / 2, spread: 2.2, speed: [0.45 * k, 1.2 * k], drag: 2, gravity: -0.3 * k,
    wobble: { amp: 0.035 * k, freq: 2.6 },
    size: [0.1 * k, 0.21 * k], sizeOver: keys([0, 0.25], [0.18, 1], [1, 0]),
    alphaOver: keys([0, 0], [0.12, 0.9], [0.55, 0.62], [1, 0]),
    color: ['primary', 'secondary'], glow: 0.35,
  });

  // 5. A contact ring on the floor: tight under the base as the load builds, then a ripple where it yields.
  const ringDur = Math.min(DUR - 0.05, loadTime + 0.62);
  fx.shape(ring, {
    name: 'groundRing', space: 'ground', pos: [0, 0], dur: ringDur,
    size: R * 0.78,
    color: 'primary', color2: 'accent', glow: soft ? 0.5 : 0.12,
    p: {
      radius: (u) => {
        const t = u * ringDur;
        const load = smooth(t / loadTime);
        const burst = ease.outCubic(clamp01((t - loadTime) / 0.4));
        return 0.3 + 0.1 * load + 0.52 * burst;
      },
      width: (u) => {
        const t = u * ringDur;
        const burst = smooth(clamp01((t - loadTime) / 0.4));
        return (0.09 + 0.045 * smooth(clamp01(t / loadTime))) * (1 - 0.86 * burst);
      },
      bloom: 1,
    },
    alpha: (u) => {
      const t = u * ringDur;
      const come = smooth(clamp01(t / OPEN));
      const go = 1 - smooth(clamp01((t - loadTime - 0.1) / (ringDur - loadTime - 0.1)));
      return come * go;
    },
  });

  // Sound and feel: a creak as the load builds, the heavy yield, a small ping as the frame springs back.
  fx.sound('hit', { at: Math.max(0.04, loadTime * 0.52), volume: 0.22, pitch: 0.62 });
  fx.sound('heavy', { at: loadTime, volume: 0.44, pitch: 0.72 });
  fx.sound('pop', { at: Math.min(DUR - 0.3, loadTime + HOLD + 0.02), volume: 0.26, pitch: 1.22 });
  fx.feel({ at: loadTime, shake: 0.12, zoom: 0.03 });
}

export default defineEffect({
  id: 'beam.diamond-frame-bow',
  title: 'Diamond frame bowing under pressure',
  category: 'beam',
  use: 'Place at the foot of a diamond-shaped strut frame when a load presses on its top corner and its sides flex.',
  find: {
    en: ['diamond frame bowing under pressure', 'diamond truss flexing under load', 'rhombus frame bending', 'frame sides buckling under load', 'diamond frame stress'],
    zh: ['菱形框架受压弯曲', '菱形桁架受力变形', '框架两侧受压外鼓', '菱形结构承重', '框架受载'],
  },
  events: ['hit.heavy'],
  timing: 'once', duration: DUR, center: [0, 1], extent: 1.85, extentMax: 2.7,
  kind: 'deform', objects: ['frame', 'joints'],
  params: {
    span: { default: 1.05, min: 0.8, max: 1.45, about: 'Half diagonal of the diamond frame at rest.' },
    thickness: { default: 0.2, min: 0.13, max: 0.3, about: 'Thickness of the beams and their corner plates.' },
    bow: { default: 0.28, min: 0.12, max: 0.5, about: 'How far each beam bows outward at full load.' },
    squash: { default: 0.18, min: 0.06, max: 0.4, about: 'How much the top corner sinks at full load.' },
    loadTime: { default: 1.25, min: 0.8, max: 1.7, about: 'Seconds the load takes to bend the frame to its limit.' },
    rebound: { default: 0.65, min: 0, max: 1, about: 'How far the frame springs back and wobbles after the load gives.' },
    sparks: { default: 24, min: 8, max: 44, about: 'Stress sparks flung off the bending frame.' },
    dust: { default: 20, min: 6, max: 32, about: 'Dust puffs shaken off the base and the frame.' },
  },
  variants: {
    heavyPress: {
      about: 'A deep, slow sag under a crushing load with steel-blue plates and a dense spray of sparks.',
      params: { span: 1.15, thickness: 0.25, bow: 0.5, squash: 0.4, loadTime: 1.65, rebound: 0.35, sparks: 40, dust: 28 },
      colors: ['#6fa8d6', '#1d3b5c', '#ffd166', '#f2fbff'],
    },
    springy: {
      about: 'A taut, light frame that sags only a little and snaps back with a lively bounce.',
      params: { span: 1, thickness: 0.16, bow: 0.24, squash: 0.16, loadTime: 0.9, rebound: 1, sparks: 18, dust: 12 },
      colors: ['#7ef0b0', '#155b4e', '#fff27a', '#f6fff0'],
    },
    compact: {
      about: 'A small, quick diamond frame that flexes and settles cleanly in a tight space.',
      params: { span: 0.8, thickness: 0.16, bow: 0.2, squash: 0.22, loadTime: 0.85, rebound: 0.45, sparks: 12, dust: 8 },
      speed: 1.35,
      colors: ['#c9a0ff', '#3d2366', '#ff9cd0', '#fff4ff'],
    },
  },
  build(fx) { make(fx, false); },
  reduced(fx) { make(fx, true); },
});
