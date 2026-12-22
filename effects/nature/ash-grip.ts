import { clamp01, defineEffect, ease, keys, TAU } from '../../core/index.ts';
import type { Vec2 } from '../../core/index.ts';
import { ashBank } from '../../shapes/ash-bank.ts';

export default defineEffect({
  id: 'nature.ash-grip',
  title: 'White roots gripping black ash',
  category: 'nature',
  use: 'Place at a patch of scorched soil when roots fan out, dig in and bind a target.',
  find: {
    en: ['white roots gripping black ash', 'pale tree roots', 'roots clutching burnt soil', 'root snare', 'rootlets growing through cinders'],
    zh: ['白色树根抓紧黑灰', '树根缠绕', '扎根灰烬', '白根伸入焦土', '根须束缚'],
  },
  events: ['hit.heavy'],
  timing: 'once', duration: 1.8, extent: 1.95, extentMax: 2.48,
  kind: 'growth', objects: ['ash'],
  params: {
    roots: { default: 6, min: 4, max: 8, about: 'Number of large roots spreading from the crown.' },
    radius: { default: 1.65, min: 1.2, max: 2.12, about: 'Half span of the ash bed and its roots.' },
    thickness: { default: 0.17, min: 0.11, max: 0.24, about: 'Width of the roots where they divide.' },
    curl: { default: 0.22, min: 0.07, max: 0.38, about: 'How far the root tips hook back into the soil.' },
    grow: { default: 0.72, min: 0.45, max: 0.97, about: 'Seconds for each root to dig down to its full length.' },
    depth: { default: 0.64, min: 0.46, max: 0.8, about: 'Depth of the ash bed and its buried roots relative to the span.' },
    flakes: { default: 34, min: 12, max: 65, about: 'Loose cinders thrown up as the roots tighten.' },
  },
  variants: {
    boneClaw: { about: 'Four heavy knuckles close quickly around a small patch of ash.', params: { roots: 4, thickness: 0.24, curl: 0.36, grow: 0.46, radius: 1.32 } },
    frost: { about: 'A wide web of ice blue threads crawls across frozen ground.', colors: ['#bafaff', '#243458', '#6bcbef', '#f2ffff'], params: { roots: 8, thickness: 0.12, radius: 2, grow: 0.96 } },
    ember: { about: 'Bright copper roots rake up a shower of hot coals.', colors: ['#ffac41', '#451a22', '#ef5726', '#ffefb9'], params: { flakes: 65, curl: 0.12, depth: 0.51 }, speed: 1.25 },
    mire: { about: 'Dark roots twist deep and sink slowly into soft wet mud.', colors: ['#8a6038', '#33241a', '#6f8f45', '#e3c893'], params: { roots: 5, radius: 1.42, thickness: 0.22, curl: 0.38, grow: 0.92, depth: 0.8, flakes: 12 }, speed: 0.82 },
    longShadow: {
      about: 'Dark branching root shadows stretch slowly and long across wet mud at dusk.',
      colors: ['#120e0b', '#33271c', '#1f1812', '#2c2118'], glow: 0.4, speed: 0.78,
      params: { roots: 7, radius: 1.7, thickness: 0.12, curl: 0.08, grow: 0.96, depth: 0.5, flakes: 12 },
      parts: { ash: { colors: ['#30231a', '#77593a', '#9c7d56'] } },
    },
  },
  build(fx) {
    const { roots, radius, thickness, curl, grow, depth, flakes } = fx.p as Record<'roots' | 'radius' | 'thickness' | 'curl' | 'grow' | 'depth' | 'flakes', number>;
    const n = Math.round(roots);
    const r = radius * Math.sqrt(fx.intensity);
    const h = r * depth;
    const w = thickness * Math.sqrt(fx.intensity);
    const close = (u: number) => 1 - ease.smooth(clamp01((u - 0.69) / 0.28));
    const grip = (u: number) => ease.smooth(clamp01((1.8 * u - grow * 0.79) / 0.32));
    const bank = (u: number) => ease.outCubic(clamp01(u / 0.21)) * close(u);
    fx.shape(ashBank, {
      name: 'ash', size: [u => 1.13 * r * bank(u), u => h * bank(u)], pos: u => [0, -0.14 * h * bank(u)],
      color: 'secondary', color2: 'primary', color3: 'accent', glow: 0,
      p: { grit: fx.rand.range(0.85, 1.25), crush: grip, tint: fx.recoloured('ash') ? 1 : 0 },
    });

    const crown = fx.rand.range(-0.1, 0.1);
    const visible = keys([0, 1], [0.88, 1], [0.94, 0]);
    const width = keys([0, 0], [0.09, 1], [0.48, 1], [0.59, 1.14], [0.71, 1], [0.94, 0]);
    // Work from the flanks towards the front, so the central taproot laps the others.
    for (let i = 0; i < n; i++) {
      const side = i % 2 ? 1 : -1;
      const span = (1 - 2 * Math.floor(i / 2) / (n - 1)) * fx.rand.range(0.86, 1);
      const phase = fx.rand.next() * TAU;
      const foot = fx.rand.range(0.69, 0.89) - 0.38 * span * span;
      const lag = 0.06 + fx.rand.range(0, 0.11);
      const advance = (u: number) => ease.out(clamp01((1.8 * u - lag) / grow));
      const point = (s: number, u: number): Vec2 => {
        const flex = grip(u);
        const hook = ease.smooth(clamp01((s - 0.64) / 0.36));
        const knot = Math.sin(s * 15 + phase) * Math.sin(Math.PI * s);
        const reach = span * 0.91 * ease.smooth(s);
        const bite = Math.min(curl, span * 0.64 + 0.03) * hook * (0.32 + 0.68 * flex);
        const x = crown * (1 - s) + side * (reach - bite) + knot * 0.052;
        const y = 1.12 - (1.12 + foot) * s - 0.19 * Math.sin(5.4 * s) + 0.055 * knot - flex * 0.1 * s;
        return [r * x * close(u), h * y * close(u)];
      };
      const taper = (s: number) => (1.07 - s) ** 0.75 * (1 + 0.14 * Math.sin(21 * s + phase));
      const band = { name: 'roots', path: point, head: advance, segments: 19, taper, glow: 0, alpha: visible };
      fx.ribbon({ ...band, width: u => w * 1.22 * width(u), color: 'secondary' });
      const pale = fx.look.backdrop === 'light' && !fx.recoloured('roots');
      fx.ribbon({ ...band, width: u => w * width(u),
        color: fx.recoloured('roots') ? ['primary', 'core', 'primary'] : pale ? ['core', 'light', 'light'] : 'core',
      });

      // The small forks grow only once the parent has reached their junction.
      for (let j = 0; j < 2; j++) {
        const fork = 0.37 + j * 0.29 + fx.rand.range(-0.04, 0.06);
        const turn = (j ? -side : side) * fx.rand.range(0.14, 0.25);
        const length = fx.rand.range(0.26, 0.48);
        fx.ribbon({
          name: 'rootlets', segments: 8, glow: 0, alpha: visible,
          head: u => clamp01((advance(u) - fork) / (1 - fork)),
          path: (s, u) => {
            const [x, y] = point(fork, u);
            const arc = s + 0.18 * Math.sin(5 * s) - curl * grip(u) * s ** 3;
            return [x + r * close(u) * turn * arc, y - h * close(u) * (length * s + 0.04 * Math.sin(s * 8))];
          },
          width: u => w * 0.48 * width(u), taper: s => (1 - s) ** 0.8,
          color: fx.recoloured('rootlets') ? ['accent', 'accent', 'primary'] : ['core', 'core', 'accent'],
        });
      }
    }
    fx.sprites({
      name: 'cinders', sprite: 'shard', at: grow * 0.68, emit: 0.24, count: flakes * fx.intensity,
      from: { shape: 'line', from: [-0.72 * r, -0.34 * h], to: [0.72 * r, -0.34 * h] },
      life: [0.33, 0.67], size: [0.028, 0.075], aspect: [1, 1.7], sizeOver: keys([0, 0.4], [0.13, 1], [0.91, 0]),
      dir: Math.PI / 2, spread: 1.24, speed: [0.8, 2.9], drag: 2, gravity: 6, spin: [-7, 7],
      color: ['accent', 'secondary', 'secondary'], glow: 0,
    });
    fx.sound('rise', { volume: 0.33, pitch: 0.72 });
    fx.sound('hit', { at: grow * 0.79, volume: 0.38, pitch: 0.62 });
  },
});
