import { defineEffect, keys } from '../../core/index.ts';
import { bubblyRun, currentPearl } from '../../shapes/bubbly-current.ts';

const tau = Math.PI * 2;
const drain = { size: keys([0, 1], [0.25, 1], [0.78, 0]) };
const dissolve = { size: keys([0, 1], [0.34, 0]) };

// Measure the cross-section at the pocket's current longitude, in the same units as the shader.
function pocket(x: number, phase: number, bend: number, depth: number, ripple: number, lane: number) {
  const a = Math.PI * x, t = tau * phase;
  const middle = -bend * Math.sin(a) + ripple * Math.sin(2 * a - t);
  const bank = depth * (1 + 0.16 * Math.sin(3 * a - t) + 0.08 * Math.cos(5 * a - 2 * t));
  return middle + lane * bank;
}

export default defineEffect({
  id: 'liquid.bubbly-current',
  title: 'Flowing liquid with bubbles',
  category: 'liquid',
  use: 'Centre between a pool and its drain, aiming toward the drain to show a stream of liquid being siphoned away.',
  find: {
    en: ['flowing liquid with bubbles', 'bubbly water stream', 'air pockets in a current', 'aerated fluid', 'winding potion flow'],
    zh: ['带气泡的流动液体', '冒泡的水流', '气泡随波漂流', '蜿蜒的水流', '流动的药水'],
  },
  events: ['absorb'],
  timing: 'loop', duration: 3, attack: 0, release: 0.55,
  elemental: true, extent: 2.45, extentMax: 3.1,
  kind: 'liquid', objects: [],
  params: {
    length: { default: 2.3, min: 1.65, max: 2.95, about: 'Half the length of the run of liquid.' },
    depth: { default: 0.51, min: 0.34, max: 0.66, about: 'Half the thickness of the stream between swells.' },
    bend: { default: 0.58, min: 0.14, max: 0.81, about: 'Height of the two opposing bends in the current.' },
    ripple: { default: 0.095, min: 0.025, max: 0.18, about: 'Height of the small waves running down the channel.' },
    count: { default: 10, min: 5, max: 13, about: 'Number of air pockets carried through the stream.' },
    radius: { default: 0.235, min: 0.14, max: 0.3, about: 'Radius of the largest air pockets before they pinch off.' },
    surge: { default: 0.36, min: 0.05, max: 0.85, about: 'How strongly the current accelerates and eases on each pass.' },
    gloss: { default: 0.12, min: 0.055, max: 0.21, about: 'Thickness of the glints stretched along the liquid.' },
  },
  variants: {
    soda: { about: 'A quick golden pour full of fine carbonation.', colors: ['#ed9831','#9b411d','#ffdb64'], speed: 1.5, params: { depth: 0.39, count: 13, radius: 0.14, bend: 0.21 } },
    slime: { about: 'A broad sluggish ooze with a few large trapped bubbles.', colors: ['#72ce38','#156e46','#cbff4c'], speed: 0.55, params: { depth: 0.66, count: 7, radius: 0.24, ripple: 0.04, length: 1.8 } },
    rapids: { about: 'A winding blue torrent with strong surges and flashing wave crests.', colors: ['#238ce7','#2139a5','#49e7e9'], speed: 1.25, params: { ripple: 0.175, bend: 0.8, gloss: 0.2, surge: 0.8, length: 2.8 } },
    darkFroth: {
      about: 'Pale froth breaks up as a dark, choppy current drains away.',
      colors: ['#103548', '#030c1c', '#5a919e'],
      params: { length: 1.7, depth: 0.46, bend: 0.19, ripple: 0.09, count: 13, radius: 0.21, surge: 0.62, gloss: 0.17 },
      parts: { bubbles: { colors: ['#effffb', '#b3dbdf', '#ffffff'], size: 1.9, stretch: [1, 0.63], offset: [0, 0.23] } },
    },
  },
  build(fx) {
    const { length, depth, bend, ripple, count, radius, surge, gloss } = fx.p;
    const k = Math.sqrt(fx.intensity), h = bend + 1.3 * depth + ripple + 0.12;
    const offset = fx.rand.next();
    const current = (u: number) => u + surge * Math.sin(tau * u) / tau;
    const phase = (u: number) => offset + 2 * current(u);
    const size = [length * k, h * k] as const;
    const p = { bend: bend / h, depth: depth / h, ripple: ripple / h, phase, gloss };
    // Two flush upright slices give the flowing stream thickness; bubbles ride just inside its glossy front surface.
    for (const zOff of [-0.14 * depth * k, 0]) {
      fx.shape(bubblyRun, { name: 'current', size, pos: [0, 0, zOff], facing: 'upright', color: 'primary', color2: 'secondary', color3: 'accent', p, glow: 0, close: drain });
    }
    fx.shape(bubblyRun, { name: 'reflections', size, pos: [0, 0, 0.05 * depth * k], facing: 'upright', color: 'accent', color2: 'core', p: { ...p, shine: 1 }, glow: 0.18, close: drain });

    const n = Math.max(3, Math.min(13, Math.round(count * k)));
    for (let i = 0; i < n; i++) {
      const start = (i + fx.rand.range(0, 0.54)) / n;
      const lane = (i % 2 ? 1 : -1) * fx.rand.range(0.19, 0.46);
      const room = Math.min(depth * (0.84 - Math.abs(lane)), 2.2 * length / n);
      const r = Math.min(radius, room) * k * (i % 3 ? fx.rand.range(0.38, 0.74) : fx.rand.range(0.87, 1.08));
      const along = (u: number) => ((start + current(u)) % 1) * 1.86 - 0.93;
      const bz = (i % 2 ? 0.14 : 0.06) * depth * k;
      fx.shape(currentPearl, {
        name: 'bubbles', color: 'primary', color2: 'secondary', color3: 'core', glow: 0,
        pos: u => {
          const x = along(u);
          return [x * 0.94 * length * k, pocket(x, phase(u), bend, depth, ripple, lane) * k, bz];
        },
        size: u => 1.36 * r * Math.min(1, (0.93 - Math.abs(along(u))) * 7), close: dissolve,
      });
    }
    fx.sound('rain', { loop: true, volume: 0.28, pitch: 0.8 });
    fx.sound('pop', { when: 'stop', volume: 0.32 });
  },
  reduced(fx) {
    const { length, depth, bend, ripple, count, radius, gloss } = fx.p;
    const k = Math.sqrt(fx.intensity), h = bend + 1.3 * depth + ripple + 0.12;
    const phase = fx.rand.next();
    const p = { bend: bend / h, depth: depth / h, ripple: ripple / h, phase, gloss };
    const size = [length * k, h * k] as const;
    for (const zOff of [-0.14 * depth * k, 0]) {
      fx.shape(bubblyRun, { name: 'current', size, pos: [0, 0, zOff], facing: 'upright', color: 'primary', color2: 'secondary', color3: 'accent', p, glow: 0, close: drain });
    }
    fx.shape(bubblyRun, { name: 'reflections', size, pos: [0, 0, 0.05 * depth * k], facing: 'upright', color: 'accent', color2: 'core', p: { ...p, shine: 1 }, glow: 0.1, close: drain });
    const n = Math.ceil(count * k * 0.65);
    for (let i = 0; i < n; i++) {
      const x = ((i + 0.5) / n - 0.5) * 1.7;
      const lane = fx.rand.range(-0.44, 0.44), r = radius * k * fx.rand.range(0.5, 1);
      fx.shape(currentPearl, {
        name: 'bubbles', color: 'primary', color2: 'secondary', color3: 'core', glow: 0,
        pos: [x * 0.94 * length * k, pocket(x, phase, bend, depth, ripple, lane) * k, (i % 2 ? 0.14 : 0.06) * depth * k],
        size: u => 1.36 * r * (1 + 0.055 * Math.sin(tau * (u + x))), close: dissolve,
      });
    }
    fx.sound('rain', { loop: true, volume: 0.28, pitch: 0.8 });
    fx.sound('pop', { when: 'stop', volume: 0.32 });
  },
});
