import { defineEffect, ease, keys, TAU } from '../../core/index.ts';
import { millstones } from '../../shapes/millstones.ts';

export default defineEffect({
  id: 'earth.millstone-dust',
  title: 'Millstone dust',
  category: 'earth',
  use: 'Place at the grinding seam of a working grain mill for little jets of flour from between the turning stones.',
  find: {
    en: ['dust puffing between rotating millstones', 'gristmill flour puffs', 'grinding grain', 'powder escaping a stone mill', 'quern dust'],
    zh: ['旋转的石磨缝里喷出粉尘', '磨面扬尘', '石磨磨粉', '面粉扑出'],
  },
  events: ['ambient.dust'],
  timing: 'loop', duration: 3, release: 0.52,
  extent: 2.35, extentMax: 3.25,
  kind: 'vapour', objects: ['stones'],
  params: {
    radius: { default: 1.22, min: 0.82, max: 1.6, about: 'Outer radius of the stones and their line of contact.' },
    thickness: { default: 0.29, min: 0.2, max: 0.41, about: 'Depth of each stone relative to its face.' },
    gap: { default: 0.04, min: 0.021, max: 0.077, about: 'Half-width of the shadow between the two rims.' },
    flutes: { default: 9, min: 5, max: 15, about: 'Number of curved furrows dressed into the runner.' },
    count: { default: 12, min: 5, max: 20, about: 'Grains carried in each puff of flour.' },
    speed: { default: 3.2, min: 1.8, max: 4.5, about: 'Speed at which the flour squeezes out of the seam.' },
    spread: { default: 0.84, min: 0.4, max: 1.4, about: 'Opening angle of the jets of powder in radians.' },
    puffSize: { default: 0.24, min: 0.15, max: 0.35, about: 'Size of the soft lobes of flour as they unfold.' },
  },
  variants: {
    handQuern: { about: 'A small hand mill that turns slowly and lets out short breaths of meal.', speed: 0.72,
      params: { radius: 0.86, flutes: 6, speed: 1.95, puffSize: 0.17, count: 7 } },
    wholeGrain: { about: 'Thick brown stones scatter coarse bran in a wide fan.', colors: ['#ad8057', '#523830', '#eec17c', '#ffe8b6'],
      params: { thickness: 0.39, spread: 1.35, count: 19, puffSize: 0.17 } },
    whiteFlour: { about: 'Pale plumes billow from a fast, finely grooved flour mill.', colors: ['#ad9680', '#544a49', '#e8d7b3', '#fff8e6'],
      speed: 1.2, params: { flutes: 14, puffSize: 0.34, speed: 4.2, gap: 0.055 } },
  },
  build(fx) {
    const { radius, thickness, gap, flutes, count, speed, spread, puffSize } = fx.p as
      Record<'radius' | 'thickness' | 'gap' | 'flutes' | 'count' | 'speed' | 'spread' | 'puffSize', number>;
    const phase = TAU * fx.rand.next();
    const quad = radius / 0.91;
    const calm = fx.reduced;
    const close = { size: keys([0, 1], [0.34, 0], [1, 0]) };
    const k = Math.sqrt(fx.intensity);
    const zScale = (radius / 1.22) * k;
    const stoneSlices = 6;
    const stoneDepth = 0.22;
    // Extrude the dressed millstone pair into tight upright slices (glow 0 keeps 2D identical).
    for (let s = stoneSlices - 1; s >= 0; s--) {
      const z = -stoneDepth * (s / (stoneSlices - 1));
      fx.shape(millstones, {
        name: 'stones', size: quad, facing: 'upright', pos: [0, 0, z * zScale],
        color: 'primary', color2: 'secondary', color3: 'accent', glow: 0,
        p: { angle: u => phase + (calm ? 0 : TAU * u), thickness, gap, flutes: Math.round(flutes) },
        close: { size: u => 1 - ease.smooth(Math.min(1, u * 1.25)) },
      });
    }

    // Broadside jets alternate with foreshortened ones along the near arc.
    const vents = [0.91, -0.64, -0.96, 0.45, -0.88, 0.82, -0.93];
    for (let i = 0; i < vents.length; i++) {
      const x = vents[i]! + (fx.rand.next() - 0.5) * 0.065;
      const depth = Math.sqrt(1 - x * x);
      const at = i * 0.42 + 0.045 * fx.rand.next();
      const from = { shape: 'point' as const, at: [radius * x, quad * (0.13 - 0.245 * depth)] as const };
      const dir = Math.atan2(-0.29 * depth, x);
      const jet = speed * (calm ? 0.39 : 1) * (0.75 + 0.25 * Math.abs(x));
      const size = puffSize * (0.85 + 0.3 * fx.rand.next()) * (fx.look.solid > 0 ? 1.06 : 1.64);
      const ventZ = (p: { readonly r: readonly [number, number, number, number]; readonly u: number }) =>
        (depth * 0.34 + (p.r[3] - 0.5) * 0.28 * (0.35 + 0.65 * p.u)) * zScale;
      fx.sprites({
        name: 'meal', at: at + 0.055, from, dir, spread: spread * 0.72, sprite: 'puff',
        count: (2 + count * 0.32) * fx.intensity, emit: 0.22, life: [0.25, 0.46],
        speed: [0.22 * jet, 0.62 * jet], drag: 3.3, gravity: 0.85, size: [0.25 * size, 0.57 * size],
        sizeOver: keys([0, 0.2], [0.35, 1], [0.75, 0.86], [1, 0]),
        depthOffset: ventZ,
        color: ['core', 'core', 'accent'], glow: 0, close,
      });
      fx.sprites({
        name: 'flour', at, from, dir, spread, sprite: 'puff', count: (3 + count * 0.33) * fx.intensity,
        emit: 0.105, life: [0.49, 0.74], speed: [0.56 * jet, jet], drag: 2.9, gravity: -1.6,
        size: [size * 0.54, size], sizeOver: keys([0, 0.1], [0.23, 0.76], [0.57, 1.12], [1, 0.6]),
        rot: [0, TAU], spin: [-1.7, 1.7], color: ['core', 'core', 'accent', 'primary'], alpha: 0.94,
        depthOffset: ventZ,
        alphaOver: u => 1 - u * u, glow: 0, close,
      });
      fx.sprites({
        name: 'grist', at: at + 0.035, from, dir, spread: spread * 1.23, sprite: 'mote', count: count * fx.intensity,
        emit: 0.14, life: [0.34, 0.66], speed: [0.55 * jet, 1.25 * jet], drag: 2.55, gravity: 4.3,
        size: [0.029, 0.069], sizeOver: keys([0, 0.4], [0.12, 1], [0.65, 0.83], [1, 0]),
        depthOffset: ventZ,
        color: ['core', 'accent', 'secondary'], glow: 0.08, close,
      });
    }
    fx.sound('hit', { volume: 0.15, pitch: 0.62 });
  },
});
