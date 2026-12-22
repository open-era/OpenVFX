import { clamp01, defineEffect, keys } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { brokenInkStamp } from '../../shapes/broken-ink-stamp.ts';

type Controls = 'radius' | 'tilt' | 'wear' | 'rim' | 'typeSize' | 'press' | 'hold' | 'flecks';

function printStamp(calm: boolean) {
  return (fx: Fx<Controls>) => {
    const { radius, tilt, wear, rim, typeSize, press, hold, flecks } = fx.p as Record<Controls, number>;
    const r = radius * Math.sqrt(fx.intensity);
    const salt = fx.rand.range(0.1, 9);
    const angle = tilt + fx.rand.range(-0.04, 0.04);
    const flat = fx.look.solid > 0;
    const dur = hold + 0.53;
    const contact = 0.12 / dur;
    const retreat = 1 - 0.36 / dur;
    const squeeze = keys([0, calm ? 1 : 1 + press], [contact, calm ? 1 : 0.96], [contact * 1.7, 1], [1, 1]);
    const dry = (u: number) => clamp01((u - retreat) / (1 - retreat));
    const width = (u: number) => r * squeeze(u) * (1 - dry(u) ** 3);
    const height = (u: number) => width(u) * 0.41;
    const alpha = (u: number) => flat ? 1 : (0.88 - 0.16 * wear * u) * (1 - dry(u) ** 2) * (0.52 + 0.48 * clamp01(u / contact));
    const plate = { dur, rot: angle, size: [width, height] as const, alpha, glow: 0 };
    const grain = { salt, tooth: wear, weight: rim, loss: (u: number) => 0.095 * u + 0.72 * dry(u) ** 1.6 };
    fx.shape(brokenInkStamp, { ...plate, name: 'ink', color: 'secondary', color2: 'primary', p: { ...grain, layer: 0 } });
    fx.shape(brokenInkStamp, { ...plate, name: 'border', color: 'primary', color2: 'accent', color3: 'accent', p: { ...grain, layer: 1 } });

    const text = fx.label.trim() || 'VOID';
    const units = Array.from(text).reduce((sum, c) => sum + (/[^ -~]|[MW@]/.test(c) ? 1.22 : /[ilI1! ]/.test(c) ? 0.56 : 0.89), 0);
    const cap = typeSize * Math.min(1.39, 4.12 / units);
    fx.text({ name: 'letters', text, dur, rot: angle, size: u => cap * width(u) * (1 - 0.72 * dry(u) ** 2), color: 'core',
      alpha: u => flat ? 1 : (1 - 0.25 * wear * u) * (1 - dry(u)) });
    fx.shape(brokenInkStamp, { ...plate, name: 'scuffs', color: 'secondary', color2: 'primary', p: { ...grain, layer: 2 } });

    // Small dry chips break away at opposite corners when the die comes down.
    for (const side of [-1, 1]) {
      const x = side * r * 0.78;
      const y = side * r * 0.29;
      fx.sprites({ name: 'flecks', at: 0.12, count: flecks * fx.intensity / 2, sprite: 'shard',
        from: { shape: 'point', at: [x * Math.cos(angle) - y * Math.sin(angle), y * Math.cos(angle) + x * Math.sin(angle)] },
        dir: angle + (side > 0 ? 0.69 : Math.PI + 0.69), spread: 1.28, speed: calm ? [0.12, 0.3] : [0.7 * r, 1.95 * r],
        life: [0.18, 0.41], drag: 5, gravity: 2.4, size: [0.014 * r, 0.038 * r], aspect: [1, 1.7],
        sizeOver: u => (1 - u * u), color: ['accent', 'primary', 'secondary'], glow: 0 });
    }
    fx.sound('hit', { at: 0.12, pitch: 0.79, volume: 0.68 });
    if (!calm) fx.feel({ at: 0.12, shake: 0.09, hitstop: 22 });
  };
}

export default defineEffect({
  id: 'text.broken-ink-stamp', title: 'Faded broken text stamp', category: 'text',
  use: 'Stamp a short verdict across a result card or document with dry, chipped ink.',
  find: { en: ['faded broken text stamp', 'worn rubber stamp', 'distressed ink lettering', 'chipped verdict seal', 'void stamp'],
    zh: ['褪色残破文字印章', '斑驳印迹', '磨损橡皮章', '作废印章'] },
  events: ['victory'], needs: ['text'], kind: 'glyph', objects: [], timing: 'once', duration: 1.95, extent: 3.15, extentMax: 4.3,
  params: {
    radius: { default: 2.35, min: 1.6, max: 2.85, about: 'Half-width of the rubber die.' },
    tilt: { default: 0.18, min: -0.38, max: 0.38, about: 'Angle of the impression in radians.' },
    wear: { default: 0.63, min: 0.12, max: 0.94, about: 'Amount of dry grain, scoring and missing ink.' },
    rim: { default: 0.052, min: 0.027, max: 0.077, about: 'Weight of the double border relative to the die.' },
    typeSize: { default: 0.36, min: 0.23, max: 0.44, about: 'Letter height relative to the die, capped for longer labels.' },
    press: { default: 0.21, min: 0.06, max: 0.36, about: 'Extra size before the stamp strikes.' },
    hold: { default: 1.03, min: 0.54, max: 1.29, about: 'Seconds to leave the imprint before it crumbles.' },
    flecks: { default: 22, min: 8, max: 48, about: 'Number of loose ink fragments shaken off on contact.' },
  },
  variants: {
    rejected: { about: 'A heavy red slash of ink for a rejected entry.', colors: ['#f54c38', '#8b171a', '#ffab63'], params: { tilt: -0.32, rim: 0.075, wear: 0.39, press: 0.35 } },
    archival: { about: 'A slow, nearly level blue impression from a dried-out pad.', colors: ['#7999bb', '#293b70', '#a1c5cb'], params: { wear: 0.91, hold: 1.27, tilt: 0.03, rim: 0.032 }, parts: { flecks: { off: true } } },
    initial: { about: 'A small clean stamp for quickly marking a row of items.', speed: 1.36, params: { radius: 1.62, wear: 0.16, typeSize: 0.28, hold: 0.63, flecks: 10 } },
    denied: { about: 'A bright red access-denied stamp that slams down fast and clears quickly like a hard alarm flash.', speed: 1.5, intensity: 1.15, colors: ['#ff2214', '#a3000a', '#ffe4d6'], params: { tilt: 0.07, wear: 0.21, rim: 0.074, typeSize: 0.42, press: 0.35, hold: 0.57, flecks: 38 } },
    drying: { about: 'A clean sepia stamp that presses whole and then cracks and flakes away as its ink dries.', speed: 0.88, colors: ['#c07f42', '#5a3418', '#f2c98c', '#fff2da'], params: { radius: 2.5, tilt: 0.11, wear: 0.12, rim: 0.056, hold: 1.08, flecks: 12 } },
  },
  build: printStamp(false), reduced: printStamp(true),
});
