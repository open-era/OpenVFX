import { defineEffect, keys } from '../../core/index.ts';
import { staticComb } from '../../shapes/static-comb.ts';
import { burst } from '../../shapes/basic.ts';

const unit = (x: number) => Math.min(1, Math.max(0, x));

export default defineEffect({
  id: 'ambient.static-comb',
  title: 'Specks jumping to a charged comb',
  category: 'ambient',
  use: 'Place between a charged comb and loose dust to show static electricity pulling tiny flecks onto the teeth.',
  find: {
    en: ['fine specks jumping to comb', 'static electricity attracting dust', 'paper bits sticking to comb teeth', 'electrostatic attraction', 'charged plastic comb'],
    zh: ['静电吸附', '梳子吸起细小纸屑', '灰尘跳到梳齿上', '带电塑料梳子'],
  },
  events: ['hit.light'],
  timing: 'once', duration: 1.8, extent: 1.95, extentMax: 2.15,
  kind: 'motes', objects: ['comb'],
  params: {
    count: { default: 34, min: 14, max: 52, about: 'How many loose grains the comb attracts.' },
    grain: { default: 0.056, min: 0.043, max: 0.081, about: 'Typical half-width of a paper fleck in units.' },
    teeth: { default: 13, min: 9, max: 18, about: 'Number of teeth along the spine.' },
    length: { default: 0.78, min: 0.58, max: 0.97, about: 'Length of each tapered tooth in units.' },
    rake: { default: 0.1, min: -0.16, max: 0.16, about: 'Slope of the comb above the grains.' },
    gap: { default: 1.23, min: 0.83, max: 1.58, about: 'Distance from the middle of the tooth line to the loose dust.' },
    flight: { default: 0.19, min: 0.115, max: 0.27, about: 'Fraction of the play each grain spends leaping to its tooth.' },
    curl: { default: 0.16, min: 0.04, max: 0.32, about: 'Sideways bow of each grain as it pulls free.' },
  },
  variants: {
    confetti: { about: 'Large bits of coloured paper spring onto a coarse comb.', colors: ['#ff706a', '#934395', '#ffdb57', '#fff3cd'], params: { count: 18, grain: 0.081, teeth: 9, curl: 0.29 } },
    powder: { about: 'A fine blue comb lifts a dense sheet of pale powder slowly.', colors: ['#72bfdc', '#466aa9', '#c7f4ff'], speed: 0.8, params: { count: 51, teeth: 17, grain: 0.043, flight: 0.26, rake: -0.12 } },
    snap: { about: 'Short teeth snap up a close row of flecks almost at once.', speed: 1.32, params: { gap: 0.86, flight: 0.12, length: 0.59, curl: 0.055, count: 25 } },
  },
  build(fx) {
    const { count, grain, teeth, length, rake, gap, flight, curl } = fx.p as Record<'count' | 'grain' | 'teeth' | 'length' | 'rake' | 'gap' | 'flight' | 'curl', number>;
    const n = Math.round(teeth);
    const calm = fx.reduced;
    const amount = Math.ceil(count * Math.sqrt(fx.intensity) * (calm ? 0.55 : 1));
    const k = Math.sqrt(fx.intensity);
    const height = 0.63;
    const open = keys([0, 0], [0.12, 1], [0.84, 1], [0.97, 0]);
    const pitch = 2.36 / (n - 1);
    // Stack tight upright slices back-to-front so the comb spine, tapered teeth and thumb hole have solid molded depth.
    for (const dz of [-0.16, -0.12, -0.08, -0.04, 0]) {
      fx.shape(staticComb, {
        name: 'comb', dur: fx.duration, pos: [0, height, dz * k], facing: 'upright',
        size: [u => 1.85 * open(u), u => 0.9 * open(u)],
        color: dz < 0 ? 'secondary' : 'primary', color2: 'secondary', color3: dz < 0 ? 'secondary' : 'accent',
        glow: 0, p: { teeth: n, length, rake },
      });
    }

    // Each grain has its own tooth. A quick tremor breaks adhesion, then the pull
    // accelerates until contact, where the streak shortens back into a grain.
    const first = fx.rand.int(n);
    const contacts: { x: number; y: number; z: number; at: number; r: number; roll: number }[] = [];
    for (let i = 0; i < amount; i++) {
      const tooth = (first + i * (n - 1)) % n;
      const x = -1.49 + tooth * pitch;
      const y = height + 0.35 - length + x * rake;
      const r = grain * fx.rand.range(0.61, 1.22) * k;
      const side = fx.rand.sign();
      const endX = x + side * fx.rand.range(0, pitch * 0.14);
      const endY = y - r * fx.rand.range(-0.55, 0.68);
      const endZ = fx.rand.range(-0.16, 0.02) * k;
      const startX = x * 1.08 + fx.rand.range(-0.18, 0.36);
      const startY = height + 0.35 - length - gap + fx.rand.range(-0.14, 0.14);
      const startZ = fx.rand.range(-0.62, 0.62) * k;
      // Even the slowest fleck gets a beat to stick before the comb recedes.
      const leave = 0.135 + (0.335 - flight * 0.39) * fx.rand.next() + 0.045 * tooth / n;
      const travel = flight * fx.rand.range(0.82, 1.03);
      const bow = side * curl * fx.rand.range(0.45, 1);
      const bowZ = (fx.rand.next() - 0.5) * curl * 2.1 * k;
      const roll = fx.rand.angle();
      const gone = fx.rand.range(0.775, 0.825);
      const size = (u: number) => r * unit(u / 0.08) * unit((gone - u) / 0.092);
      fx.ribbon({
        name: i % 3 === 0 ? 'paper' : 'dust', dur: gone * fx.duration, segments: 4,
        color: i % 3 === 0 ? 'accent' : i % 2 ? 'secondary' : 'primary', glow: 0.14,
        width: age => 2 * size(age * gone), taper: s => 1 - 0.42 * (2 * s - 1) ** 2,
        path: (s, age) => {
          const u = age * gone;
          const t = unit((u - leave) / travel);
          const pull = calm ? 0.7 + t * 0.3 : t * t;
          const jump = calm ? 0 : Math.sin(Math.PI * t);
          const twitch = calm ? 0 : unit(1 + (u - leave) * 14) * (1 - t) * r * Math.sin(roll + u * 145);
          const a = roll * (1 - jump) + 1.57 * jump;
          const d = size(u) * (s * 2 - 1);
          return [startX + (endX - startX) * pull + bow * jump + twitch + d * Math.cos(a),
            startY + (endY - startY) * pull + d * Math.sin(a) * (1.05 + 1.16 * jump),
            startZ + (endZ - startZ) * pull + bowZ * jump];
        },
      });
      if (i % 5 === 0 && !calm) {
        contacts.push({ x, y, z: endZ, at: (leave + travel) * fx.duration, r, roll });
      }
    }
    // Emit contact bursts after all ribbons so ribbons stay batched into a single draw item.
    for (const c of contacts) {
      fx.shape(burst, {
        name: 'contacts', pos: [c.x, c.y, c.z], facing: 'upright', at: c.at, dur: 0.16,
        size: u => c.r * 4 * Math.sin(Math.PI * u), rot: c.roll, color: 'accent', color2: 'core', glow: 0.5,
        p: { spikes: 4, sharp: 2.6, inner: 0.16, jitter: 0.14 },
      });
    }
    fx.sound('hit', { at: (0.18 + flight) * fx.duration, volume: 0.19, pitch: 1.65 });
  },
});
