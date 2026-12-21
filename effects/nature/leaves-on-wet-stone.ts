import { defineEffect, ease } from '../../core/index.ts';
import { curledBlade, rainSlate, skimRipple } from '../../shapes/leaves-on-wet-stone.ts';

const unit = (x: number) => Math.max(0, Math.min(1, x));

export default defineEffect({
  id: 'nature.leaves-on-wet-stone',
  title: 'Leaves landing on wet stone',
  category: 'nature',
  use: 'Place at the centre of a rain-slick flagstone when a breeze drops a handful of leaves onto the path.',
  find: {
    en: ['leaves landing on wet stone', 'falling leaves on damp pavement', 'autumn leaves settling on a flagstone', 'leaf splash on wet rock'],
    zh: ['落叶飘落在湿石上', '雨后石板上的落叶', '秋叶落地溅水', '湿石上的涟漪'],
  },
  events: ['water.splash'],
  timing: 'once', duration: 2.7, extent: 2.18, extentMax: 2.85, center: [0, 0.94],
  kind: 'debris', objects: ['stone'], elemental: true,
  params: {
    count: { default: 4, min: 2, max: 5, about: 'Number of leaves in the passing gust.' },
    length: { default: 0.48, min: 0.31, max: 0.63, about: 'Half length of a leaf including its stem.' },
    height: { default: 2.24, min: 1.4, max: 2.72, about: 'Distance above the stone where the leaves appear.' },
    flutter: { default: 0.38, min: 0.09, max: 0.6, about: 'Sideways excursion as a falling leaf rolls over.' },
    fallTime: { default: 0.97, min: 0.7, max: 1.18, about: 'Seconds the leading leaf spends in the air.' },
    width: { default: 2, min: 1.55, max: 2.48, about: 'Half width of the landing stone and spread of the leaves.' },
    wetness: { default: 0.56, min: 0.28, max: 0.93, about: 'Extent of the shallow reflective film on the rock.' },
    ripple: { default: 0.79, min: 0.54, max: 0.94, about: 'Reach of each pair of wavelets along the stone.' },
  },
  variants: {
    copper: { about: 'Broad copper leaves drift slowly onto cool blue slate.', params: { count: 3, length: 0.62, fallTime: 1.17 },
      parts: { leaves: { colors: ['#ffc347', '#a13716', '#ff761d'] }, stone: { colors: ['#6289a1', '#253b54', '#bce9fb'] } } },
    drizzle: { about: 'A quick scattering of small leaves skims a flooded paving stone.', params: { count: 5, length: 0.33, height: 1.65, fallTime: 0.74, wetness: 0.9, ripple: 0.82 } },
    sheltered: { about: 'Two green leaves land quietly in a sheltered courtyard.', params: { count: 2, flutter: 0.1, ripple: 0.55, width: 1.62 },
      parts: { leaves: { colors: ['#cbeb68', '#288044', '#65be4f'] }, droplets: { off: true } } },
  },
  build(fx) {
    const { count, length, height, flutter, fallTime, width, wetness, ripple } = fx.p as Record<
      'count' | 'length' | 'height' | 'flutter' | 'fallTime' | 'width' | 'wetness' | 'ripple', number>;
    const calm = fx.reduced ? 0.3 : 1;
    const n = Math.min(5, Math.max(1, Math.round(count * Math.sqrt(fx.intensity))));
    const ground = (u: number) => ease.smooth(unit(u * 9)) * ease.smooth(unit((0.97 - u) * 5.7));
    fx.shape(rainSlate, {
      name: 'stone', space: 'ground', dur: fx.duration, size: [u => width * ground(u), u => 0.9 * ground(u)],
      color: 'secondary', color2: 'primary', color3: 'accent', glow: 0,
      p: { wet: wetness, grain: fx.rand.range(0.8, 1.3) },
    });

    // Alternate landing lanes across the slab so a late arrival never hides the first one in flight.
    const direction = fx.rand.sign();
    for (let i = 0; i < n; i++) {
      const side = i % 2 ? direction : -direction;
      const lane = side * (1 + 2 * Math.floor(i / 2)) / n;
      const start = 0.6 * i / n + fx.rand.range(0, 0.044);
      const travel = fallTime * fx.rand.range(0.88, 1.04);
      const life = 2.45 - start - fx.rand.range(0, 0.11);
      const altitude = height * fx.rand.range(0.8, 1.02) * calm;
      const sway = flutter * calm * fx.rand.range(0.73, 1.06);
      const phase = fx.rand.angle();
      const half = length * fx.rand.range(0.82, 1.08);
      const resting = fx.rand.range(-0.43, 0.43) + (side < 0 ? Math.PI : 0);
      const x = lane * width * 0.69 + fx.rand.range(-0.07, 0.07);
      const row = Math.floor(i / 2) % 2 ? -side : side;
      const y = row * (0.1 + half * 0.15) + fx.rand.range(-0.035, 0.035) - 0.12 * lane;
      const gravity = fx.look.gravity;
      const wind = 0.17 * width * Math.tanh(fx.look.wind * travel * travel / width);
      const air = (u: number) => Math.min(1, u * life / travel * Math.sqrt(Math.abs(gravity)));
      const roll = (u: number) => Math.sin(phase + 7.9 * air(u)) * (1 - air(u) ** 3);
      const vanish = (u: number) => ease.out(unit(u * 9)) * ease.smooth(unit((1 - u) * 5));
      const hit = start + travel / Math.sqrt(Math.max(0.001, gravity));
      if (hit < 2.12) {
        const margin = 0.84 * width - Math.abs(x + wind);
        const radius = Math.min(ripple * fx.rand.range(0.88, 1.09), Math.max(0.32, margin));
        fx.shape(skimRipple, {
          name: 'ripples', space: 'ground', at: hit, dur: 0.56, pos: [x + wind, y],
          size: [radius, radius * 0.49], color: 'accent', color2: 'core', glow: 0.18,
          p: { travel: ease.outCubic }, alpha: u => 1 - u ** 3,
        });
        fx.sprites({
          name: 'droplets', sprite: 'mote', at: hit, from: { shape: 'point', at: [x + wind, y] },
          count: 5 * fx.intensity, dir: Math.PI / 2, spread: 2.35, speed: [1.9, 3.25], gravity: 13,
          life: [0.2, 0.35], size: [0.045, 0.073], sizeOver: u => 1 - u * u,
          color: ['core', 'primary', 'accent'], glow: 0.34,
        });
        fx.sound('splash', { at: hit, volume: 0.07, pitch: 1.55 - half * 0.45 });
      }
      fx.shape(curledBlade, {
        name: 'leaves', at: start, dur: life,
        pos: u => {
          const a = air(u);
          const down = Math.sign(gravity) * a * a;
          return [x + wind * a * a + sway * roll(u), y + altitude * (1 - down)];
        },
        size: [u => half * vanish(u), u => half * vanish(u) * (0.7 + 0.3 * Math.cos(roll(u) * 3.4 * calm))],
        rot: u => resting + calm * (1.1 * roll(u) + side * 0.5 * (1 - air(u))),
        color: i % 2 ? 'accent' : 'primary', color2: i % 2 ? 'primary' : 'accent', color3: 'core', glow: 0,
        p: { curl: u => 0.1 + 0.18 * roll(u) * calm, breadth: fx.rand.range(0.38, 0.52) },
      });
    }
  },
});
