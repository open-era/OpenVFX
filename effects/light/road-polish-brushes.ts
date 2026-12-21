import { defineEffect, bump, fade } from '../../core/index.ts';
import { polishedLane, polishStar, rotaryBristles } from '../../shapes/road-polish-brushes.ts';

export default defineEffect({
  id: 'light.road-polish-brushes',
  title: 'Spinning brushes leave a sparkling road',
  category: 'light',
  use: 'Place at the middle of a road segment as twin street sweeper brushes polish it from left to right.',
  find: {
    en: ['sparkling road behind spinning brushes', 'street sweeper clean trail', 'rotating scrubbers polish pavement', 'shiny lane with twinkling stars'],
    zh: ['旋转刷子扫过后路面闪闪发光', '扫路车清洁轨迹', '双刷抛光路面', '街道星光闪烁'],
  },
  events: ['dash'],
  timing: 'once', duration: 1.8, extent: 2.65, extentMax: 3.4,
  kind: 'sweep', objects: ['brushes', 'road'], elemental: true,
  params: {
    length: { default: 4.2, min: 3, max: 5.4, about: 'Length of the polished road in units.' },
    radius: { default: 0.58, min: 0.43, max: 0.76, about: 'Radius of each brush and half the width of its track.' },
    turns: { default: 2.3, min: 0.75, max: 3.6, about: 'Turns made by each drive plate during a pass.' },
    tufts: { default: 17, min: 10, max: 23, about: 'Bundles of bristles on each head.' },
    shine: { default: 0.65, min: 0.15, max: 1.2, about: 'Strength of the diagonal reflection on the wet road.' },
    count: { default: 12, min: 6, max: 20, about: 'Number of star glints along the two wheel tracks.' },
    glint: { default: 0.21, min: 0.14, max: 0.31, about: 'Peak half-size of a star glint.' },
  },
  variants: {
    alley: { about: 'A quick narrow pass for a short alley.', speed: 1.3, params: { length: 3, radius: 0.44, tufts: 11, count: 7 } },
    boulevard: { about: 'Broad slow brushes buff a long avenue to a glassy finish.', speed: 0.8, params: { length: 5.4, radius: 0.75, shine: 1.1, turns: 1.3 } },
    stardust: { about: 'A shower of large golden glints marks a perfect clean.', colors: ['#ffad31', '#6c3272', '#fff2aa'], params: { count: 20, glint: 0.3, turns: 3.4 } },
  },
  build(fx) {
    const { length, radius, turns, tufts, shine, count, glint } = fx.p as Record<'length' | 'radius' | 'turns' | 'tufts' | 'shine' | 'count' | 'glint', number>;
    const calm = fx.reduced;
    const span = length * (calm ? 0.68 : 1);
    const start = fx.rand.range(0, Math.PI * 2);
    const progress = (u: number) => Math.min(1, Math.max(0, (u - 0.035) / 0.655));
    const front = (u: number) => 0.05 + 0.9 * progress(u);
    const x = (s: number) => (s - 0.5) * span;
    const open = fade(0.085, 0.14);
    const pass = fade(0.08, 0.2);
    const dur = fx.duration;
    const cut = 0.79;

    fx.shape(polishedLane, {
      name: 'road', space: 'ground', dur, size: [span / 2, u => 2.18 * radius * open(u)],
      color: 'secondary', color2: 'primary', color3: 'accent', glow: 0.06,
      p: { front, back: u => 0.04 + 0.93 * Math.max(0, (u - 0.69) / 0.26), stripes: Math.round(length * 1.25), shine },
    });

    // Batch the two wheel tracks together; stagger their flashes as the brushes pass.
    const stars = Math.round(count * Math.sqrt(fx.intensity));
    const pulse = bump(0.42);
    for (let i = 0; i < stars; i += 2) {
      const paired = i + 1 < stars;
      const s = (i + (paired ? 1 : 0.5)) / stars;
      const lag = paired ? span * 0.36 / stars : 0;
      const left = radius * fx.rand.range(0.48, 1.3);
      const right = radius * fx.rand.range(0.48, 1.3);
      const a = glint * fx.rand.range(1.15, 1.7);
      const b = paired ? glint * fx.rand.range(1.15, 1.7) : 0;
      const width = lag + Math.max(a, b);
      const height = Math.max(left + a, right + b);
      const at = dur * (0.19 + 0.48 * s + fx.rand.range(0, 0.035));
      fx.shape(polishStar, {
        name: 'stars', space: 'ground', pos: [x(0.08 + s * 0.72), 0], at, dur: fx.rand.range(0.43, 0.49),
        size: [width, height], color: 'core', color2: 'accent', glow: 0.2,
        p: { width, height, left, right, lag,
          first: u => a * pulse(Math.min(1, u / 0.83)),
          second: u => b * pulse(Math.max(0, (u - 0.17) / 0.83)) },
      });
    }

    // Short fans of droplets lift from successive contacts, not from the middle of the road.
    for (let i = 0; i < 5; i++) {
      const s = 0.1 + 0.2 * i;
      fx.field({
        name: 'spray', space: 'ground', at: dur * (0.05 + 0.655 * s), emit: 0.12,
        from3d: { shape: 'box', at: [x(0.05 + 0.9 * s), 0, 0.04], w: 0.22, h: 3.2 * radius, d: 0.06 },
        sprite: 'mote', count: 6 * fx.intensity, life: [0.18, 0.36], speed: calm ? 0.32 : [0.65, 1.6],
        dir: Math.PI, spread: 2.2, tilt: 0.6, gravityZ: -2, drag: 2, size: [0.045, 0.09],
        sizeOver: fade(0.1, 0.65), color: ['core', 'accent', 'primary'], glow: 0.52,
      });
    }

    for (const sign of [-1, 1]) {
      fx.shape(rotaryBristles, {
        name: 'brushes', space: 'ground', dur: dur * cut,
        pos: u => [x(front(u * cut)), sign * radius * 0.94], size: u => radius * 1.1 * pass(u),
        rot: u => sign * (start + u * Math.PI * 2 * turns * (calm ? 0.12 : 1)),
        color: 'accent', color2: 'primary', color3: 'core', glow: 0.04,
        p: { teeth: Math.round(tufts), bend: sign * 0.46 },
      });
    }
    fx.sound('whoosh', { at: 0.08, volume: 0.45, pitch: 0.82 });
  },
});
