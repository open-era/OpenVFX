import { clamp01, defineEffect, ease, fade, keys, ramp, TAU } from '../../core/index.ts';
import type { Fx, Vec2, Vec3 } from '../../core/index.ts';
import { disc, ring } from '../../shapes/basic.ts';

type Params = 'tailLength' | 'gauge' | 'hubSize' | 'swing' | 'bounceRate' | 'damping' | 'sparks' | 'steam';

// The tail is four turned-out sleeves nested like a telescope, all hinged on one axle at the hub top.
// Their rest pose follows a single curved spine in the right-height plane; each sleeve lags the one before it
// by a fixed phase, so the bounce travels from the root to the tip while the inner sleeves stay inside the outer.
const PHI0 = 1.04; // rest angle of the spine from +x, radians
const CURL0 = 0.60; // curl of the spine per design unit of tail length
const HUB_H = 0.52; // hub height at hubSize 1
const PHASE = 0.085; // phase lag per section, radians of the bounce
const AMP = [0.58, 0.615, 0.65, 0.685] as const;
const TIP_D = 1.18; // distal end of the tip sleeve along the spine, design units
const BEAD_D = 1.185; // beacon at the tip of the whip

interface Sleeve {
  readonly depth: number;
  readonly bevel: number;
  readonly n: number;
  readonly st: readonly Vec2[];
}

// Stations of [distance along the spine, half-width] for the four sleeves, root first.
// Each free sleeve clears the next one by more than its own length times the largest relative angle,
// so the bent tail never shows a sleeve poking through a side wall.
const SLEEVES: readonly Sleeve[] = [
  { depth: 0.36, bevel: 0.012, n: 16, st: [[0, 0.175], [0.10, 0.160], [0.20, 0.150], [0.28, 0.175], [0.34, 0.225], [0.37, 0.235], [0.40, 0.215]] },
  { depth: 0.25, bevel: 0.02, n: 16, st: [[0, 0.080], [0.12, 0.082], [0.30, 0.086], [0.40, 0.106], [0.45, 0.132], [0.50, 0.178], [0.55, 0.165], [0.60, 0.145], [0.65, 0.185], [0.70, 0.170]] },
  { depth: 0.16, bevel: 0.015, n: 16, st: [[0, 0.056], [0.15, 0.060], [0.30, 0.062], [0.45, 0.070], [0.60, 0.088], [0.70, 0.102], [0.75, 0.142], [0.79, 0.172], [0.84, 0.152], [0.875, 0.134], [0.91, 0.170], [0.95, 0.150]] },
  { depth: 0.13, bevel: 0.012, n: 14, st: [[0, 0.026], [0.15, 0.028], [0.30, 0.029], [0.45, 0.030], [0.60, 0.032], [0.70, 0.034], [0.80, 0.038], [0.90, 0.046], [0.95, 0.050], [1.00, 0.085], [1.04, 0.070], [1.10, 0.045], [1.18, 0.022]] },
];

const HUB_PROFILE: readonly Vec2[] = [
  [0.38, -0.52], [0.38, -0.46], [0.32, -0.42], [0.22, -0.37], [0.17, -0.28],
  [0.21, -0.22], [0.275, -0.18], [0.275, -0.11], [0.22, -0.07], [0.255, -0.03], [0.255, 0.0],
];
// Buttress plate behind the hub, in the same hinge-relative frame as the sleeves.
const BRACKET_OUTLINE: readonly Vec2[] = [
  [-0.56, -0.52], [-0.54, -0.28], [-0.34, -0.12], [-0.16, -0.26], [-0.14, -0.52],
];

/** Point on the rest spine, in the right-height plane relative to the hinge. */
function spineAt(d: number): Vec2 {
  const phi = PHI0 - CURL0 * d;
  return [(Math.sin(PHI0) - Math.sin(phi)) / CURL0, (Math.cos(phi) - Math.cos(PHI0)) / CURL0];
}

/** A circle outline in the right-height plane. */
function circle(cx: number, cz: number, r: number, n: number): Vec2[] {
  const pts: Vec2[] = [];
  for (let i = 0; i < n; i += 1) {
    const a = (i / n) * TAU;
    pts.push([cx + Math.cos(a) * r, cz + Math.sin(a) * r]);
  }
  return pts;
}

/** The outline of one sleeve: a smooth profile along the spine, both sides, in the right-height plane. */
function sleeveOutline(st: readonly Vec2[], n: number, tailLength: number, gauge: number): Vec2[] {
  const first = st[0]!;
  const last = st[st.length - 1]!;
  const prof: Vec2[] = [];
  for (let i = 0; i <= n; i += 1) {
    const d = first[0] + (last[0] - first[0]) * (i / n);
    let j = 0;
    while (j < st.length - 2 && d > st[j + 1]![0]) j += 1;
    const a = st[j]!;
    const b = st[j + 1]!;
    const f = b[0] > a[0] ? clamp01((d - a[0]) / (b[0] - a[0])) : 0;
    const s = f * f * (3 - 2 * f);
    prof.push([d, a[1] + (b[1] - a[1]) * s]);
  }
  const pts: Vec2[] = [];
  const add = (sign: number, d: number, w: number): void => {
    const [sx, sz] = spineAt(d);
    const phi = PHI0 - CURL0 * d;
    const nx = -Math.sin(phi);
    const nz = Math.cos(phi);
    pts.push([(sx + sign * nx * w * gauge) * tailLength, (sz + sign * nz * w * gauge) * tailLength]);
  };
  for (const [d, w] of prof) add(1, d, w);
  for (let i = prof.length - 1; i >= 0; i -= 1) {
    const p = prof[i]!;
    add(-1, p[0], p[1]);
  }
  return pts;
}

/** Both the full and the calm (reduced-motion) versions share this builder. */
function make(fx: Fx<Params>, calm: boolean): void {
  const { tailLength, gauge, hubSize, swing, bounceRate, damping, sparks, steam } = fx.p as Record<Params, number>;
  const k = Math.sqrt(fx.intensity);
  const D = fx.duration;
  const flat = fx.look.solid > 0;

  // Seeded so two plays never bounce quite alike, and every seed moves the tail.
  const seedSwing = 1 + fx.rand.range(-0.07, 0.07);
  const seedRate = 1 + fx.rand.range(-0.05, 0.05);
  const restLean = fx.rand.range(-0.07, 0.07);
  const sw = swing * seedSwing * (calm ? 0.55 : 1);
  const w = TAU * bounceRate * seedRate * (calm ? 0.55 : 1);
  const lam = damping * (calm ? 1.35 : 1);

  const T = (u: number): number => u * D;
  const enter = (u: number): number => ease.outCubic(clamp01(u / 0.03));
  const leave = (u: number): number => 1 - ease.smooth(clamp01((u - 0.86) / 0.10));
  const env = (u: number): number => enter(u) * leave(u);
  const settleAt = (t: number): number => 1 - ease.smooth(clamp01((t - (D - 0.75)) / 0.4));

  // Damped spring released from rest: the first swing is the overshoot, then it bounces back and settles.
  const theta = (i: number, t: number): number => {
    const tau = t - (i * PHASE) / w;
    const wave = tau <= 0 ? 0 : Math.exp(-lam * tau) * Math.sin(w * tau);
    return restLean - AMP[i]! * sw * wave * settleAt(t);
  };
  const tipAt = Math.atan(w / lam) / w;
  const tau1 = Math.min(tipAt, 0.9);
  const tau2 = Math.min((Math.PI + Math.atan(w / lam)) / w, D - 0.55);
  const tau3 = Math.min((2 * Math.PI + Math.atan(w / lam)) / w, D - 0.45);
  const tSettle = Math.min(D - 0.3, 1.8);

  const P0z = HUB_H * hubSize * k;
  const P0: Vec3 = [0, 0, P0z];

  /** World position of a point on the tail (right, height, depth) at time t, rotated by section `i`. */
  const tailPoint = (d: number, t: number, i: number): Vec3 => {
    const p = spineAt(d);
    const x = p[0] * tailLength * k;
    const z = p[1] * tailLength * k;
    const a = theta(i, t);
    return [x * Math.cos(a) - z * Math.sin(a), P0z + x * Math.sin(a) + z * Math.cos(a), 0];
  };

  // ---- 1. Pedestal hub the tail is mounted on (turned solid, its origin is the hinge at its top).
  fx.mesh({
    name: 'hub', geometry: { kind: 'lathe', profile: HUB_PROFILE, segments: 14 },
    pos: P0, size: (u) => k * hubSize * env(u),
    color: 'secondary', color2: 'primary', color3: 'accent',
    rim: 0.55, emissive: 0.08, variation: 0, fallback: 'none',
  });
  fx.mesh({
    name: 'hub', geometry: { kind: 'extrude', outline: BRACKET_OUTLINE, depth: 0.24, bevel: 0.03 },
    pos: P0, size: (u) => k * hubSize * env(u),
    color: 'secondary', color2: 'primary', color3: 'accent',
    rim: 0.6, emissive: 0.1, variation: 0, fallback: 'none',
  });

  // ---- 2. Hinge axle the tail pivots on, a solid pin across the top of the hub.
  fx.mesh({
    name: 'hub', geometry: { kind: 'extrude', outline: circle(0, 0, 0.145, 12), depth: 0.50, bevel: 0.025 },
    pos: P0, size: (u) => k * gauge * env(u),
    color: 'primary', color2: 'secondary', color3: 'accent',
    rim: 0.7, emissive: 0.12, variation: 0, fallback: 'none',
  });

  // ---- 3. The four jointed tail sleeves, every one hinged on the same axle with its own lagging bounce.
  const colors = [
    ['primary', 'secondary', 'accent'],
    ['accent', 'primary', 'secondary'],
    ['secondary', 'accent', 'primary'],
    ['primary', 'accent', 'core'],
  ] as const;
  for (let i = 0; i < SLEEVES.length; i += 1) {
    const s = SLEEVES[i]!;
    const [c0, c1, c2] = colors[i]!;
    fx.mesh({
      name: 'tail',
      geometry: {
        kind: 'extrude',
        outline: sleeveOutline(s.st, s.n, tailLength, gauge),
        depth: s.depth * gauge,
        bevel: s.bevel * gauge,
      },
      pos: P0, size: (u) => k * env(u),
      tilt: (u) => theta(i, T(u)),
      color: c0, color2: c1, color3: c2,
      rim: 0.62, emissive: i === 3 ? 0.3 : 0.12, variation: 0, fallback: 'none',
    });
  }

  // ---- 4. Beacon on the whip tip, a glowing solid bead riding the last sleeve's swing.
  const bead = spineAt(BEAD_D);
  fx.mesh({
    name: 'tailLamp',
    geometry: {
      kind: 'extrude',
      outline: circle(bead[0] * tailLength, bead[1] * tailLength, 0.072 * gauge, 10),
      depth: 0.16 * gauge, bevel: 0.018 * gauge,
    },
    pos: P0, size: (u) => k * env(u),
    tilt: (u) => theta(SLEEVES.length - 1, T(u)),
    color: 'core', color2: 'accent', color3: 'primary',
    rim: 0.85, emissive: 0.85, variation: 0, fallback: 'none',
  });

  // ---- 5. Contact shadow under the hub, breathing with each kick of the tail.
  const shadowR = (u: number): number => {
    const t = T(u);
    const kick = Math.abs(theta(0, t) - restLean) / Math.max(0.05, AMP[0]! * sw);
    return 0.48 * k * hubSize * (1 + 0.10 * kick) * leave(u);
  };
  fx.shape(disc, {
    name: 'shadow', space: 'ground', pos: [0, 0, 0.012],
    size: [(u) => shadowR(u), (u) => shadowR(u) * 0.82],
    color: 'secondary', color2: 'secondary', color3: 'accent', alpha: flat ? 0.5 : 0.36, glow: 0,
    p: { radius: 0.6, hole: -0.1, bloom: 0.1 },
  });

  // ---- 6. Thud ring on the floor as the tail bottoms out on its first overshoot.
  const ringDur = Math.max(0.34, Math.min(0.62, D - tau1 - 0.6));
  fx.shape(ring, {
    name: 'thud', space: 'ground', at: tau1, dur: ringDur, pos: [0.02, 0, 0.016],
    size: 0.74 * k * hubSize,
    color: 'accent', color2: 'primary', color3: 'core', alpha: 1, glow: 0.65,
    p: {
      radius: ramp(0.16, 0.9, ease.outCubic),
      width: keys([0, 0.17], [0.45, 0.095], [1, 0]),
      bloom: 0.5,
    },
  });

  // ---- 7. Joint sparks: a strong burst off the outer joint at the slam, a smaller one at the rebound.
  const jointA = tailPoint(0.40, tau1, 0);
  fx.field({
    name: 'sparks', sprite: 'spark', at: tau1, emit: 0.07,
    count: Math.max(1, Math.round(sparks * fx.intensity * (calm ? 0.55 : 1))),
    life: [0.22, 0.46],
    from3d: { shape: 'sphere', at: jointA, r: 0.085 * k },
    speed: [1.5 * k, 4.0 * k], gravity: 4.4, drag: 1.8, dragZ: 1.7,
    size: [0.042 * k, 0.084 * k], aspect: [1.7, 3.4], rot: [0, TAU], spin: [-12, 12],
    sizeOver: keys([0, 1], [0.55, 0.82], [1, 0]),
    alphaOver: keys([0, 0], [0.06, 1], [0.6, 0.85], [1, 0]),
    color: ['core', 'primary', 'accent'], glow: 0.85,
  });
  const jointB = tailPoint(0.70, tau2, 1);
  fx.field({
    name: 'sparks', sprite: 'spark', at: tau2, emit: 0.05,
    count: Math.max(1, Math.round(sparks * 0.6 * fx.intensity * (calm ? 0.5 : 1))),
    life: [0.20, 0.42],
    from3d: { shape: 'sphere', at: jointB, r: 0.07 * k },
    speed: [1.3 * k, 3.4 * k], gravity: 4.2, drag: 1.8, dragZ: 1.7,
    size: [0.036 * k, 0.072 * k], aspect: [1.7, 3.4], rot: [0, TAU], spin: [-12, 12],
    sizeOver: keys([0, 1], [0.55, 0.82], [1, 0]),
    alphaOver: keys([0, 0], [0.06, 1], [0.6, 0.85], [1, 0]),
    color: ['core', 'primary', 'accent'], glow: 0.85,
  });

  // ---- 8. Servo steam venting sideways from the hub as the base joint kicks, drifting up in 3D.
  const vent: Vec3 = [-0.19 * hubSize * k, 0.42 * hubSize * k, 0.07 * k];
  fx.sprites({
    name: 'steam', sprite: 'puff', at: 0.04, emit: 0.2,
    count: Math.max(1, Math.round(steam * fx.intensity * (calm ? 0.6 : 1))),
    from: { shape: 'disc', r: 0.045 * k, at: [vent[0], vent[1]] },
    flight: { from3d: { shape: 'sphere', at: vent, r: 0.05 * k }, tilt: 0.28, dragZ: 1.7 },
    dir: Math.PI * 1.12, spread: 0.72,
    speed: [0.4 * k, 1.1 * k], gravity: -0.55, drag: 1.7,
    life: [0.36, 0.68],
    size: [0.075 * k, 0.13 * k],
    sizeOver: keys([0, 0.45], [0.2, 1], [0.7, 1.45], [0.92, 0], [1, 0]),
    alphaOver: fade(0.12, 0.42),
    rot: [0, TAU], spin: [-1.5, 1.5],
    color: ['accent', 'primary', 'secondary'], glow: 0.16,
  });

  // ---- 9. Mechanical clanks and the servo hiss.
  fx.sound('whoosh', { at: 0.01, volume: 0.34, pitch: 1.25 });
  fx.sound('heavy', { at: tau1, volume: 0.62, pitch: 1.3 });
  fx.sound('hiss', { at: 0.05, volume: 0.26, pitch: 1.35 });
  fx.sound('click', { at: tau2, volume: 0.3, pitch: 1.05 });
  fx.sound('tick', { at: tau3, volume: 0.18, pitch: 1.2 });
  if (!calm) fx.feel({ at: tau1, shake: 0.07 });
  fx.signal('clank', tau1);
  fx.signal('settled', tSettle);
}

export default defineEffect({
  id: 'tech.robot-tail-bounce',
  title: 'Robot tail bounce',
  category: 'tech',
  use: 'Place at the rear hub of a robot when it brakes to a stop and its jointed metal tail overshoots, bounces and settles to rest.',
  find: {
    en: ['robot tail bouncing after stop', 'jointed robot tail settles', 'mechanical tail overshoot', 'tail whips and bounces to rest', 'servo tail wobble', 'robot rear tail bounce'],
    zh: ['机器人尾巴停下后弹跳', '机械尾巴摆动回弹', '关节尾巴停下晃动', '机器人尾部惯性摆动', '机械尾惯性晃动', '机器人尾巴回弹'],
  },
  events: ['dash', 'land'],
  timing: 'once',
  duration: 2.1,
  extent: 1.2,
  center: [0.36, 0.5],
  extentMax: 1.6,
  kind: 'jolt',
  objects: ['hub', 'tail', 'tailLamp'],
  params: {
    tailLength: { default: 1, min: 0.85, max: 1.35, about: 'Length of the jointed tail along its curl, in units.' },
    gauge: { default: 1, min: 0.78, max: 1.28, about: 'Thickness of the tail sleeves and hinge pin.' },
    hubSize: { default: 1, min: 0.78, max: 1.3, about: 'Height and width of the pedestal hub the tail pivots on.' },
    swing: { default: 1, min: 0.55, max: 1.5, about: 'How far the tail overshoots on the first whip.' },
    bounceRate: { default: 1.05, min: 0.8, max: 2.0, about: 'Bounces per second of the damped tail wobble.' },
    damping: { default: 1.45, min: 1.1, max: 3.0, about: 'How quickly the bounce dies away, per second.' },
    sparks: { default: 12, min: 4, max: 26, about: 'Sparks thrown from the joints at the first slam.' },
    steam: { default: 5, min: 2, max: 12, about: 'Servo steam puffs venting from the hub as the tail kicks.' },
  },
  variants: {
    heavyDuty: {
      about: 'A heavy industrial tail with thick sleeves, a slow deep overshoot and a wide cloud of vent steam.',
      colors: ['#ffb347', '#4a3328', '#fff0c8'],
      params: { tailLength: 1.12, gauge: 1.26, hubSize: 1.22, swing: 1.32, bounceRate: 0.86, damping: 1.15, sparks: 24, steam: 9 },
    },
    quickTwitch: {
      about: 'A small fast tail that snaps through one sharp overshoot and settles with only a few sparks.',
      colors: ['#7fe9ff', '#1e4d7a', '#f0feff'],
      params: { tailLength: 0.88, gauge: 0.82, hubSize: 0.82, swing: 0.72, bounceRate: 1.95, damping: 2.9, sparks: 6, steam: 3 },
    },
    longWhip: {
      about: 'A long slender antenna tail that swings far, bounces long and sheds no steam at all.',
      colors: ['#d08cff', '#3c2166', '#f6e8ff'],
      params: { tailLength: 1.34, gauge: 0.80, hubSize: 0.92, swing: 1.42, bounceRate: 0.95, damping: 1.25, sparks: 16, steam: 2 },
      parts: { steam: { off: true } },
    },
    stiffMount: {
      about: 'A tall narrow mount holding a short stiff tail that barely rebounds.',
      colors: ['#9fe07a', '#25421f', '#ecffe0'],
      params: { tailLength: 0.86, gauge: 1.1, hubSize: 1.3, swing: 0.6, bounceRate: 1.5, damping: 2.8, sparks: 8, steam: 4 },
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
