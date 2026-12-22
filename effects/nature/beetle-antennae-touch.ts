import { clamp01, defineEffect, ease, fall, ramp, TAU } from '../../core/index.ts';
import type { Fx, Vec2, Vec3 } from '../../core/types.ts';
import { burst, disc, glow, ring } from '../../shapes/basic.ts';

type Param = 'size' | 'span' | 'arch' | 'flash' | 'sparks' | 'sparkSpeed' | 'ripple' | 'motes';

/** Seconds the whole play lasts. */
const DURATION = 1.6;
/** Seconds when the feelers meet and flash. */
const TOUCH = 0.52;
/** Small ground-plane diagonal of the pair: right beetle set farther back, left one nearer the viewer. */
const TURN = 0.24;
const COS = Math.cos(TURN);
const TAN = Math.tan(TURN);
/** Rounded wing cases: a low dome with a flat underside (local radius 1, height 1.26). */
const SHELL_PROFILE: readonly Vec2[] = [
  [0.42, 0], [0.86, 0.06], [1, 0.24], [0.99, 0.51], [0.86, 0.78], [0.62, 1.02], [0.32, 1.18], [0, 1.26],
];
/** Small rounded head at the inner front of each shell. */
const HEAD_PROFILE: readonly Vec2[] = [
  [0.5, 0], [0.92, 0.12], [1, 0.44], [0.86, 0.8], [0.5, 1.02], [0, 1.12],
];
const SHELL_UNIT = 0.38;
const HEAD_UNIT = 0.165;
const CLOSE_FROM = 1.1;
const CLOSE_LEN = 0.38;
/** Width factor along one leg's five key samples: hidden hip start, hip, knee, foot, hidden connector. */
const LEG_WIDTHS = [0, 1, 0.85, 0.7, 0] as const;
const LEG_SAMPLES = 60;
/** Fore, mid and rear leg offsets from the body centre along x (in body scale units). */
const LEG_HIP_X = [-0.16, 0.13, 0.2] as const;
const LEG_FOOT_X = [-0.5, 0.44, 0.6] as const;

/** Beetles shrink out at the end by size, so the flat themes never leave a ghost. */
const closeEnv = (t: number): number => 1 - ease.smooth(clamp01((t - CLOSE_FROM) / CLOSE_LEN));
/** A quick outward recoil when the feelers touch, relaxing to rest. */
const kickEnv = (t: number): number => {
  const up = ease.outCubic(clamp01((t - TOUCH) / 0.075));
  const down = ease.smooth(clamp01((t - TOUCH - 0.075) / 0.34));
  return up * (1 - down);
};

function build(fx: Fx) {
  const { size, span, arch, flash, sparks, sparkSpeed, ripple, motes } = fx.p as Record<Param, number>;
  const k = Math.sqrt(fx.intensity);
  const S = size * k;
  const H = arch * k;
  const spanX0 = span * k;
  // Seeded choices for the whole play; drawn before any layer so a restyle replays the same picture.
  const starRot = fx.rand.angle();
  const spinDir = fx.rand.sign();
  const twinkleA = fx.rand.range(0, TAU);
  const twinkleB = twinkleA + fx.rand.range(2.2, 3.6);

  const away = (x: number): number => x * TAN;
  const shellX = (u: number): number => spanX0 + 0.07 * S * kickEnv(u * DURATION);
  const closeAt = (u: number): number => closeEnv(u * DURATION);
  /** How far the feelers have grown from the heads toward the meeting point. */
  const extend = (u: number): number => ease.inOut(clamp01((u * DURATION - 0.1) / (TOUCH - 0.1)));

  /** Base and control points of one feeler at layer time u, in effect space (x right, y up, z depth). */
  const feeler = (u: number, side: number, f: number): { base: Vec3; ctrl: Vec3 } => {
    const sx = shellX(u);
    const headX = sx - 0.39 * S;
    const bx = side * (sx - (f === 0 ? 0.5 : 0.45) * S);
    const by = (f === 0 ? 0.17 : 0.14) * S;
    const bz = side * away(headX) + (f === 0 ? 0.05 : -0.055) * S;
    const cx = bx + side * 0.38 * S;
    const cy = H * (f === 0 ? 1.26 : 1.09) + 0.03 * S;
    const cz = bz + (f === 0 ? 0.07 : -0.07) * S;
    return { base: [bx, by, bz], ctrl: [cx, cy, cz] };
  };

  /** A point along a feeler that grows out of the head and ends on the meeting point [0, H, 0]. */
  const along = (u: number, side: number, f: number, s: number): Vec3 => {
    const { base, ctrl } = feeler(u, side, f);
    const q = clamp01(s * extend(u));
    const a = (1 - q) * (1 - q);
    const b = 2 * q * (1 - q);
    const c = q * q;
    return [a * base[0] + b * ctrl[0], a * base[1] + b * ctrl[1] + c * H, a * base[2] + b * ctrl[2]];
  };

  // Contact shadows under the two shells, lying on the floor; part of the beetles so they leave with them.
  for (const side of [-1, 1]) {
    fx.shape(disc, {
      name: 'beetles', space: 'ground', dur: DURATION,
      pos: u => [side * shellX(u), side * away(shellX(u)) * 0.7],
      size: [u => 0.47 * S * closeAt(u), u => 0.24 * S * closeAt(u)],
      color: 'secondary', color2: 'secondary', alpha: 0.52, glow: 0,
      p: { radius: 0.78, hole: -0.1, bloom: 0 },
    });
  }

  // Floor ripple spreading from beneath the meeting point.
  fx.shape(ring, {
    name: 'ripple', space: 'ground', at: TOUCH + 0.01, dur: 0.68, pos: [0, 0],
    size: [1.06 * ripple * k, 0.6 * ripple * k],
    color: 'primary', color2: 'accent', glow: 0.45,
    alpha: fall(0.22, ease.out),
    p: { radius: ramp(0.16, 0.9, ease.outCubic), width: ramp(0.16, 0.02, ease.out), bloom: 0.35 },
  });

  // The two rounded shells and their heads, sitting on the floor along the slight diagonal.
  fx.mesh({
    name: 'beetles', geometry: { kind: 'lathe', profile: SHELL_PROFILE, segments: 16 },
    count: 2, variation: 0, rot: TURN, radius: u => shellX(u) / COS,
    size: u => SHELL_UNIT * S * closeAt(u),
    color: 'primary', color2: 'secondary', color3: 'accent', rim: 0.8, emissive: 0.18, fallback: 'none',
  });
  fx.mesh({
    name: 'beetles', geometry: { kind: 'lathe', profile: HEAD_PROFILE, segments: 12 },
    count: 2, variation: 0, rot: TURN, radius: u => (shellX(u) - 0.39 * S) / COS,
    size: u => HEAD_UNIT * S * closeAt(u),
    color: 'primary', color2: 'secondary', color3: 'accent', rim: 0.55, emissive: 0.12, fallback: 'none',
  });
  // Twelve splayed legs, three per flank of each beetle, as one layered ribbon in space.
  const legKey = (u: number, idx: number): { p: Vec3; w: number } => {
    const leg = Math.floor(idx / 5);
    const slot = idx % 5;
    const bi = leg % 2 === 0 ? -1 : 1;
      const rest = Math.floor(leg / 2);
      const flank = rest % 2 === 0 ? -1 : 1;
      const pos = Math.floor(rest / 2);
      const c = closeAt(u);
      const baseX = bi * shellX(u);
      const baseZ = bi * away(shellX(u));
      const hipX = (LEG_HIP_X[pos] ?? 0) * bi;
      const footX = (LEG_FOOT_X[pos] ?? 0) * bi;
      const hip: Vec3 = [baseX + hipX * S * c, 0.085 * S * c, baseZ + flank * 0.16 * S * c];
      const foot: Vec3 = [baseX + footX * S * c, 0.005 * S * c, baseZ + flank * 0.4 * S * c];
      const knee: Vec3 = [
        hip[0] + (foot[0] - hip[0]) * 0.52,
        0.1 * S * c,
        hip[2] + (foot[2] - hip[2]) * 0.52,
      ];
    const p = slot < 2 ? hip : slot === 2 ? knee : foot;
    return { p, w: LEG_WIDTHS[slot] ?? 0 };
  };
  const legPath = (s: number, u: number): Vec3 => {
    const q = clamp01(s) * LEG_SAMPLES;
    const i = Math.min(LEG_SAMPLES - 1, Math.floor(q + 1e-6));
    const f = q - i;
    const a = legKey(u, i).p;
    const b = legKey(u, Math.min(LEG_SAMPLES - 1, i + 1)).p;
    return [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f, a[2] + (b[2] - a[2]) * f];
  };
  fx.ribbon({
    name: 'beetles', dur: DURATION, segments: LEG_SAMPLES,
    path: legPath,
    width: u => 0.095 * S * closeAt(u),
    taper: q => LEG_WIDTHS[Math.min(LEG_SAMPLES - 1, Math.round(clamp01(q) * LEG_SAMPLES)) % 5] ?? 0,
    color: 'secondary', alpha: u => closeAt(u), glow: 0.12,
  });

  // Four feelers: a taller and a lower arch from each beetle, bowing apart in depth and meeting at the touch point.
  for (const side of [-1, 1]) {
    for (const f of [0, 1]) {
      fx.ribbon({
        name: 'antennae', dur: DURATION, segments: 14,
        path: (s, u) => along(u, side, f, s),
        width: u => 0.13 * S * (f === 0 ? 1 : 0.74) * closeAt(u)
          * (0.15 + 0.85 * clamp01(extend(u) * 1.35)) * (1 + 0.22 * kickEnv(u * DURATION)),
        taper: s => 1 - 0.7 * s,
        color: ['primary', 'accent', 'core'], alpha: u => closeAt(u), glow: 0.35,
      });
    }
  }

  // Bright pinpricks riding the tips of the taller feelers, brightening until they meet and flare.
  for (const side of [-1, 1]) {
    const phase = side > 0 ? twinkleA : twinkleB;
    fx.shape(disc, {
      name: 'pinpricks', dur: DURATION,
      pos: u => along(u, side, 0, 1),
      size: u => {
        const t = u * DURATION;
        const intro = ease.outCubic(clamp01((t - 0.13) / 0.1));
        const approach = clamp01((t - 0.13) / (TOUCH - 0.13));
        const tw = 1 + 0.16 * Math.sin(t * 27 + phase);
        const alive = 1 - ease.smooth(clamp01((t - TOUCH - 0.02) / 0.18));
        const base = 0.075 * S * intro * (0.7 + 0.55 * approach) * tw * alive;
        const flare = 0.21 * S * ease.outCubic(clamp01((t - TOUCH + 0.02) / 0.05))
          * (1 - ease.smooth(clamp01((t - TOUCH - 0.01) / 0.2)));
        return Math.max(0, base + flare);
      },
      color: 'accent', color2: 'core', glow: 0.95,
      p: { radius: 0.45, hole: -0.1, bloom: 0.9 },
    });
  }

  // The touch flash: a sharp starburst and, in soft themes, its halo.
  fx.shape(burst, {
    name: 'flash', at: TOUCH, dur: 0.34, pos: [0, H, 0],
    rot: u => starRot + spinDir * 0.45 * u,
    size: u => 1.1 * flash * k * (0.2 + 0.8 * ease.outExpo(clamp01(u / 0.2)))
      * (1 - ease.smooth(clamp01((u - 0.24) / 0.76))),
    color: 'accent', color2: 'core', alpha: fall(0.42), glow: 0.92,
    p: { spikes: 9, sharp: 2.15, inner: 0.24, jitter: 0.38 },
  });
  if (fx.look.edge > 0.2) {
    fx.shape(glow, {
      name: 'flash', at: TOUCH, dur: 0.56, pos: [0, H, 0],
      size: u => 1.35 * flash * k * (0.35 + 0.65 * ease.outCubic(clamp01(u / 0.2)))
        * (1 - ease.smooth(clamp01((u - 0.2) / 0.8))),
      color: 'primary', color2: 'core', alpha: u => 0.72 * (1 - u) ** 2, glow: 1,
      p: { radius: 1, power: 2.6 },
    });
  }

  // Sparks flung out from the touch point through a small sphere of space, cooling as they fly.
  const sp = sparkSpeed * k;
  fx.field({
    name: 'sparks', sprite: 'spark', at: TOUCH, dur: 0.78,
    count: Math.round(sparks * fx.intensity), emit: 0.05, life: [0.3, 0.68],
    from: { shape: 'disc', r: 0.04 * S, at: [0, H] },
    from3d: { shape: 'sphere', at: [0, H, 0], r: 0.045 * S },
    speed: [0.3 * sp, sp], gravity: 2.2, drag: 1.6,
    size: [0.032 * k, 0.07 * k], aspect: [1.7, 2.8], rot: 'velocity',
    sizeOver: u => 1 - u * 0.85, alphaOver: fall(0.05, ease.out),
    color: ['core', 'accent', 'primary', 'secondary'], glow: 0.9,
  });

  // Dust motes drifting in the air around the pair, filling a box of depth so they separate in 3D.
  fx.field({
    name: 'motes', sprite: 'mote', at: 0.06, dur: 1.52,
    count: Math.round(motes * fx.intensity), emit: 0.62, life: [0.55, 0.88],
    from: { shape: 'box', w: 2.1 * k, h: 0.85 * k, at: [0, 0.48 * k] },
    from3d: { shape: 'box', at: [0, 0.48 * k, 0], w: 2.1 * k, h: 0.85 * k, d: 0.8 * k },
    speed: [0.04 * k, 0.28 * k], gravity: -0.16, drag: 0.8,
    flow: { strength: 0.1, scale: 0.55, scroll: 0.9, z: 0.13 },
    size: [0.034 * k, 0.064 * k], sizeOver: u => 0.75 + 0.25 * Math.sin(Math.PI * u),
    alphaOver: u => Math.sin(Math.PI * clamp01(u)) ** 0.8,
    color: ['accent', 'primary'], glow: 0.8,
  });

  fx.light({
    name: 'flash', at: TOUCH, dur: 0.32, color: 'accent',
    intensity: u => 1.8 * (1 - u) ** 2, radius: 3 * k, pos: [0, H, 0],
  });
  fx.feel({ at: TOUCH, shake: 0.08, hitstop: 18, zoom: 0.02 });
  fx.sound('sparkle', { at: TOUCH, volume: 0.85, pitch: 1.15 });
  fx.sound('pop', { at: TOUCH - 0.01, volume: 0.5, pitch: 1.3 });
}

export default defineEffect({
  id: 'nature.beetle-antennae-touch',
  title: 'Beetle antennae touch flash',
  category: 'nature',
  use: 'Play on the floor between two small beetles as their feelers reach across and meet in a bright pinprick flash.',
  find: {
    en: ['beetle antennae touch and flash', 'beetles touching feelers', 'bug feelers meet and sparkle', 'insect antennae flash', 'two rounded beetles touch'],
    zh: ['甲虫触角相碰闪光', '甲虫触角触碰', '两只甲虫触角相接', '昆虫触角亮光'],
  },
  events: ['spawn', 'hit.light'],
  timing: 'once',
  duration: DURATION,
  extent: 1.5,
  extentMax: 2.05,
  kind: 'glints',
  objects: ['beetles', 'antennae'],
  params: {
    size: { default: 1, min: 0.8, max: 1.18, about: 'Size of the two rounded beetle shells and their heads.' },
    span: { default: 0.86, min: 0.76, max: 1, about: 'How far each beetle sits from the meeting point.' },
    arch: { default: 0.62, min: 0.46, max: 0.82, about: 'Height of the point where the feelers touch.' },
    flash: { default: 0.58, min: 0.32, max: 0.8, about: 'Radius of the bright starburst at the touch.' },
    sparks: { default: 24, min: 10, max: 44, about: 'Sparks flung out from the touch.' },
    sparkSpeed: { default: 2.3, min: 1.1, max: 3.3, about: 'Speed of the sparks in units per second.' },
    ripple: { default: 1.12, min: 0.7, max: 1.65, about: 'Radius the floor ripple spreads to.' },
    motes: { default: 20, min: 8, max: 40, about: 'Dust motes drifting in the air around the pair.' },
  },
  variants: {
    scarletPair: {
      about: 'Two smaller scarlet beetles touch with a quick warm flash and a short spray of sparks.',
      colors: ['#ff4a3d', '#9b1b2e', '#ffd166', '#fff4d6'], speed: 1.18,
      params: { size: 0.86, span: 0.78, flash: 0.46, sparks: 16, sparkSpeed: 1.7, ripple: 0.95, motes: 12 },
    },
    duskGlow: {
      about: 'A slow twilight meeting where the feelers glow long and shed many green-gold motes.',
      colors: ['#d6ff6b', '#33591f', '#fff07a', '#fbffe0'], speed: 0.78,
      params: { arch: 0.74, flash: 0.62, sparks: 16, sparkSpeed: 1.2, ripple: 1.2, motes: 36 },
    },
    stormClap: {
      about: 'A large steel-blue pair clashes with a wide burst, many fast sparks and a broad floor ripple.',
      colors: ['#9ad7ff', '#243a8f', '#dff6ff', '#ffffff'], speed: 1.05,
      params: { size: 1.16, span: 0.96, flash: 0.76, sparks: 42, sparkSpeed: 3.2, ripple: 1.6 },
    },
    hush: {
      about: 'A tiny, quiet meeting with a small pinprick flash and drifting motes, but no sparks or ripple.',
      speed: 1.12, params: { size: 0.82, span: 0.78, arch: 0.5, flash: 0.36, motes: 28 },
      parts: { sparks: { off: true }, ripple: { off: true } },
    },
  },
  build,
});
