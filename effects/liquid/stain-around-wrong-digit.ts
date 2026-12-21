import { clamp01, defineEffect, ease, keys } from '../../core/index.ts';
import type { Fx, Role } from '../../core/index.ts';
import { inkHalo, inkStain, inkTendrils, paperSlip, slipShadow } from '../../shapes/stain-wrong-digit.ts';

type Params = 'paperSize' | 'spread' | 'spreadSpeed' | 'digitSize' | 'gap' | 'ragged' | 'tendrils' | 'spatter';

const DURATION = 2.9;
const PAPER_ASPECT = 1.2;
const FADE_START = 2.42;
const FADE_SPAN = 0.44;
// The host draws text in a box 1.3 times `size` tall, so a visual cap height needs a larger `size`.
const TEXT_SIZE = 1.72;
const HALF_ADVANCE = 0.602;

/** Advance of a label in font-size units, for fitting the wrong digit inside its clean pocket. */
function textUnits(text: string): number {
  let units = 0;
  for (const c of text) {
    if (c === ' ') units += 0.3;
    else if (/[^ -~]/.test(c)) units += 1.0;
    else if (/[MW@]/.test(c)) units += 0.82;
    else if (/[ilI1!.,:;'|]/.test(c)) units += 0.34;
    else units += 0.58;
  }
  return Math.max(0.34, units);
}

/** Shared builder for the full-motion play and its calm, reduced-motion version. */
function make(calm: boolean) {
  return function buildStain(fx: Fx<Params>): void {
    const p = fx.p as Record<Params, number>;
    const k = Math.sqrt(fx.intensity);
    const flat = fx.look.solid > 0;
    const paperH = p.paperSize * k;
    const paperW = paperH * PAPER_ASPECT;
    const reach = p.spread * k;
    const gap = p.gap * k;
    const ragged = p.ragged;
    const tilt = fx.rand.range(-0.04, 0.04);
    const seed = fx.rand.range(0.8, 8.2);

    // The wrong digit: whatever label the game passes, or a single wrong digit by default.
    const text = fx.label.trim() || '7';
    const units = textUnits(text);
    const maxClearX = Math.max(0.3 * k, paperW - 0.18 * k - reach);
    const maxHalfW = Math.max(0.12 * k, maxClearX - gap);
    const cap = Math.min(p.digitSize * k, maxHalfW / (HALF_ADVANCE * units), paperH * 0.55);
    const textSize = cap * TEXT_SIZE;
    const halfW = HALF_ADVANCE * units * cap;
    const halfH = 0.5 * cap;

    // Clear pocket around the digit, then the ring of ink creeping outward from it.
    const clearX = halfW + gap;
    const clearY = halfH + gap;
    const fingerLen = 0.3 * reach + 0.05 * k;
    const tendLen = 0.65 * reach + 0.12 * k;
    // The ink quad comfortably covers the slip so soft edges never touch its border; ink is clipped to the paper.
    const quadHalf = Math.max(paperW, paperH) * 1.12;
    const paperUX = Math.max(0.05, (paperW - 0.07 * k) / quadHalf);
    const paperUY = Math.max(0.05, (paperH - 0.07 * k) / quadHalf);
    const clearUX = clearX / quadHalf;
    const clearUY = clearY / quadHalf;
    const spreadU = reach / quadHalf;

    // Colours: paper stays paper-white unless a game recolours it.
    const paperOwn = fx.recoloured('paper', true);
    const paperAny = fx.recoloured('paper');
    const paperBody: Role = paperOwn ? 'primary' : paperAny ? 'core' : 'light';

    // Timing: ink wicks outward from the digit and stops on the sheet before the whole mark fades.
    const soak = Math.min(2.1, 1.72 / p.spreadSpeed);
    const growAt = (t: number): number => {
      if (t <= 0.1) return 0;
      const u = clamp01((t - 0.1) / soak);
      if (calm) return ease.out(u);
      return 0.55 * ease.outCubic(clamp01(u / 0.42)) + 0.45 * ease.out(clamp01((u - 0.12) / 0.88));
    };
    const tendAt = (t: number): number => ease.outCubic(clamp01((t - 0.28) / Math.max(0.8, soak - 0.12)));
    const endFade = (u: number): number => 1 - clamp01((u * DURATION - FADE_START) / FADE_SPAN);
    const pop = calm
      ? keys([0, 0.9], [0.05, 1.02], [0.12, 1], [1, 1])
      : keys([0, 0.66], [0.035, 1.03], [0.09, 1], [0.14, 1], [1, 1]);
    const drain = (u: number): number => 1 - ease.inCubic(clamp01((u * DURATION - FADE_START + 0.04) / 0.38));

    // 1. The paper slip lying on the ground, with its soft contact shadow beneath.
    fx.shape(slipShadow, {
      name: 'paper', space: 'ground', dur: DURATION, pos: [0.03 * k, -0.045 * k], rot: tilt,
      size: [paperW / 0.9, paperH / 0.9],
      color: 'dark', alpha: (u) => endFade(u) * 0.8, glow: 0,
      p: { feather: 0.15 },
    });
    fx.shape(paperSlip, {
      name: 'paper', space: 'ground', dur: DURATION, pos: [0, 0], rot: tilt,
      size: [paperW / 0.9, paperH / 0.9],
      color: paperBody, color2: 'secondary', color3: 'accent',
      alpha: (u) => endFade(u), glow: 0,
      p: { torn: 0.62, rules: 0.6, shade: 0.7, seed },
    });

    // 2. The pale soaked halo leading ahead of the ink front.
    fx.shape(inkHalo, {
      name: 'halo', space: 'ground', dur: DURATION, pos: [0, 0], size: quadHalf,
      color: 'accent', color2: 'primary', color3: 'secondary',
      alpha: (u) => endFade(u), glow: 0,
      p: {
        clearX: clearUX, clearY: clearUY, spread: spreadU, lead: (0.05 + 0.05 * k) / quadHalf,
        grow: (u) => clamp01(growAt(u * DURATION) * 1.03 + 0.015),
        ragged, seed: seed + 2.7, paperX: paperUX, paperY: paperUY,
      },
    });

    // 3. The spreading ink blot itself: a ragged ring around the digit, never covering it.
    fx.shape(inkStain, {
      name: 'stain', space: 'ground', dur: DURATION, pos: [0, 0], size: quadHalf,
      color: 'primary', color2: 'secondary', color3: 'accent',
      alpha: (u) => endFade(u), glow: 0,
      p: {
        clearX: clearUX, clearY: clearUY, spread: spreadU,
        grow: (u) => growAt(u * DURATION),
        ragged, fingers: Math.round(7 + ragged * 7), fingerLen: fingerLen / quadHalf,
        seed, paperX: paperUX, paperY: paperUY, wet: 0.85,
      },
    });

    // 4. Capillary veins wicking out from the front toward the paper edge.
    fx.shape(inkTendrils, {
      name: 'tendrils', space: 'ground', dur: DURATION, pos: [0, 0], size: quadHalf,
      color: 'accent', color2: 'secondary', color3: 'primary',
      alpha: (u) => endFade(u), glow: 0,
      p: {
        count: Math.round(p.tendrils * fx.intensity),
        outerX: (u) => (clearX + growAt(u * DURATION) * reach) / quadHalf,
        outerY: (u) => (clearY + growAt(u * DURATION) * reach) / quadHalf,
        len: (tendLen * (calm ? 0.7 : 1)) / quadHalf,
        grow: (u) => tendAt(u * DURATION),
        width: (0.045 + 0.016 * k) / quadHalf,
        seed: seed + 5.1, paperX: paperUX, paperY: paperUY,
      },
    });

    // 5. The wrong digit on clean paper, popping in first and shrinking away at the end.
    fx.text({
      name: 'digit', text, dur: DURATION, pos: [0, 0], color: 'bad',
      size: (u) => textSize * pop(u) * drain(u), alpha: 1,
    });

    // 6. Ink droplets flicked out from the spreading front, arcing up over the sheet and fading.
    fx.field({
      name: 'spatter', space: 'ground', sprite: 'shard', count: calm ? 0 : Math.round(p.spatter * fx.intensity),
      at: 0.2, emit: 0.14, life: [0.34, 0.64],
      from3d: { shape: 'sphere', at: [0, 0, 0.06], r: Math.max(0.12, reach * 1.25) },
      tilt: 0.75, speed: [1.6 * k, 2.8 * k], drag: 1.1, dragZ: 0.9, gravityZ: -5.0,
      size: [0.06 * k, 0.125 * k], color: ['accent', 'primary', 'secondary'],
      sizeOver: (u) => 1 - ease.inCubic(u) * 0.55,
      alphaOver: keys([0, 0.65], [0.12, 1], [0.85, 1], [1, 0]), glow: 0,
    });

    fx.sound('drip', { at: 0.14, pitch: 0.9, volume: 0.7 });
    if (!flat && !calm) fx.feel({ at: 0.14, shake: 0.03 });
  };
}

export default defineEffect({
  id: 'liquid.stain-around-wrong-digit',
  title: 'Stain spreading around wrong digit',
  category: 'liquid',
  use: 'Play on an answer sheet, ledger or test paper when a wrong digit is marked: ink wicks outward in a ring around the still-readable digit without covering it.',
  find: {
    en: [
      'stain spreading around incorrect digit',
      'ink blot around wrong digit',
      'wrong answer ink stain',
      'stain around wrong number',
      'incorrect digit marked with ink',
      'ink ring around wrong figure',
    ],
    zh: ['错误数字周围晕开的墨渍', '错题墨渍', '墨渍围绕错误数字', '错误答案墨迹', '错字周围污渍'],
  },
  events: ['ui.error', 'item.drop'],
  timing: 'once',
  duration: DURATION,
  extent: 2.42,
  extentMax: 2.62,
  needs: ['text'],
  kind: 'creep',
  objects: ['paper', 'digit'],
  params: {
    paperSize: { default: 1.7, min: 1.3, max: 1.85, about: 'Half-height of the paper slip in units; its width is 1.2 times as much.' },
    spread: { default: 0.62, min: 0.32, max: 0.88, about: 'How far the ink spreads outward from the digit, in units.' },
    spreadSpeed: { default: 1, min: 0.6, max: 1.8, about: 'How fast the stain creeps across the paper.' },
    digitSize: { default: 0.95, min: 0.6, max: 1.3, about: 'Cap height of the wrong digit before a long label is fitted to the sheet.' },
    gap: { default: 0.18, min: 0.1, max: 0.36, about: 'Width of the clean paper ring kept around the digit.' },
    ragged: { default: 0.68, min: 0.15, max: 1, about: 'Raggedness of the ink front and its lobes.' },
    tendrils: { default: 10, min: 0, max: 16, about: 'Capillary veins wicking outward from the stain; 0 for none.' },
    spatter: { default: 16, min: 0, max: 30, about: 'Ink droplets flicked out as the stain spreads; 0 for none.' },
  },
  variants: {
    heavyBlot: {
      about: 'A heavy purple blot that creeps far across the sheet with long veins and lots of spatter.',
      colors: ['#3a2b6b', '#120b2e', '#a08cff'],
      params: { spread: 0.82, spreadSpeed: 0.78, ragged: 0.92, tendrils: 15, spatter: 28, gap: 0.24 },
    },
    quickMark: {
      about: 'A quick small ring of ink close to the digit with only a few veins.',
      params: { spread: 0.34, spreadSpeed: 1.7, ragged: 0.32, tendrils: 3, spatter: 4, gap: 0.14, digitSize: 1.1 },
    },
    redPen: {
      about: 'A red correction-pen stain that hugs the wrong digit tightly.',
      colors: ['#e02d2d', '#7c1216', '#ff9a7a'],
      params: { spread: 0.58, spreadSpeed: 1.15, ragged: 0.52, tendrils: 6, spatter: 10, gap: 0.16 },
    },
    sepiaSoak: {
      about: 'A slow sepia soak across a larger aged sheet with long creeping veins.',
      colors: ['#9a6a34', '#3d2610', '#d9a45e'],
      params: { paperSize: 1.85, spread: 0.78, spreadSpeed: 0.62, ragged: 0.74, tendrils: 13, gap: 0.26 },
    },
  },
  build: make(false),
  reduced: make(true),
});
