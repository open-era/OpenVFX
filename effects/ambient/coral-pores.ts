import { defineEffect, keys } from '../../core/index.ts';
import { coralPores } from '../../shapes/coral-pores.ts';
import { coralSpill } from '../../shapes/ambient-coral-pores-depth.ts';

export default defineEffect({
  id: 'ambient.coral-pores',
  title: 'Coral pores glowing orange',
  category: 'ambient',
  use: 'Centre on a reef outcrop to let a slow wave of orange light pass between individual coral pores.',
  find: {
    en: ['coral pores glowing orange', 'bioluminescent coral polyps', 'pulsing amber reef lights', 'glowing corallite mouths'],
    zh: ['珊瑚孔发出橙光', '珊瑚虫荧光', '海底珊瑚礁脉动发光', '橙色发光珊瑚'],
  },
  events: ['ambient.fireflies'],
  timing: 'loop', duration: 4, attack: 0.3, release: 0.65,
  extent: 1.9, extentMax: 3.0, center: [0, 1.07], kind: 'lamprow', objects: ['reef', 'cups'], elemental: true,
  params: {
    radius: { default: 1.9, min: 1.25, max: 2.6, about: 'Half span of the colony including its halo.' },
    count: { default: 5, min: 4, max: 8, about: 'Number of coral cups across the widest row.' },
    height: { default: 0.7, min: 0.5, max: 0.92, about: 'Height of the mound relative to its width.' },
    mouth: { default: 0.22, min: 0.15, max: 0.29, about: 'Radius of each opening in units of cup spacing.' },
    ridges: { default: 12, min: 6, max: 18, about: 'Number of calcified ribs around each opening.' },
    beats: { default: 2, min: 1, max: 4, about: 'Light waves crossing the colony in four seconds.' },
    spread: { default: 0.95, min: 0.35, max: 1.7, about: 'Phase difference in cycles between opposite ends of the reef.' },
    bloom: { default: 0.85, min: 0.35, max: 1.3, about: 'How far the orange spill reaches up the ribs.' },
  },
  variants: {
    sunCups: { about: 'A few large, wide-open cups glow slowly on a low shelf.', params: { count: 4, height: 0.54, mouth: 0.29, beats: 1, ridges: 8 } },
    deepSea: { about: 'A tall blue colony carries a quick tide of turquoise pinlights.', colors: ['#19e1ca', '#143466', '#559cff', '#ddfff4'], params: { count: 8, height: 0.9, beats: 3, mouth: 0.17 } },
    orange: { about: 'Saturated tangerine pores shine through a wine-red reef in near unison.', colors: ['#ff770e', '#60163d', '#ff4532', '#fff29c'], params: { spread: 0.35, bloom: 1.2, ridges: 16 } },
  },
  build(fx) {
    const { radius, count, height, mouth, ridges, beats, spread, bloom } = fx.p as Record<
      'radius' | 'count' | 'height' | 'mouth' | 'ridges' | 'beats' | 'spread' | 'bloom', number>;
    const size = radius * Math.sqrt(fx.intensity);
    const close = { size: keys([0, 1], [0.22, 0.93], [0.76, 0]) };
    const seed = fx.rand.range(0, 17);
    const turns = fx.reduced ? 1 : Math.max(1, Math.round(beats));
    const p = {
      seed, count, height, mouth, ridges: Math.round(ridges), spread, bloom,
      clock: (u: number) => u * turns,
      depth: fx.reduced ? 0.18 : 1,
    };
    const styled = fx.recoloured('pores') || fx.look.element !== null;
    // 3D-first: the colony is a mound standing upright on the seafloor through its origin. Its lowest ridge rests
    // on the ground (a hair into it), and the declared centre rises with it so the 2D projection stays put.
    const base = 0.804 - 0.045 * Math.sin(seed) - 0.021 * Math.cos(seed);
    const stand = base * height * size;
    const root = stand * 0.985;

    // 1. The pool of pore light spilled across the seafloor around the colony's foot, in ground space, crossed by
    //    the same travelling wave of brightness as the pores above it.
    fx.shape(coralSpill, {
      name: 'pores', space: 'ground', close, size: [size * 0.90, size * 0.42],
      color: styled ? 'primary' : 'gold', color2: styled ? 'accent' : 'bad', color3: 'core', glow: 0.3,
      p: { seed, count, ridges: Math.round(ridges), spread, bloom, clock: p.clock, depth: p.depth },
    });

    // 2. A continuous stone backing supports four terraces of fluted cups.
    const facing = [0, 0.32, 1] as const;
    fx.shape(coralPores, { name: 'reef', size, close, facing, pos: [0, root, 0], color: 'secondary', color2: 'primary', color3: 'accent', p });
    for (let band = 0; band < 4; band++) {
      const front = size * (0.02 + 0.072 * band);
      fx.shape(coralPores, {
        name: 'cups', size, close, facing, pos: [0, root, front],
        color: 'primary', color2: 'secondary', color3: 'accent', p: { ...p, band, layer: 1 },
      });
      fx.shape(coralPores, {
        name: 'pores', size, close, facing, pos: [0, root, front],
        color: styled ? 'primary' : 'gold', color2: styled ? 'accent' : 'bad', color3: 'core',
        glow: 0.22, p: { ...p, band, layer: 2 },
      });
    }

    // 3. A light at the colony sends the pore glow onto the surrounding scene, breathing with the wave that
    //    crosses the colony.
    fx.light({
      name: 'pores', color: styled ? 'primary' : 'gold', pos: [0, root], radius: 2.1 * size,
      intensity: (u: number) => (0.48 + 0.34 * (0.5 + 0.5 * Math.cos(Math.PI * 2 * turns * u - 0.9))) * (fx.reduced ? 0.85 : 1),
    });

    // 4. Tiny glowing spores lift off the pore face and drift in 3D: born across a box spanning the colony's face
    //    and depth, buoyant above the floor mark and carried by scene wind and gravity.
    const moteColor = styled ? ['core', 'primary', 'accent'] as const : ['core', 'gold', 'bad'] as const;
    fx.field({
      name: 'pores', sprite: 'mote',
      rate: Math.max(1, (5 + count * 1.2) * fx.intensity), life: [0.9, 1.2],
      from3d: { shape: 'box', at: [0, root, 0], w: 0.9 * size, h: 1.1 * height * size, d: 0.5 * size },
      dir: Math.PI / 2, spread: 0.95, tilt: 0.18, speed: [0.06 * size, 0.2 * size],
      gravity: -0.12 * size, drag: 1.6, dragZ: 1.4, flow: { strength: 0.09 * size, scale: 0.5, scroll: 0.9, z: 0.1 * size },
      size: [0.017 * size, 0.036 * size],
      sizeOver: keys([0, 0.35], [0.18, 1], [0.66, 0.82], [1, 0]),
      alphaOver: keys([0, 0], [0.16, 1], [0.62, 0.78], [1, 0]),
      color: moteColor, glow: 0.85,
    });
    fx.sound('portal', { loop: true, pitch: 0.62, volume: 0.08 });
  },
});
