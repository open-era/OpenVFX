import { clamp01, defineEffect, ease, fall } from '../../core/index.ts';
import { shrineCrystal, shrineLamp, shrinePaper, shrineRadiance } from '../../shapes/snowlit-shrine.ts';

type Knob = 'spacing' | 'height' | 'flakeSize' | 'drift' | 'descent' | 'interval' | 'snow' | 'radius';

export default defineEffect({
  id: 'light.snowlit-shrine',
  title: 'Snowflakes light shrine lanterns',
  category: 'light',
  use: 'Place between two shrine lanterns when falling snow lights them in sequence to mark a winter checkpoint.',
  find: {
    en: ['snowflakes light up shrine lanterns', 'snow on stone lanterns', 'winter shrine awakening', 'snowflake lantern ignition'],
    zh: ['雪花点亮神社石灯笼', '雪落灯明', '冬日神社', '石灯笼依次亮起'],
  },
  events: ['checkpoint'],
  timing: 'once', duration: 2.8, extent: 2.05, extentMax: 2.65,
  kind: 'glow', objects: ['lanterns'], elemental: true,
  params: {
    spacing: { default: 0.91, min: 0.82, max: 1.31, about: 'Distance from the midpoint to each lantern.' },
    height: { default: 1.02, min: 0.74, max: 1.15, about: 'Scale of both carved stone lanterns.' },
    flakeSize: { default: 0.31, min: 0.19, max: 0.45, about: 'Radius of the two branching snow crystals.' },
    drift: { default: 0.28, min: 0.06, max: 0.48, about: 'Sideways sweep before each crystal settles on a finial.' },
    descent: { default: 0.94, min: 0.66, max: 1.16, about: 'Seconds until the first snowflake lands.' },
    interval: { default: 0.49, min: 0.26, max: 0.68, about: 'Seconds between the two lanterns catching light.' },
    snow: { default: 46, min: 14, max: 94, about: 'Number of smaller flakes drifting behind the lamps.' },
    radius: { default: 0.94, min: 0.67, max: 1.24, about: 'Reach of the light spilling from each window.' },
  },
  variants: {
    festival: { about: 'Vermilion stone and amber panes catch light in quick succession.',
      colors: ['#ff7d37', '#96304d', '#ffe18a', '#fffdee'], params: { interval: 0.27, flakeSize: 0.4, radius: 1.15 } },
    flurry: { about: 'A dense gust carries large blue crystals across widely spaced lamps.',
      colors: ['#75dcff', '#3559ab', '#aefbef', '#ffffff'], params: { snow: 92, drift: 0.46, spacing: 1.2, descent: 0.78 } },
    vigil: { about: 'A quiet pair of small violet votives lights slowly in sparse snow.',
      colors: ['#ac86ff', '#573671', '#ffb8e8', '#ffeffd'], params: { snow: 15, height: 0.78, drift: 0.08, interval: 0.66, descent: 1.12 }, speed: 0.82 },
  },
  build(fx) {
    const { spacing, height, flakeSize, drift, descent, interval, snow, radius } = fx.p as Record<Knob, number>;
    const calm = fx.reduced;
    const flat = fx.look.solid > 0;
    const level = Math.sqrt(fx.intensity);
    const y = -0.68;
    const roof = y + 0.85 * height;
    const windowY = y + 0.05 * height;
    const close = (t: number) => ease.outCubic(clamp01((2.73 - t) / 0.56));
    const size = (u: number) => height * close(u * fx.duration) * ease.outCubic(clamp01(u * 14));

    fx.sprites({
      name: 'snowfall', sprite: 'mote', count: snow * fx.intensity, emit: 1.56,
      from: { shape: 'box', at: [0, 1.02], w: 3.28, h: 1.22 }, life: [0.68, 1.02],
      speed: 0, gravity: calm ? 1.6 : 4.5, drag: 1.15, size: [0.026, 0.064],
      sizeOver: u => Math.sin(Math.PI * u) ** 0.66, color: ['core', 'primary', 'accent'], glow: 0.52,
    });

    for (const side of [-1, 1]) {
      const x = side * spacing;
      const hit = descent + (side > 0 ? interval : 0);
      const phase = fx.rand.angle();
      const spin = fx.rand.angle();
      const kindle = (t: number) => ease.outCubic(clamp01((t - hit) / 0.24)) * close(t);
      const lit = (u: number) => kindle(u * fx.duration);
      const time = (u: number) => hit + (fx.duration - hit) * u;
      const pulse = (u: number) => kindle(time(u)) * (1 + (calm ? 0 : 0.19) * Math.exp(-u * 7));
      fx.shape(shrineRadiance, {
        name: 'aura', at: hit, dur: fx.duration - hit, pos: [x, windowY],
        size: u => radius * pulse(u) * level, alpha: flat ? 0.82 : 0.74,
        color: 'primary', color2: 'accent', glow: 0.84, p: { softness: flat ? 0 : 1 },
      });
      fx.light({ name: 'aura', at: hit, dur: fx.duration - hit, pos: [x, windowY],
        radius: radius * 1.32, intensity: u => pulse(u) * level, color: 'accent' });
      fx.shape(shrineLamp, {
        name: 'lanterns', pos: [x, y], size, color: 'secondary', color2: 'accent', color3: 'core',
        p: { kindle: lit },
      });
      fx.shape(shrinePaper, {
        name: 'windows', pos: u => [x, y + 0.05 * size(u)], size: u => 0.38 * size(u),
        color: 'secondary', color2: 'accent', color3: 'core', p: { kindle: lit },
      });

      // The key crystals ride a timed path so gusts can scatter the loose snow without breaking contact.
      const travel = hit + 0.2;
      const progress = (u: number) => clamp01(u * travel / hit);
      const rotation = (f: number) => spin + side * f * (calm ? 0.22 : 1.84);
      const tip = Math.round(rotation(1) / (Math.PI / 3)) * Math.PI / 3 - rotation(1);
      const turn = (f: number) => rotation(f) + tip * f;
      fx.shape(shrineCrystal, {
        name: 'crystals', dur: travel,
        pos: u => {
          const f = progress(u);
          const sway = Math.sin(phase + 5.6 * f) * (1 - f) - 0.45 * Math.sin(Math.PI * f);
          const contact = 0.93 * flakeSize * clamp01((1 - u) * travel / 0.2);
          return [x + side * drift * sway * (calm ? 0.27 : 1), roof + contact + (calm ? 0.46 : 1.1) * (1 - f * (0.69 + 0.31 * f))];
        },
        size: u => flakeSize * ease.outCubic(clamp01(u * 9)) * clamp01((1 - u) * travel / 0.2),
        rot: u => turn(progress(u)),
        color: 'core', color2: 'primary', glow: 0.43, p: { weight: flat ? 0.092 : 0.073 },
      });
      fx.sprites({
        name: 'splinters', at: hit + 0.055, from: { shape: 'point', at: [x, roof] }, count: 7 * fx.intensity,
        sprite: 'spark', life: [0.26, 0.52], dir: Math.PI / 2, spread: 3.7, speed: [0.62, 1.68],
        gravity: 3.4, size: [0.038, 0.071], aspect: [1.2, 2.2], sizeOver: fall(0.32),
        color: ['core', 'accent', 'primary'], glow: 0.88,
      });
      fx.sound('hit', { at: hit, pitch: side < 0 ? 1.6 : 1.9, volume: 0.14 });
    }
  },
});
