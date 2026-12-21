import { defineEffect, ease } from '../../core/index.ts';
import type { Fx } from '../../core/types.ts';

const duration = 2;
const unit = (n: number) => Math.min(1, Math.max(0, n));

function draw(calm: boolean) {
  return (fx: Fx) => {
    const { width, height, count, pressure, slope, rim, fillTime, grain } = fx.p as
      Record<'width' | 'height' | 'count' | 'pressure' | 'slope' | 'rim' | 'fillTime' | 'grain', number>;
    const scale = Math.sqrt(fx.intensity);
    const w = width * scale, h = height * scale;
    const edge = rim * scale;
    const body = pressure * scale * (1 + 0.18 * fx.look.solid);
    const rows = Math.round(count);
    const skew = fx.rand.range(-0.035, 0.035);
    const finish = 0.21 + fillTime;
    const end = (t: number) => 1 - ease.inOut(unit((t - 1.54) / 0.38));

    // Mitred rails, drawn clockwise from the upper left. A second line follows the bevel.
    for (let inset = 0; inset < 2; inset++) {
      const x = w - inset * edge * 1.18, y = h - inset * edge * 1.18;
      const cut = Math.min(x, y) * (inset ? 0.105 : 0.15);
      const corners: [number, number][] = [
        [-x + cut, y], [x - cut, y], [x, y - cut], [x, -y + cut],
        [x - cut, -y], [-x + cut, -y], [-x, -y + cut], [-x, y - cut],
      ];
      let distance = 0;
      const perimeter = 4 * (x + y - 2 * cut + Math.SQRT2 * cut);
      for (let j = 0; j < corners.length; j++) {
        const [ax, ay] = corners[j]!;
        const [bx, by] = corners[(j + 1) % corners.length]!;
        const length = Math.hypot(bx - ax, by - ay);
        const start = distance / perimeter;
        distance += length;
        const rail = (inset ? 0.37 : 1) * edge;
        const railZ = (inset ? 0.095 : 0.025) * scale;
        fx.ribbon({
          name: inset ? 'bevel' : 'slate', space: 'ground', dur: duration, segments: 1,
          path: s => {
            const p = s + (s - 0.5) * 0.32 * rail / length;
            return [ax + p * (bx - ax), ay + p * (by - ay), railZ];
          },
          head: u => calm ? 1 : unit((ease.outCubic(unit((duration * u - inset * 0.085) / 0.44)) - start) * perimeter / length),
          tail: u => calm ? 0 : unit((ease.inOut(unit((duration * u - 1.54) / 0.35)) - start) * perimeter / length),
          width: u => rail * (calm ? end(u * duration) * ease.inOut(unit(u * 8)) : 1),
          taper: () => 1, color: inset ? 'core' : j % 2 ? 'accent' : 'secondary', glow: 0.1,
        });
      }
    }

    // In local coordinates each family is y = m*x + b. Clip both ends to the writing area
    // before reflecting the second family, so even the shortest corner strokes stay inside.
    const xMax = w - edge * 1.8, yMax = h - edge * 1.8;
    for (let pass = 0; pass < 2; pass++) {
      const m = slope + (pass ? -skew : skew);
      const limit = yMax + xMax * m;
      const pitch = 2 * limit / (rows * Math.hypot(1, m));
      // A short, tightly ruled slate leaves less room for both the chalk and its wobble.
      const stroke = body / Math.sqrt(1 + (body / (0.48 * pitch)) ** 2);
      for (let i = 0; i < rows; i++) {
        const fraction = (i + 0.5 + fx.rand.range(-0.14, 0.14) * grain) / rows;
        const b = limit * (1 - 2 * fraction);
        const left = Math.max(-xMax, (-yMax - b) / m);
        const right = Math.min(xMax, (yMax - b) / m);
        const at = 0.21 + fillTime * (pass * 0.44 + 0.42 * i / (rows - 1));
        const span = fillTime * 0.14;
        const phase = fx.rand.angle();
        const weight = stroke * fx.rand.range(0.86, 1.14) * (pass ? 0.88 : 1);
        const reverse = i % 2 === 1;
        const head = (u: number) => unit((duration * u - at) / span);
        const baseZ = (pass ? 0.058 : 0.034) * scale;
        const path = (s: number): [number, number, number] => {
          const f = reverse ? 1 - s : s;
          const x = left + (right - left) * f;
          const drag = grain * stroke * 0.32 * Math.sin(Math.PI * f) * Math.sin(phase + 13 * f);
          const lift = 0.02 * scale * Math.sin(Math.PI * f);
          return [x, (pass ? -1 : 1) * (m * x + b + drag), baseZ + lift];
        };
        const tipPath = (s: number): [number, number, number] => {
          const [tx, ty, tz] = path(s);
          return [tx, ty, tz + 0.018 * scale];
        };
        fx.ribbon({
          name: pass ? 'crossing' : 'hatching', space: 'ground', dur: duration, path,
          segments: Math.min(11, 4 + Math.ceil(2.5 * (right - left) * Math.hypot(1, m) / scale)),
          head: calm ? 1 : head,
          tail: u => calm ? 0 : ease.inOut(unit((duration * u - 1.39 - 0.21 * fraction) / 0.18)),
          width: u => calm ? weight * ease.inOut(unit((duration * u - 0.12 - pass * 0.2) / 0.48)) * end(duration * u) : weight,
          taper: s => (0.8 + 0.2 * Math.sin(Math.PI * s)) * (1 + 0.16 * grain * Math.cos(phase + 25 * s)),
          color: pass ? 'accent' : 'primary', glow: 0.17,
        });
        if (!calm) fx.ribbon({
          name: 'chalkTips', space: 'ground', dur: duration, segments: 2, path: tipPath, head,
          tail: u => unit((duration * u - at) / span - 0.14),
          width: u => weight * 1.5 * Math.sin(Math.PI * head(u)),
          taper: s => 0.5 + 0.5 * s, color: 'core', glow: 0.42,
        });
      }
    }
    fx.sound('sweep', { at: 0.21, volume: 0.27, pitch: 1.3 });
    fx.sound('sweep', { at: 0.21 + fillTime * 0.44, volume: 0.22, pitch: 1.55 });
    fx.signal('filled', finish);
  };
}

export default defineEffect({
  id: 'ui.slate-crosshatch',
  title: 'Slate crosshatch',
  category: 'ui',
  use: 'Centre on a puzzle tile or a map selection to shade its slate outline with two passes of chalk.',
  find: {
    en: ['crosshatch lines filling slate outline', 'chalk hatching', 'diagonal shading', 'draw a diamond grid', 'slate frame'],
    zh: ['石板轮廓交叉排线填充', '粉笔斜线', '菱形网格', '画框填色'],
  },
  events: ['ui.ready', 'checkpoint'],
  timing: 'once', duration, extent: 1.85, extentMax: 2.35,
  kind: 'trace', objects: ['slate', 'bevel'],
  params: {
    width: { default: 1.65, min: 1.25, max: 2.15, about: 'Half the width of the slate.' },
    height: { default: 1.12, min: 0.88, max: 1.55, about: 'Half the height of the slate.' },
    count: { default: 13, min: 7, max: 19, about: 'Number of chalk strokes in each direction.' },
    pressure: { default: 0.078, min: 0.04, max: 0.105, about: 'Thickness of the chalk marks.' },
    slope: { default: 0.84, min: 0.52, max: 1.32, about: 'Rise per unit of run for each diagonal.' },
    rim: { default: 0.096, min: 0.065, max: 0.14, about: 'Width of the bevelled frame.' },
    fillTime: { default: 1, min: 0.65, max: 1.16, about: 'Seconds from the first chalk mark to the last crossing.' },
    grain: { default: 0.85, min: 0.12, max: 1.4, about: 'Variation in chalk pressure, spacing and hand movement.' },
  },
  variants: {
    blueprint: { about: 'Fine pale ruling fills a broad blue plan for a construction preview.', colors: ['#61ccff', '#2262ac', '#b5f6ff'], params: { width: 2, count: 18, pressure: 0.04, grain: 0.18 } },
    charcoal: { about: 'Broad uneven strokes shade a compact tile for a hand-drawn puzzle.', colors: ['#636177', '#403b52', '#9e95a6'], params: { width: 1.29, count: 8, pressure: 0.083, grain: 1.36, fillTime: 1.15 } },
    brass: { about: 'Steep gold diamonds mark a tall reward slot with a heavy rim.', colors: ['#ffbb43', '#b76a29', '#ffeb9b'], params: { height: 1.5, width: 1.28, slope: 1.28, rim: 0.13, fillTime: 0.7 } },
  },
  build: draw(false),
  reduced: draw(true),
});
