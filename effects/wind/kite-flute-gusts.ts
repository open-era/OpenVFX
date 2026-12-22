import { clamp01, defineEffect, ease, keys, ramp } from '../../core/index.ts';
import type { Fx, Role, Vec3 } from '../../core/types.ts';
import { burst, disc, ring } from '../../shapes/basic.ts';

type Knob = 'lift' | 'size' | 'bank' | 'flutter' | 'ringReach' | 'ringCount' | 'notes' | 'tail' | 'gust';

/** Total seconds the play runs. */
const D = 3;
/**
 * Flat hosts tilt the ground plane down 30° before projecting: a ground mesh's height shows at cos(30°) on screen.
 * Shapes and ribbons attached to the kite sit at this share of its height so both views line up, with their roots
 * tucked behind the kite body.
 */
const RIDE = 0.92;

// Solid kite sail: a tall diamond cut from a flat outline, thin, with a soft bevel.
const KITE_SAIL = {
  kind: 'extrude' as const,
  outline: [[0, 1], [0.64, 0.1], [0, -0.92], [-0.64, 0.1]] as const,
  depth: 0.085,
  bevel: 0.022,
};

// Solid cross spars: a plus cut from a flat outline, thicker than the sail so they stand proud of both faces.
const KITE_SPAR = {
  kind: 'extrude' as const,
  outline: [
    [-0.0275, -0.84], [0.0275, -0.84], [0.0275, 0.07], [0.55, 0.07], [0.55, 0.125], [0.0275, 0.125],
    [0.0275, 0.94], [-0.0275, 0.94], [-0.0275, 0.125], [-0.55, 0.125], [-0.55, 0.07], [-0.0275, 0.07],
  ] as const,
  depth: 0.14,
};

// Solid wind flute turned on the lathe: flared bell at the foot, long bore, narrowed fipple and mouthpiece on top.
const FLUTE = {
  kind: 'lathe' as const,
  segments: 12,
  profile: [
    [0.105, 0], [0.16, 0.09], [0.095, 0.19], [0.088, 0.55], [0.098, 0.68], [0.072, 0.8], [0.085, 0.9], [0.09, 1],
  ] as const,
};

interface RingPlan {
  at: number;
  dur: number;
  reach: number;
  color: Role;
  color2: Role;
  color3: Role;
}

// Sound rings the flute pipes: the strong gust's ring first, then a lighter one on the first gust, then an echo.
const RING_PLANS: readonly RingPlan[] = [
  { at: 1.46, dur: 1.15, reach: 1, color: 'secondary', color2: 'primary', color3: 'core' },
  { at: 0.58, dur: 1, reach: 0.66, color: 'accent', color2: 'secondary', color3: 'core' },
  { at: 1.86, dur: 0.96, reach: 0.8, color: 'secondary', color2: 'primary', color3: 'accent' },
];

function make(calm: boolean) {
  return function build(fx: Fx<Knob>): void {
    const { lift, size, bank, flutter, ringReach, ringCount, notes, tail, gust } = fx.p;
    const n = fx.intensity;
    const k = Math.sqrt(n);
    const mo = calm ? 0.3 : 1;
    const K = 0.95 * size * k;
    const Sf = K * 0.95;
    const chunk = fx.look.chunk;
    const soft = fx.look.edge > 0.2;

    // Two gusts cross the play: a lighter one at 0.55 s and the strong one at 1.55 s.
    const bump = (t: number, at: number, w: number): number => Math.exp(-(((t - at) / w) ** 2));
    const gustAt = (t: number): number => 0.6 * bump(t, 0.55, 0.3) + bump(t, 1.55, 0.36);
    const climb = (t: number): number => ease.smooth(clamp01((t - 0.22) / 1.45));
    const drift = (t: number): number => ease.smooth(clamp01((t - 0.3) / 1.55));
    const leave = (t: number): number => ease.smooth(clamp01((t - 2.15) / 0.71));
    const shrink = (t: number): number => 1 - 0.96 * ease.in(clamp01((t - 2.32) / 0.53));
    const vanish = (t: number): number => 1 - ease.smooth(clamp01((t - 2.3) / 0.55));

    // A little per-seed way of sitting in the wind, so each play draws a different picture.
    const phx = fx.rand.range(0, Math.PI * 2);
    const phy = fx.rand.range(0, Math.PI * 2);
    const pht = fx.rand.range(0, Math.PI * 2);
    const phyaw = fx.rand.range(0, Math.PI * 2);

    // Kite centre in the scene. Mesh coordinates are [right, away, height]; away is into the screen.
    const xk = (t: number): number =>
      0.3 + 0.54 * drift(t) + 0.19 * gustAt(t) * mo + 0.34 * leave(t) + 0.035 * flutter * mo * Math.sin(t * 3.4 + phx);
    const ak = (t: number): number =>
      0.1 * mo * (Math.sin(t * 2.1 + 0.4) * flutter + 0.3 * gustAt(t) * Math.sin(t * 5.3 + phy));
    const hk = (t: number): number =>
      1.72 + 0.4 * climb(t) + 0.26 * lift * gustAt(t) * (calm ? 0.65 : 1) + 1.0 * leave(t) +
      0.03 * flutter * mo * Math.sin(t * 9.2 + phx);
    // Bank tips the kite downwind; yaw turns its face into the gusts so its depth reads from every side.
    const tiltAt = (t: number): number =>
      bank * mo * (0.1 + 0.36 * gustAt(t) + 0.1 * Math.sin(t * 6.2 + pht) * flutter);
    const yawAt = (t: number): number =>
      bank * mo * (0.18 * Math.sin(t * 2.4 + 0.5 + phyaw) * flutter + 0.16 * gustAt(t));

    // ---- Contact shadow of the kite on the meadow: the only mark lying on the floor besides the sound echo.
    fx.shape(disc, {
      name: 'kite', space: 'ground', at: 0, dur: D,
      pos: (u) => [xk(u * D) * 0.86 + 0.05, ak(u * D) * 0.8],
      size: [(u) => K * 0.82 * (0.78 + 0.28 * clamp01((hk(u * D) - 1.7) / 1.2)) * vanish(u * D),
        (u) => K * 0.48 * (0.78 + 0.28 * clamp01((hk(u * D) - 1.7) / 1.2)) * vanish(u * D)],
      color: 'dark', color2: 'dark', alpha: 0.34, glow: 0,
      p: { radius: 0.82, hole: -0.1, bloom: 0.2 },
    });

    // ---- Ground echo of the strong gust's sound ring, rippling out across the grass under the kite.
    const echoAt = 1.5;
    const echoDur = 0.85;
    fx.shape(ring, {
      name: 'ring', space: 'ground', at: echoAt, dur: echoDur,
      pos: (u) => [xk(echoAt + u * echoDur) * 0.84, ak(echoAt + u * echoDur) * 0.7],
      size: (u) => ringReach * k * (0.2 + 0.8 * ease.outCubic(u)),
      color: 'secondary', color2: 'primary', alpha: 1, glow: soft ? 0.45 : 0,
      p: { radius: 0.62, width: (u) => 0.11 * Math.pow(1 - u, 1.3) * Math.sqrt(chunk), bloom: 0.5 },
    });

    // ---- The two gusts: bands of air that stream past the kite at different depths and heights.
    const gph = fx.rand.range(0, Math.PI * 2);
    const gph2 = fx.rand.range(0, Math.PI * 2);
    const bandW = (u: number, w0: number): number =>
      w0 * gust * k * Math.sqrt(chunk) * Math.sin(Math.PI * Math.pow(clamp01(u), 0.8));
    fx.ribbon({
      name: 'gust', at: 0.2, dur: 0.95, segments: 12,
      path: (s, u) => [
        -1.95 + 4.5 * s + 0.22 * gust * u,
        1.95 + 0.3 * gust * Math.sin(s * 4.7 + gph + u * 2.6) + 0.28 * s,
        -0.4 + 0.85 * s + 0.22 * Math.sin(s * 3.2 + gph2 + u * 3.4),
      ],
      head: ramp(0, 1, ease.outCubic), tail: (u) => ease.in(clamp01((u - 0.22) / 0.78)),
      width: (u) => bandW(u, 0.19), taper: (s) => 0.25 + 0.75 * s,
      color: ['core', 'accent', 'primary'], alpha: 1, glow: 0.65,
    });
    fx.ribbon({
      name: 'gust', at: 1.2, dur: 1.15, segments: 14,
      path: (s, u) => [
        -2.0 + 4.7 * s + 0.26 * gust * u,
        1.62 + 0.36 * gust * Math.sin(s * 5.1 + gph2 + u * 2.9) + 0.34 * s,
        0.42 - 0.9 * s + 0.24 * Math.sin(s * 3.5 + gph + u * 3.1),
      ],
      head: ramp(0, 1, ease.outCubic), tail: (u) => ease.in(clamp01((u - 0.22) / 0.78)),
      width: (u) => bandW(u, 0.24), taper: (s) => 0.25 + 0.75 * s,
      color: ['accent', 'primary', 'core'], alpha: 1, glow: 0.65,
    });

    // ---- Wind-loosened petals and seeds lifted off the grass and carried downwind.
    fx.field({
      name: 'gust', at: 0.25, count: Math.max(2, Math.round(14 * n * gust)), emit: 1.05, life: [0.6, 1.0], sprite: 'mote',
      from3d: { shape: 'box', at: [-0.15, 0.24, 0.05], w: 1.5, h: 0.26, d: 1.0 },
      dir: 0.12, spread: 0.8, speed: [0.85, 2.0], drag: 0.95, gravity: 0.3,
      tilt: 0.2, gravityZ: 0.08, flow: { strength: 0.22, scale: 0.7, scroll: 1.3, z: 0.14 },
      size: [0.055, 0.095], sizeOver: keys([0, 0.4], [0.1, 1], [0.75, 0.8], [1, 0]),
      alphaOver: keys([0, 0], [0.1, 1], [0.68, 0.8], [1, 0]),
      spin: [-2.2, 2.2], color: ['secondary', 'accent', 'primary'], glow: 0.35,
    });

    // ---- The kite's tail: a ribbon streaming downwind from behind the kite, curling in depth as it waves.
    const tailPh = fx.rand.range(0, Math.PI * 2);
    const tailPh2 = fx.rand.range(0, Math.PI * 2);
    const tailLen = 1.5 * tail * K;
    fx.ribbon({
      name: 'kite', at: 0, dur: D, segments: 18,
      path: (s, u) => {
        const t = u * D;
        const q = 1 - s;
        const rx = xk(t);
        const ry = RIDE * (hk(t) - 0.34 * K);
        const rz = -ak(t) - 0.11;
        const len = tailLen * (1 - 0.55 * leave(t));
        const wave = Math.sin(q * 7.5 - t * 9.4 + tailPh) * 0.17 * flutter * mo * q;
        const wave2 = Math.sin(q * 5.2 - t * 8.1 + tailPh2) * 0.14 * flutter * mo * q;
        return [
          rx + q * len * (0.74 + 0.08 * wave2) + wave * 0.45,
          ry - q * len * (0.63 - 0.18 * q) + wave * 0.38,
          rz + q * len * (0.1 + 0.22 * wave2),
        ];
      },
      head: 1, tail: (u) => ease.in(clamp01((u * D - 2.32) / 0.52)),
      width: 0.19 * Math.sqrt(chunk) * K, taper: (s) => 0.28 + 0.72 * s,
      color: ['core', 'accent', 'secondary'], alpha: 1, glow: 0.4,
    });

    // ---- The kite line: from its stake on the ground up to the back of the kite, bowing downwind.
    const AX = -0.64;
    fx.ribbon({
      name: 'kite', at: 0, dur: D, segments: 14,
      path: (s, u) => {
        const t = u * D;
        const rx = xk(t);
        const ry = RIDE * (hk(t) - 0.32 * K);
        const rz = -ak(t) - 0.11;
        const bow = Math.sin(Math.PI * s) * (0.17 + 0.06 * Math.sin(t * 2.3 + 0.8) * flutter * mo);
        const sag = Math.sin(Math.PI * s) * 0.05 * (1 - gustAt(t) * 0.6);
        return [AX + (rx - AX) * s + bow, ry * Math.pow(s, 0.94) - sag, -0.14 + (rz + 0.14) * s];
      },
      head: 1, tail: (u) => ease.in(clamp01((u * D - 2.32) / 0.52)),
      width: 0.065 * Math.sqrt(chunk) * (0.85 + 0.25 * k), taper: () => 1,
      color: ['secondary', 'accent', 'primary'], alpha: 1, glow: 0.3,
    });

    // ---- The solid kite: beveled sail and crossed spars, banking, climbing and finally soaring out of sight.
    const meshDur = 2.86;
    const sailSize = (u: number): number => K * shrink(u * D);
    const kitePos = (u: number): Vec3 => [xk(u * D), ak(u * D), hk(u * D)];
    fx.mesh({
      name: 'kite', at: 0, dur: meshDur, geometry: KITE_SAIL,
      pos: kitePos, size: sailSize, rot: (u) => yawAt(u * D), tilt: (u) => tiltAt(u * D),
      color: 'primary', color2: 'secondary', color3: 'core',
      rim: 0.72, emissive: 0.16, fallback: 'none',
    });
    fx.mesh({
      name: 'kite', at: 0, dur: meshDur, geometry: KITE_SPAR,
      pos: kitePos, size: sailSize, rot: (u) => yawAt(u * D), tilt: (u) => tiltAt(u * D),
      color: 'accent', color2: 'secondary', color3: 'core',
      rim: 0.8, emissive: 0.24, fallback: 'none',
    });

    // ---- The solid wind flute lashed along the kite's spine, standing proud of its front face.
    fx.mesh({
      name: 'flute', at: 0, dur: meshDur, geometry: FLUTE,
      pos: (u): Vec3 => {
        const t = u * D;
        return [xk(t) + 0.16 * K, ak(t) - 0.16 * K, hk(t) - 0.48 * K];
      },
      size: (u) => Sf * shrink(u * D),
      rot: (u) => yawAt(u * D), tilt: (u) => tiltAt(u * D),
      color: 'core', color2: 'secondary', color3: 'accent',
      rim: 0.82, emissive: 0.32, fallback: 'none',
    });

    // ---- Sound rings: solid tori radiating in space from the flute's mouthpiece whenever a gust hits it.
    const ringN = Math.max(1, Math.min(RING_PLANS.length, Math.round(ringCount)));
    for (let i = 0; i < ringN; i += 1) {
      const r = RING_PLANS[i]!;
      const sizeCurve = (u: number): number => ringReach * k * r.reach * (0.16 + 0.86 * ease.outCubic(u));
      fx.mesh({
        name: 'ring', at: r.at, dur: r.dur, geometry: 'ring3', count: 1,
        pos: (u): Vec3 => {
          const t = r.at + u * r.dur;
          return [xk(t) + 0.16 * K, ak(t) - 0.16 * K, hk(t) + 0.3 * K];
        },
        size: sizeCurve, tilt: (u) => 0.16 + (calm ? 0.12 : 0.34) * u,
        rot: (u) => 0.4 * Math.sin((r.at + u * r.dur) * 1.7 + phyaw),
        color: r.color, color2: r.color2, color3: r.color3, rim: 0.78, emissive: 0.5,
        alpha: (u) => 1 - u * u,
        fallback: {
          shape: ring,
          spec: {
            at: r.at, dur: r.dur,
            pos: (u): Vec3 => {
              const t = r.at + u * r.dur;
              return [xk(t) + 0.16 * K, RIDE * (hk(t) + 0.3 * K), -ak(t) + 0.16 * K];
            },
            size: (u) => ringReach * k * r.reach * 1.42, color: r.color, color2: r.color2,
            alpha: (u) => 1 - u * u,
            p: { radius: (u) => 0.08 + 0.62 * ease.outCubic(u), width: (u) => 0.09 * Math.sqrt(chunk) * (1 - u), bloom: 0.4 },
          },
        },
      });
    }

    // ---- A bright burst at the mouthpiece as the strong gust makes the flute pipe.
    const glintAt = 1.44;
    const glintDur = 0.42;
    fx.shape(burst, {
      name: 'ring', at: glintAt, dur: glintDur,
      pos: (u): Vec3 => {
        const t = glintAt + u * glintDur;
        return [xk(t) + 0.16 * K, RIDE * (hk(t) + 0.3 * K), -ak(t) + 0.3 * K];
      },
      size: (u) => K * (0.5 + 0.35 * ease.outCubic(u)) * Math.pow(Math.sin(Math.PI * clamp01(u)), 0.7) + 0.0001,
      rot: (u) => 0.4 * u,
      color: 'core', color2: 'accent', glow: 0.85,
      p: { spikes: 6, inner: 0.2, sharp: 1.8, radius: 0.88, jitter: 0.35 },
    });

    // ---- Note motes piped from the flute with each gust, glowing in the air as the wind carries them off.
    fx.field({
      name: 'notes', at: 0.45, count: Math.max(1, Math.round(notes * n)), emit: 1.12, life: [0.55, 0.92], sprite: 'flare',
      from3d: { shape: 'box', at: [0.82, 2.3, 0.12], w: 0.5, h: 0.42, d: 0.34 },
      dir: 0.22, spread: 0.9, speed: [0.55, 1.5], drag: 1.15, gravity: 0.5,
      tilt: 0.26, gravityZ: 0.1, flow: { strength: 0.24, scale: 0.55, scroll: 1.6, z: 0.18 },
      size: [0.06, 0.105], sizeOver: keys([0, 0.3], [0.12, 1], [0.7, 0.82], [1, 0]),
      alphaOver: keys([0, 0], [0.1, 1], [0.68, 0.85], [1, 0]),
      spin: [-1.6, 1.6], color: ['core', 'accent', 'primary'], glow: 0.85,
    });

    fx.light({
      name: 'flute', at: 1.42, dur: 0.72, color: 'accent',
      intensity: keys([0, 0], [0.16, 1.3], [0.5, 0.5], [1, 0]), radius: 2.6 * k, pos: [0.95, 1.9, 0.15],
    });
    fx.feel({ at: 1.5, shake: 0.1 });
    fx.sound('wind', { volume: 0.45 });
    fx.sound('whoosh', { at: 1.14, volume: 0.5, pitch: 0.95 });
    fx.sound('chime', { at: 0.58, volume: 0.45, pitch: 1.12 });
    fx.sound('chime', { at: 1.5, volume: 0.62, pitch: 0.94 });
    fx.sound('chime', { at: 1.9, volume: 0.42, pitch: 1.05 });
  };
}

export default defineEffect({
  id: 'wind.kite-flute-gusts',
  title: 'Kite flute in gusts',
  category: 'wind',
  use: 'Play over the spot an anchored kite flies (a windy meadow or hilltop) when gusts roll through: a solid kite and its wind flute bank, climb and pipe rings of sound that swell with each gust.',
  find: {
    en: ['kite flute', 'kite in gusts', 'flute responds to gusts', 'wind flute', 'kite whistle', 'gusts lift kite', 'aeolian flute', 'kite music'],
    zh: ['风筝笛', '阵风中的风筝', '风笛', '风筝鸣响', '随风而动的风筝'],
  },
  events: ['jump', 'pickup.powerup'],
  timing: 'once',
  duration: D,
  extent: 2.5,
  center: [0.45, 1.2],
  extentMax: 3,
  kind: 'rings',
  objects: ['kite', 'flute'],
  params: {
    lift: { default: 1, min: 0.5, max: 1.6, about: 'How high each gust lifts the kite, in units.' },
    size: { default: 1, min: 0.7, max: 1.4, about: 'Size of the solid kite and its flute, as a share of the usual size.' },
    bank: { default: 1, min: 0.25, max: 2, about: 'How hard the kite banks and turns with each gust; 0.25 a gentle sway, 2 a sharp tilt.' },
    flutter: { default: 1, min: 0.2, max: 2, about: 'How much the kite, its tail and the string flutter in the wind.' },
    ringReach: { default: 1.25, min: 0.75, max: 1.85, about: 'How far the sound rings spread from the flute mouthpiece, in units.' },
    ringCount: { default: 2, min: 1, max: 3, about: 'How many sound rings the flute pipes for the gusts, rounded to a whole number.' },
    notes: { default: 20, min: 6, max: 34, about: 'Glowing note motes piped off the flute.' },
    tail: { default: 1, min: 0.45, max: 1.65, about: 'Length of the kite tail, as a share of the usual length.' },
    gust: { default: 1, min: 0.55, max: 1.5, about: 'Strength of the gust streaks that sweep past the kite.' },
  },
  variants: {
    storm: {
      about: 'A storm kite: sharp banks, a long whipping tail, strong gusts and all three sound rings.',
      colors: ['#8aa4c8', '#4d6485', '#d6e4f6', '#ffffff'],
      speed: 0.9,
      params: { bank: 1.8, flutter: 1.8, gust: 1.45, lift: 1.45, ringReach: 1.7, ringCount: 3, notes: 30, tail: 1.4 },
    },
    calm: {
      about: 'A gentle breeze: a slowly swaying kite with one soft ring and no gust streaks.',
      params: { bank: 0.4, flutter: 0.4, gust: 0.6, lift: 0.7, ringReach: 0.95, ringCount: 1, notes: 10, tail: 0.6 },
      parts: { gust: { off: true } },
    },
    festival: {
      about: 'A bright festival kite: bigger with a long tail, a wide ring and many note motes.',
      colors: ['#ff4d4d', '#ffd24a', '#3fa9ff', '#ffffff'],
      params: { size: 1.3, tail: 1.5, ringReach: 1.5, notes: 26 },
    },
    paper: {
      about: 'A small pale paper kite that flutters quickly with no sound rings at all.',
      colors: ['#f6f1e3', '#d8cfb8', '#b9ad92', '#8b7c5f'],
      speed: 1.15,
      params: { size: 0.82, flutter: 1.4, tail: 0.7, ringReach: 0.95 },
      parts: { ring: { off: true } },
    },
  },
  build: make(false),
  reduced: make(true),
});
