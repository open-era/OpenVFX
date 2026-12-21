import { defineEffect } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { dustRiseCloud, dustRiseCrest, dustRiseGrit, dustRiseWisps } from '../../shapes/rising-dust-wipe.ts';

type Param = 'hold' | 'closing' | 'billows' | 'tumble' | 'crest' | 'grit' | 'wisps' | 'tilt';

/** Clean air at the exact first and last moments so every play starts and ends on the whole scene. */
const START_PAD = 0.004;
const END_PAD = 0.992;
/** Billow noise amplitude above and below a front, in screen-half shares. */
const AMP_TOP = 0.28;
const AMP_BOT = 0.26;
/** How much slack the screen keeps inside the cloud while it is fully covered. */
const BURY = 0.12;
/** Extra hidden room at both ends beyond the crest, wisps and slant. */
const PAD = 0.05;

/**
 * A billowing dust cloud climbs from the bottom of the screen: first its lit crest rolls in, then the body buries
 * the whole screen (firing 'covered' while held), then the cloud keeps climbing and its tattered underside clears
 * the screen from the bottom up to reveal the new scene.
 *
 * The band geometry is worked out here from the chosen parameters so that however they are set (a parameter at its
 * end or a take by number), the cloud is fully off screen at both exact ends and fully covers the screen during the
 * hold. `calm` is the reduced-motion play: the same billowing cloud fades in and out as a still veil, with no rising
 * front, wisps or flying grit.
 */
function wipe(fx: Fx<Param>, calm: boolean): void {
  const { hold, closing, billows, tumble, crest, grit, wisps, tilt } = fx.p;
  const span = END_PAD - START_PAD;
  const a = START_PAD + span * (1 - hold) * closing;
  const b = a + span * hold;
  /** Smooth ease for the climb: starts and settles gently, with a moderate pace in the middle. */
  const move = (x: number): number => x * x * (3 - 2 * x);

  const lean = Math.tan((tilt * Math.PI) / 180) * 0.6;
  const leanExt = Math.abs(lean);
  const crestExt = 0.52 * crest;
  const wispExt = 0.55 * wisps;
  const height = 2 + 2 * BURY + AMP_TOP + AMP_BOT + 2 * leanExt;
  const topMid = 1 + BURY + AMP_TOP + leanExt;
  const topStart = -1 - PAD - AMP_TOP - crestExt - wispExt - leanExt;
  const topEnd = height + 1 + PAD + AMP_BOT + wispExt + leanExt;
  const climb = topEnd - topStart;
  const mid = (topMid - topStart) / climb;

  /** 0 below the screen, 1 above it, pinned at `mid` (full cover) across the hold. */
  const travel = (u: number): number => {
    if (u <= START_PAD) return 0;
    if (u >= END_PAD) return 1;
    if (u < a) return mid * move((u - START_PAD) / (a - START_PAD));
    if (u <= b) return mid;
    return mid + (1 - mid) * move((u - b) / (END_PAD - b));
  };
  /** Reduced-motion coverage: the same timing as a plain fade, nothing at either exact end. */
  const veil = (u: number): number => {
    if (u <= START_PAD || u >= END_PAD) return 0;
    if (u < a) return move((u - START_PAD) / (a - START_PAD));
    if (u <= b) return 1;
    return 1 - move((u - b) / (END_PAD - b));
  };
  const roll = (u: number): number => u * tumble;
  const level = (part: string, dark: number): number => (fx.recoloured(part) ? 1 : dark);
  const flat = fx.look.solid > 0 ? 1 : 0;
  const front = {
    topStart, span: climb, height, ampTop: AMP_TOP, ampBot: AMP_BOT, billows, slant: lean,
  };

  if (calm) {
    fx.post(dustRiseCloud, {
      name: 'cloud', color: 'primary', color2: 'secondary', color3: 'accent',
      alpha: veil,
      p: { ...front, travel: mid, roll: 0, shadeLevel: level('cloud', flat ? 0.74 : 0.52) },
    });
  } else {
    fx.post(dustRiseCloud, {
      name: 'cloud', color: 'primary', color2: 'secondary', color3: 'accent',
      p: { ...front, travel, roll, shadeLevel: level('cloud', flat ? 0.74 : 0.52) },
    });
    fx.post(dustRiseWisps, {
      name: 'wisps', flash: true, color: 'primary', color2: 'accent', color3: 'secondary',
      p: { ...front, travel, roll, wisps, shadeLevel: level('wisps', flat ? 0.9 : 0.78) },
    });
    fx.post(dustRiseCrest, {
      name: 'crest', flash: true, color: 'primary', color2: 'secondary', color3: 'accent',
      p: { ...front, travel, roll, crest, shadeLevel: level('crest', flat ? 0.98 : 0.88) },
    });
    fx.post(dustRiseGrit, {
      name: 'grit', flash: true, color: 'primary', color2: 'accent', color3: 'secondary',
      p: { ...front, travel, roll, grain: grit, shadeLevel: level('grit', 1) },
    });
  }

  fx.signal('covered', fx.duration * ((a + b) / 2));
  fx.sound('wind', { volume: 0.6, pitch: 0.76 });
  fx.sound('sweep', { at: fx.duration * b, volume: 0.64, pitch: 1.14 });
}

export default defineEffect({
  id: 'transition.rising-dust-wipe',
  title: 'Rising dust cloud wipe',
  category: 'transition',
  use: 'Change scene or level: a billowing dust cloud climbs from the bottom of the screen, buries it while "covered" fires for the scene swap, then rolls on out the top to reveal the new scene.',
  find: {
    en: ['rising dust cloud screen wipe', 'rising dust cloud transition', 'dust cloud wipe', 'dust wall wipe', 'rising dust wipe', 'sand cloud rise transition', 'dust rise scene change'],
    zh: ['上升沙尘云转场', '扬尘屏幕擦除', '沙尘上升转场', '尘土升起擦屏', '沙尘云转场', '扬沙转场'],
  },
  events: ['scene.change', 'level.start', 'level.complete'],
  timing: 'transition',
  duration: 1.8,
  extent: 4,
  kind: 'transition',
  objects: [],
  params: {
    hold: {
      default: 0.16, min: 0.08, max: 0.3,
      about: 'Share of the transition the screen stays fully buried in dust while the game swaps scenes.',
    },
    closing: {
      default: 0.46, min: 0.32, max: 0.64,
      about: 'Share of the moving time spent raising the dust cloud rather than clearing it.',
    },
    billows: {
      default: 4.6, min: 2.4, max: 8.5,
      about: 'Number of billow lobes across a half screen: low is big soft rolls, high is fine froth.',
    },
    tumble: {
      default: 1.3, min: 0.2, max: 3.2,
      about: 'How far the dust texture churns over the wipe.',
    },
    crest: {
      default: 0.62, min: 0.25, max: 1,
      about: 'Height of the lit billowing crest riding the leading top edge, in screen-half shares.',
    },
    grit: {
      default: 0.42, min: 0.16, max: 0.85,
      about: 'Share of flying grit cells filled with dust grains: 0.16 is a sparse spray, 0.85 is packed.',
    },
    wisps: {
      default: 0.5, min: 0.2, max: 1,
      about: 'Reach of the ragged dust wisps peeling off the rising and clearing fronts.',
    },
    tilt: {
      default: 0, min: -22, max: 22,
      about: 'Slant of the rising front in degrees: 0 rises level, positive rises higher on the right, negative on the left.',
    },
  },
  variants: {
    sandstorm: {
      about: 'A heavy ochre sandstorm rolls up the screen with coarse billows and thick flying grit.',
      colors: ['#cc8543', '#875032', '#ffdc91'],
      params: { billows: 5.8, tumble: 2.2, grit: 0.68, crest: 0.7, tilt: 6, closing: 0.5 },
      speed: 0.9,
    },
    chalk: {
      about: 'Pale chalk dust puffs up quickly, fine-grained and bright, for a snappy cut.',
      colors: ['#c6cecb', '#808d90', '#ffffff'],
      params: { billows: 3.5, crest: 0.45, grit: 0.72, tumble: 1.7, hold: 0.1, closing: 0.4 },
      speed: 1.35,
    },
    ash: {
      about: 'Slow dark ash billows up heavily and lingers, hiding the scene swap for longer.',
      colors: ['#524f55', '#26222c', '#a8a19c'],
      params: { billows: 3.2, crest: 0.52, grit: 0.28, tumble: 0.7, hold: 0.25, closing: 0.53 },
      speed: 0.78,
    },
    diagonal: {
      about: 'The dust bank sweeps up on a steep diagonal from the left with tall billows and long wisps.',
      params: { tilt: 20, billows: 5, crest: 0.8, closing: 0.52, wisps: 0.72 },
      speed: 1.1,
    },
    softVeil: {
      about: 'A smooth pale veil of drifting dust with no flying grit, for a quieter scene change.',
      colors: ['#a8b6c6', '#5d6b80', '#eef5ff'],
      params: { billows: 2.7, crest: 0.34, wisps: 0.9, tumble: 0.5, hold: 0.2 },
      parts: { grit: { off: true } },
      speed: 0.85,
    },
  },
  build(fx) { wipe(fx, false); },
  reduced(fx) { wipe(fx, true); },
});
