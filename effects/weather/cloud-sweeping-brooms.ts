import { defineEffect, ease, fade, fall, TAU } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { cloudBank, skyClearing, strawBroom } from '../../shapes/weather-cloud-sweeping-brooms.ts';

type Params =
  | 'broomCount'
  | 'sweepArc'
  | 'bankSize'
  | 'broomSize'
  | 'bristleSpread'
  | 'heapRoll'
  | 'mistRate'
  | 'strawRate';

// Two seconds: an exact whole number of frames at 15 fps (toon = 30) and 12 fps (pixel = 24) for seamless loops.
const PERIOD = 2;
const RELEASE = 0.55;

/** Clean shrink-out multiplier over release (reaches 0 by 72% of RELEASE for spotless frames at the end). */
const closeSize = (e: number): number => 1 - ease.inCubic(Math.min(1, e / 0.72));
const closeFade = (e: number): number => 1 - ease.in(Math.min(1, e / 0.72));

function make(fx: Fx<Params>, calm: boolean): void {
  const k = Math.sqrt(fx.intensity);
  const count = Math.max(2, Math.min(4, Math.round(fx.p.broomCount)));
  const arc = fx.p.sweepArc;
  const bankS = fx.p.bankSize;
  const broomS = fx.p.broomSize;
  const spread = fx.p.bristleSpread;
  const roll = fx.p.heapRoll;

  const soft = fx.look.edge > 0.2;
  const flat = fx.look.solid > 0;
  const pix = fx.look.theme.pixel > 0;
  const closeAlpha = flat ? (e: number): number => (e < 0.72 ? 1 : 0) : closeFade;

  // Periodic sweep push curve: 0 at stroke start (u = 0, 1), 1 at peak heap push (u = 0.5).
  const pushAt = (u: number): number => (calm ? 0.55 : 0.5 - 0.5 * Math.cos(TAU * u));

  // 1. Sunlit clearing sky patch opening behind the sweeping brooms on the left/upper side.
  fx.shape(skyClearing, {
    name: 'skyClear',
    dur: PERIOD,
    pos: [-0.32, 0.08],
    size: [bankS * 1.02, bankS * 0.78],
    color: 'accent',
    color2: 'secondary',
    color3: 'core',
    alpha: flat ? 1 : 0.92,
    glow: soft ? 0.72 : 0.18,
    close: { size: closeSize, alpha: closeAlpha },
    p: {
      open: (u) => 0.35 + 0.65 * pushAt(u),
      phase: (u) => (calm ? 0.5 : TAU * u),
    },
  });

  // 2. Rolling cumulus cloud bank on the right side that bunches into a tall heap under each broom stroke.
  fx.shape(cloudBank, {
    name: 'cloudBank',
    dur: PERIOD,
    pos: (u) => [0.36 + (calm ? 0 : 0.14 * pushAt(u) * Math.min(roll, 1.8)), -0.1],
    size: [bankS * 0.98, bankS * 0.8],
    color: 'primary',
    color2: 'secondary',
    color3: 'core',
    alpha: flat ? 1 : 0.95,
    glow: soft ? 0.6 : 0.12,
    close: { size: closeSize, alpha: closeAlpha },
    p: {
      push: (u) => pushAt(u),
      roll,
      phase: (u) => (calm ? 0.2 : TAU * u),
    },
  });

  // 3. Airy wind-sweep brushstroke ribbon trailing the lead broom's bristles across the cloud edge.
  const ribbonTravel = 0.58 + 0.42 * arc;
  fx.ribbon({
    name: 'sweepArcs',
    dur: PERIOD,
    path: (s, u) => {
      const ang = calm ? 0.2 : TAU * u;
      const sweepPos = -0.35 + (0.5 - 0.5 * Math.cos(ang - s * 1.15)) * ribbonTravel;
      const arcDip = -0.38 - 0.16 * Math.sin(s * Math.PI) + (calm ? 0 : 0.08 * Math.sin(ang));
      return [sweepPos, arcDip];
    },
    width: (u) => (0.09 + 0.06 * pushAt(u)) * (0.75 + 0.25 * spread),
    taper: (s) => Math.sin(s * Math.PI),
    color: 'accent',
    alpha: flat ? 1 : (u) => 0.35 + 0.55 * Math.sin(Math.min(1, u) * Math.PI),
    glow: soft ? 0.9 : 0.2,
    segments: 16,
    close: { size: closeSize, alpha: closeAlpha },
  });

  // 4. Line of giant straw brooms leaning over the cloud bank edge and sweeping in rhythmic unison.
  const broomHalfW = 0.54 + 0.24 * broomS;
  const broomHalfH = 0.72 + 0.36 * broomS;
  const crewSpan = 0.78 + 0.26 * (count - 2);
  const strokeSlide = 0.42 * arc;

  for (let i = 0; i < count; i++) {
    const frac = count > 1 ? i / (count - 1) - 0.5 : 0;
    const baseX = -0.26 + frac * crewSpan;
    const baseY = 0.18 + Math.abs(frac) * -0.1;
    const phaseOff = frac * 0.55;

    fx.shape(strawBroom, {
      name: 'brooms',
      dur: PERIOD,
      pos: (u) => {
        if (calm) return [baseX, baseY];
        const th = TAU * u + phaseOff;
        // Forward low sweeping pass (sin > 0) and lifted return swing (sin < 0).
        const slideX = -Math.cos(th) * strokeSlide;
        const liftY = Math.max(0, -Math.sin(th)) * 0.18;
        return [baseX + slideX, baseY + liftY];
      },
      rot: (u) => {
        if (calm) return -0.22 + frac * 0.12;
        const th = TAU * u + phaseOff;
        // Lean forward into the cloud bank on the sweep, pivot back on the return stroke.
        return -0.15 + Math.cos(th) * (arc * 0.52);
      },
      size: [broomHalfW, broomHalfH],
      color: 'primary',
      color2: 'secondary',
      color3: 'core',
      alpha: 1,
      glow: soft ? 0.55 : 0.12,
      close: { size: closeSize, alpha: closeAlpha },
      p: {
        flex: (u) => {
          if (calm) return -0.25;
          const th = TAU * u + phaseOff;
          return -Math.sin(th) * Math.min(1, 0.55 + 0.45 * arc);
        },
        spread,
      },
    });
  }

  // 5. Billowing mist puffs kicked forward and upward off the rolling cloud bank on every pass.
  const mistCount = Math.max(2, fx.p.mistRate * fx.intensity);
  fx.sprites({
    name: 'mistPuffs',
    dur: PERIOD,
    sprite: 'puff',
    rate: mistCount,
    from: { shape: 'line', from: [-0.45, -0.36], to: [0.55, -0.12] },
    dir: 0.28,
    spread: calm ? 0.35 : 0.75,
    speed: calm ? [0.18, 0.42] : [0.55, 1.35],
    drag: 2.2,
    gravity: -0.45,
    life: [0.24, 0.42],
    size: [0.11 * (0.7 + 0.3 * bankS), 0.2 * (0.7 + 0.3 * bankS)],
    sizeOver: fall(0.32),
    alphaOver: pix ? 1 : flat ? 1 : fade(0.15, 0.35),
    color: ['primary', 'core', 'accent'],
    glow: soft ? 0.6 : 0.1,
  });

  // 6. Loose straw strands and mist droplets shaken from the giant bristles, falling under real gravity.
  if (fx.p.strawRate > 0) {
    fx.sprites({
      name: 'strawStrands',
      dur: PERIOD,
      sprite: 'spark',
      rate: fx.p.strawRate * fx.intensity,
      from: { shape: 'line', from: [-0.65, -0.18], to: [0.35, -0.26] },
      speed: calm ? [0.15, 0.38] : [0.45, 1.15],
      drag: 1.3,
      gravity: 1.95,
      life: [0.24, 0.42],
      size: [0.05, 0.09],
      aspect: [1.8, 3.2],
      sizeOver: fall(0.28),
      alphaOver: pix ? 1 : flat ? 1 : fade(0.12, 0.32),
      color: ['accent', 'secondary', 'primary'],
      glow: soft ? 0.75 : 0.15,
    });
  }

  // 7. Sunlit sky glow brightening rhythmically each time the broom crew clears the cloud bank.
  fx.light({
    name: 'light',
    dur: PERIOD,
    pos: [-0.25, 0.12],
    color: 'accent',
    radius: bankS * 2.2,
    intensity: (u) => (0.55 + 0.9 * pushAt(u)) * k,
  });

  // 8. Rhythmic sweeping whoosh on each pass and gentle wind settle when stopped.
  fx.sound('whoosh', { at: 0.12, pitch: 0.85, volume: 0.5 });
  fx.sound('whoosh', { at: 1.12, pitch: 1.02, volume: 0.38 });
  fx.sound('sparkle', { when: 'stop', at: 0.02, pitch: 1.08, volume: 0.4 });
  if (!calm) {
    fx.feel({ at: 0.5, shake: 0.04 * k });
  }
}

export default defineEffect({
  id: 'weather.cloud-sweeping-brooms',
  title: 'Cloud Sweeping Brooms',
  category: 'weather',
  kind: 'fog',
  objects: ['brooms'],
  source: 'cloud-sweeping-brooms/bristle-crew-sweeps-the-bank',
  use: 'Play over rooftops, sky ships or clearing weather zones when a crew of giant straw brooms sweeps rolling cloud banks aside in a steady loop.',
  find: {
    en: [
      'cloud sweeping',
      'straw brooms',
      'sky clearing',
      'cloud bank',
      'broom crew',
      'whimsical weather',
      'rolling clouds',
      'mist sweep',
      'rooftop clouds',
    ],
    zh: ['扫云扫帚', '云团清扫', '巨型草帚', '放晴天空', '云雾堆叠', '奇幻天气'],
  },
  events: ['weather.fog'],
  timing: 'loop',
  duration: PERIOD,
  release: RELEASE,
  elemental: true,
  extent: 2.25,
  center: [0, 0],
  extentMax: 3.35,
  params: {
    broomCount: {
      default: 3,
      min: 2,
      max: 4,
      about: 'Number of giant straw brooms sweeping across the cloud bank; rounded to a whole number.',
    },
    sweepArc: {
      default: 0.72,
      min: 0.25,
      max: 1.25,
      about: 'Angular swing and horizontal reach of each broom stroke, in radians.',
    },
    bankSize: {
      default: 1.35,
      min: 0.8,
      max: 1.95,
      about: 'Scale of the rolling cloud bank and cleared sky behind it, in units.',
    },
    broomSize: {
      default: 1.0,
      min: 0.65,
      max: 1.45,
      about: 'Height and heft of each giant straw broom.',
    },
    bristleSpread: {
      default: 1.0,
      min: 0.55,
      max: 1.65,
      about: 'Width of the splayed straw bristle fan at the foot of each broom.',
    },
    heapRoll: {
      default: 1.0,
      min: 0.25,
      max: 1.85,
      about: 'How strongly the cloud bank bunches and rolls into a heap under each pass.',
    },
    mistRate: {
      default: 14,
      min: 2,
      max: 32,
      about: 'Billowing mist puffs kicked up from the cloud edge per second.',
    },
    strawRate: {
      default: 12,
      min: 0,
      max: 30,
      about: 'Loose straw strands and sky droplets shaken from the bristles per second; 0 for none.',
    },
  },
  variants: {
    dawnSweep: {
      about: 'Early morning sky crew: three golden straw brooms pushing rosy cloud banks to uncover a pale cyan dawn.',
      colors: ['#ffd43b', '#868e96', '#74c0fc'],
      params: { broomCount: 3, sweepArc: 0.88, bankSize: 1.5, mistRate: 18 },
    },
    stormClearers: {
      about: 'Four heavy storm-front brooms taking wide forceful strokes across a towering slate cloud wall.',
      colors: ['#ff922b', '#495057', '#4dabf7'],
      params: { broomCount: 4, sweepArc: 1.15, bankSize: 1.8, broomSize: 1.25, heapRoll: 1.65, strawRate: 26 },
    },
    quietEaves: {
      about: 'Two compact chimney-side brooms gently tidying a small cloud tuft with soft mist and no loose straw.',
      colors: ['#ffe066', '#adb5bd', '#99e9f2'],
      params: { broomCount: 2, sweepArc: 0.42, bankSize: 0.95, broomSize: 0.78, strawRate: 0 },
      parts: { sweepArcs: { off: true } },
    },
    barleyHarvest: {
      about: 'Warm autumn harvest brooms with broad golden bristle fans shedding thick showers of falling straw.',
      colors: ['#fab005', '#a66321', '#a9e34b'],
      params: { broomCount: 3, bristleSpread: 1.55, strawRate: 28, mistRate: 8 },
    },
    frayedStraw: {
      about: 'Two worn brooms shed pale slivers of straw from their splayed tips with each stroke.',
      colors: ['#f1d89d', '#96714a', '#fff1c6'],
      glow: 0,
      scale: 1.45,
      params: { broomCount: 2, sweepArc: 0.38, broomSize: 0.7, bristleSpread: 1.58, strawRate: 30 },
      parts: {
        skyClear: { off: true },
        cloudBank: { off: true },
        sweepArcs: { off: true },
        mistPuffs: { off: true },
        light: { off: true },
        strawStrands: { size: 0.64 },
      },
    },
    debrisSweep: {
      about: 'A low sweeping arc kicks up grit and sends loose chips skittering aside.',
      colors: ['#c99057', '#95613c', '#ffe3a2'],
      glow: 0,
      scale: 1.85,
      speed: 1.3,
      density: 1.45,
      params: { sweepArc: 0.64, bristleSpread: 1.65, mistRate: 32, strawRate: 29 },
      parts: {
        skyClear: { off: true },
        cloudBank: { off: true },
        brooms: { off: true },
        light: { off: true },
        mistPuffs: { size: 0.94 },
        strawStrands: { size: 0.61 },
      },
    },
    dustSweep: {
      about: 'Two straw brooms kick up a rolling cloud of tan dust and fine grit with each sweep.',
      colors: ['#a57b52', '#735039', '#c5996c', '#d9b990'],
      glow: 0,
      scale: 1.5,
      density: 1.75,
      params: {
        broomCount: 2,
        sweepArc: 0.7,
        bankSize: 1.9,
        broomSize: 0.7,
        bristleSpread: 1.28,
        mistRate: 32,
        strawRate: 16,
      },
      parts: {
        skyClear: { off: true },
        cloudBank: { off: true },
        sweepArcs: { off: true },
        light: { off: true },
        brooms: { colors: ['#e8ae50', '#764025', '#ffe29b'] },
        mistPuffs: { size: 2.15 },
        strawStrands: { size: 0.42 },
      },
    },
    sawdustArc: {
      about: 'Two straw brooms sweep pale sawdust into a low arc, scattering fine wood chips from their bristles.',
      colors: ['#da994c', '#b47536', '#f4c776', '#ffe4a7'],
      glow: 0,
      scale: 1.55,
      density: 2.2,
      intensity: 1.65,
      params: {
        broomCount: 2,
        sweepArc: 0.88,
        broomSize: 0.8,
        bristleSpread: 1.34,
        mistRate: 32,
        strawRate: 30,
      },
      parts: {
        skyClear: { off: true },
        cloudBank: { off: true },
        light: { off: true },
        brooms: { size: 0.78, colors: ['#cb873c', '#985532', '#ffda83'] },
        mistPuffs: { size: 0.76 },
        strawStrands: { size: 0.37 },
        sweepArcs: { size: 1.12 },
      },
    },
    moonlightMist: {
      about: 'Nocturnal indigo-and-silver sweepers combing glowing lavender fog banks under a bright clearing sky.',
      colors: ['#d0bfff', '#5f3dc4', '#66d9e8'],
      params: { broomCount: 3, sweepArc: 0.95, heapRoll: 1.4, mistRate: 26 },
      parts: { skyClear: { size: 1.15 } },
    },
    tuftGather: {
      about: 'Two soft brooms sweep loose fluffy tufts of down together into one plump cream-white pile under a pale sky.',
      colors: ['#fbe9d0', '#c2a07c', '#b7d9ff'],
      glow: 0.14,
      scale: 1.12,
      density: 1.45,
      params: {
        broomCount: 2,
        sweepArc: 0.76,
        bankSize: 1.72,
        broomSize: 0.9,
        bristleSpread: 1.5,
        heapRoll: 1.85,
        mistRate: 32,
        strawRate: 14,
      },
      parts: {
        cloudBank: { size: 1.02 },
        brooms: { size: 0.92 },
        mistPuffs: { size: 2.05 },
        strawStrands: { size: 0.72 },
        sweepArcs: { size: 1.05 },
      },
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
