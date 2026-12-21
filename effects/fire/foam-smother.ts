import { defineEffect, keys, materialShape } from '../../core/index.ts';
import { bankedFlame, foamRaft } from '../../shapes/foam-raft.ts';

export default defineEffect({
  id: 'fire.foam-smother', title: 'White foam smothering fire', category: 'fire',
  use: 'Place at the base of a fire when a sweep of extinguisher foam puts it out from left to right.',
  find: {
    en: ['white foam smothering fire', 'fire extinguisher foam', 'foamy fire suppression', 'put out flames', 'firefighting foam blanket'],
    zh: ['白色泡沫灭火', '泡沫灭火器', '泡沫覆盖火焰', '扑灭火苗'],
  },
  kind: 'bubbles', objects: [], events: ['water.splash'], elemental: true,
  timing: 'once', duration: 1.8, extent: 1.95, extentMax: 2.65, center: [0, 0.62],
  params: {
    radius: { default: 1.12, min: 0.76, max: 1.48, about: 'Half the distance travelled by the foam front.' },
    height: { default: 1.08, min: 0.68, max: 1.38, about: 'Height scale of the flames before contact.' },
    sweep: { default: 0.55, min: 0.32, max: 0.82, about: 'Seconds for the foam to cross the burning area.' },
    depth: { default: 0.62, min: 0.4, max: 0.84, about: 'Depth of the foam patches on the ground.' },
    count: { default: 42, min: 18, max: 78, about: 'Number of foam beads thrown up along the advancing edge.' },
    splash: { default: 1.8, min: 1.1, max: 2.6, about: 'Launch speed of foam droplets at contact.' },
    steam: { default: 0.17, min: 0.1, max: 0.26, about: 'Radius of each steam puff rising from a quenched flame.' },
  },
  variants: {
    spot: { about: 'A quick dab puts out a small isolated flame.', params: { radius: 0.78, height: 0.7, sweep: 0.33, count: 24 }, speed: 1.25 },
    deluge: { about: 'A deep sheet of foam scatters high droplets across a broad fire.', params: { depth: 0.84, radius: 1.44, count: 76, splash: 2.55 } },
    smoulder: { about: 'A slow pass leaves thick steam hanging over low flames.', params: { height: 0.75, sweep: 0.81, steam: 0.26, splash: 1.18 }, speed: 0.84 },
  },
  build(fx) {
    const { radius, height, sweep, depth, count, splash, steam } = fx.p as Record<'radius' | 'height' | 'sweep' | 'depth' | 'count' | 'splash' | 'steam', number>;
    const k = Math.sqrt(fx.intensity);
    const span = radius * k;
    const contact = (t: number) => 0.19 + t * sweep;
    for (let i = 0; i < 3; i++) {
      const t = 0.2 + i * 0.3;
      const x = (2 * t - 1) * span;
      const at = contact(t);
      const dur = at + 0.16;
      const peak = height * k * (i === 1 ? 1.12 : 0.82) * fx.rand.range(0.92, 1.06);
      const burn = keys([0, 0.74], [0.13 / dur, 1], [(at - 0.06) / dur, 0.96], [at / dur, 0.78], [1, 0]);
      fx.volume({ name: 'flames', ...materialShape('fire'), fallback: bankedFlame, dur,
        pos: u => [x, peak * 0.82 * burn(u)], size: [u => span * 0.8 * burn(u), u => peak * burn(u)],
        thickness: u => depth * k * burn(u), density: 1.25, turbulence: 0.6, glow: 0.48,
        alpha: u => Math.min(1, burn(u) * 1.5),
        p: { speed: fx.rand.range(1.3, 2), sway: fx.rand.range(0.58, 0.86) } });
      fx.field({ name: 'steam', at, count: 13 * fx.intensity, emit: 0.18, life: [0.38, 0.59], sprite: 'puff',
        from3d: { shape: 'box', at: [x, 0.29 * k, 0], w: 0.36 * span, h: 0.17 * k, d: depth * k },
        dir: Math.PI / 2, spread: 1.06, speed: [1.2 * k, 2.18 * k], gravity: -3.4 * k, drag: 1.4,
        flow: { strength: 0.34, z: 0.22, scale: 0.56 }, size: [steam * k * 0.82, steam * k * 1.45],
        sizeOver: keys([0, 0.18], [0.41, 1.14], [0.76, 0.85], [1, 0]), alphaOver: u => 0.82 * (1 - u * u),
        color: ['accent', 'core', 'core'], glow: 0 });
    }

    // The leading edge advances in order; the thinner outer patches drain first.
    for (let i = 0; i < 5; i++) {
      const t = i / 4;
      const at = contact(t) - 0.07;
      const x = (2 * t - 1) * span;
      const y = depth * k * (i % 2 ? 0.16 : -0.1);
      const dur = 1.68 - Math.abs(t - 0.5) * 0.46 - at;
      const w = span * fx.rand.range(0.55, 0.63);
      const h = depth * k * fx.rand.range(0.85, 1.04);
      const swell = keys([0, 0], [0.17 / dur, 1.08], [0.32 / dur, 1], [0.67, 0.92], [1, 0]);
      fx.shape(foamRaft, { name: 'blanket', at, dur, space: 'ground', pos: [x, y],
        size: [u => w * swell(u), u => h * swell(u)], color: fx.recoloured('blanket', true) ? 'primary' : 'core',
        color2: 'secondary', color3: 'accent', p: { swell: u => 1.04 - 0.19 * u } });
      fx.field({ name: 'spray', at, emit: 0.14, count: count * fx.intensity / 5, life: [0.23, 0.44], sprite: 'mote',
        from3d: { shape: 'sphere', at: [x, 0.12 * k, 0], r: 0.14 * k },
        dir: 1.29, spread: 1.76, tilt: fx.rand.range(-0.46, 0.46), speed: [splash * k * 0.65, splash * k],
        gravity: 6.5 * k, drag: 0.65, size: [0.045 * k, 0.095 * k], sizeOver: u => 1 - u ** 3,
        color: ['core', 'core', 'accent'], glow: 0.07 });
    }
    fx.sound('whoosh', { at: 0.12, volume: 0.54, pitch: 1.24 });
    fx.sound('pop', { at: contact(0.8), volume: 0.26, pitch: 0.85 });
  },
});
