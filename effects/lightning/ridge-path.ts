import { defineEffect, ease, fall, keys } from '../../core/index.ts';
import type { Vec2 } from '../../core/types.ts';
import { burst, glow } from '../../shapes/basic.ts';
import { crest, mountainPass } from '../../shapes/mountain-pass.ts';

export default defineEffect({
  id: 'lightning.ridge-path',
  title: 'Lightning lights a ridge path',
  category: 'lightning',
  use: 'Place the strike on a summit to reveal a hidden route running over both shoulders of the mountain.',
  find: {
    en: ['lightning ignites glowing ridge path', 'bolt lights up mountain trail', 'electricity races along a cliff edge', 'summit strike reveals route', 'glowing ridgeline'],
    zh: ['闪电点亮山脊小径', '雷击山巅', '电光沿山脊蔓延', '悬崖发光路径', '雷电显现山路'],
  },
  events: ['hit.heavy'], timing: 'once', duration: 1.65, elemental: true,
  extent: 3.65, extentMax: 4.55, center: [0, 0.48],
  kind: 'branch', objects: ['ridge'],
  params: {
    span: { default: 3.04, min: 2.15, max: 3.85, about: 'Distance from the summit to each end of the trail.' },
    relief: { default: 1.16, min: 0.74, max: 1.42, about: 'Vertical scale of the peaks and notches.' },
    depth: { default: 0.94, min: 0.46, max: 1.24, about: 'Thickness of the stone faces below the path.' },
    height: { default: 3.38, min: 2.1, max: 4.35, about: 'Height of the cloud above the summit.' },
    forks: { default: 3, min: 1, max: 5, about: 'Number of branches peeling away from the strike.' },
    width: { default: 0.105, min: 0.069, max: 0.16, about: 'Width of the live channel and its route in units.' },
    travel: { default: 0.57, min: 0.32, max: 0.82, about: 'Seconds for the two wave fronts to reach the ends of the pass.' },
    sparks: { default: 7, min: 3, max: 12, about: 'Number of hot chips shed at each shoulder.' },
  },
  variants: {
    highPass: { about: 'A long blue fork picks out a narrow, deeply cut alpine trail.', colors: ['#42bfff', '#242477', '#61ffed', '#edffff'], params: { span: 2.42, relief: 1.4, depth: 1.2, height: 4.2, travel: 0.78 } },
    wildfire: { about: 'A heavy shower of gold races across a broad low ridge.', colors: ['#ff7326', '#721748', '#ffcf38', '#fff3c1'], params: { width: 0.15, sparks: 12, forks: 5, relief: 0.82, span: 3.62, travel: 0.35 } },
    guide: { about: 'A quiet violet trail overlays the terrain already in the scene.', parts: { ridge: { off: true } }, colors: ['#b786ff', '#5222cb', '#ffa3f2', '#fff5ff'], params: { forks: 1, sparks: 3, height: 2.4, travel: 0.74 } },
  },
  build(fx) {
    const { span, relief, depth, height, forks, width, travel, sparks } = fx.p as Record<
      'span' | 'relief' | 'depth' | 'height' | 'forks' | 'width' | 'travel' | 'sparks', number>;
    const k = Math.sqrt(fx.intensity);
    const slope = fx.rand.range(-0.21, 0.21);
    const hit = 0.15;
    const run = fx.reduced ? 0.81 : travel;
    const end = 1.49;
    const progress = (t: number) => Math.min(1, Math.max(0, (t - hit) / run));
    const line = (x: number) => [span * x * k, relief * crest(x, slope) * k] as const;
    const cut = keys([0, 0.5], [0.09, 1], [0.66, 1], [0.79, 0.52], [0.922, 0]);
    fx.shape(mountainPass, {
      name: 'ridge', dur: 1.59, pos: [0, -1.25 * relief * k], size: [1.12 * span * k, 1.72 * relief * k],
      color: 'secondary', color2: 'primary', color3: 'accent',
      p: { slope, depth, cut, front: u => progress(u * 1.59) - 0.04 },
    });
    // The descending leader kinks back on itself. Side channels aim at the
    // actual shoulders but die in the air before the central channel grounds.
    const bolt: Vec2[] = [];
    const lean = fx.rand.range(-0.23, 0.23);
    for (let i = 0; i < 15; i++) {
      const t = i / 15;
      const jog = fx.rand.range(-0.087, 0.087);
      const x = lean * (1 - t) + jog + 0.088 * Math.sin(12 * t);
      const y = i === 0 ? 1 : 1 - t + fx.rand.range(-0.044, 0.044);
      bolt.push([height * k * x, height * k * y]);
    }
    bolt.push([0, 0]);
    function point(nodes: Vec2[], s: number): Vec2 {
      const v = s * (nodes.length - 1);
      const j = Math.min(nodes.length - 2, Math.floor(v));
      const [ax, ay] = nodes[j]!;
      const [bx, by] = nodes[j + 1]!;
      return [ax + (bx - ax) * (v - j), ay + (by - ay) * (v - j)];
    }
    const energy = keys([0, 0.42], [hit / 0.61, 1], [0.54, 0.77], [1, 0]);
    const weight = k * width * (1.12 + fx.look.solid * 0.38);
    for (let i = 0; i < Math.round(forks); i++) {
      const root = 3 + 2 * i;
      const [x, y] = bolt[root]!;
      const flank = i % 2 ? 1 : -1;
      const [tx, ty] = line(flank * fx.rand.range(0.42, 0.78));
      const twig: Vec2[] = [[x, y]];
      for (let j = 1; j <= 6; j++) {
        const a = j / 6;
        twig.push([x + (tx - x) * (0.66 * a + fx.rand.range(-0.085, 0.085)),
          y + (Math.max(0, ty) - y) * (0.58 * a + fx.rand.range(-0.1, 0.1))]);
      }
      fx.ribbon({ name: 'forks', at: root * hit / 15, dur: 0.4, segments: 6,
        head: u => Math.min(1, 4 * u), path: s => point(twig, s), taper: s => 1 - 0.91 * s,
        width: u => weight * 0.85 * fall(0.38)(u), color: ['core', 'accent', 'primary'], glow: 0.76 });
    }
    const leader = { name: 'bolt', dur: 0.61, segments: 15, path: (s: number) => point(bolt, s),
      head: (u: number) => Math.min(1, u * 0.61 / hit), taper: (s: number) => 0.68 + 0.37 * s };
    if (!fx.look.solid) fx.ribbon({ ...leader, width: u => weight * 4.8 * energy(u), color: 'primary', glow: 1, alpha: 0.29 });
    fx.ribbon({ ...leader, width: u => weight * 2.05 * energy(u), color: 'primary', glow: 0.66 });
    fx.ribbon({ ...leader, width: u => weight * energy(u), color: 'core', glow: 0.93 });
    fx.shape(burst, { name: 'contact', at: hit, dur: 0.33, size: u => 5.4 * weight * fall(0.12, ease.outCubic)(u),
      color: 'accent', color2: 'core', glow: 0.86, p: { spikes: 8, inner: 0.33, jitter: 0.42 } });

    for (const side of [-1, 1]) {
      const path = (s: number) => line(side * s);
      const head = (u: number) => progress(hit + (end - hit) * u);
      const fade = fall(0.65, ease.smooth);
      const w = width * k * (1 + fx.look.solid * 0.42);
      const route = { name: 'trail', at: hit, dur: end - hit, segments: 48, path, head, taper: () => 1 };
      if (!fx.look.solid) {
        fx.ribbon({ ...route, width: u => 4.4 * w * fade(u), color: 'primary', glow: 0.94, alpha: 0.31 });
      }
      fx.ribbon({ ...route, width: u => 2.1 * w * fade(u), color: ['primary', 'accent', 'primary'], glow: 0.41 });
      fx.ribbon({ ...route, width: u => 0.83 * w * fade(u), color: ['accent', 'core', 'accent'], glow: 0.87 });

      // Each leading star follows the same profile as the stone, even in wind.
      const tip = (u: number) => path(Math.min(1, u * (run + 0.19) / run));
      const pulse = keys([0, 0], [0.12, 1], [run / (run + 0.19), 0.8], [1, 0]);
      if (!fx.look.solid) fx.shape(glow, { name: 'beacons', pos: tip, at: hit, dur: run + 0.19,
        size: u => 0.7 * k * pulse(u), color: 'primary', color2: 'accent', glow: 1 });
      fx.shape(burst, { name: 'beacons', pos: tip, at: hit, dur: run + 0.19,
        size: u => 0.39 * k * pulse(u), color: 'accent', color2: 'core', glow: 0.78,
        p: { spikes: 4, jitter: 0.12, sharp: 1.8, inner: 0.28 } });
      for (const s of [0.5, 0.875]) {
        fx.sprites({ name: 'sparks', at: hit + run * s, from: { shape: 'point', at: path(s) },
          sprite: 'spark', count: sparks * fx.intensity, dir: Math.PI / 2 - side * 0.24, spread: 1.85,
          speed: [1.1, fx.reduced ? 1.75 : 3.6], gravity: 5.6, drag: 3.4, life: [0.26, 0.54],
          size: [0.05 * k, 0.087 * k], aspect: [1.3, 2.8], sizeOver: fall(0.19),
          color: ['core', 'accent', 'primary'], glow: 0.75 });
      }
    }
    fx.signal('strike', hit);
    fx.signal('revealed', hit + run);
    fx.feel({ at: hit, shake: 0.21, hitstop: 28 });
    fx.sound('hit', { at: hit, pitch: 0.72, volume: 0.88 });
  },
});
