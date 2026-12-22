import { clamp01, defineEffect, ease, fall, keys, ramp } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { burst } from '../../shapes/basic.ts';
import { keypadFace } from '../../shapes/keypad-seal-flash.ts';

type Params =
  | 'padSize'
  | 'wave'
  | 'flashDur'
  | 'sealReach'
  | 'bandWidth'
  | 'sparkCount'
  | 'sparkSpeed'
  | 'flashPower';

const D = 1.15;

// Keypad geometry in effect units at pad size 1: right, up, chamfered corners.
const PAD_A = 0.88;
const PAD_B = 0.94;
const PAD_C = 0.10;

/** A rounded slab standing upright: outline right/up, depth along the away axis. */
const slabShell = {
  kind: 'extrude',
  depth: 0.26,
  bevel: 0.05,
  outline: [
    [-PAD_A + PAD_C, -PAD_B], [PAD_A - PAD_C, -PAD_B], [PAD_A, -PAD_B + PAD_C], [PAD_A, PAD_B - PAD_C],
    [PAD_A - PAD_C, PAD_B], [-PAD_A + PAD_C, PAD_B], [-PAD_A, PAD_B - PAD_C], [-PAD_A, -PAD_B + PAD_C],
  ],
} as const;

/** One clamp jaw block with a grip waist on its inner face: right/up outline, depth along away. */
const clampShell = {
  kind: 'extrude',
  depth: 0.46,
  bevel: 0.018,
  outline: [
    [-0.09, -0.30], [0.09, -0.30], [0.09, -0.11], [0.045, -0.08],
    [0.045, 0.08], [0.09, 0.11], [0.09, 0.30], [-0.09, 0.30],
  ],
} as const;

/** Nine raised key caps in a 3x3 grid on the front of the slab (right, away, up; front toward -away). */
function capGeometry(): { kind: 'custom'; positions: number[]; indices: number[] } {
  const positions: number[] = [];
  const indices: number[] = [];
  const hx = 0.225;
  const hz = 0.225;
  const yF = -0.225;
  const yB = -0.13;
  for (let row = 0; row < 3; row++) {
    for (let col = 0; col < 3; col++) {
      const cx = (col - 1) * 0.56;
      const cz = (row - 1) * 0.56;
      const base = positions.length / 3;
      for (let iz = 0; iz < 2; iz++) {
        for (let iy = 0; iy < 2; iy++) {
          for (let ix = 0; ix < 2; ix++) {
            positions.push(cx + (ix ? hx : -hx), iy ? yB : yF, cz + (iz ? hz : -hz));
          }
        }
      }
      const v = (ix: number, iy: number, iz: number): number => base + ix + iy * 2 + iz * 4;
      const quad = (a: number, b: number, c: number, d: number): void => { indices.push(a, b, c, a, c, d); };
      quad(v(0, 0, 0), v(1, 0, 0), v(1, 0, 1), v(0, 0, 1));
      quad(v(0, 1, 0), v(0, 1, 1), v(1, 1, 1), v(1, 1, 0));
      quad(v(1, 0, 0), v(1, 1, 0), v(1, 1, 1), v(1, 0, 1));
      quad(v(0, 0, 0), v(0, 0, 1), v(0, 1, 1), v(0, 1, 0));
      quad(v(0, 0, 1), v(1, 0, 1), v(1, 1, 1), v(0, 1, 1));
      quad(v(0, 0, 0), v(0, 1, 0), v(1, 1, 0), v(1, 0, 0));
    }
  }
  return { kind: 'custom', positions, indices };
}
const capShells = capGeometry();

// Chamfered rectangle perimeter of the pad face, from bottom centre clockwise back to bottom centre.
const RIM: readonly (readonly [number, number])[] = [
  [0, -PAD_B], [PAD_A - PAD_C, -PAD_B], [PAD_A, -PAD_B + PAD_C], [PAD_A, PAD_B - PAD_C],
  [PAD_A - PAD_C, PAD_B], [-(PAD_A - PAD_C), PAD_B], [-PAD_A, PAD_B - PAD_C], [-PAD_A, -PAD_B + PAD_C],
  [-(PAD_A - PAD_C), -PAD_B], [0, -PAD_B],
];
const RIM_LEN = RIM.slice(1).map((pt, i) => Math.hypot(pt[0] - RIM[i]![0], pt[1] - RIM[i]![1]));
const RIM_TOTAL = RIM_LEN.reduce((sum, n) => sum + n, 0);

/** Point on the pad rim at fraction `frac` of its perimeter, clockwise from the bottom centre. */
function alongRim(frac: number): [number, number] {
  let dist = clamp01(frac) * RIM_TOTAL;
  for (let i = 0; i < RIM_LEN.length; i++) {
    const len = RIM_LEN[i]!;
    if (dist <= len || i === RIM_LEN.length - 1) {
      const a = RIM[i]!;
      const b = RIM[i + 1]!;
      const t = len > 0 ? Math.min(1, dist / len) : 0;
      return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
    }
    dist -= len;
  }
  return [0, -PAD_B];
}

const sm = (x: number): number => {
  const c = clamp01(x);
  return c * c * (3 - 2 * c);
};

function make(fx: Fx<Params>, calm: boolean): void {
  const { padSize: S, wave, flashDur, sealReach, bandWidth, sparkCount, sparkSpeed, flashPower } = fx.p;
  const k = Math.sqrt(fx.intensity);
  const soft = fx.look.edge > 0.2;
  const flat = fx.look.solid > 0;
  const lead = calm ? 0 : fx.rand.range(-0.018, 0.018);
  const rotor = fx.rand.angle();
  const gust = fx.rand.range(0.95, 1.05);
  const lockAt = 0.06 + lead + 8 * wave + 0.10;
  const H = 0.98 * S;

  const exitStart = D - 0.22;
  const exitEnd = D - 0.06;
  const env = (u: number): number => {
    const t = u * D;
    const a = 0.84 + 0.16 * ease.outCubic(clamp01(t / 0.09));
    const b = 1 - ease.inCubic(clamp01((t - exitStart) / (exitEnd - exitStart)));
    return a * b;
  };
  const lockPulse = (t: number): number => sm((t - (lockAt - 0.07)) / 0.07) * (1 - sm((t - lockAt) / 0.40));
  const sweep = (u: number): number => ease.outCubic(clamp01((u * D - 0.02) / Math.max(0.10, lockAt - 0.02)));
  const bandW = bandWidth * S;

  // --- The solid keypad: slab body and its nine raised key caps, standing above the floor.
  fx.mesh({
    name: 'keypad', geometry: slabShell, dur: D, pos: [0, 0, H], size: u => S * env(u),
    color: 'secondary', color2: 'accent', color3: 'primary', rim: 0.70, emissive: 0.14, fallback: 'none',
  });
  fx.mesh({
    name: 'keypad', geometry: capShells, dur: D, pos: [0, 0, H], size: u => S * env(u),
    color: 'primary', color2: 'secondary', color3: 'accent', rim: 0.55, emissive: 0.20, fallback: 'none',
  });

  // --- Key faces on the front of the pad: bezel, digits, the flashing cascade and lock pulse.
  fx.shape(keypadFace, {
    name: 'keyFlash', facing: 'upright', dur: D,
    pos: u => [0, H, 0.246 * S * env(u)],
    size: [u => 0.92 * S * env(u), u => 0.98 * S * env(u)],
    color: 'primary', color2: 'secondary', color3: 'core',
    glow: soft ? 0.50 : 0.08,
    p: { wave, lead, flash: flashDur, lock: lockAt, span: D, solid: flat ? 1 : 0, bright: flashPower },
  });
  fx.light({
    name: 'keyFlash', dur: D, color: 'core', pos: [0, H, 0.32 * S], radius: 2.6 * S,
    intensity: u => {
      const t = u * D;
      const sweepLight = sm((t - 0.04) / 0.10) * (1 - sm((t - lockAt - 0.06) / 0.30));
      return (0.10 * sweepLight + 0.85 * lockPulse(t)) * flashPower * k;
    },
  });

  // --- Raised sealing ring spreading across the floor around the keypad as the seal locks.
  const ringDur = Math.max(0.32, Math.min(0.52, D - lockAt - 0.06));
  const ringSize = (u: number): number => sealReach * k * (0.42 + 0.58 * ease.outCubic(u));
  fx.mesh({
    name: 'sealRing', geometry: 'ring3', at: lockAt, dur: ringDur,
    pos: u => [0, 0, 0.085 * ringSize(u)],
    size: ringSize, color: 'accent', color2: 'primary', color3: 'core',
    alpha: keys([0, 1], [0.56, 1], [1, 0]),
    rim: 0.82, emissive: soft ? 0.55 : 0.22, fallback: 'none',
  });

  // --- Two glowing seal bands sweeping around the pad face and meeting at the top seam.
  const bandWidthAt = (u: number): number => {
    const t = u * D;
    const pulse = sm((t - (lockAt - 0.06)) / 0.06) * (1 - sm((t - lockAt) / 0.30));
    return bandW * env(u) * (0.5 + 0.5 * sweep(u)) * (1 + 1.35 * (flat ? 0.7 : 1) * pulse);
  };
  const bandPath = (dir: 1 | -1) => (s: number, u: number): [number, number, number] => {
    const e = env(u);
    const [bx, by] = alongRim(dir > 0 ? s * 0.5 : 1 - s * 0.5);
    const z = (0.262 + 0.05 * lockPulse(u * D)) * S * e;
    return [bx * 1.055 * S * e, H + by * 1.055 * S * e, z];
  };
  for (const dir of [1, -1] as const) {
    fx.ribbon({
      name: 'sealBand', dur: exitEnd, segments: 48,
      path: bandPath(dir), head: sweep, tail: 0,
      taper: s => 0.5 + 0.5 * Math.sin(Math.PI * s) ** 0.4,
      width: bandWidthAt,
      color: ['accent', 'primary', 'core'],
      alpha: flat ? 1 : 0.95,
      glow: soft ? 0.86 : 0.12,
    });
  }

  // --- Two clamp jaws slam in from the sides at the lock moment.
  const clampAt = lockAt - 0.15;
  const clampRadius = (u: number): number => {
    const t = u * D;
    const snap = ease.inCubic(clamp01((t - clampAt) / 0.15));
    return S * (1.26 - 0.355 * snap - 0.02 * lockPulse(t));
  };
  fx.mesh({
    name: 'sealBand', geometry: clampShell, dur: D, count: 2, pos: [0, 0, H],
    radius: clampRadius, variation: 0, size: u => S * env(u),
    color: 'accent', color2: 'primary', color3: 'core', rim: 0.68, emissive: 0.34, fallback: 'none',
  });

  // --- Glint where the two bands meet at the top seam.
  const glintSize = 0.46 * S * k * (0.65 + 0.35 * flashPower);
  fx.shape(burst, {
    name: 'sealBand', at: lockAt, dur: 0.42, facing: 'upright',
    pos: u => [0, H + 0.995 * S * env(u), 0.31 * S * env(u)],
    size: keys([0, 0], [0.16, glintSize], [0.5, glintSize * 0.78], [1, 0]),
    rot: rotor,
    color: 'accent', color2: 'core', color3: 'primary',
    glow: soft ? 0.92 : 0.12,
    p: { radius: ramp(0.28, 0.95, ease.outCubic), spikes: 6, sharp: 1.8, inner: 0.18, jitter: 0.35 },
  });

  // --- 3D sparks flung toward the viewer as the clamps close.
  const emitW = 0.08;
  const sparkLifeMax = Math.min(0.52, Math.max(0.24, D - (lockAt - 0.02 + emitW) - 0.08));
  const sparkLifeMin = Math.min(0.26, sparkLifeMax * 0.7);
  const speedMax = sparkSpeed * gust;
  fx.field({
    name: 'sparks', sprite: 'spark', at: lockAt - 0.02, dur: D - lockAt + 0.02, emit: emitW,
    count: Math.round(sparkCount * fx.intensity),
    life: [sparkLifeMin, sparkLifeMax],
    from: { shape: 'box', at: [0, H], w: 1.68 * S, h: 1.72 * S },
    from3d: { shape: 'box', at: [0, H, 0.24 * S], w: 1.68 * S, h: 1.72 * S, d: 0.12 * S },
    speed: [0.30 * speedMax, 0.80 * speedMax],
    drag: 3.0, gravity: 5.0, gravityZ: -1.8, tilt: 0.38,
    flow: { strength: 0.3, scale: 0.8, scroll: 1.1, z: 0.3 },
    size: [0.036 * S, 0.072 * S],
    aspect: [2.2, 4.0],
    sizeOver: fall(0.3),
    color: ['core', 'accent', 'primary'],
    glow: soft ? 0.94 : 0.14,
  });

  // --- Soft motes lifting off the sealed keypad in three dimensions as the seal settles.
  const glintLifeMax = Math.min(0.72, Math.max(0.30, D - lockAt - 0.18));
  const glintLifeMin = Math.min(0.28, glintLifeMax * 0.62);
  fx.field({
    name: 'glints', sprite: 'mote', at: lockAt, dur: D - lockAt, emit: 0.10,
    count: Math.round(14 * fx.intensity),
    life: [glintLifeMin, glintLifeMax],
    from: { shape: 'box', at: [0, H], w: 1.5 * S, h: 1.62 * S },
    from3d: { shape: 'box', at: [0, H, 0.34 * S], w: 1.5 * S, h: 1.62 * S, d: 0.28 * S },
    speed: [0.25 * S, 0.75 * S],
    drag: 1.4, gravity: -0.85, tilt: 0.46,
    flow: { strength: 0.25, scale: 0.9, scroll: 0.9, z: 0.25 },
    size: [0.028 * S, 0.056 * S],
    sizeOver: keys([0, 0.2], [0.22, 1], [1, 0]),
    color: ['core', 'accent', 'primary'],
    glow: soft ? 0.9 : 0.14,
  });

  // --- Sound, feel and the named lock moment.
  fx.sound('click', { at: 0.06 + lead, pitch: 1.2, volume: 0.42 });
  fx.sound('sweep', { at: Math.max(0.06, lockAt - 0.30), pitch: 1.35, volume: 0.30 });
  fx.sound('hit', { at: lockAt, pitch: 1.65, volume: 0.48 });
  fx.sound('sparkle', { at: lockAt + 0.02, pitch: 1.35, volume: 0.26 });
  fx.signal('locked', lockAt);
  if (!calm) fx.feel({ at: lockAt, shake: 0.16, zoom: 0.018 });
}

export default defineEffect({
  id: 'ui.keypad-seal-flash',
  title: 'Keypad sealing flash',
  category: 'ui',
  use: 'Play on a numeric keypad or code panel as its seal locks shut: the keys flash in a cascade, clamp jaws slam on the sides and a ring seals the floor.',
  find: {
    en: [
      'keypad sealing flash',
      'keypad lock flash',
      'key pad flashes as it seals',
      'code accepted keypad',
      'pin pad locking shut',
      'keypad clamped shut',
      'numeric pad seal',
    ],
    zh: ['键盘封印闪光', '密码键盘锁定', '按键封印', '键盘锁死', '密码锁闪光', '数字键盘封闭'],
  },
  events: ['ui.confirm', 'ui.ready'],
  timing: 'once',
  duration: D,
  center: [0, 1.05],
  extent: 1.8,
  extentMax: 2.5,
  kind: 'lamprow',
  objects: ['keypad'],
  params: {
    padSize: { default: 1, min: 0.78, max: 1.3, about: 'Overall size of the keypad slab and its keys in units.' },
    wave: { default: 0.032, min: 0.012, max: 0.055, about: 'Seconds between one key flashing and the next.' },
    flashDur: { default: 0.24, min: 0.14, max: 0.36, about: 'Seconds each key stays lit before it cools.' },
    sealReach: { default: 1.45, min: 1.05, max: 2.0, about: 'Reach of the sealing ring spreading across the floor.' },
    bandWidth: { default: 0.095, min: 0.045, max: 0.14, about: 'Thickness of the glowing seal bands closing around the keypad.' },
    sparkCount: { default: 24, min: 6, max: 36, about: 'Sparks thrown out when the seal clamps shut.' },
    sparkSpeed: { default: 4.8, min: 2.6, max: 7.2, about: 'Launch speed of the seal sparks in units per second.' },
    flashPower: { default: 1, min: 0.45, max: 1.7, about: 'Brightness of the key flashes and the lock glint.' },
  },
  variants: {
    vault: {
      about: 'A heavy gold vault lock with a slow cascade, wide floor ring and thick clamps.',
      colors: ['#ffbb2e', '#6b3a12', '#ffe98a', '#fffbe6'],
      speed: 0.88,
      params: { padSize: 1.12, wave: 0.045, flashDur: 0.30, sealReach: 1.75, bandWidth: 0.12, sparkCount: 30, sparkSpeed: 3.8, flashPower: 1.25 },
    },
    rapid: {
      about: 'A small quick confirmation flash for fast repeated entries, with few sparks.',
      speed: 1.35,
      params: { padSize: 0.86, wave: 0.014, flashDur: 0.16, sealReach: 1.15, bandWidth: 0.06, sparkCount: 12, sparkSpeed: 3.4, flashPower: 1.1 },
    },
    silent: {
      about: 'A slow wide lock with a thick band and no sparks thrown at all.',
      speed: 0.82,
      parts: { sparks: { off: true } },
      params: { wave: 0.052, flashDur: 0.34, sealReach: 1.6, bandWidth: 0.13, flashPower: 0.9 },
    },
    alarm: {
      about: 'A hot red security lock that flashes fast with a strong ring and many sparks.',
      colors: ['#ff3b3b', '#5a1220', '#ffd24a', '#fff2e0'],
      speed: 1.1,
      params: { wave: 0.022, flashDur: 0.28, sealReach: 1.9, bandWidth: 0.10, sparkCount: 34, sparkSpeed: 6.2, flashPower: 1.55 },
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
