import { defineEffect, keys, TAU } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { convectionWarp, hotBillet } from '../../shapes/metal-heat-shimmer.ts';

type Params = 'span' | 'height' | 'strength' | 'count' | 'curl' | 'thickness' | 'cycles' | 'depth';

function draw(fx: Fx<Params>, calm: boolean) {
  const { span, height, strength, curl, thickness, depth } = fx.p;
  const count = Math.round(fx.p.count);
  const cycles = calm ? 0 : Math.round(fx.p.cycles);
  const phase = fx.rand.angle();
  const power = Math.min(1.45, Math.sqrt(fx.intensity));
  const flat = fx.look.solid > 0;
  const close = {
    size: keys([0, 1], [0.65, 0.23], [0.74, 0], [1, 0]),
    alpha: keys([0, 1], [0.55, 1], [0.66, 0], [1, 0]),
  };
  const cool = {
    size: keys([0, 1], [0.24, 0.7], [0.46, 0], [1, 0]),
    alpha: keys([0, 1], [0.28, 1], [0.46, 0], [1, 0]),
  };
  if (!calm) {
    fx.post(convectionWarp, {
      name: 'shimmer', anchored: true, fallback: 'none',
      p: {
        span, height, cells: count, curls: curl, strength: strength * 0.12 * power,
        phase: u => phase + TAU * cycles * u,
      },
      close: { alpha: keys([0, 1], [0.68, 0]) },
    });
  }

  fx.shape(hotBillet, {
    name: 'bar', pos: [0, -0.66 * depth], size: [span * 1.25, depth * 1.5],
    color: 'primary', color2: 'secondary', color3: 'accent', glow: 0,
    p: { phase: u => phase + TAU * u * (calm ? 0 : 1), heat: 0.8 + power * 0.2 },
    close,
  });
  fx.ribbon({
    name: 'hotEdge', segments: 12, path: s => [(s * 2 - 1) * span * 0.9, 0.038 * depth],
    color: ['primary', 'accent', 'core', 'accent', 'primary'],
    width: u => thickness * power * (1.45 + (calm ? 0 : 0.28 * Math.sin(phase + u * TAU))),
    taper: s => Math.sin(s * Math.PI), glow: flat ? 0 : 0.8, close: cool,
  });

  // Each stream bends more as it leaves the metal. A second, shorter glint
  // traces the bright side of the fold as it travels upward.
  for (let i = 0; i < count; i++) {
    const x = ((i + fx.rand.range(0.36, 0.64)) / count - 0.5) * 1.62 * span;
    const reach = height * fx.rand.range(0.67, 1) * (1 - 0.24 * Math.abs(x / span));
    const offset = fx.rand.angle();
    const angle = (s: number, u: number) => offset + TAU * (s * curl - cycles * u);
    const bend = (s: number, u: number) => {
      const a = angle(s, u);
      return strength * power * Math.min(span / count, 0.33) * (0.18 + 0.42 * s)
        * (Math.sin(a) + 0.22 * Math.sin(a * 2 + offset));
    };
    fx.ribbon({
      name: 'shimmer', segments: 30, close: cool,
      path: (s, u) => [x + bend(s, u), 0.04 + reach * s],
      color: i % 2 ? ['accent', 'primary', 'secondary'] : ['primary', 'secondary', 'accent'],
      width: u => thickness * power * (1.38 + 0.29 * Math.cos(angle(0, u))),
      taper: s => Math.sin(Math.PI * s) ** 0.72 * (1.45 - 0.8 * s),
      alpha: flat ? 1 : 0.84, glow: flat ? 0 : 0.52,
    });
    fx.ribbon({
      name: 'glints', segments: 12, close: cool,
      path: (s, u) => {
        const t = 0.3 + 0.35 * s + 0.24 * Math.sin(angle(0, u));
        return [x + bend(t, u) + thickness * 1.2, 0.04 + reach * t];
      },
      color: ['primary', 'accent', 'core'], width: thickness * 0.57 * power,
      taper: s => Math.sin(Math.PI * s), glow: flat ? 0 : 0.85,
    });
  }
  fx.sound('rain', { loop: true, volume: 0.16, pitch: 1.6 });
}

export default defineEffect({
  id: 'ambient.metal-heat-shimmer',
  title: 'Metal heat shimmer',
  category: 'ambient', kind: 'shimmer', objects: ['bar'],
  use: 'Place on the upper edge of overheated metal to bend the air above it and stop when it cools.',
  find: {
    en: ['metal heat shimmer distortion', 'hot steel', 'forge heat waves', 'glowing billet', 'overheated metal', 'wavering hot air'],
    zh: ['金属热浪扭曲', '炽热钢锭', '锻造热气', '空气折射'],
  },
  timing: 'loop', duration: 2, release: 0.6, attack: 0.16,
  extent: 1.73, center: [0, 0.86], extentMax: 2.9,
  events: ['fire.burn'], elemental: true, needs: ['scene-image'],
  params: {
    span: { default: 1.55, min: 0.55, max: 2.6, about: 'Half the length of the heated edge.' },
    height: { default: 2.3, min: 1.1, max: 3.5, about: 'Height reached by the tallest wave.' },
    strength: { default: 1, min: 0.35, max: 1.7, about: 'How far refraction shifts the air sideways.' },
    count: { default: 5, min: 2, max: 8, about: 'Number of separate heat currents.' },
    curl: { default: 1.3, min: 0.65, max: 2.1, about: 'Number of bends along each stream.' },
    thickness: { default: 0.092, min: 0.058, max: 0.14, about: 'Width of the bright folds in the air.' },
    cycles: { default: 2, min: 1, max: 4, about: 'Whole waves passing in two seconds.' },
    depth: { default: 0.32, min: 0.18, max: 0.52, about: 'Depth of the metal below its hot edge.' },
  },
  variants: {
    heatTrail: {
      about: 'A narrow wake of rippling air for a hot exhaust trail pointing upward.',
      colors: ['#ffaa51', '#d35928', '#fff2be'],
      params: { span: 0.56, height: 3.2, count: 3, strength: 1.6, curl: 1.9, cycles: 3 },
      parts: { bar: { off: true }, hotEdge: { off: true } },
    },
    penTip: {
      about: 'Two fine heat ripples rise on either side of a hot pen tip.',
      colors: ['#ff842b', '#c84320', '#ffdc90'],
      glow: 0.92,
      params: { span: 0.55, height: 2.05, count: 2, strength: 0.88, curl: 1.65, cycles: 3, thickness: 0.11 },
      parts: { bar: { off: true }, hotEdge: { off: true } },
    },
    forge: {
      about: 'A thick orange billet sends dense waves up from a working forge.',
      colors: ['#ff7617', '#981e15', '#ffd977'],
      params: { count: 7, cycles: 3, depth: 0.49, strength: 1.4 },
    },
    cooling: {
      about: 'A cooling strip of tempered steel releases a few low waves.',
      colors: ['#629ede', '#384a86', '#b1f4ff'],
      params: { count: 3, height: 1.35, cycles: 1, depth: 0.21, curl: 0.8 },
    },
    candleWick: {
      about: 'A thin golden plume of disturbed air rises from a single candle wick.',
      colors: ['#ffb85c', '#d9772a', '#fff4c8'],
      glow: 0.8,
      params: { span: 0.55, height: 2.25, count: 2, strength: 0.9, curl: 1.2, cycles: 2, thickness: 0.082 },
      parts: { bar: { off: true }, hotEdge: { off: true } },
    },
    chiselTip: {
      about: 'Tight quick ripples shiver close around a vibrating chisel tip.',
      colors: ['#d6f0ff', '#6f9ed6', '#ffffff'],
      glow: 0.96,
      speed: 3.4,
      scale: 1.15,
      stretch: [1, 0.62],
      params: { span: 0.58, height: 1.15, count: 2, strength: 1.25, curl: 2.1, cycles: 4, thickness: 0.13 },
      parts: { bar: { off: true }, hotEdge: { off: true } },
    },
    hotLamp: {
      about: 'A hot lamp sends a broad, gentle column of wavering air upward above its shade.',
      colors: ['#ffdd88', '#ff9a3c', '#fffdf0'],
      glow: 0.7,
      speed: 0.9,
      params: { span: 0.9, height: 2.8, count: 4, strength: 1.2, curl: 1, cycles: 2, thickness: 0.105 },
      parts: { bar: { off: true }, hotEdge: { off: true } },
    },
  },
  build(fx) { draw(fx, false); },
  reduced(fx) { draw(fx, true); },
});
