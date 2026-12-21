import { defineEffect, ease, keys } from '../../core/index.ts';
import { numeralStone, numeralCut } from '../../shapes/carved-stone-digits.ts';

const duration = 3.2;

function smoothStep(t: number): number {
  return ease.smooth(Math.max(0, Math.min(1, t)));
}

export default defineEffect({
  id: 'arcane.carved-stone-digits',
  title: 'Carved stone digits morphing',
  category: 'arcane',
  use: 'Centre on a stone lock when its engraved countdown reshapes from three to two to one.',
  find: {
    en: ['carved stone digits morphing', 'stone countdown', 'engraved numeral changing shape', 'chiseled numbers', 'rune timer', 'ancient puzzle counter'],
    zh: ['石刻数字变形', '石板倒计时', '雕刻数字变化', '石门机关倒数', '数字凹槽变形'],
  },
  events: ['hit.heavy'],
  timing: 'once', duration, extent: 2.15, extentMax: 2.8,
  kind: 'glyph', objects: ['tablet'], elemental: true,
  params: {
    radius: { default: 2, min: 1.4, max: 2.65, about: 'Half-size of the stone and inscription together.' },
    span: { default: 1, min: 0.73, max: 1.16, about: 'Horizontal stretch of the numeral on the tablet.' },
    stroke: { default: 0.113, min: 0.085, max: 0.14, about: 'Half-width of the entire cut in the stone.' },
    bevel: { default: 0.4, min: 0.24, max: 0.55, about: 'Share of the groove taken up by the sloping walls.' },
    wear: { default: 0.79, min: 0.16, max: 1, about: 'Amount of mineral grain and chips in the slab.' },
    morph: { default: 0.16, min: 0.08, max: 0.23, about: 'Fraction of the countdown spent bending each digit into the next.' },
    count: { default: 11, min: 4, max: 21, about: 'Number of stone flakes loosened at each change.' },
    reverse: { default: 0, min: 0, max: 1, about: 'Set above half to count up from one to three instead.' },
  },
  variants: {
    sandstone: { about: 'A wide eroded sandstone block sheds large sprays of ochre grit.',
      colors: ['#ffbd53', '#92502e', '#ffe3a1', '#fff5d5'], params: { wear: 1, span: 1.14, count: 20, bevel: 0.53 } },
    jadeCounter: { about: 'Polished jade counts upwards with narrow strokes and a leisurely bend.',
      colors: ['#3ce698', '#184040', '#c6ff9e', '#f5ffee'], params: { reverse: 1, wear: 0.18, morph: 0.22, stroke: 0.09, count: 4 } },
    quickSeal: { about: 'A compact purple seal cuts quickly through three heavy numbers.',
      colors: ['#de83ff', '#443373', '#ffb0d4', '#fff6ea'], speed: 1.36, params: { radius: 1.5, morph: 0.09, stroke: 0.136, span: 0.88 } },
    chalkDust: { about: 'White chalk numbers shed a spray of fine dust as each stroke bends into the next digit.',
      colors: ['#f4f4e9', '#d7e0df', '#e4ebe8', '#fffef8'], glow: 0, density: 4,
      params: { stroke: 0.114, bevel: 0.24, count: 21, morph: 0.22 },
      parts: { tablet: { off: true }, carving: { off: true }, chips: { size: 0.62 } } },
    pebbleRunes: { about: 'Glowing amber runes on weathered stone tally up from one to three while chunky pebbles spill at each count.',
      colors: ['#ffb84d', '#5b554f', '#e8d7b3', '#fff6e0'], glow: 1.25, speed: 0.85,
      params: { reverse: 1, count: 21, wear: 0.9, morph: 0.2 },
      parts: { tablet: { saturation: 0.35, brightness: 0.6 }, chips: { size: 2.7 } } },
  },
  build(fx) {
    const { radius, span, stroke, bevel, wear, morph, count, reverse } = fx.p as
      Record<'radius' | 'span' | 'stroke' | 'bevel' | 'wear' | 'morph' | 'count' | 'reverse', number>;
    const R = radius * Math.sqrt(fx.intensity);
    const grain = fx.rand.next();
    const size = (u: number) => R * smoothStep(u / 0.12) * smoothStep((0.97 - u) / 0.17);
    const bend = fx.reduced ? 0.23 : morph;
    const phase = (u: number) => {
      const step = smoothStep((u - 0.31) / bend + 0.5) + smoothStep((u - 0.61) / bend + 0.5);
      return reverse > 0.5 ? 2 - step : step;
    };
    const light = (u: number) => {
      const distance = Math.min(Math.abs(u - 0.31), Math.abs(u - 0.61));
      return (fx.reduced ? 0.24 : 0.95) * smoothStep(1 - distance / (bend * 0.7));
    };
    const cut = { span, phase, half: stroke, depth: stroke * bevel, grain };
    fx.shape(numeralStone, { name: 'tablet', size, color: 'secondary', color2: 'primary', color3: 'accent',
      p: { grain, wear, tint: fx.recoloured('tablet') ? 1 : 0.35 } });
    fx.shape(numeralCut, { name: 'carving', size, color: 'secondary', color2: 'accent', color3: 'core', p: cut });
    fx.shape(numeralCut, { name: 'inlay', size, color: 'primary', color2: 'accent', color3: 'core',
      glow: 0.14, p: { ...cut, light, inlay: 1 } });
    for (const beat of [0.31, 0.61]) {
      const at = (beat - 0.24 * bend) * duration;
      const firstBend = beat < 0.5;
      const side = firstBend !== (reverse > 0.5) ? 1 : -1;
      const origin = side > 0 ? 0.085 : -0.09;
      fx.sprites({ name: 'chips', sprite: 'shard', at, emit: 0.38 * bend * duration,
        from: { shape: 'disc', at: [origin * span * R, -0.16 * R], r: 0.085 * R },
        count: count * fx.intensity, life: [0.2, 0.44], dir: side > 0 ? 0.26 : Math.PI - 0.26,
        spread: 1.4, speed: [0.85 * R, 1.94 * R], gravity: 3.5 * R, drag: 1.5,
        size: [0.03 * R, 0.061 * R], aspect: [1.1, 1.9], sizeOver: keys([0, 0.42], [0.15, 1], [0.58, 0.68], [1, 0]),
        color: ['core', 'accent', 'secondary'], glow: 0.15 });
      fx.sound('hit', { at, volume: 0.32, pitch: beat < 0.5 ? 0.72 : 0.57 });
    }
  },
});
