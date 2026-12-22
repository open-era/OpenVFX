import { clamp01, defineEffect, ease, fall, keys } from '../../core/index.ts';
import type { Fx, Role, Vec2 } from '../../core/index.ts';
import { disc, ring } from '../../shapes/basic.ts';

type Knob = 'stride' | 'legSize' | 'copies' | 'smear' | 'smearWidth' | 'dust' | 'kick' | 'blurSpacing';

/** Horse-leg silhouette cut from a flat outline, hip at the origin, flat hoof along y = -1. */
const LEG_OUTLINE: readonly Vec2[] = [
  [-0.13, 0.12],
  [-0.19, -0.06],
  [-0.16, -0.24],
  [-0.14, -0.34],
  [-0.26, -0.47],
  [-0.13, -0.56],
  [-0.085, -0.79],
  [-0.13, -0.885],
  [-0.085, -0.965],
  [-0.14, -1.0],
  [0.17, -1.0],
  [0.215, -0.94],
  [0.135, -0.875],
  [0.15, -0.80],
  [0.045, -0.66],
  [0.07, -0.47],
  [0.10, -0.36],
  [0.115, -0.20],
  [0.11, -0.02],
  [0.10, 0.12],
  [0.0, 0.155],
];

/** Accent hoof cap cut from its own flat outline, slightly thicker than the leg. */
const HOOF_OUTLINE: readonly Vec2[] = [
  [-0.145, -1.0],
  [0.175, -1.0],
  [0.22, -0.945],
  [0.19, -0.88],
  [0.08, -0.89],
  [-0.08, -0.87],
  [-0.15, -0.94],
];

const LEG_BODY = { kind: 'extrude' as const, outline: LEG_OUTLINE, depth: 0.24, bevel: 0.018 };
const LEG_HOOF = { kind: 'extrude' as const, outline: HOOF_OUTLINE, depth: 0.30, bevel: 0.015 };

const HIP_X = -0.08;
const HOOF_X = 0.045;
const HOOF_Z = -1.0;

function buildLeg(fx: Fx<Knob>, calm: boolean): void {
  const { stride, legSize, copies, smear, smearWidth, dust, kick, blurSpacing } = fx.p as Record<Knob, number>;
  const D = fx.duration;
  const k = Math.sqrt(fx.intensity);
  const flat = fx.look.solid > 0;
  const S = legSize * k;
  const hipH = S;
  const A0 = 0.45 * stride;
  const A1 = -stride;
  const swingSpan = calm ? D * 0.86 : D * 0.5;
  const swingAt = (t: number): number => {
    const x = clamp01(t / swingSpan);
    const q = calm ? ease.smooth(x) : 1 - Math.pow(1 - x, 3);
    return A0 + (A1 - A0) * q;
  };
  /** A point of the leg at local (lx, lz) turned by the swing angle b, in right/up units. */
  const legAt = (lx: number, lz: number, b: number): Vec2 => [
    HIP_X + S * (lx * Math.cos(b) + lz * Math.sin(b)),
    hipH + S * (-lx * Math.sin(b) + lz * Math.cos(b)),
  ];
  // When the hoof sweeps through the floor, the strike marks the ground and throws dust.
  let contactT = 0.03;
  let found = false;
  for (let i = 1; i <= 160 && !found; i++) {
    const t = (D * i) / 160;
    if (swingAt(t) <= 0) {
      found = true;
      let lo = (D * (i - 1)) / 160;
      let hi = t;
      for (let j = 0; j < 12; j++) {
        const mid = (lo + hi) * 0.5;
        if (swingAt(mid) <= 0) hi = mid;
        else lo = mid;
      }
      contactT = (lo + hi) * 0.5;
    }
  }
  const contactX = HIP_X + S * HOOF_X;
  const endDur = D * 0.94;
  const dissolve = (u: number): number => ease.inCubic(clamp01((u - 0.68) / 0.32));

  fx.sound('whoosh', { at: 0.015 });
  fx.sound('step', { at: contactT });
  if (!calm) fx.feel({ shake: 0.1 });

  // ---- Contact shadow and hoof-strike ring lie on the floor.
  const shadowFade = keys([0, 1], [0.55, 1], [0.8, 0], [1, 0]);
  fx.shape(disc, {
    name: 'shadow', space: 'ground', pos: [contactX - 0.06, 0], size: (u: number): number => {
      const [hx, hy] = legAt(HOOF_X, HOOF_Z, swingAt(u * D * 0.92));
      const lift = clamp01(hy / (0.6 * S));
      return S * 0.48 * (1 - 0.35 * lift) * shadowFade(u) * (0.6 + 0.4 * clamp01(1 - Math.abs(hx - contactX) / (0.8 * S)));
    },
    color: 'dark', color2: 'dark', alpha: 0.32, glow: 0,
    p: { radius: 0.84, hole: -0.1, bloom: 0.55 },
  });
  const ringR = (0.54 + 0.32 * stride) * k;
  fx.shape(ring, {
    name: 'ring', space: 'ground', at: contactT, dur: 0.42, pos: [contactX, 0],
    size: (u: number): number => ringR * (0.35 + 0.65 * ease.outCubic(u)),
    color: 'secondary', color2: 'primary', alpha: 1, glow: flat ? 0 : 0.5,
    p: { radius: 0.66, width: (u: number): number => 0.14 * Math.pow(1 - u, 1.3), bloom: 1 },
  });

  // ---- Dust kicked up where the hoof strikes the floor, scattered through depth.
  const kickK = calm ? 0.7 : 1;
  fx.sprites({
    name: 'dust', sprite: 'puff', at: contactT, dur: 0.62,
    count: Math.round(dust * fx.intensity),
    life: [0.26, 0.52],
    from: { shape: 'point', at: [contactX, 0.04] },
    flight: { from3d: { shape: 'sphere', at: [contactX, 0.05, 0.02], r: 0.07 * k }, tilt: 0.3, dragZ: 1.6, flowZ: 0.06 },
    dir: 1.15, spread: calm ? 1.3 : 2.2,
    speed: [0.5 * kick * k * kickK, kick * k * kickK],
    gravity: 5.2, drag: 1.7,
    size: [0.04 * k, 0.1 * k],
    sizeOver: fall(0.4),
    alphaOver: (u: number): number => 1 - u * u,
    color: ['core', 'primary', 'secondary'],
    glow: 0.3,
  });

  // ---- Motion-blur smear arcs: three bands riding the hoof, cannon and knee sweep in space.
  const shut = smear * (calm ? D * 0.62 : D * 0.5);
  const ribDur = D * 0.92;
  const envelope = keys([0, 0], [0.08, 1], [0.56, 1], [0.88, 0], [1, 0]);
  function smearArc(name: string, lx: number, lz: number, width: number, zFrac: number, colors: readonly Role[], glow: number): void {
    fx.ribbon({
      name, dur: ribDur, segments: 30,
      path: (s: number, u: number): [number, number, number] => {
        const t = u * ribDur;
        const b = swingAt(t - (1 - s) * shut);
        const [x, y] = legAt(lx, lz, b);
        return [x, y, zFrac * S];
      },
      width: (u: number): number => width * k * envelope(u),
      taper: (s: number): number => Math.pow(s, 0.45),
      color: colors,
      alpha: (u: number): number => envelope(u) * (flat ? 1 : 0.9),
      glow,
    });
  }

  // ---- Trailing afterimage copies of the solid leg, fanned back in time and in depth.
  const echoCount = calm ? Math.min(Math.round(copies), 2) : Math.max(1, Math.round(copies));
  for (let i = 1; i <= echoCount; i++) {
    const frac = i / echoCount;
    const lag = i * blurSpacing * (calm ? 0.6 : 1);
    const away = S * (0.16 + 0.055 * i);
    const yaw = 0.07 * (i % 2 ? 1 : -1) * i;
    fx.mesh({
      name: 'echoes', dur: endDur, geometry: LEG_BODY,
      pos: [HIP_X, away, hipH],
      size: S * (1 - 0.04 * frac),
      tilt: (u: number): number => swingAt(u * endDur - lag),
      rot: yaw,
      erode: dissolve,
      alpha: flat ? 1 : 0.68 * (1 - 0.42 * frac),
      color: i === 1 ? 'accent' : 'secondary', color2: 'primary', color3: 'core',
      emissive: 0.3, rim: 0.55, fallback: 'none',
    });
  }

  // ---- The solid horse leg itself, swinging from the hip and dissolving at the end.
  fx.mesh({
    name: 'leg', dur: endDur, geometry: LEG_BODY,
    pos: [HIP_X, 0, hipH], size: S,
    tilt: (u: number): number => swingAt(u * endDur),
    erode: dissolve,
    color: 'primary', color2: 'secondary', color3: 'core',
    emissive: 0.16, rim: 0.5, fallback: 'none',
  });
  fx.mesh({
    name: 'leg', dur: endDur, geometry: LEG_HOOF,
    pos: [HIP_X, 0, hipH], size: S,
    tilt: (u: number): number => swingAt(u * endDur),
    erode: dissolve,
    color: 'accent', color2: 'primary', color3: 'core',
    emissive: 0.3, rim: 0.7, fallback: 'none',
  });

  // ---- The smear arcs draw over the leg so the bright head of each band reads as motion blur.
  smearArc('smear', 0.05, -0.80, smearWidth, 0.18, ['secondary', 'accent', 'core'], 0.55);
  smearArc('streaks', 0, -0.58, smearWidth * 0.52, 0.155, ['primary', 'accent', 'core'], 0.36);
  smearArc('streaks', -0.05, -0.34, smearWidth * 0.34, 0.14, ['secondary', 'accent', 'core'], 0.28);
}

export default defineEffect({
  id: 'trail.tiny-horse-leg-motion-blur',
  title: 'Tiny horse leg motion blur',
  category: 'trail',
  use: 'Place on the ground under a tiny galloping horse to show one stiff leg kicking forward with a motion-blur smear, trailing afterimages and a hoof-strike dust ring.',
  find: {
    en: ['tiny horse leg motion blur', 'horse leg motion blur', 'gallop leg smear', 'hoof kick motion blur', 'trot leg afterimage', 'miniature horse leg'],
    zh: ['小马腿运动模糊', '马腿残影', '马蹄踢击拖影', '奔马腿部模糊'],
  },
  events: ['footstep', 'dash'],
  timing: 'once',
  duration: 0.9,
  extent: 1.15,
  extentMax: 2.1,
  center: [0.15, 0.5],
  kind: 'echo',
  objects: ['leg'],
  params: {
    stride: { default: 1, min: 0.6, max: 1.35, about: 'Forward kick angle in radians.' },
    legSize: { default: 1.15, min: 0.82, max: 1.5, about: 'Overall size of the horse leg.' },
    copies: { default: 4, min: 2, max: 6, about: 'Number of motion-blur afterimage copies.' },
    smear: { default: 0.55, min: 0.25, max: 0.9, about: 'Share of the kick kept as a smear arc.' },
    smearWidth: { default: 0.32, min: 0.16, max: 0.5, about: 'Thickness of the smear arcs.' },
    dust: { default: 16, min: 5, max: 30, about: 'Dust puffs kicked up at the hoof strike.' },
    kick: { default: 1.9, min: 0.9, max: 3.2, about: 'Launch speed of the dust in units per second.' },
    blurSpacing: { default: 0.05, min: 0.02, max: 0.09, about: 'Seconds between trailing afterimages.' },
  },
  variants: {
    flick: { about: 'A short fast kick with a tight smear and two afterimages.', speed: 1.35, params: { stride: 0.65, smear: 0.3, smearWidth: 0.18, copies: 2, blurSpacing: 0.03, dust: 8 } },
    heavy: { about: 'A huge slow kick with a broad fan of echoes and heavy dust.', speed: 0.78, params: { stride: 1.3, legSize: 1.42, smear: 0.86, smearWidth: 0.46, copies: 6, blurSpacing: 0.085, dust: 28, kick: 2.9 } },
    clean: { about: 'A clean motion smear with no dust or floor ring.', parts: { dust: { off: true }, ring: { off: true } }, params: { copies: 5, smear: 0.8, smearWidth: 0.42, blurSpacing: 0.07 } },
  },
  build(fx) { buildLeg(fx, false); },
  reduced(fx) { buildLeg(fx, true); },
});
