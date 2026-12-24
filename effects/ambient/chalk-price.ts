import { defineEffect } from '../../core/index.ts';
import type { Fx } from '../../core/types.ts';

type Point = [number, number];
// Pen coordinates in tenths of a cap height, measured down from the headline.
// A new array is a lift, not a connector to the next stroke.
const hand: Record<string, Point[][]> = {
  '$': [[[6, 1.7], [4.9, 0.7], [2.3, 0.6], [0.5, 2], [0.6, 3.7], [2, 4.6], [5, 5.5], [6, 6.8], [5.7, 8.7], [3.6, 9.6], [1.3, 9.2], [0, 8]], [[3.4, -1.1], [3, 11.2]]],
  '0': [[[4, 0], [1.9, 0.2], [0.3, 2.5], [0, 6], [0.9, 9.3], [3.1, 10.2], [5.3, 9.2], [6.2, 5.5], [5.9, 1.8], [4.2, 0], [3.2, 0]]],
  '1': [[[0.6, 2.9], [3.6, 0], [3.6, 0], [3.3, 10]], [[0.7, 10], [5.9, 9.8]]],
  '2': [[[0, 2.6], [1.1, 0.6], [3.5, -0.2], [5.7, 0.8], [6.2, 3.2], [4.8, 5.4], [0, 10], [0, 10], [3.8, 9.7], [6.6, 9.9]]],
  '3': [[[0, 1], [2.9, 0], [5.2, 0.3], [6, 2.4], [4.8, 4.2], [2, 5], [2, 5], [4.7, 4.7], [6.3, 6.6], [5.8, 9], [3.1, 10.2], [0, 9.1]]],
  '4': [[[4.4, 0], [0, 6.6], [0, 6.6], [6.8, 6.4]], [[5, 1.9], [4.8, 10.1]]],
  '5': [[[6.2, 0], [0.9, 0.2], [0.9, 0.2], [0.4, 4.8], [0.4, 4.8], [2.3, 3.8], [5.3, 4.2], [6.5, 6.6], [5.6, 9.2], [3, 10.3], [0, 9.1]]],
  '6': [[[5.7, 0], [3.3, 0.5], [0.8, 3.6], [0, 7.4], [1.5, 9.8], [4.4, 10], [6.1, 8.4], [6, 5.6], [3.6, 4.2], [0.6, 5.4]]],
  '7': [[[0, 0.5], [6.5, 0], [6.5, 0], [3, 6.8], [2.1, 10.2]], [[1.1, 5.4], [5.9, 5]]],
  '8': [[[3.5, 4.8], [0.2, 3.6], [0.6, 1.1], [3.1, -0.4], [5.8, 0.9], [6, 3.3], [3.5, 4.8], [0.2, 6.2], [0, 8.6], [2.9, 10.6], [6, 9.1], [6.1, 6.6], [3.5, 4.8]]],
  '9': [[[5.9, 4.1], [3.7, 5.8], [1.2, 5.3], [0, 3.1], [1.2, 0.6], [3.8, -0.1], [6, 1.5], [5.9, 5.8], [4, 9.1], [1.4, 10.1]]],
  '.': [[[0, 9.1], [0.16, 9.55], [0, 10.1]]],
};

// Round the corners, then travel by distance so long downstrokes don't teleport.
function stroke(points: Point[]) {
  for (let pass = 0; pass < 2; pass++) {
    const smooth = [points[0]!];
    for (let i = 1; i < points.length; i++) {
      const [x, y] = points[i - 1]!;
      const [a, b] = points[i]!;
      smooth.push([x * 0.75 + a * 0.25, y * 0.75 + b * 0.25], [x * 0.25 + a * 0.75, y * 0.25 + b * 0.75]);
    }
    smooth.push(points[points.length - 1]!);
    points = smooth;
  }
  const lengths = [0];
  for (let i = 1; i < points.length; i++) {
    const [x, y] = points[i - 1]!;
    const [a, b] = points[i]!;
    lengths.push(lengths[i - 1]! + Math.hypot(a - x, b - y));
  }
  const length = lengths[lengths.length - 1]!;
  function sample(s: number): Point {
    const d = s * length;
    let lo = 0, hi = points.length - 1;
    while (hi - lo > 1) {
      const mid = (lo + hi) >> 1;
      if (lengths[mid]! < d) lo = mid;
      else hi = mid;
    }
    const f = (d - lengths[lo]!) / Math.max(0.00001, lengths[hi]! - lengths[lo]!);
    const [x, y] = points[lo]!;
    const [a, b] = points[hi]!;
    return [x + (a - x) * f, y + (b - y) * f];
  }
  return { length, sample };
}

function build(fx: Fx) {
  const { cents, height, weight, slant, fraction, writeTime, grain, dust } = fx.p as Record<
    'cents' | 'height' | 'weight' | 'slant' | 'fraction' | 'writeTime' | 'grain' | 'dust', number>;
  const price = '$' + (Math.round(cents) / 100).toFixed(2);
  const dot = price.indexOf('.');
  const calm = !!fx.reduced;
  const unit = height / 10;
  const pen = weight * unit * Math.pow(fx.intensity, 0.22);
  const run = (dot - 1) * 9.1 + 7.8 + 2.8 + 15.3 * fraction;
  const left = -run * 0.5;
  const strokes: { curve: ReturnType<typeof stroke>; name: string; width: number; role: 'primary' | 'secondary' | 'accent' }[] = [];
  let x = left;
  for (let i = 0; i < price.length; i++) {
    const key = price[i]!;
    const small = i > dot;
    const size = small ? fraction : i === 0 ? 0.84 : 1;
    const top = (i === 0 ? 0.85 : small ? 0.1 : 0) + fx.rand.range(-0.17, 0.17);
    const tilt = slant + fx.rand.range(-0.035, 0.035);
    for (const path of hand[key]!) {
      const curve = stroke(path.map(([a, b]): Point => [
        (x + a * size + (5 - b) * tilt * size) * unit,
        (5.9 - top - b * size) * unit,
      ]));
      strokes.push({ curve, name: i === 0 ? 'currency' : small ? 'change' : 'dollars',
        width: pen * (i === dot ? 1.55 : Math.sqrt(size)), role: i === 0 ? 'accent' : small ? 'secondary' : 'primary' });
    }
    x += i === 0 ? 7.8 : i === dot ? 2.8 : 9.1 * size;
  }
  const right = run * 0.5;
  const swash: Point[] = [[left + 1, -7.25], [left + run * 0.32, -6.5], [right - 6, -6.1], [right + 0.5, -6.6]];
  strokes.push({ curve: stroke(swash.map(([a, b]): Point => [a * unit, b * unit])), name: 'underline', width: pen * 0.82, role: 'accent' });

  const distance = strokes.reduce((n, item) => n + item.curve.length + unit * 2, 0);
  let cursor = 0;
  for (const { curve, name, width, role } of strokes) {
    const phase = fx.rand.angle();
    const at = calm ? 0 : cursor * writeTime / distance;
    const span = curve.length * writeTime / distance;
    cursor += curve.length + unit * 2;
    const dur = 2.94 - at;
    const head = (u: number) => calm ? 1 : Math.min(1, u * dur / span);
    const tail = (u: number) => calm ? 0 : Math.min(1, Math.max(0, ((at + u * dur - 2.46) * writeTime / 0.48 - at) / span));
    const finish = (u: number) => calm ? Math.min(1, (1 - u) * dur / 0.3, u * dur / 0.23) : Math.min(1, (1 - u) * dur / 0.14);
    // Short strokes and the shallow swash need fewer joins than a digit's tight bends.
    const segments = name === 'underline' ? 14 : Math.max(3, Math.min(23, Math.ceil(curve.length / (unit * 1.08))));
    const path = (s: number): Point => {
      const [a, b] = curve.sample(s);
      const d = s * curve.length / unit;
      return [a + grain * unit * 0.1 * Math.sin(8 * d + phase), b + grain * unit * 0.11 * Math.cos(5 * d - phase)];
    };
    const taper = (s: number) => (name === 'underline' ? 1.15 - 0.96 * s : 1) *
      (0.95 + grain * (0.19 * Math.sin(phase + s * segments * 2.4) + 0.13 * Math.cos(phase + s * 15)));
    const timing = { name, at, dur, head, tail, segments, glow: 0 };
    const chalk = fx.recoloured(name, true) ? 'primary' : fx.recoloured(name) ? role : 'core';
    fx.ribbon({ ...timing, path, taper, color: 'ink', width: u => width * 1.34 * finish(u) });
    fx.ribbon({ ...timing, path, taper, color: chalk, width: u => width * finish(u) });
    fx.ribbon({ ...timing, path: s => {
      const [a, b] = path(s);
      return [a + width * 0.42, b + width * 0.39];
    }, taper: s => 0.58 + 0.55 * Math.cos(phase + s * segments * 2),
    color: chalk, width: u => width * 0.31 * grain * finish(u) });

    // The chalk lifts away from the writing plane and sheds grit into depth.
    const [a, b] = curve.sample(0.92);
    fx.field({ name: 'powder', at: at + span * 0.92, from3d: { shape: 'sphere', at: [a, b, 0.035], r: width * 0.55 },
      count: Math.ceil(dust * fx.intensity), emit: 0.045, life: [0.19, 0.43], sprite: 'mote',
      speed: [0.15, calm ? 0.23 : 1.12], drag: 2.4, gravity: calm ? 0.8 : 4.6, size: [pen * 0.14, pen * 0.32],
      color: fx.recoloured('powder') ? ['core', 'primary', 'secondary'] : 'core', glow: 0, sizeOver: u => 1 - u * u });
    if (name === 'currency' || name === 'underline') fx.sound('sweep', { at, volume: 0.12, pitch: 1.45 + phase * 0.04 });
  }
  fx.sound('tick', { at: writeTime, volume: 0.19, pitch: 1.12 });
}

export default defineEffect({
  id: 'ambient.chalk-price', title: 'Self-writing chalk price', category: 'ambient',
  use: 'Play at the center of a menu board or shelf label to chalk up a new price, specified in cents.',
  find: {
    en: ['white chalk prices write themselves', 'handwritten chalkboard price', 'menu price writes itself', 'draw dollar sign and cents stroke by stroke', 'shop price reveal'],
    zh: ['白粉笔自动写价格', '黑板手写价钱', '菜单价格逐笔出现', '粉笔美元标价'],
  },
  events: ['ui.ready', 'ui.confirm'], timing: 'once', duration: 3.1, extent: 2.85, extentMax: 4.25,
  kind: 'trace', objects: [],
  params: {
    cents: { default: 250, min: 1, max: 9999, about: 'Price in whole cents, rounded to the nearest cent.' },
    height: { default: 1.55, min: 1.2, max: 1.8, about: 'Cap height of the dollar digits in units.' },
    weight: { default: 1.26, min: 0.84, max: 1.42, about: 'Chalk thickness in tenths of the cap height.' },
    slant: { default: 0.1, min: -0.09, max: 0.24, about: 'Rightward lean of the handwriting.' },
    fraction: { default: 0.7, min: 0.58, max: 0.88, about: 'Height of the raised cents relative to the dollars.' },
    writeTime: { default: 1.84, min: 1.18, max: 2.25, about: 'Seconds for the pen to complete the last flourish.' },
    grain: { default: 0.75, min: 0.22, max: 1, about: 'Roughness and broken edges of the chalk trails.' },
    dust: { default: 7, min: 2, max: 16, about: 'Grains shed each time the chalk lifts.' },
  },
  variants: {
    special: { about: 'A bold, quickly written daily special with a heavy dusting of chalk.', params: { cents: 495, weight: 1.34, writeTime: 1.32, dust: 15 } },
    fine: { about: 'A small upright shelf price written with a fine point.', params: { cents: 1250, height: 1.24, slant: 0, grain: 0.24, weight: 0.87 } },
    pastel: { about: 'A sloping three-colour ice cream menu price with tiny raised cents.', colors: ['#fff0cb', '#91e8dd', '#ffadbb'], params: { cents: 375, slant: 0.23, fraction: 0.59 } },
    stone: { about: 'Thick, gritty white chalk digits scrawled wide with no dollar sign or underline, as if drawn across stone.', colors: ['#f7f2e6', '#e2dccb', '#fffaf0'], parts: { currency: { off: true }, underline: { off: true } }, params: { cents: 750, height: 1.7, weight: 1.4, slant: 0.06, fraction: 0.78, writeTime: 1.95, grain: 1, dust: 16 } },
  },
  build, reduced: build,
});
