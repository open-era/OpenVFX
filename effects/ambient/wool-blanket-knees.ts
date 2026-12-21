import { clamp01, defineEffect, ease, keys, TAU } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { woolBlanket, woolKnees, woolLegs, woolShadow } from '../../shapes/wool-blanket-knees.ts';

type Params = 'lift' | 'spring' | 'damping' | 'folds' | 'foldDepth' | 'hem' | 'fringe' | 'width' | 'stance' | 'lint';

const DUR = 3;
const RISE = 0.22;
const LAND = 0.92;
const HEM_LAG = 0.085;
const END_AT = 2.66;

function settle(fx: Fx<Params>, calm: boolean): void {
  const { lift, spring, damping, folds, foldDepth, hem, fringe, width, stance, lint } = fx.p as Record<Params, number>;
  const k = Math.sqrt(fx.intensity);
  const phase = fx.rand.range(0, TAU);
  const soft = fx.look.edge > 0.2;
  const motion = calm ? 0.32 : 1;
  const liftPeak = lift * (calm ? 0.55 : 1);
  const springAmt = spring * motion;
  const decay = 1.7 + damping * 2.4;
  const omega = TAU / 0.52;

  // The lifted billow swells a touch, then falls onto the knees; after landing it only bobs and ripples.
  const rawLift = (t: number): number => {
    if (t <= 0) return liftPeak * 0.9;
    if (t <= RISE) return liftPeak * (0.9 + 0.1 * ease.out(t / RISE));
    if (t < LAND) return liftPeak * (1 - ease.in((t - RISE) / (LAND - RISE)));
    return 0;
  };
  const liftTop = (u: number): number => rawLift(u * DUR);
  const liftHem = (u: number): number => rawLift(u * DUR - HEM_LAG);
  const bobAt = (u: number): number => {
    const tau = u * DUR - LAND;
    if (tau <= 0) return 0;
    return -springAmt * 0.46 * Math.exp(-decay * tau) * Math.sin(omega * tau);
  };
  const squashAt = (u: number): number => clamp01(-bobAt(u) / (0.1 + 0.25 * springAmt));
  const rippleAmpAt = (u: number): number => {
    const t = u * DUR;
    const tau = t - (LAND - 0.03);
    const tail = tau > 0 ? springAmt * 0.075 * Math.exp(-decay * 0.9 * tau) * Math.sin((TAU * tau) / 0.62) : 0;
    const flutter = 0.014 * motion * rawLift(t) * Math.sin(TAU * t * 1.6 + phase);
    return tail + flutter;
  };
  const ripplePhase = (u: number): number => phase + 8.5 * u * DUR;
  const finish = (u: number): number => 1 - ease.smooth(clamp01((u - END_AT / DUR) / (1 - END_AT / DUR)));
  const clothW = (u: number): number => 1.4 * k * finish(u);
  const clothH = (u: number): number => 1.05 * k * finish(u);

  // Soft contact shadow on the floor under the seated figure (a ground layer, flat in the world).
  fx.shape(woolShadow, {
    name: 'shadow', space: 'ground', pos: [0, 0],
    size: [u => 0.9 * width * k * finish(u), u => 0.34 * k * finish(u)],
    color: 'secondary', color2: 'primary', color3: 'accent', glow: 0,
  });

  // Two shins and two knees: 3D column and dome meshes (one per side, so reduced motion keeps both),
  // each with its side-view fallback shape.
  for (const side of [-1, 1] as const) {
    const x = side * stance * k;
    fx.mesh({
      name: 'knees', geometry: 'column', size: u => 0.88 * k * finish(u),
      pos: [x, 0, 0], variation: 0,
      color: 'secondary', color2: 'primary', color3: 'accent', rim: 0.55, emissive: 0.14,
      fallback: {
        shape: woolLegs,
        spec: {
          pos: [x, 0.44 * k], size: [u => 0.27 * k * finish(u), u => 0.62 * k * finish(u)],
          color: 'secondary', color2: 'primary', color3: 'accent', glow: 0, p: { side },
        },
      },
    });
    fx.mesh({
      name: 'knees', geometry: 'dome', size: u => 0.4 * k * finish(u),
      pos: [x, 0, 0.86 * k], variation: 0,
      color: 'secondary', color2: 'primary', color3: 'accent', rim: 0.7, emissive: 0.16,
      fallback: {
        shape: woolKnees,
        spec: {
          pos: [x, 1.06 * k], size: [u => 0.52 * k * finish(u), u => 0.3 * k * finish(u)],
          color: 'secondary', color2: 'primary', color3: 'accent', glow: 0, p: { side },
        },
      },
    });
  }

  const cloth = {
    sep: stance, width, folds, foldDepth, hem, fringe, phase,
    liftTop, liftHem, bob: bobAt, squash: squashAt, rippleAmp: rippleAmpAt, ripplePhase,
  };

  // Fringe hangs from under the hem; then the blanket body; then the ribbed hem band on top.
  fx.shape(woolBlanket, {
    name: 'fringe', pos: [0, 1.05 * k], size: [clothW, clothH],
    color: 'accent', color2: 'secondary', color3: 'primary', glow: 0, p: { ...cloth, panel: 2 },
  });
  fx.shape(woolBlanket, {
    name: 'blanket', pos: [0, 1.05 * k], size: [clothW, clothH],
    color: 'primary', color2: 'secondary', color3: 'accent', glow: 0, p: { ...cloth, panel: 0 },
  });
  fx.shape(woolBlanket, {
    name: 'hem', pos: [0, 1.05 * k], size: [clothW, clothH],
    color: 'accent', color2: 'secondary', color3: 'core', glow: 0, p: { ...cloth, panel: 1 },
  });

  // Loose wool fibres shaken free as the blanket lands, filling a box volume and falling back onto it.
  const count = Math.round(lint * fx.intensity);
  if (count > 0) {
    fx.field({
      name: 'lint', sprite: 'mote', at: LAND - 0.05, emit: 0.24,
      count, life: [0.55, 1.05],
      from3d: { shape: 'box', w: width * 1.3, h: 0.34, d: 0.7, at: [0, 1.26, 0] },
      dir: Math.PI / 2, spread: 1.5, speed: [0.5, 1.25],
      gravity: 1.9, drag: 0.9, dragZ: 0.9,
      size: [0.032 * k, 0.07 * k],
      sizeOver: keys([0, 0.6], [0.35, 1], [1, 0.35]),
      alphaOver: keys([0, 0], [0.08, 1], [0.62, 0.85], [1, 0]),
      color: ['core', 'primary', 'accent'], glow: soft ? 0.45 : 0.04,
    });
  }

  fx.sound('whoosh', { at: 0.3, volume: 0.13, pitch: 0.58 });
  fx.sound('step', { at: LAND, volume: 0.1, pitch: 0.54 });
  fx.feel({ at: LAND, shake: 0.035 * springAmt });
}

export default defineEffect({
  id: 'ambient.wool-blanket-knees',
  title: 'Wool blanket settling over knees',
  category: 'ambient',
  use: "Play over a seated character's knees when a heavy wool blanket drops from a breath-lifted billow and settles to rest.",
  find: {
    en: ['wool blanket settling over knees', 'blanket drops over knees', 'heavy wool blanket falls and settles', 'cozy lap blanket settling', 'knitted blanket coming to rest'],
    zh: ['毛毯落在膝盖上', '羊毛毯盖住双膝并静止', '毯子下落停稳', '保暖毛毯膝上铺开'],
  },
  events: ['ui.confirm', 'land'],
  timing: 'once',
  duration: DUR,
  extent: 1.3,
  extentMax: 1.5,
  center: [0, 0.73],
  kind: 'deform',
  objects: ['knees'],
  params: {
    lift: { default: 0.86, min: 0.45, max: 1, about: 'How high the blanket billows off the knees before it drops.' },
    spring: { default: 0.42, min: 0.1, max: 0.9, about: 'Strength of the squash and rebound as it lands on the knees.' },
    damping: { default: 0.55, min: 0.25, max: 0.85, about: 'How quickly the bounce and hem ripple die away into rest.' },
    folds: { default: 4, min: 2.5, max: 7.5, about: 'Number of soft folds running down the hanging wool.' },
    foldDepth: { default: 0.3, min: 0.14, max: 0.52, about: 'Depth of the shadowed folds across the blanket.' },
    hem: { default: 0.16, min: 0.09, max: 0.26, about: 'Thickness of the ribbed knit hem along the bottom edge.' },
    fringe: { default: 0.12, min: 0.045, max: 0.2, about: 'Length of the short fringe tassels below the hem.' },
    width: { default: 1.06, min: 0.86, max: 1.26, about: 'Half-width of the blanket where its hem spreads.' },
    stance: { default: 0.46, min: 0.36, max: 0.56, about: 'Half the spacing between the two knees under the blanket.' },
    lint: { default: 22, min: 0, max: 40, about: 'How many loose wool fibres are shaken free as it lands; 0 for none.' },
  },
  variants: {
    heavyWool: {
      about: 'A thick deep-rust wool blanket that drops slowly, squashes hard and settles with short heavy bounces.',
      colors: ['#bd5a3a', '#5a2a2a', '#f2c078', '#fff1d6'],
      params: { lift: 0.68, spring: 0.62, damping: 0.42, folds: 3.2, foldDepth: 0.44, hem: 0.22, fringe: 0.1, width: 1.16 },
      speed: 0.82,
    },
    briskTuck: {
      about: 'A light springy blanket that snaps down fast from a high lift with many fine folds and a puff of lint.',
      colors: ['#3f9a94', '#1d4258', '#a8e0d0'],
      params: { lift: 0.98, spring: 0.82, damping: 0.8, folds: 7, foldDepth: 0.22, hem: 0.1, lint: 36 },
      speed: 1.22,
    },
    smallThrow: {
      about: 'A narrow lap throw with three loose folds and a bare plain edge that settles quickly.',
      params: { width: 0.88, stance: 0.4, folds: 2.8, foldDepth: 0.28, hem: 0.09, fringe: 0.05, lift: 0.62, lint: 8, spring: 0.32 },
      parts: { fringe: { off: true } },
      speed: 0.95,
    },
    slowSettle: {
      about: 'A soft wide blue blanket that drifts down slowly and takes a long time to stop swaying.',
      colors: ['#5b82c4', '#26335f', '#cfe0ff'],
      params: { width: 1.18, lift: 0.8, spring: 0.5, damping: 0.26, folds: 5.2, foldDepth: 0.34, lint: 12 },
      speed: 0.7,
    },
  },
  build: fx => settle(fx, false),
  reduced: fx => settle(fx, true),
});
