import { clamp01, defineEffect, ease, fade } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { lapShadow, napkinCloth, trouserLap } from '../../shapes/ambient-napkin-flaps-open.ts';

type Key = 'size' | 'drape' | 'knee' | 'flap' | 'bow' | 'flutter' | 'stripe' | 'motes' | 'turn' | 'hold';

const DURATION = 2.0;
const QMAX = 2.1;
const U_FOLD = 0.055;
const U_CLEAR = 0.955;

const params = {
  size: { default: 1, min: 0.78, max: 1.28, about: 'Half-width of the open napkin in units.' },
  drape: { default: 0.28, min: 0.12, max: 0.45, about: 'How far the knees lift the cloth over the lap.' },
  knee: { default: 1, min: 0.78, max: 1.2, about: 'Spread of the seated knees beneath the napkin.' },
  flap: { default: 0.46, min: 0.28, max: 0.62, about: 'Fraction of the play when the swinging flap lands across the lap.' },
  bow: { default: 0.55, min: 0.15, max: 0.8, about: 'How much the opening flap trails and curls like cloth as it swings.' },
  flutter: { default: 0.45, min: 0.08, max: 0.62, about: 'Strength of the ripples and hem flutter as the cloth settles.' },
  stripe: { default: 0.15, min: 0.04, max: 0.24, about: 'Width of the woven border stripe as a share of the napkin half-width.' },
  motes: { default: 10, min: 0, max: 36, about: 'Lint motes that puff off the cloth as it opens; 0 for none.' },
  turn: { default: 0.22, min: 0.06, max: 0.38, about: 'Sideways yaw of the 3/4 view in radians.' },
  hold: { default: 0.84, min: 0.68, max: 0.88, about: 'Fraction of the play the open napkin rests across the lap before it clears.' },
};

const smooth = (x: number): number => {
  const t = clamp01(x);
  return t * t * (3 - 2 * t);
};

/** Both the full and the reduced-motion version share this builder; calm slows the bounce and ripples. */
function make(fx: Fx<Key>, calm: boolean): void {
  const p = fx.p as Record<Key, number>;
  const { size, drape, knee, flap, bow, flutter, stripe, motes, turn, hold } = p;
  const dur = fx.duration;
  const k = Math.sqrt(fx.intensity);
  const sz = size * k;
  const uLand = clamp01(flap);
  const uHold = clamp01(hold);
  const span = Math.max(uLand - U_FOLD, 0.05);
  const solid = fx.look.solid;

  const swing = (u: number): number => clamp01((u - U_FOLD) / span);

  // Fold angle: pi folded over the right half, 0 open across the lap; lands, then bounces and settles.
  const foldAt = (u: number): number => {
    if (u < uLand) return Math.PI * (1 - ease.inOut(swing(u)));
    const tau = (u - uLand) * dur;
    const amp = calm ? 0.22 : 0.46;
    const decay = Math.exp(-6.2 * tau) * (1 - smooth((u - 0.8) / 0.1));
    return amp * decay * Math.abs(Math.sin(8.6 * tau));
  };

  // Trailing curl while the flap swings: the free edge lags behind the hinge.
  const lagAt = (u: number): number => {
    if (u >= uLand) return 0;
    const t = swing(u);
    return -bow * (0.22 + 0.78 * Math.pow(Math.sin(Math.PI * t), 0.85)) * (calm ? 0.55 : 1);
  };

  // Ripple wave that travels out from the landing hinge and dies away; a faint idle breath stays.
  const waveAt = (u: number): number => {
    if (u < uLand) return 0;
    const tau = (u - uLand) * dur;
    const rise = 1 - Math.exp(-18 * tau);
    const decay = Math.exp(-4.6 * tau) * (1 - smooth((u - 0.78) / 0.14));
    const breathe = 0.028 * smooth((u - uLand) / 0.3);
    return flutter * (0.72 * rise * decay + breathe) * (calm ? 0.5 : 1);
  };

  // Edge flutter along the free hem, strongest mid-swing and decaying after landing.
  const flutAt = (u: number): number => {
    const t = swing(u);
    const soft = calm ? 0.5 : 1;
    if (u < uLand) return flutter * (0.14 + 0.86 * Math.pow(Math.sin(Math.PI * t), 0.8)) * soft;
    const tau = (u - uLand) * dur;
    return flutter * (0.14 + 0.55 * Math.exp(-3.4 * tau)) * soft;
  };

  const alphaAt = (u: number): number => 1 - ease.inOut(clamp01((u - uHold) / Math.max(U_CLEAR - uHold, 0.04)));

  // Ground contact shadow beneath the lap.
  fx.shape(lapShadow, {
    name: 'shadow', space: 'ground', dur, size: [1.12 * sz, 0.22 * sz], pos: [0, -1.16 * sz],
    alpha: alphaAt, color: 'secondary', color2: 'primary', glow: 0, p: { radius: 0.92 },
  });

  // The seated lap the napkin settles across (the object; it can be switched off with objects: false).
  fx.shape(trouserLap, {
    name: 'lap', dur, size: QMAX * k, alpha: alphaAt, glow: 0.2,
    color: 'primary', color2: 'secondary', color3: 'accent',
    p: { size, drape, knee, turn, tilt: 0.6, solid },
  });

  // Base half of the napkin: rests over the right knee from the start, ripples when the flap lands.
  fx.shape(napkinCloth, {
    name: 'napkinBase', dur, size: QMAX * k, alpha: alphaAt, glow: 0.3,
    color: 'core', color2: 'secondary', color3: 'accent',
    p: { half: 0, fold: 0, lag: 0, wave: waveAt, flut: flutAt, stripe, size, drape, knee, turn, tilt: 0.6, thick: 0.035, solid },
  });

  // Flapping half of the napkin: starts folded over the base, swings open across the lap and settles.
  fx.shape(napkinCloth, {
    name: 'napkinFlap', dur, size: QMAX * k, alpha: alphaAt, glow: 0.3,
    color: 'core', color2: 'secondary', color3: 'accent',
    p: { half: 1, fold: foldAt, lag: lagAt, wave: waveAt, flut: flutAt, stripe, size, drape, knee, turn, tilt: 0.6, thick: 0.035, solid },
  });

  // Lint motes that puff off the cloth in 3D as the flap opens and settle around the lap.
  fx.field({
    name: 'lint', sprite: 'mote', count: Math.round(Math.max(0, motes) * fx.intensity),
    at: 0.1 * dur, emit: 0.24 * dur, life: [0.55, 1.0],
    from3d: { shape: 'sphere', at: [0, -0.12 * sz, 0], r: 0.34 * sz },
    speed: [0.35 * k, 1.05 * k], tilt: 0.5, gravity: 0.6, gravityZ: 0.2, drag: 1.6, dragZ: 1.1,
    size: [0.024 * sz, 0.046 * sz], sizeOver: (u: number) => 1 - 0.3 * u,
    alphaOver: fade(0.1, 0.65), color: ['accent', 'primary', 'secondary'], glow: 0.3,
  });

  fx.sound('whoosh', { at: U_FOLD * dur, volume: 0.3, pitch: 0.9 });
  fx.sound('whoosh', { at: uLand * dur, volume: 0.18, pitch: 1.35 });
}

export default defineEffect({
  id: 'ambient.napkin-flaps-open',
  title: 'Napkin flapping open across a lap',
  category: 'ambient',
  use: 'Play at a seated character\'s lap when a folded napkin is let go and flaps open and settles across the knees.',
  find: {
    en: ['napkin flaps open across lap', 'folded napkin unfolds on lap', 'cloth napkin flapping open', 'linen napkin opens across knees', 'napkin place on lap'],
    zh: ['餐巾在腿上展开', '折叠餐巾翻开', '餐巾打开', '腿上铺开餐巾'],
  },
  events: ['pickup.item', 'spawn'],
  timing: 'once',
  duration: DURATION,
  extent: 1.68,
  extentMax: 2.2,
  kind: 'peel',
  objects: ['lap'],
  params,
  variants: {
    silk: {
      about: 'A quick glossy silk napkin with a deep ruffled settle and a narrow border.',
      colors: ['#ffe3ec', '#c8648a', '#ffd27a'],
      params: { flap: 0.34, bow: 0.8, flutter: 0.6, stripe: 0.07, drape: 0.24 },
      speed: 1.15,
    },
    picnic: {
      about: 'A broad gingham-red linen flapping wide across both knees with more lint.',
      colors: ['#f6efe2', '#d64a3a', '#8d221f'],
      params: { size: 1.14, drape: 0.34, bow: 0.4, flutter: 0.3, stripe: 0.2, motes: 22, knee: 1.1 },
    },
    slow: {
      about: 'A calm slow fold opening with a long settle and very few motes.',
      params: { flap: 0.6, bow: 0.26, flutter: 0.16, motes: 4, hold: 0.87 },
      speed: 0.72,
    },
    crisp: {
      about: 'A stiff paper-like napkin that snaps open and barely ripples, with no lint.',
      colors: ['#f4f1e8', '#b9b3a2', '#6f7d8c'],
      params: { bow: 0.15, flutter: 0.1, stripe: 0.04, motes: 0, flap: 0.38, drape: 0.16 }, speed: 1.2,
    },
  },
  build: (fx) => make(fx, false),
  reduced: (fx) => make(fx, true),
});
