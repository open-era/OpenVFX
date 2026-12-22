import { defineEffect, ease, fade, TAU, type Fx, type Role } from '../../core/index.ts';
import { glow } from '../../shapes/basic.ts';
import { scaleReflection } from '../../shapes/rocking-scales-reflection.ts';

type Knob = 'height' | 'span' | 'rock' | 'drop' | 'pan' | 'sway' | 'spread' | 'reach' | 'ripple' | 'sparkle';

// Solid parts, local units: right, away (depth), up. The stand is one turned column with a collar at
// PIVOT_LOCAL; the beam is cut from its outline with a central crest and a hanging pointer; the pans
// are shallow dishes; the weights are small glowing spheres.
const STAND_PROFILE: readonly (readonly [number, number])[] = [
  [0.30, 0.0], [0.315, 0.03], [0.285, 0.055], [0.19, 0.072], [0.115, 0.09], [0.08, 0.12],
  [0.058, 0.18], [0.046, 0.32], [0.042, 0.6], [0.046, 0.78], [0.08, 0.815], [0.108, 0.848],
  [0.084, 0.878], [0.054, 0.9], [0.04, 0.925], [0.056, 0.95], [0.038, 0.975], [0.0, 1.0],
];
const PIVOT_LOCAL = 0.848;
const PAN_PROFILE: readonly (readonly [number, number])[] = [
  [0.0, 0.0], [0.3, 0.02], [0.66, 0.075], [0.92, 0.165], [1.0, 0.23], [0.94, 0.255],
];
const PAN_RIM = 0.255;
const ORB_PROFILE: readonly (readonly [number, number])[] = [
  [0.0, 0.0], [0.46, 0.08], [0.78, 0.3], [0.82, 0.52], [0.62, 0.78], [0.0, 1.0],
];
const BEAM_OUTLINE: readonly (readonly [number, number])[] = [
  [-1.0, 0.0], [-0.93, 0.05], [-0.8, 0.08], [-0.3, 0.07], [-0.16, 0.14], [0.0, 0.215],
  [0.16, 0.14], [0.3, 0.07], [0.8, 0.08], [0.93, 0.05], [1.0, 0.0],
  [0.93, -0.05], [0.8, -0.076], [0.46, -0.068], [0.18, -0.064],
  [0.055, -0.38], [0.0, -0.44], [-0.055, -0.38],
  [-0.18, -0.064], [-0.46, -0.068], [-0.8, -0.076], [-0.93, -0.05],
];
const HOOK_X = 0.9;
const HOOK_Z = -0.02;

const STAND = { kind: 'lathe' as const, profile: STAND_PROFILE, segments: 12 };
const PAN = { kind: 'lathe' as const, profile: PAN_PROFILE, segments: 10 };
const ORB = { kind: 'lathe' as const, profile: ORB_PROFILE, segments: 10 };
const BEAM = { kind: 'extrude' as const, outline: BEAM_OUTLINE, depth: 0.16, bevel: 0.014 };

const POOL_COLOR: readonly (readonly [Role, Role, Role])[] = [
  ['primary', 'secondary', 'core'],
  ['accent', 'primary', 'core'],
];

function scales(fx: Fx<Knob>, calm: boolean) {
  const { height, span, rock, drop, pan, sway, spread, reach, ripple, sparkle } = fx.p;
  const k = Math.sqrt(fx.intensity);
  const phase = fx.rand.range(0, TAU);
  const streakSeed = fx.rand.range(0, TAU);
  const H = height * k;
  const S = span * k;
  const R = pan * k;
  const D = drop * k;
  const pivotY = PIVOT_LOCAL * H;
  const amp = rock * (calm ? 0.34 : 1);
  const swing = sway * k * (calm ? 0.35 : 1);
  // The balance stands a little in front of the stand's axis so its pointer and rocking read clearly.
  const plane = 0.085 * H;
  const close = { size: (u: number): number => 1 - ease.smooth(Math.min(1, u * 1.45)) };
  const cordClose = { size: close.size, alpha: (u: number): number => 1 - Math.min(1, u * 1.4) };
  const theta = (u: number): number => amp * Math.sin(TAU * u + phase);
  // The hanging pans lag the beam and swing in depth, toward and away from the viewer.
  const lag = (u: number): number => Math.sin(TAU * u + phase - 0.85);
  const lean = (side: number, u: number): number => side * Math.sin(TAU * u + phase);
  // The pans swing sideways and through depth on a lagging pendulum arc.
  const pendX = (u: number): number => Math.sin(TAU * u + phase - 0.35);
  const hook = (side: number, u: number): readonly [number, number] => {
    const a = theta(u);
    const c = Math.cos(a);
    const s = Math.sin(a);
    const lx = side * HOOK_X;
    return [S * (lx * c - HOOK_Z * s), pivotY + S * (lx * s + HOOK_Z * c)];
  };
  const panAt = (side: number, u: number) => {
    const [hx, hy] = hook(side, u);
    const x = hx + side * swing * 0.85 * pendX(u);
    const toward = plane + side * swing * lag(u);
    const rim = hy - D;
    return { x, toward, away: -toward, rim, bottom: rim - PAN_RIM * R };
  };

  // ---- The balance itself, standing in space on the floor: turned stand, rocking beam, hanging
  //      pans on their cords, and the two glowing weights that light the wet floor below.
  fx.mesh({
    name: 'scales', geometry: STAND, pos: [0, 0, 0], size: H, variation: 0, close,
    color: 'primary', color2: 'secondary', color3: 'accent', rim: 0.6, emissive: 0.14, fallback: 'none',
  });
  fx.mesh({
    name: 'scales', geometry: BEAM, pos: [0, -plane, pivotY], size: S, tilt: (u: number): number => -theta(u),
    variation: 0, close, color: 'accent', color2: 'secondary', color3: 'core', rim: 0.82, emissive: 0.3, fallback: 'none',
  });

  for (const side of [-1, 1] as const) {
    fx.mesh({
      name: 'scales', geometry: PAN, size: R, variation: 0, close, fallback: 'none',
      pos: (u: number) => {
        const p = panAt(side, u);
        return [p.x, p.away, p.bottom];
      },
      color: side < 0 ? 'primary' : 'accent', color2: side < 0 ? 'secondary' : 'primary', color3: 'core',
      rim: 0.88, emissive: 0.4,
    });
    fx.mesh({
      name: 'lights', geometry: ORB, size: R * 0.4, variation: 0, close, fallback: 'none',
      pos: (u: number) => {
        const p = panAt(side, u);
        return [p.x, p.away, p.bottom + PAN_RIM * R - 0.06 * R];
      },
      color: side < 0 ? 'primary' : 'accent', color2: 'core', color3: side < 0 ? 'secondary' : 'primary',
      rim: 0.95, emissive: 0.86,
    });
    const halfRim = 0.78 * R;
    fx.ribbon({
      name: 'scales', segments: 8, width: 0.05 * k, taper: (t: number): number => 0.55 + 0.45 * Math.sin(Math.PI * t),
      color: ['secondary', 'primary', 'secondary'], glow: 0.35, close: cordClose,
      path: (t: number, u: number): [number, number, number] => {
        const p = panAt(side, u);
        const [hx, hy] = hook(side, u);
        if (t <= 0.5) {
          const q = t * 2;
          return [p.x - halfRim + (hx - (p.x - halfRim)) * q, p.rim + (hy - p.rim) * q, plane + (p.toward - plane) * q];
        }
        const q = (t - 0.5) * 2;
        return [hx + (p.x + halfRim - hx) * q, hy + (p.rim - hy) * q, p.toward + (plane - p.toward) * q];
      },
    });
  }

  // A soft sheen of the wet floor under both, in the soft themes only.
  if (fx.look.edge > 0.2) {
    fx.shape(glow, {
      name: 'reflections', space: 'ground', close, glow: 0.45, alpha: 0.3,
      pos: [0, -0.04 * k], size: [(span * 1.3 + spread * 1.3) * k, reach * 1.3 * k],
      color: 'secondary', color2: 'primary', p: { radius: 1, power: 1.3 },
    });
  }

  // ---- The coloured reflections on the wet floor: each pan throws a pool that swings and stretches
  //      with it, deeper and tighter as the pan comes down, edged toward the viewer.
  for (const side of [-1, 1] as const) {
    const [c0, c1, c2] = POOL_COLOR[side < 0 ? 0 : 1] as readonly [Role, Role, Role];
    fx.shape(scaleReflection, {
      name: 'reflections', space: 'ground', close, glow: 0.45,
      pos: (u: number): [number, number] => {
        const p = panAt(side, u);
        return [p.x * 1.08, p.away * 0.7 - 0.08 * reach * k];
      },
      size: [
        (u: number): number => spread * k * (1.02 + 0.15 * lean(side, u)),
        (u: number): number => reach * k * (1.03 + 0.13 * lean(side, u)),
      ],
      rot: (u: number): number => theta(u) * side * 0.36,
      color: c0, color2: c1, color3: c2,
      p: {
        wobble: ripple, phase: streakSeed + side * 1.9,
        gain: (u: number): number => 0.7 + 0.3 * (0.5 - 0.5 * lean(side, u)),
      },
    });
  }

  // ---- Sparkling glints rising off the wet floor, spread through a shallow box in space.
  fx.field({
    name: 'glints', sprite: 'mote', rate: sparkle * fx.intensity, life: [0.5, 1.0],
    from3d: { shape: 'box', w: 2.1 * S, h: 0.06 * k, d: 1.5 * reach * k, at: [0, 0.07 * k, 0] },
    speed: [0.05 * k, 0.34 * k], drag: 1.6, size: [0.032 * k, 0.072 * k], sizeOver: fade(0.2, 0.5),
    alphaOver: fade(0.22, 0.45), color: ['core', 'primary', 'accent'], glow: 0.85,
    flow: { strength: 0.1 * k, scale: 0.6, scroll: 1.1, z: 0.06 },
  });

  fx.sound('chime', { volume: 0.09, pitch: 0.72, loop: true });
}

export default defineEffect({
  id: 'light.rocking-scales-reflections',
  title: 'Rocking scales colored reflections',
  category: 'light',
  use: 'Place on a wet or polished floor under a rocking two-pan balance that casts coloured reflections of its glowing weights.',
  find: {
    en: ['rocking scales cast colored reflections', 'tipping balance colored reflections on wet floor', 'swaying scale pans mirrored light', 'rocking balance casting colored light'],
    zh: ['摇摆的天平投下彩色倒影', '天平秤盘彩色反光', '晃动的天平与彩色倒影', '湿地上移动的彩色反光'],
  },
  events: ['level.start'],
  timing: 'loop',
  duration: 4,
  release: 0.7,
  extent: 1.95,
  center: [0, 0.4],
  extentMax: 3.3,
  kind: 'reflect',
  objects: ['scales'],
  params: {
    height: { default: 2.1, min: 1.5, max: 2.8, about: 'Height of the balance stand in units.' },
    span: { default: 0.95, min: 0.65, max: 1.25, about: 'Half-length of the rocking beam from pivot to end.' },
    rock: { default: 0.22, min: 0.05, max: 0.32, about: 'Peak tilt of the beam to either side in radians.' },
    drop: { default: 0.55, min: 0.32, max: 0.85, about: 'Length of the hanging cords below the beam.' },
    pan: { default: 0.42, min: 0.28, max: 0.52, about: 'Radius of each hanging pan.' },
    sway: { default: 0.32, min: 0.0, max: 0.55, about: 'How far the hanging pans swing sideways and through depth; 0 for none.' },
    spread: { default: 0.5, min: 0.3, max: 0.92, about: 'Half-width of each coloured reflection pool on the floor.' },
    reach: { default: 0.95, min: 0.48, max: 1.42, about: 'Half-depth of each reflection pool along the floor.' },
    ripple: { default: 0.12, min: 0.03, max: 0.26, about: 'Waviness of the water ripples across the reflections.' },
    sparkle: { default: 110, min: 0, max: 240, about: 'Glints alive on the wet floor per second; 0 for none.' },
  },
  variants: {
    apothecary: {
      about: 'A small quick balance in warm amber and rose casts tight bright reflections.',
      colors: ['#f4b860', '#8c3b58', '#7fe6d6'],
      params: { height: 1.72, span: 0.74, pan: 0.32, drop: 0.4, rock: 0.26, spread: 0.4, reach: 0.72, ripple: 0.1 },
      speed: 1.3,
    },
    moonTide: {
      about: 'A tall slow silver-blue balance sways wide pools of soft light across the floor.',
      colors: ['#7fb6ff', '#2c3f7a', '#d0f2ff'],
      params: { height: 2.6, span: 1.14, pan: 0.46, drop: 0.72, rock: 0.14, sway: 0.46, spread: 0.82, reach: 1.24, ripple: 0.19, sparkle: 200 },
      speed: 0.62,
    },
    forge: {
      about: 'A heavy forge-hot balance rocks hard and throws strong rippled orange pools.',
      colors: ['#ff8a3d', '#8a2530', '#ffe27a'],
      params: { height: 2.25, span: 1.12, pan: 0.47, drop: 0.6, rock: 0.29, sway: 0.4, spread: 0.68, reach: 1.0, ripple: 0.2 },
      speed: 1.22,
    },
  },
  build: (fx) => scales(fx, false),
  reduced: (fx) => scales(fx, true),
});
