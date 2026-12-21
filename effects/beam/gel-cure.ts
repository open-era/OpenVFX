import { defineEffect, keys } from '../../core/index.ts';
import { curingSlice, curingGlints } from '../../shapes/curing-slice.ts';

const duration = 1.8;
const start = 0.18;

export default defineEffect({
  id: 'beam.gel-cure',
  title: 'Gel curing beam',
  category: 'beam',
  use: 'Place at the centre of a resin layer as a beam scans across it and sets the soft gel into a rigid slice.',
  find: {
    en: ['blue beam hardening gel slice', 'UV resin cure', 'gel solidification', 'photopolymer layer scan', 'resin printer laser'],
    zh: ['蓝色光束固化凝胶切片', '树脂光固化', '紫外线扫描', '凝胶硬化', '光敏树脂打印'],
  },
  events: ['hit.light'],
  timing: 'once',
  duration,
  extent: 2.2,
  extentMax: 2.8,
  center: [0, 1.52],
  elemental: true,
  kind: 'sweep',
  objects: ['gel'],
  params: {
    span: { default: 2, min: 1.45, max: 2.55, about: 'Half span of the gel and the beam travel in units.' },
    depth: { default: 0.25, min: 0.15, max: 0.4, about: 'Thickness of the cut face relative to the span.' },
    ripple: { default: 0.055, min: 0.015, max: 0.1, about: 'Height of waves in the soft portion of the gel.' },
    facets: { default: 7, min: 4, max: 11, about: 'Number of angled crystal faces left behind the beam.' },
    scan: { default: 1.03, min: 0.67, max: 1.22, about: 'Seconds the curing pass takes from left to right.' },
    width: { default: 0.17, min: 0.08, max: 0.32, about: 'Width of the luminous beam at contact.' },
    height: { default: 2.45, min: 1.65, max: 3.02, about: 'Height of the projection point over the slice centre.' },
    sparks: { default: 14, min: 5, max: 26, about: 'Number of tiny flashes released along the setting edge.' },
  },
  variants: {
    blueLaser: { about: 'A narrow blue laser cures a thin layer for precision printing.', colors: ['#148cff', '#113eb9', '#80eeff'], params: { depth: 0.16, width: 0.1, facets: 10 } },
    amberCast: { about: 'A broad amber beam sets a thick mould slowly.', colors: ['#ff9326', '#9f335c', '#ffec89'], params: { width: 0.3, scan: 1.2, depth: 0.39, facets: 4 } },
    microplate: { about: 'A compact low scan seals a small, quiet sample.', scale: 0.76, speed: 1.3, params: { span: 1.52, height: 1.72, sparks: 5, ripple: 0.02 } },
  },
  build(fx) {
    const { span, depth, ripple, facets, scan, width, height, sparks } = fx.p as Record<
      'span' | 'depth' | 'ripple' | 'facets' | 'scan' | 'width' | 'height' | 'sparks', number>;
    const k = Math.sqrt(fx.intensity);
    const phase = fx.rand.range(0, 2 * Math.PI);
    const lift = span * (0.19 + depth * 0.5 + ripple * 1.38);
    const front = (u: number) => 1.4 * (u - 0.5);
    const contact = (u: number) => span * (depth * 0.5 + 0.5 * ripple * (Math.sin(front(u) * 10 + phase + u * scan * 7) + 0.38 * Math.sin(front(u) * 19 - phase - u * scan * 7)));
    const power = keys([0, 0], [0.09, 1], [0.9, 1], [1, 0]);
    const open = keys([0, 0], [0.09, 1], [0.8, 1], [0.96, 0]);
    // A continuous inclined wet surface meets the upright cut face at its front lip.
    const slope = 1.05;
    const scale = Math.hypot(1, slope);
    for (const end of [-1, 1]) {
      fx.shape(curingSlice, {
        name: 'gel', dur: duration, size: [u => 0.28 * span * open(u), u => span * open(u)], facing: [slope, 0, 0.62],
        pos: u => [end * 0.7 * span * open(u), lift + depth * 0.5 * span * open(u), 0],
        color: 'primary', color2: 'secondary', color3: 'accent', glow: 0,
        p: { front: u => front((u * duration - start) / scan), depth, ripple, facets: Math.round(facets),
          phase: u => phase + (u * duration - start) * 7, end, scale: Math.hypot(slope, 0.62) },
      });
    }
    for (const lid of [false, true]) {
      fx.shape(curingSlice, {
        name: 'gel', dur: duration, size: [u => span * open(u), u => span * open(u) * (lid ? scale * 0.55 : 1)],
        facing: lid ? [0, slope, 1] : 'upright',
        pos: u => [0, lift + depth * 0.5 * span * open(u), lid ? 0 : 0.19 * slope * span * open(u)],
        color: 'primary', color2: 'secondary', color3: 'accent', glow: 0,
        p: {
          front: u => front((u * duration - start) / scan), depth, ripple, facets: Math.round(facets),
          phase: u => phase + (u * duration - start) * 7, scale: lid ? scale : 1,
        },
      });
    }

    // A fixed projection point fans the ray over the moving contact mark.
    for (const shell of [true, false]) {
      fx.ribbon({
        name: 'beam', at: start, dur: scan,
        path: (s, u) => [span * front(u) * s, lift + height * (1 - s) + contact(u) * s, -span * 0.34 * (1 - s)],
        width: u => power(u) * width * k * (shell ? 1.4 : 0.38), taper: s => 0.38 + 0.62 * s,
        color: shell ? ['secondary', 'primary', 'primary'] : ['primary', 'core'], glow: shell ? 0.3 : 0.9,
      });
    }
    for (const line of [true, false]) {
      fx.ribbon({
        name: 'seam', at: start, dur: scan,
        path: (s, u) => {
          const row = 0.22 - s * (0.43 + depth);
          return [span * front(u), lift + contact(u) + span * row, -span * slope * Math.max(-0.19, row)];
        },
        width: u => power(u) * k * (line ? width * 1.65 : width * 0.48),
        taper: s => 0.18 + 0.82 * Math.sin(Math.PI * s),
        color: line ? ['accent', 'primary', 'secondary'] : 'core', glow: 0.8,
      });
    }
    fx.shape(curingGlints, {
      name: 'sparks', at: start, dur: scan, pos: [0, lift + span * depth * 0.5, 0], facing: [0, slope, 1],
      size: [span, span * scale * 0.55], color: 'core', color2: 'accent', glow: 0.65,
      p: { count: Math.round(sparks), depth, scale, radius: u => 0.095 * k * power(u) },
    });
    fx.sound('zap', { at: start });
    fx.sound('chime' as Parameters<typeof fx.sound>[0], { at: start + scan });
    fx.signal('cured', start + scan);
  },
});
