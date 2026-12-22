import { defineEffect, fade, keys } from '../../core/index.ts';

export default defineEffect({
  id: 'ambient.fence-line-dust',
  title: 'Fence line dust',
  category: 'ambient',
  use: 'Place at ground level midway along a fence for thin streaks of windblown dust slipping past the posts.',
  find: {
    en: ['dust streaks along fence posts', 'windblown dirt by a wire fence', 'low dust trails along a fence line', 'crosswind over a dry pasture'],
    zh: ['沿着栅栏桩飘过的尘土', '风吹沙尘掠过围栏', '牧场铁丝网边的扬尘', '贴地飞沙'],
  },
  events: ['ambient.dust'],
  timing: 'loop', duration: 4, release: 0.65, attack: 0.18,
  extent: 3.65, extentMax: 4.55, center: [0, 0.68],
  kind: 'motes', objects: ['fence'], elemental: true,
  params: {
    span: { default: 5, min: 3.6, max: 6.2, about: 'Distance between the outer posts in units.' },
    posts: { default: 5, min: 3, max: 7, about: 'Number of posts along the wire.' },
    height: { default: 1.55, min: 1.1, max: 2.2, about: 'Height of the fence in units.' },
    streaks: { default: 10, min: 5, max: 16, about: 'Number of long dust streamers passing the fence.' },
    length: { default: 1.85, min: 1.1, max: 2.6, about: 'Length of a fully stretched streamer in units.' },
    thickness: { default: 0.105, min: 0.065, max: 0.17, about: 'Width of a dust streamer at its belly.' },
    spread: { default: 0.59, min: 0.32, max: 0.9, about: 'Depth of the band of airborne dust in units.' },
    gust: { default: 1, min: 0.65, max: 1.45, about: 'Speed of the loose grit and the surge of each gust.' },
    grains: { default: 52, min: 18, max: 90, about: 'Fine grains swept off the ground per second.' },
  },
  variants: {
    prairie: { about: 'Sparse straw-coloured trails drift past three widely spaced posts.', colors: ['#e7b669', '#67412c', '#b57b45', '#fff2c9'], params: { posts: 3, gust: 0.7, streaks: 6, grains: 24, length: 2.4 } },
    redSquall: { about: 'A hard gust whips rust-red dust high up a close row of stakes.', colors: ['#ec7945', '#713629', '#d65024', '#ffcf88'], params: { spread: 0.88, posts: 7, streaks: 16, gust: 1.4, thickness: 0.15, grains: 84 } },
    groundDrift: { about: 'A shallow, slow drift of pale grit runs under a tall fence.', speed: 0.65, params: { height: 2.15, spread: 0.32, thickness: 0.075, length: 1.2, gust: 0.68 }, colors: ['#cfd7e2', '#526175', '#91a3ac'] },
    suitcaseGaps: { about: 'Thin gusty dust streaks thread the gaps between luggage with no fence posts in view.', speed: 1.12, colors: ['#e6d8bd', '#5e5344', '#b7a78c', '#fffaf0'], params: { streaks: 14, length: 1.8, thickness: 0.09, spread: 0.62, gust: 1.36, grains: 70 }, parts: { fence: { off: true } } },
  },
  build(fx) {
    const { span, posts, height, streaks, length, thickness, spread, gust, grains } = fx.p as Record<
      'span' | 'posts' | 'height' | 'streaks' | 'length' | 'thickness' | 'spread' | 'gust' | 'grains', number>;
    const calm = fx.reduced;
    const solid = fx.look.solid > 0;
    const n = Math.round(posts);
    const gap = span / (n - 1);
    const close = { size: keys([0, 1], [0.62, 0]), alpha: keys([0, 1], [0.22, 0.85], [0.62, 0]) };
    const speed = gust * (calm ? 0.28 : 1);
    const tau = 2 * Math.PI;
    const dustClose = { size: keys([0, 1], [0.32, 0]) };
    // Soft packets of powder behind the posts, drawn out horizontally by the wind.
    fx.sprites({
      name: 'powder', sprite: 'puff', rate: 2.2 * streaks * fx.intensity, life: [0.6, 1],
      from: { shape: 'line', from: [-span * 0.53, 0.15], to: [span * 0.29, 0.15] },
      dir: 0, spread: 0.26, speed: [0.8 * speed, 1.54 * speed], gravity: -0.6 * spread,
      size: [thickness * 0.8, thickness * (solid ? 1.42 : 2.1)], aspect: [1.6, 3.5], rot: 0,
      alpha: solid ? 0.52 : 0.66, alphaOver: fade(0.27, 0.56), sizeOver: keys([0, 0.35], [0.55, 1], [1, 0.35]),
      depthOffset: (p) => (p.r[3] - 0.5) * (0.95 + 0.85 * spread) - 0.14,
      material: 'earth', color: ['primary', 'accent', 'secondary'], glow: 0, close: dustClose,
    });
    // The two strands share tie points at each post, but bow independently between them.
    for (const tie of [0.43, 0.76]) {
      fx.ribbon({
        name: 'fence', segments: 8 * (n - 1), width: solid ? 0.074 : 0.062, taper: () => 1,
        path: (s, u) => {
          const slack = Math.abs(Math.sin(Math.PI * (n - 1) * s));
          const ripple = 0.017 * speed * Math.sin(tau * (2 * u - s + tie));
          const z = 0.14 * slack * Math.sin(tau * (u - s * 1.5 + tie));
          return [span * (s - 0.5), height * (tie - (tie > 0.5 ? 0.048 : 0.074) * slack + ripple * slack), z];
        },
        color: 'secondary', glow: 0, close,
      });
    }
    for (let i = 0; i < n; i++) {
      const x = i * gap - span / 2;
      const h = height * (0.92 + fx.rand.next() * 0.16);
      const lean = (fx.rand.next() - 0.5) * 0.095;
      const w = (0.148 + 0.042 * fx.rand.next()) * Math.sqrt(height / 1.55);
      const postZ = ((i % 2) * 2 - 1) * 0.04;
      fx.ribbon({
        name: 'fence', segments: 5, path: s => [x + lean * s, h * s, postZ], width: w,
        taper: s => 1 - 0.14 * s, color: 'secondary', glow: 0, close,
      });
      fx.ribbon({
        name: 'fence', segments: 5, path: s => [x + lean * s - w * 0.3, h * s, postZ + 0.06], width: w * 0.36,
        taper: s => 1 - 0.22 * s, color: ['secondary', 'accent'], glow: 0, close,
      });
    }
    // Each streamer thins to zero before wrapping. A small crest slips over each post foot.
    const lanes = Math.max(4, Math.round(streaks * Math.sqrt(fx.intensity)));
    for (let i = 0; i < lanes; i++) {
      const phase = (i + fx.rand.next() * 0.54) / lanes;
      const level = ((i * 0.618 + fx.rand.next() * 0.18) % 1) * spread;
      const len = length * (0.58 + 0.49 * fx.rand.next());
      const width = thickness * (0.63 + 0.72 * fx.rand.next());
      const zBase = (((i * 0.382) % 1) - 0.5) * (0.95 + 0.75 * spread);
      const laps = calm ? 1 : i % 3 === 0 ? 3 : 2;
      const age = (u: number) => (u * laps + phase) % 1;
      const envelope = fade(0.23, 0.26);
      fx.ribbon({
        name: 'streaks', segments: 24, close,
        path: (s, u) => {
          const t = age(u);
          const travel = t - (gust - 0.55) * Math.sin(tau * t) / tau;
          const x = (travel - 0.5) * (span + 0.55) + (s - 0.5) * len * (0.45 + 0.55 * envelope(t));
          const crest = Math.pow(Math.cos(Math.PI * (x + span / 2) / gap), 8);
          const y = level + 0.044 * crest + 0.027 * Math.sin(tau * (s + phase - t)) - 0.025;
          const z = zBase + 0.22 * (1 - 0.4 * crest) * Math.sin(tau * (s + phase - t));
          return [x, y, z];
        },
        width: u => width * envelope(age(u)) * (solid ? 1.22 : 1.68),
        taper: s => Math.pow(Math.sin(Math.PI * s), 0.68) * (0.85 + 0.15 * Math.sin(13 * s + tau * phase)),
        color: i % 3 === 0 ? ['accent', 'core', 'primary'] : ['secondary', 'primary', 'accent'],
        alpha: solid ? 1 : 0.8, glow: 0,
      });
    }
    fx.sprites({
      name: 'grit', sprite: 'mote', rate: grains * fx.intensity, life: [0.42, 1],
      from: { shape: 'line', from: [-span * 0.54, 0.36 * spread], to: [span * 0.24, 0.06] },
      dir: 0, speed: [1.1 * speed, 1.85 * speed], spread: 0.19, gravity: [-1.9 * spread, -0.18 * spread],
      size: [0.024, 0.057], aspect: [1.1, 2.35], rot: 0, alphaOver: fade(0.14, 0.45),
      depthOffset: (p) => (p.r[3] - 0.5) * (1.1 + 0.85 * spread),
      color: ['accent', 'core', 'primary'], glow: 0, close: dustClose,
    });
    fx.sound('whoosh', { loop: true, volume: 0.18 });
  },
});
