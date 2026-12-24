import { defineEffect, ease, keys } from '../../core/index.ts';
import { tagCord, tagRuling, tagStock } from '../../shapes/paper-label-fade.ts';

type Control = 'radius' | 'height' | 'hole' | 'stub' | 'weight' | 'bars' | 'print' | 'hold' | 'stagger';

export default defineEffect({
  id: 'text.paper-label-fade',
  title: 'Fading numbers on a paper tag',
  category: 'text',
  use: 'Centre on an item when its price or serial number expires and the ink fades off its paper label.',
  find: {
    en: ['paper label numbers fading', 'digits fading in place on a paper tag', 'disappearing price on a ticket', 'serial number ink fades away'],
    zh: ['纸标签上的数字逐渐消失', '吊牌数字原地淡出', '价签褪色', '票据编号淡去'],
  },
  events: ['checkpoint'], needs: ['text'], kind: 'glyph', objects: ['paper', 'ruling', 'cord'],
  timing: 'once', duration: 2.2, extent: 2.35, extentMax: 2.95,
  params: {
    radius: { default: 2.12, min: 1.48, max: 2.65, about: 'Half length of the tag including its tie, in units.' },
    height: { default: 0.39, min: 0.29, max: 0.5, about: 'Paper half height relative to the length scale.' },
    hole: { default: 0.064, min: 0.035, max: 0.091, about: 'Radius of the punched hole inside the reinforcement.' },
    stub: { default: 0.36, min: 0.29, max: 0.415, about: 'Distance from centre to the perforated seam on the left.' },
    weight: { default: 0.014, min: 0.007, max: 0.028, about: 'Thickness of the printed rules and twine.' },
    bars: { default: 13, min: 5, max: 20, about: 'Number of registration bars set in the lower rule.' },
    print: { default: 0.94, min: 0.55, max: 1.1, about: 'Type size relative to the available print area.' },
    hold: { default: 0.29, min: 0.16, max: 0.44, about: 'Fraction of the play before the first digit starts fading.' },
    stagger: { default: 0.15, min: 0, max: 0.25, about: 'Delay across the serial as a fraction of the play, 0 to fade together.' },
  },
  variants: {
    claimTicket: {
      about: 'A narrow amber ticket with fine ruling loses its whole number at once.',
      colors: ['#e59336', '#512733', '#cb4932', '#ffe5ad'], params: { height: 0.29, weight: 0.009, stagger: 0, bars: 18 },
    },
    luggage: {
      about: 'A broad blue luggage tag holds its number longer on a thick cord.',
      colors: ['#73b9d4', '#243059', '#3976a5', '#f6f0d1'], params: { radius: 2.43, height: 0.5, weight: 0.024, hole: 0.09, hold: 0.41 },
    },
    markdown: {
      about: 'A small untied shop label quickly loses its price one digit after another.',
      speed: 1.36, parts: { cord: { off: true } }, params: { radius: 1.59, hold: 0.18, stagger: 0.25, stub: 0.3 },
    },
    timberChalk: {
      about: 'Chalk-white digits fade off a wide bare timber board with no twine and a thin chalk rule.',
      colors: ['#f8f3e3', '#33200f', '#a3733e', '#8a5a2c'], parts: { cord: { off: true } },
      speed: 0.9, params: { radius: 2.5, height: 0.47, weight: 0.01, bars: 9, print: 1.06, hold: 0.36, stagger: 0.22 },
    },
    queueTicket: {
      about: 'A cream paper queue ticket loses its dark serial one digit after another like a counter turning over.',
      colors: ['#8e2b22', '#2b2f3a', '#d9523c', '#f7ecd2'], parts: { cord: { off: true } },
      speed: 0.85, params: { radius: 1.86, height: 0.34, hole: 0.05, stub: 0.32, weight: 0.019, bars: 12, print: 1.04, hold: 0.2, stagger: 0.25 },
    },
    rollingPrice: {
      about: 'A warm cream price label turns right round on its red string while its number rolls over one digit at a time.',
      colors: { primary: '#a83226', secondary: '#6e241b', accent: '#d69a3f', core: '#f2e2b6' }, spin: 2.85, speed: 0.9,
      params: { radius: 1.68, height: 0.49, hole: 0.06, stub: 0.29, weight: 0.016, bars: 10, print: 1.05, hold: 0.16, stagger: 0.25 },
    },
  },
  build(fx) {
    const { radius, height, hole, stub, weight, bars, print, hold, stagger } = fx.p as Record<Control, number>;
    const r = radius * (0.8 + 0.2 * Math.sqrt(fx.intensity));
    const tilt = fx.rand.range(-0.12, -0.035);
    const flat = fx.look.solid > 0;
    const envelope = keys([0, 0], [0.1, 1], [0.76, 1], [0.946, 0]);
    const size = (u: number) => r * (flat ? ease.smooth(envelope(u)) : 1);
    const stock = { size, rot: tilt, glow: 0, alpha: flat ? 1 : envelope };
    fx.shape(tagStock, {
      name: 'paper', ...stock, color: 'secondary', color2: 'core', color3: 'accent',
      p: { height, hole, stub, teeth: Math.round(bars), grain: fx.rand.next() },
    });
    fx.shape(tagRuling, {
      name: 'ruling', ...stock, color: 'secondary', color2: 'primary',
      p: { height, stub, bars: Math.round(bars), weight, offset: fx.rand.next() },
    });
    fx.shape(tagCord, {
      name: 'cord', ...stock, color: 'primary', color2: 'core',
      p: { hole, bend: fx.rand.range(0.07, 0.24), weight: weight * 1.2 },
    });

    const chars = Array.from(fx.label.trim() || '427');
    const advances = chars.map(c => c.charCodeAt(0) > 255 ? 1.26 : 0.76);
    const inkRole = fx.look.rgb.core[1] < 0.38 && !fx.recoloured('numbers', true) ? 'primary' : 'secondary';
    const width = advances.reduce((a, b) => a + b, 0);
    const cap = r * print * Math.min(height * 1.03, (0.76 + stub) / width);
    let left = r * (0.91 - stub) / 2 - cap * width / 2;
    for (let i = 0; i < chars.length; i++) {
      const advance = cap * advances[i]!;
      const x = left + 0.5 * advance;
      left += advance;
      const spread = Math.min(stagger, (0.71 - hold) * 0.55);
      const lag = spread * i / Math.max(1, chars.length - 1);
      const ink = keys([0, 0], [0.07, 0], [0.135, 1], [hold + lag, 1], [0.71 - spread + lag, 0]);
      fx.text({
        name: 'numbers', text: chars[i]!, color: inkRole, rot: tilt,
        pos: [x * Math.cos(tilt), x * Math.sin(tilt)],
        size: u => cap * (flat ? ease.smooth(ink(u)) : 1), alpha: flat ? 1 : ink,
      });
    }
    fx.sound('sweep', { at: 0.05, volume: 0.21, pitch: 1.53 });
    fx.sound('whoosh', { at: 2.2 * hold, volume: 0.13, pitch: 1.25 });
  },
});
