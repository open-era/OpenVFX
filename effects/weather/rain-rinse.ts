import { clamp01, defineEffect, ease, keys } from '../../core/index.ts';
import { ring } from '../../shapes/basic.ts';
import { rinseFilm } from '../../shapes/rain-rinse.ts';

export default defineEffect({
  id: 'weather.rain-rinse',
  title: 'Rain washing away bubbles',
  category: 'weather',
  use: 'Place at the centre of a patch of suds when a passing shower sweeps it clean.',
  find: {
    en: ['rain washing away white bubbles', 'rain rinsing off soap suds', 'shower clears foam', 'rain popping bubbles'],
    zh: ['雨水冲走白色泡泡', '雨滴打破肥皂泡', '阵雨冲洗泡沫'],
  },
  events: ['water.splash'],
  timing: 'once', duration: 1.8,
  center: [0, 1.12], extent: 2.35, extentMax: 3.05,
  kind: 'spray', objects: [], elemental: true,
  params: {
    bubbles: { default: 6, min: 4, max: 8, about: 'Number of bubble clusters in the bank of foam.' },
    radius: { default: 0.31, min: 0.22, max: 0.4, about: 'Radius of the largest bubbles in the bank.' },
    width: { default: 1.42, min: 1.05, max: 1.8, about: 'Half width of the soapy patch and the rain above it.' },
    runoff: { default: 0.48, min: 0.15, max: 0.78, about: 'Distance a loose bubble skims before bursting.' },
    count: { default: 76, min: 36, max: 118, about: 'Number of raindrops in the shower.' },
    length: { default: 5.5, min: 3, max: 8, about: 'Length of a streak relative to its thickness.' },
    rinse: { default: 0.72, min: 0.42, max: 0.88, about: 'Seconds for the wash to reach the outer bubbles.' },
    ripple: { default: 0.51, min: 0.32, max: 0.72, about: 'Radius of the wakes left by the rain.' },
  },
  variants: {
    drizzle: { about: 'A gentle drizzle clears a narrow strip of fine lather.', speed: 0.8, params: { count: 38, width: 1.08, radius: 0.23, runoff: 0.18, rinse: 0.87 } },
    cloudburst: { about: 'A dense downpour pushes the suds far out in a hurry.', speed: 1.2, params: { count: 116, length: 7.5, runoff: 0.76, rinse: 0.44, ripple: 0.7 } },
    bathFoam: { about: 'Large, tightly packed soap bubbles roll through a short shower.', params: { bubbles: 8, radius: 0.4, width: 1.24, length: 3.3 }, parts: { spray: { off: true } } },
  },
  build(fx) {
    const { bubbles, radius, width, runoff, count, length, rinse, ripple } = fx.p as Record<
      'bubbles' | 'radius' | 'width' | 'runoff' | 'count' | 'length' | 'rinse' | 'ripple', number>;
    const calm = fx.reduced;
    const fallTime = calm ? 0.43 : 0.32;
    const height = calm ? 1.6 : 2.85;
    const drift = calm ? 0.08 : 0.33;
    const shower = (calm ? 0.31 : 0.42) + rinse;
    const flat = fx.look.solid > 0;
    const weight = fx.look.theme.pixel > 0 ? 0.028 : flat ? 0.041 : 0.053;
    fx.sprites({
      name: 'rain', sprite: flat && !fx.look.theme.pixel ? 'disc' : 'spark', count: count * fx.intensity, emit: shower, life: fallTime,
      from: { shape: 'box', at: [-drift, height], w: 2 * width, h: 0.1 },
      dir: 0, spread: 0, speed: drift / fallTime, gravity: 2 * height / (fallTime * fallTime),
      rot: Math.atan2(-height, drift), size: [weight * 0.78, weight * 1.16], aspect: [length * 0.7, length * 1.2],
      color: ['secondary', 'primary', 'primary', 'core'], glow: 0.18,
      sizeOver: keys([0, 0], [0.23, 0.7], [0.77, 1], [0.94, 0.9], [1, 0]),
    });

    // As the gap opens, two lines of impacts follow its leading edges.
    const hits = Array.from({ length: 6 }, (_, i) => {
      const distance = (i + fx.rand.next()) / 6;
      const x = (i % 2 ? -1 : 1) * width * distance;
      const at = fallTime + rinse * distance;
      const y = 0.15 * (fx.rand.next() - 0.5);
      return { x, y, at, reach: ripple * (0.75 + 0.34 * fx.rand.next()) };
    });
    for (const { x, y, at, reach } of hits) {
      fx.shape(ring, {
        name: 'wakes', at, dur: 0.41, pos: [x, y], size: [reach, reach * 0.38],
        color: 'primary', color2: 'secondary', glow: 0.22,
        p: { radius: u => 0.1 + 0.75 * ease.outCubic(u), width: u => 0.31 * (1 - u * u), bloom: 0.35 },
        alpha: u => 1 - u * u,
      });
    }
    for (const { x, y, at } of hits) {
      fx.sprites({
        name: 'spray', at, sprite: 'mote', count: 7 * fx.intensity, life: [0.18, 0.31],
        from: { shape: 'point', at: [x, y] }, dir: Math.PI / 2, spread: 2.1,
        speed: calm ? [0.7, 1.2] : [1.4, 3.3], gravity: calm ? 7 : 14,
        size: [0.038, 0.076], sizeOver: u => 1 - u * u, color: ['core', 'primary', 'secondary'], glow: 0.24,
      });
    }

    // Keep the beads at the base of each film as the whole cluster rolls away.
    const n = Math.round(bubbles);
    const tinted = fx.recoloured('suds');
    for (let i = 0; i < n; i++) {
      const side = 2 * (i + 0.5) / n - 1 + (fx.rand.next() - 0.5) * 0.1;
      const r = radius * (0.8 + 0.33 * fx.rand.next() + 0.19 * (1 - Math.abs(side)));
      const x = side * width;
      const y = r * (0.87 + 0.18 * fx.rand.next());
      const start = fallTime + rinse * Math.abs(side) + 0.09 * fx.rand.next();
      const travel = 0.25 + 0.08 * fx.rand.next();
      const dur = start + travel;
      const slide = Math.sign(side) * runoff * (calm ? 0.25 : 0.68 + 0.32 * fx.rand.next());
      const phase = (u: number) => clamp01((u * dur - start) / travel);
      fx.shape(rinseFilm, {
        name: 'suds', dur,
        pos: u => {
          const wash = phase(u);
          return [x + slide * ease.outCubic(wash), y * (1 - wash * 0.91)];
        },
        size: u => 1.84 * r * (1 + 0.08 * Math.sin(phase(u) * Math.PI)) * (1 - phase(u) ** 4),
        color: tinted ? 'primary' : 'core', color2: tinted ? 'core' : 'primary', color3: 'secondary',
        p: { bead: 0.19 + 0.16 * fx.rand.next(), shift: 0.22 * (fx.rand.next() - 0.5) },
      });
    }
    fx.sound('rain', { volume: 0.55 });
    fx.sound('pop', { at: fallTime + 0.1, volume: 0.26 });
    fx.sound('pop', { at: fallTime + rinse * 0.83, volume: 0.18 });
  },
});
