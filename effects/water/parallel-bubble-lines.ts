import { defineEffect, keys } from '../../core/index.ts';
import { bubbleString } from '../../shapes/air-pearl.ts';

export default defineEffect({
  id: 'water.parallel-bubble-lines',
  title: 'Parallel lines of rising bubbles',
  category: 'water',
  use: 'Place at the middle of an aquarium air bar to send separate vertical strings of bubbles up through the water.',
  find: {
    en: ['bubbles rise in parallel lines', 'parallel bubble columns', 'aquarium aerator', 'straight bubble streams', 'air stone bubble curtain'],
    zh: ['多列气泡平行上升', '并排气泡柱', '鱼缸增氧', '气泡幕', '气泡石'],
  },
  events: ['ambient.dust'], elemental: true, kind: 'bubbles', objects: [],
  timing: 'loop', duration: 3, release: 0.45,
  center: [0, 1.9], extent: 2.25, extentMax: 3.3,
  params: {
    lines: { default: 4, min: 2, max: 6, about: 'Number of separate upright streams.' },
    spacing: { default: 0.87, min: 0.62, max: 1.12, about: 'Distance between the centres of adjacent lines.' },
    count: { default: 6, min: 4, max: 8, about: 'Number of bubbles travelling along each line per cycle.' },
    height: { default: 3.8, min: 2.9, max: 4.8, about: 'Distance from the air bar to the surface.' },
    radius: { default: 0.273, min: 0.17, max: 0.34, about: 'Half-size of the largest air pockets.' },
    lip: { default: 0.235, min: 0.13, max: 0.32, about: 'Thickness of the coloured film around each clear centre.' },
    acceleration: { default: 0.24, min: 0.04, max: 0.48, about: 'Share of the rise gained by accelerating toward the surface.' },
  },
  variants: {
    twin: { about: 'Two lazy lines of fat bubbles escape from a pair of vents.', speed: 0.7,
      params: { lines: 2, spacing: 1.1, radius: 0.33, count: 5, height: 3.5, lip: 0.29 } },
    curtain: { about: 'Six close streams of fine bubbles form a screen across an aquarium.',
      params: { lines: 6, spacing: 0.64, count: 8, radius: 0.195, lip: 0.27 } },
    soda: { about: 'Three short strings of amber fizz race to the surface of a drink.', speed: 1.55,
      colors: ['#ed8926', '#9f381a', '#e5591b'], params: { lines: 3, height: 3.1, spacing: 0.74, acceleration: 0.42, radius: 0.26, lip: 0.29 } },
  },
  build(fx) {
    const { lines, spacing, count, height, radius, lip, acceleration } = fx.p as
      Record<'lines' | 'spacing' | 'count' | 'height' | 'radius' | 'lip' | 'acceleration', number>;
    const lanes = Math.round(lines);
    const n = Math.max(3, Math.min(8, Math.round(count * Math.sqrt(fx.intensity) * (fx.reduced ? 0.7 : 1))));
    const r = Math.min(radius * Math.pow(fx.intensity, 0.2), spacing * 0.46, height / n * 0.55);
    const growth = keys([0, 1], [0.13, 1.04], [0.38, 0.62], [0.52, 0], [1, 0]);
    const start = fx.rand.next();
    for (let i = 0; i < lanes; i++) {
      // Stagger the outlets fore and aft without breaking the line in front view.
      const x = (i - (lanes - 1) / 2) * spacing;
      const z = spacing * (i % 2 ? -0.18 : 0.18);
      const lag = (start + i * 0.47 + fx.rand.range(-0.08, 0.08) + 1) % 1;
      const salt = fx.rand.next();
      const p = { count: n, rise: height, radius: r, acceleration, lip, lag, salt, calm: fx.reduced ? 1 : 0 };
      for (const beads of [0, 1]) {
        const name = beads ? 'beads' : i % 2 ? 'evenStreams' : 'oddStreams';
        fx.shape(bubbleString, {
          name, dur: fx.duration, pos: [x, height / 2], size: [r * 1.4, height / 2 + r],
          close: { size: keys([0, 1], [0.52, 1], [0.72, 0], [1, 0]), p: { growth } },
          p: { ...p, beads, growth: 1 },
          color: beads ? 'accent' : 'primary', color2: !beads && i % 2 ? 'accent' : 'secondary', color3: 'core', glow: 0.16,
        });

        // Two spaced vents shed smaller pockets on both sides of the main curtain.
        const vent = Math.floor((lanes - 1) / 3);
        if (i === vent || i === lanes - 1 - vent) {
          const side = beads ? -1 : 1;
          const outlet = z + side * spacing * 0.43;
          const life = fx.duration * (fx.reduced ? 0.42 : 0.34);
          const rise = height * 0.88;
          const width = r * (beads ? 0.41 : 0.6) * (0.8 + lip);
          fx.sprites({
            name, sprite: 'ring', rate: n * 0.45 / life, life,
            from: { shape: 'disc', at: [x, 0], r: r * 0.16 },
            flight: { from3d: { shape: 'sphere', at: [x, 0, outlet], r: r * 0.16 }, tilt: 0 },
            dir: Math.PI / 2, spread: 0.015, speed: rise * (1 - acceleration) / life,
            gravity: -2 * rise * acceleration / (life * life),
            each(b) { b.z = outlet + side * r * Math.sin((b.u + salt) * Math.PI * 2) * (p.calm ? 0.18 : 0.55); },
            size: [width * 0.68, width], sizeOver: keys([0, 0], [0.12, 0.9], [0.72, 1], [1, 0]),
            color: beads ? ['accent', 'secondary', 'core'] : ['primary', i % 2 ? 'accent' : 'secondary', 'core'],
            glow: 0.16, close: { size: growth },
          });
        }
      }
    }
    fx.sound('rise', { loop: true, volume: 0.12, pitch: 0.64 });
  },
});
