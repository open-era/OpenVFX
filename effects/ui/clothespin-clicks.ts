import { defineEffect, ease } from '../../core/index.ts';
import { clothespin } from '../../shapes/clothespin.ts';

const unit = (v: number) => Math.min(1, Math.max(0, v));

export default defineEffect({
  id: 'ui.clothespin-clicks',
  title: 'Clothespin clicks',
  category: 'ui',
  use: 'Center over a completed task to count off a row of spring clothespins snapping shut from left to right.',
  find: {
    en: ['sequential clicking clothespins', 'clothes pegs snapping shut', 'laundry line clips', 'spring clamps one by one'],
    zh: ['晾衣夹依次咔哒扣合', '晒衣绳上的夹子', '弹簧夹逐个夹紧'],
  },
  events: ['ui.confirm'],
  timing: 'once', duration: 2, extent: 2.7, extentMax: 4.3,
  kind: 'jolt', objects: ['cord', 'pegs'],
  params: {
    count: { default: 4, min: 2, max: 5, about: 'Number of clothespins that click in order.' },
    length: { default: 1.2, min: 0.92, max: 1.42, about: 'Half length of each peg and scale of the line.' },
    spacing: { default: 0.98, min: 0.89, max: 1.18, about: 'Distance between pegs in half lengths.' },
    sag: { default: 0.24, min: 0.05, max: 0.48, about: 'Dip of the clothesline at the center in half lengths.' },
    opening: { default: 0.2, min: 0.09, max: 0.24, about: 'Angle each jaw opens in radians before it clicks.' },
    cadence: { default: 0.92, min: 0.55, max: 1.1, about: 'Seconds between the first and last clicks.' },
    rays: { default: 0.49, min: 0.3, max: 0.68, about: 'Reach of the three tick marks below each closing jaw.' },
  },
  variants: {
    doubleTap: { about: 'Two large pegs make a quick double click.', params: { count: 2, length: 1.4, cadence: 0.55, rays: 0.64 } },
    laundryDay: { about: 'Five honey and cherry pegs weigh down a long washing line.', colors: ['#ffbe54', '#743a28', '#ff6751', '#fff8cc'], params: { count: 5, sag: 0.48, spacing: 1.04, cadence: 1.1 } },
    tinyClips: { about: 'Three small mint clips snap in the air without a cord.', colors: ['#34d6b3', '#206488', '#c3ffe4'], params: { length: 0.92, count: 3, rays: 0.32 }, parts: { cord: { off: true } } },
  },
  build(fx) {
    const { count, length, spacing, sag, opening, cadence, rays } = fx.p as Record<'count' | 'length' | 'spacing' | 'sag' | 'opening' | 'cadence' | 'rays', number>;
    const n = Math.round(count);
    const h = length * Math.sqrt(fx.intensity);
    const span = (n - 1) * spacing / 2 + 0.58;
    const line = (x: number) => h * (-0.49 + sag * ((x / span) ** 2 - 0.5));
    const calm = fx.reduced;
    const envelope = (t: number) => ease.outCubic(unit(t / 0.21)) * ease.smooth(unit((1.87 - t) / 0.27));
    fx.ribbon({
      name: 'cord', color: ['secondary', 'primary', 'secondary'], segments: 24,
      width: u => h * 0.063 * envelope(u * fx.duration),
      alpha: u => envelope(u * fx.duration),
      path: (s, u) => {
        const x = (2 * s - 1) * span * envelope(u * fx.duration);
        return [x * h, line(x)];
      },
    });
    for (let i = 0; i < n; i++) {
      const progress = i / (n - 1);
      const x = (progress - 0.5) * (n - 1) * spacing;
      const y = line(x);
      const click = 0.34 + progress * cadence;
      const lean = (fx.rand.angle() / Math.PI - 1) * 0.078 - x * 0.042;
      const age = (u: number) => u * fx.duration - click;
      const squeeze = (t: number) => ease.smooth(unit((t + 0.3) / 0.17)) * ease.out(unit(-t / 0.085));
      const pulse = (t: number) => ease.out(unit((t + 0.1) / 0.1)) * (1 - ease.out(unit(t / 0.27)));
      const size = (u: number) => h * envelope(u * fx.duration) * (1 + (calm ? 0 : 0.09) * pulse(age(u)));
      const turn = (u: number) => lean + (calm ? 0 : 0.11) * Math.sin(32 * age(u)) * pulse(age(u));
      // Hold the circular bite on the line even while the handles rock.
      fx.shape(clothespin, {
        name: 'pegs', size: [u => 0.56 * size(u), size], rot: turn,
        pos: u => {
          const at = x * envelope(u * fx.duration);
          return [at * h - 0.57 * size(u) * Math.sin(turn(u)), line(at) + 0.57 * size(u) * Math.cos(turn(u))];
        },
        color: i % 2 ? 'secondary' : 'primary', color2: i % 2 ? 'primary' : 'secondary', color3: 'accent',
        p: { open: u => opening * (calm ? 0.45 : 1) * squeeze(age(u)), press: u => pulse(age(u)) },
      });
      for (let j = -1; j <= 1; j++) {
        const angle = j * 0.86 + lean;
        const reach = h * rays * (j ? 0.81 : 1) * (calm ? 0.62 : 1);
        fx.ribbon({
          name: 'clicks', at: click, dur: 0.28, segments: 3, color: ['core', 'accent'],
          width: u => h * 0.145 * (1 - ease.in(u)), taper: s => 1 - 0.46 * s,
          path: (s, u) => {
            const distance = reach * (0.54 + 0.72 * ease.outCubic(u) - (1 - s) * (0.5 + 0.34 * Math.sin(Math.PI * u)) * (1 - u ** 3));
            return [h * (x + 0.32 * lean) + distance * Math.sin(angle), y - 0.37 * h - distance * Math.cos(angle)];
          },
        });
      }
      fx.sound('click', { at: click, pitch: 0.85 + 0.32 * progress, volume: 0.74 });
    }
  },
});
