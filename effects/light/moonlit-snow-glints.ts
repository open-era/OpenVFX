import { defineEffect, keys, TAU } from '../../core/index.ts';
import { powderBanks, silverTrack, snowStar } from '../../shapes/moonlit-snow-glints.ts';

export default defineEffect({
  id: 'light.moonlit-snow-glints',
  title: 'Twinkling moonlight on snow',
  category: 'light',
  use: 'Lay across a snowy clearing at night to catch moonlight on individual crystals, hiding the drifts over existing snow.',
  find: {
    en: ['twinkling moonlight on snow', 'sparkling snowfield', 'silver glints in fresh powder', 'moonlit snow crystals', 'winter night ground shimmer'],
    zh: ['月光下闪烁的雪地', '雪地上的点点银光', '月夜雪晶闪光', '积雪反射月光'],
  },
  events: ['weather.snow'],
  timing: 'loop', duration: 3, release: 0.55, extent: 2.55, extentMax: 3.35,
  kind: 'glints', objects: ['drifts'], elemental: true,
  params: {
    radius: { default: 2.5, min: 1.6, max: 3.25, about: 'Half span of the snow patch in ground units.' },
    depth: { default: 0.69, min: 0.46, max: 0.94, about: 'Front to back depth relative to the span.' },
    bend: { default: 0.075, min: 0.025, max: 0.115, about: 'Curvature of wind-carved ridges across the snow.' },
    breadth: { default: 0.4, min: 0.21, max: 0.67, about: 'Width of the silver path on the crests.' },
    count: { default: 10, min: 5, max: 12, about: 'Number of fixed crystal faces catching the moonlight.' },
    rays: { default: 0.225, min: 0.105, max: 0.29, about: 'Length of the brightest glint relative to the patch radius.' },
    linger: { default: 0.65, min: 0.36, max: 1.15, about: 'Seconds a facet stays lit on each pass.' },
    grains: { default: 48, min: 16, max: 95, about: 'Fine grains of loose powder passing through the light each second.' },
  },
  variants: {
    blueHour: { about: 'A narrow trail of large, slow silver stars crosses the blue snow at dusk.',
      colors: ['#7ea5ec', '#252d70', '#95e3ff', '#ffffff'], params: { count: 6, breadth: 0.24, rays: 0.285, linger: 1.1 }, speed: 0.78 },
    diamondDust: { about: 'A wide field of tiny fast glimmers picks out windblown powder.',
      params: { depth: 0.92, count: 12, grains: 94, rays: 0.13, linger: 0.42, breadth: 0.6 } },
    frostTrail: { about: 'A thin strip of violet frost sparkles along a sheltered path without loose powder.',
      colors: ['#9993de', '#463772', '#e8aeff', '#fff8ff'], params: { depth: 0.46, bend: 0.032, breadth: 0.55 }, parts: { powder: { off: true } } },
    rainbowDrift: { about: 'Rainbow motes drift across the snow while every crystal glint breaks into a shifting prism of colour.',
      colors: [{ at: 0, color: '#ff2d55' }, { at: 0.14, color: '#ff8a1f' }, { at: 0.28, color: '#ffe62e' }, { at: 0.42, color: '#38f25a' },
        { at: 0.57, color: '#22d3ff' }, { at: 0.72, color: '#4f7bff' }, { at: 0.87, color: '#b25cff' }, { at: 1, color: '#ff3fa4' }],
      params: { count: 12, grains: 95, depth: 0.78, breadth: 0.48, rays: 0.21, linger: 0.55 },
      parts: {
        drifts: { colors: ['#bcd6ff', '#3a4b9e', '#ffd9a0'] },
        moonlight: { colors: ['#8fd8ff', '#b9a2ff', '#fff1c2'] },
        glints: { colors: ['#ff7ad9', '#63f2ff', '#fff7a8'], size: 1.2, glow: 1.2 },
        powder: { speed: 1.2, size: 2.2, glow: 0.7, density: 1.5 },
      } },
  },
  build(fx) {
    const { radius, depth, bend, breadth, count, rays, linger, grains } = fx.p as Record<
      'radius' | 'depth' | 'bend' | 'breadth' | 'count' | 'rays' | 'linger' | 'grains', number>;
    const r = radius * Math.sqrt(fx.intensity);
    const phase = fx.rand.range(0, TAU);
    const calm = fx.reduced;
    const close = { size: keys([0, 1], [0.24, 0.86], [0.62, 0.22], [0.88, 0]) };
    const size = [r, r * depth] as const;
    fx.shape(powderBanks, {
      name: 'drifts', space: 'ground', size, close, color: 'secondary', color2: 'primary', color3: 'accent',
      p: { bend, phase }, glow: 0,
    });
    fx.shape(silverTrack, {
      name: 'moonlight', space: 'ground', size, close, color: 'core', color2: 'accent', color3: 'primary', glow: 0.16,
      p: { bend, phase, breadth, sway: u => (calm ? 0.008 : 0.05) * Math.sin(TAU * u + phase) },
    });

    // These are reflections locked to the ground, not free-flying sparks. Walk
    // a spiral for separation but stagger the winks across nonadjacent ridges.
    const faces = Math.max(5, Math.round(count * Math.sqrt(fx.intensity)));
    for (let i = 0; i < faces; i++) {
      const angle = phase + 2.4 * i + fx.rand.range(-0.16, 0.16);
      const spread = 0.615 * Math.sqrt((i + 0.45) / faces);
      const y = Math.sin(angle) * spread;
      const x = Math.cos(angle) * spread * (0.68 + 0.45 * breadth) - y * 0.14;
      const offset = (i * 0.2983 + fx.rand.range(-0.05, 0.05) + 1) % 1;
      const length = r * rays * fx.rand.range(0.63, 1.25) * (1 - 0.22 * y);
      const turn = fx.rand.range(-0.32, 0.32);
      const beats = calm ? 1 : i % 3 === 0 ? 3 : 2;
      const wink = (u: number) => {
        const t = (u * beats + offset) % 1;
        if (calm) return 0.32 + 0.12 * Math.cos(TAU * t);
        const distance = Math.min(t, 1 - t) * fx.duration / beats;
        return 0.095 + 0.905 * Math.max(0, 1 - (2 * distance / linger) ** 2) ** 2;
      };
      fx.shape(snowStar, {
        name: 'glints', space: 'ground', pos: [r * x, r * depth * y], size: u => length * wink(u),
        rot: u => turn + 0.24 * wink(u), color: fx.recoloured('glints') ? 'core' : 'light',
        color2: 'accent', color3: 'secondary', glow: 0.1, p: { point: 0.215 },
        close: { size: keys([0, 1], [0.28, 0]) },
      });
    }
    fx.field({
      name: 'powder', space: 'ground', sprite: 'mote', rate: grains * fx.intensity, life: [0.48, 0.75],
      from3d: { shape: 'box', at: [0, 0, 0.025 * r], w: 1.32 * r, h: 1.09 * r * depth, d: 0.05 * r },
      speed: calm ? 0 : [0.02 * r, 0.1 * r], dir: 0.12, spread: 0.42, drag: 1.4,
      size: [0.011 * r, 0.026 * r], sizeOver: keys([0, 0], [0.36, 1], [0.71, 0.7], [1, 0]),
      color: ['primary', 'core', 'accent'], glow: 0.55, close: { size: keys([0, 1], [0.3, 0]) },
    });
    fx.sound('shimmer', { volume: 0.13, pitch: 1.32, loop: true });
  },
});
