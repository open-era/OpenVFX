import { defineEffect, ease, ramp } from '../../core/index.ts';
import { rainLake, rainLens } from '../../shapes/suspended-rain-mirror.ts';

export default defineEffect({
  id: 'water.suspended-rain-mirror',
  category: 'water',
  title: 'Suspended raindrops reflected in a lake',
  use: 'Place at the lake surface during a time freeze to hold each raindrop above its own rippling reflection.',
  find: {
    en: ['suspended raindrops reflected in lake', 'rain frozen over a pond', 'hovering water drops and their reflections', 'mirror lake droplets', 'time stop rain on water'],
    zh: ['湖面倒映悬停的雨滴', '静止雨滴的倒影', '时间暂停的湖面', '水滴悬浮在池塘上方'],
  },
  events: ['weather.rain'], kind: 'reflect', objects: ['lake'], elemental: true,
  timing: 'loop', duration: 4, release: 0.55, extent: 2.35, extentMax: 3.05,
  params: {
    count: { default: 5, min: 3, max: 7, about: 'Number of hanging drops and paired mirror images.' },
    span: { default: 2.18, min: 1.75, max: 2.75, about: 'Half width of the stretch of lake.' },
    radius: { default: 0.23, min: 0.16, max: 0.3, about: 'Radius of the nearest suspended bead.' },
    height: { default: 1.38, min: 1.05, max: 1.75, about: 'Height of the highest bead above the water.' },
    depth: { default: 0.87, min: 0.63, max: 1, about: 'Length of the reflected column relative to the air above.' },
    bend: { default: 0.13, min: 0.025, max: 0.2, about: 'Sideways displacement of each inverted drop in the waves.' },
    waves: { default: 8, min: 4, max: 13, about: 'Number of wave bands across the lake.' },
    motion: { default: 1, min: 0.2, max: 1.4, about: 'Excursion of the wave crests during each slow oscillation.' },
    ripple: { default: 0.42, min: 0.25, max: 0.56, about: 'Radius of the concentric ripples beneath the drops.' },
  },
  variants: {
    stillPool: { about: 'Three heavy beads hold almost perfect reflections in a quiet pool.', speed: 0.56, params: { count: 3, radius: 0.3, height: 1.14, bend: 0.025, waves: 4, motion: 0.24, depth: 1 } },
    drizzle: { about: 'A wide curtain of fine suspended rain hangs over short choppy waves.', params: { count: 7, span: 2.62, radius: 0.17, waves: 12, ripple: 0.27, bend: 0.18 }, speed: 1.36 },
    dusk: { about: 'Copper drops float high above a violet lake in the last light of day.', colors: ['#ffac69', '#403577', '#ef677e', '#fff3c1'], params: { height: 1.72, depth: 0.72, ripple: 0.54, count: 4, radius: 0.26 } },
  },
  build(fx) {
    const { count, span, radius, height, depth, bend, waves, motion, ripple } = fx.p as Record<
      'count' | 'span' | 'radius' | 'height' | 'depth' | 'bend' | 'waves' | 'motion' | 'ripple', number>;
    const k = Math.sqrt(fx.intensity);
    const n = Math.round(count);
    const phase = fx.rand.angle();
    const movement = motion * (fx.reduced ? 0.15 : 1);
    const close = { size: (u: number) => 1 - ease.smooth(Math.min(1, u * 2.2)) };
    const reach = (height + 0.64) * depth * k;
    const lake = { phase, waves, motion: movement, lanes: n, widthRatio: ripple / span, depthRatio: ripple * k / reach };
    fx.shape(rainLake, { name: 'lake', space: 'ground', pos: [0, -0.45 * reach], size: [span * k, reach * 0.6],
      color: 'secondary', color2: 'primary', color3: 'accent', p: lake,
      close: { size: ramp(1, 0, u => ease.smooth(Math.max(0, (u - 0.4) / 0.6))) } });

    // Each bead is anchored over a point on the ground. Measure the inverted
    // image towards the viewer from that same point, not from the horizon.
    for (let i = 0; i < n; i++) {
      const lane = (2 * i + 1) / n - 1;
      const x = lane * span * k * 0.84;
      const z = -0.045 * reach;
      const h = height * k * (i === Math.floor(n / 2) ? 1 : fx.rand.range(0.42, 0.96 - 0.22 * lane * lane));
      const beadRadius = Math.min(radius, 0.7 * span / n);
      const r = beadRadius * k * (i === Math.floor(n / 2) ? 1 : fx.rand.range(0.57, 0.94));
      const a = fx.rand.angle();
      const hover = (u: number) => h + 0.14 * r * movement * Math.sin(6.2831853 * u + a);
      const lens = { phase: a, bend, motion: movement };
      fx.shape(rainLens, { name: 'reflections', space: 'ground', pos: u => [x, z - depth * hover(u)],
        size: [1.52 * r, 1.69 * r * depth], color: 'primary', color2: 'accent', color3: 'core',
        p: { ...lens, mirror: 1 }, close });
      fx.shape(rainLens, { name: 'drops', pos: u => [x, hover(u)], size: [r * 1.48, r * 1.69],
        color: 'primary', color2: 'secondary', color3: 'core', glow: 0.13, p: lens, close });
    }
    fx.field({ name: 'mistBeads', rate: Math.round(12 * n * fx.intensity), life: 0.25, sprite: 'mote',
      from3d: { shape: 'box', at: [0, height * k * 0.54, 0], w: span * k * 1.65, h: height * k * 0.94, d: k * 0.62 },
      size: [radius * k * 0.045, radius * k * 0.12], speed: 0, color: ['primary', 'core', 'accent'],
      sizeOver: u => Math.sin(Math.PI * u), glow: 0.36, close: { size: u => Math.max(0, 1 - 3 * u) } });
    fx.sound('rain', { loop: true, volume: 0.12, pitch: 0.78 });
  },
});
