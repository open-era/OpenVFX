import { defineEffect, ease, fade, fall, keys, ramp } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { footfallPrint, matRippleRing, matSheenArc } from '../../shapes/energy-sparring-mat-footfall-rings.ts';

type Params =
  | 'ringSpread'
  | 'ringFade'
  | 'ringWidth'
  | 'printSize'
  | 'echoScale'
  | 'sheenArc'
  | 'chalkPuffs'
  | 'stepSparks';

const DURATION = 0.72;
// Extra quad margin around spreading rings so soft-theme halos never clip against the quad boundary.
const ROOM = 1.18;
const UP = Math.PI / 2;

function make(fx: Fx<Params>, calm: boolean): void {
  const k = Math.sqrt(fx.intensity);
  const spread = fx.p.ringSpread * k;
  const ringDur = fx.p.ringFade * fx.duration;
  const ringW = fx.p.ringWidth;
  const printR = fx.p.printSize * k;
  const echoReach = spread * fx.p.echoScale;
  const sheenWeight = fx.p.sheenArc;

  const flat = fx.look.solid > 0;
  const soft = fx.look.edge > 0.2;
  const pix = fx.look.theme.pixel > 0;
  const chunk = fx.look.chunk;

  // Natural per-step footfall orientation and overhead-lamp sheen angle from the play seed.
  const footAngle = fx.rand.range(-0.55, 0.55);
  const sheenAngle = footAngle + fx.rand.range(0.42, 0.98);
  const spreadEase = calm ? ease.out : ease.outCubic;

  // ---- 1. Bare-heel contact print pressed onto the rubber mat
  const printDur = Math.min(flat ? 0.36 : 0.44, Math.max(0.24, ringDur * 0.6));
  fx.shape(footfallPrint, {
    name: 'heelPrint',
    space: 'ground',
    dur: printDur,
    size: printR * ROOM,
    rot: footAngle,
    color: 'primary',
    color2: 'core',
    color3: 'accent',
    glow: flat ? 0 : 0.78,
    alpha: flat ? 1 : keys([0, 0.38], [0.14, 1], [0.68, 0.78], [1, 0]),
    p: {
      scale: flat
        ? keys([0, 0.52], [0.16, 0.82], [0.58, 0.76], [0.84, 0.42], [0.94, 0])
        : keys([0, 0.54], [0.16, 0.84], [0.74, 0.78], [1, 0.5]),
      rim: flat
        ? keys([0, 0.15], [0.2, 0.14 * Math.sqrt(chunk)], [0.8, 0])
        : keys([0, 0.16], [0.2, 0.14], [1, 0.04]),
      press: keys([0, 1], [0.56, 0.88], [0.94, 0]),
    },
  });

  // ---- 2. Primary spreading footfall ring: widens, thins and fades cleanly before the next step
  const baseW = (ringW * (flat ? Math.min(1.3, Math.sqrt(chunk)) : 1.08)) / ROOM;
  fx.shape(matRippleRing, {
    name: 'primaryRing',
    space: 'ground',
    at: 0.012,
    dur: Math.max(0.24, ringDur - 0.012),
    size: spread * ROOM,
    color: 'primary',
    color2: 'core',
    color3: 'secondary',
    glow: flat ? 0 : 0.9,
    alpha: flat ? 1 : keys([0, 0.45], [0.12, 1], [0.68, 0.72], [1, 0]),
    p: {
      radius: ramp(0.22 / ROOM, 0.86 / ROOM, spreadEase),
      width: flat
        ? keys([0, baseW * 1.15], [0.16, baseW * 1.05], [0.74, baseW * 0.44], [0.9, 0])
        : ramp(baseW * 1.12, baseW * 0.22, ease.out),
      trail: flat
        ? keys([0, 0.65], [0.5, 0.52], [0.76, 0])
        : ramp(0.76, 0.34, ease.out),
      wobble: calm ? 0.012 : 0.032,
      bloom: 1,
    },
  });

  // ---- 3. Secondary rubber-foam rebound ripple trailing the main ring
  const echoAt = Math.min(0.055, ringDur * 0.11);
  const echoDur = Math.max(0.24, Math.min(ringDur * 0.88, fx.duration - echoAt - 0.03));
  const echoW = Math.max(baseW * 1.02, pix ? 0.16 / Math.max(echoReach, 0.6) : 0);
  fx.shape(matRippleRing, {
    name: 'echoRing',
    space: 'ground',
    at: echoAt,
    dur: echoDur,
    size: echoReach * ROOM,
    color: 'secondary',
    color2: 'secondary',
    color3: 'accent',
    glow: flat ? 0 : 0.92,
    alpha: flat ? 1 : keys([0, 0.38], [0.14, 1], [0.72, 0.68], [1, 0]),
    p: {
      radius: ramp(0.18 / ROOM, 0.85 / ROOM, spreadEase),
      width: flat
        ? keys([0, echoW * 1.08], [0.2, echoW], [0.74, echoW * 0.52], [0.88, 0])
        : ramp(echoW * 1.12, echoW * 0.24, ease.out),
      trail: flat ? keys([0, 0.48], [0.64, 0]) : ramp(0.54, 0.22, ease.out),
      wobble: calm ? 0.008 : 0.024,
      bloom: 0.95,
    },
  });

  // ---- 4. Glossy rubber-mat sheen arcs sweeping just ahead of the flexed wave crest
  const sheenAt = 0.022;
  const sheenDur = Math.max(0.22, Math.min(ringDur * 0.84, fx.duration - sheenAt - 0.04));
  const sheenW = (0.072 + 0.042 * sheenWeight) * (flat ? Math.min(1.28, Math.sqrt(chunk)) : 1.05) / ROOM;
  const arcHalf = Math.min(1.28, 0.26 + 0.58 * sheenWeight);
  fx.shape(matSheenArc, {
    name: 'matSheen',
    space: 'ground',
    at: sheenAt,
    dur: sheenDur,
    size: spread * ROOM,
    color: 'accent',
    color2: 'core',
    color3: 'primary',
    glow: flat ? 0 : 0.95,
    alpha: flat ? 1 : keys([0, 0.25], [0.18, 0.96], [0.72, 0.56], [1, 0]),
    p: {
      radius: ramp(0.28 / ROOM, 0.92 / ROOM, spreadEase),
      width: flat
        ? keys([0, sheenW * 0.95], [0.2, sheenW * 1.05], [0.74, sheenW * 0.42], [0.88, 0])
        : ramp(sheenW * 1.08, sheenW * 0.2, ease.out),
      arc: flat
        ? keys([0, arcHalf * 0.82], [0.24, arcHalf], [0.86, arcHalf * 0.36])
        : ramp(arcHalf * 0.88, arcHalf * 1.06, ease.out),
      angle: calm ? sheenAngle : ramp(sheenAngle, sheenAngle + 0.38, ease.out),
      bloom: 0.92,
    },
  });

  // ---- 5. Gym chalk & grip dust puffs kicked off the mat with real gravity
  const puffCount = Math.round(fx.p.chalkPuffs * fx.intensity * (calm ? 0.55 : 1));
  if (puffCount >= 1) {
    fx.sprites({
      name: 'chalkDust',
      sprite: 'puff',
      count: puffCount,
      emit: 0.035,
      life: calm ? [0.18, 0.3] : [0.2, 0.34],
      from: { shape: 'ring', r: Math.max(0.24, printR * 0.58) },
      dir: UP,
      spread: 2.65,
      speed: calm ? [1.3, 2.5] : [2.1, 3.8],
      gravity: 6.2,
      drag: 2.4,
      size: soft ? [0.12, 0.22] : [0.08, 0.14],
      sizeOver: flat
        ? keys([0, 0.52], [0.18, 1], [0.62, 0.72], [0.84, 0])
        : keys([0, 0.42], [0.2, 1], [1, 0.24]),
      alphaOver: flat ? undefined : fade(0.08, 0.42),
      color: ['secondary', 'primary', 'accent'],
      glow: flat ? 0 : 0.78,
    });
  }

  // ---- 6. Crisp kinetic contact sparks flicked up from the bare-heel rim
  const sparkCount = calm ? 0 : Math.round(fx.p.stepSparks * fx.intensity);
  if (sparkCount >= 1) {
    fx.sprites({
      name: 'contactSparks',
      sprite: 'spark',
      count: sparkCount,
      emit: 0.025,
      life: [0.16, 0.32],
      from: { shape: 'ring', r: Math.max(0.2, printR * 0.48) },
      dir: UP,
      spread: 2.35,
      speed: [2.8, 5.2],
      gravity: 10.5,
      drag: 3.1,
      size: [0.055, 0.095],
      aspect: pix ? [1.6, 2.6] : [2.3, 4.2],
      sizeOver: flat
        ? keys([0, 0.6], [0.15, 1], [0.68, 0.65], [0.9, 0])
        : fall(0.25),
      alphaOver: flat ? undefined : fade(0.04, 0.35),
      color: ['core', 'accent', 'primary'],
      glow: flat ? 0 : 0.95,
    });
  }

  // ---- 7. Brief ground light pulse at the heel print
  fx.light({
    name: 'light',
    dur: Math.min(0.4, ringDur * 0.72),
    color: 'primary',
    intensity: keys([0, 0.45], [0.12, 1.2], [1, 0]),
    radius: spread * 2.3,
  });

  // Tactile rubber-mat thud and soft spreading ring whisper.
  if (!calm) {
    fx.feel({ shake: 0.09, zoom: 0.015 });
  }
  fx.sound('hit', { volume: 0.52, pitch: 0.72 });
  fx.sound('sweep', { at: 0.035, volume: 0.34, pitch: 1.18 });
}

export default defineEffect({
  id: 'energy.sparring-mat-footfall-rings',
  title: 'Sparring Mat Footfall Rings',
  category: 'energy',
  kind: 'rings',
  objects: ['heelPrint'],
  source: 'sparring-mat-footfall-rings/footfall-ring-first-print',
  use: 'A bare heel presses onto a rubber sparring mat and sends a pale ring spreading outward before fading; play at a character\'s feet on each step or stance plant.',
  find: {
    en: [
      'sparring mat footfall rings',
      'footfall ring',
      'mat ripple',
      'martial arts footstep',
      'barefoot step ring',
      'stance plant',
      'dojo step',
      'rubber mat ring',
    ],
    zh: ['搏击垫脚步光环', '垫面涟漪', '赤足踏步', '站姿落脚波纹', '道场步法'],
  },
  events: ['footstep', 'land', 'land.heavy'],
  timing: 'once',
  duration: DURATION,
  extent: 2.15,
  // At ringSpread 2.8 and echoScale 1.05, echoRing quad reaches 2.8 * 1.05 * 1.18 = 3.47 units.
  extentMax: 3.55,
  elemental: true,
  params: {
    ringSpread: {
      default: 1.72,
      min: 1,
      max: 2.8,
      about: 'How far the main footfall ring spreads outward across the rubber mat, in units.',
    },
    ringFade: {
      default: 0.9,
      min: 0.46,
      max: 0.98,
      about: 'How long the spreading ring lingers before fading away, as a share of the duration.',
    },
    ringWidth: {
      default: 0.15,
      min: 0.07,
      max: 0.26,
      about: 'Starting band thickness of the spreading footfall ring, as a share of its quad.',
    },
    printSize: {
      default: 0.76,
      min: 0.42,
      max: 1.05,
      about: 'Size of the pressed bare-heel contact print on the rubber mat, in units.',
    },
    echoScale: {
      default: 0.72,
      min: 0.38,
      max: 1.05,
      about: 'Reach of the secondary rubber-foam rebound ripple relative to the main ring.',
    },
    sheenArc: {
      default: 1.1,
      min: 0.48,
      max: 1.85,
      about: 'Arc length and weight of the glossy mat-sheen highlight riding the ring crest.',
    },
    chalkPuffs: {
      default: 12,
      min: 0,
      max: 28,
      about: 'Chalk dust puffs kicked up from the mat around the heel; 0 for none.',
    },
    stepSparks: {
      default: 10,
      min: 0,
      max: 24,
      about: 'Kinetic contact sparks flicked up from the heel rim; 0 for none.',
    },
  },
  variants: {
    heavyStamp: {
      about: 'A hard heel stamp on a crimson mat: a wide, thick shock ring, deep heel print and dense chalk and spark kickup.',
      colors: ['#ff5a36', '#a81c28', '#ffd166', '#fff4e0'],
      shake: 2,
      params: {
        ringSpread: 2.35,
        ringWidth: 0.24,
        printSize: 1.02,
        echoScale: 0.95,
        chalkPuffs: 24,
        stepSparks: 20,
      },
    },
    lightToeTap: {
      about: 'A feather-light sparring bounce: a crisp azure-cyan ring that fades quickly with minimal dust and no rebound ripple or sparks.',
      colors: ['#1eb8e8', '#1554a6', '#56e0ff', '#ffffff'],
      speed: 1.3,
      params: {
        ringSpread: 1.22,
        ringFade: 0.64,
        ringWidth: 0.11,
        printSize: 0.56,
        chalkPuffs: 4,
        stepSparks: 0,
      },
      parts: { echoRing: { off: true } },
    },
    amberDrill: {
      about: 'A warm evening dojo drill: golden-amber rings with broad mat-sheen arcs and a slow, lingering rebound ripple.',
      colors: ['#ffbe3b', '#c45b12', '#ffe999', '#fffbe6'],
      speed: 0.78,
      params: {
        ringSpread: 1.95,
        ringFade: 0.96,
        sheenArc: 1.78,
        echoScale: 0.88,
        stepSparks: 14,
      },
    },
    chalkCloud: {
      about: 'A heavily chalked rubber mat: a dusty jade-white ring under a thick burst of drifting grip chalk with no glossy sheen.',
      colors: ['#63e6be', '#1b8a78', '#e6fcf5', '#ffffff'],
      params: {
        ringSpread: 1.5,
        ringWidth: 0.16,
        chalkPuffs: 28,
        stepSparks: 4,
        sheenArc: 0.55,
      },
      parts: { matSheen: { off: true } },
    },
    gripRipple: {
      about: 'A small soft silicone grip press: tight, close ripples pulse outward from a fingertip contact with no dust, sparks or heel print.',
      colors: ['#ff8f76', '#b3433a', '#f2a08c', '#ffe6dc'],
      speed: 0.75,
      params: {
        ringSpread: 1.12,
        ringFade: 0.74,
        ringWidth: 0.2,
        printSize: 0.42,
        echoScale: 0.62,
        sheenArc: 0.75,
        chalkPuffs: 0,
        stepSparks: 0,
      },
      parts: { heelPrint: { off: true } },
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
