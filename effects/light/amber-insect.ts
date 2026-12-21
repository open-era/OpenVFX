import { defineEffect, keys, TAU } from '../../core/index.ts';
import { fossilResin, resinWasp, trappedGlint } from '../../shapes/amber-insect.ts';

type Controls = 'radius' | 'breadth' | 'rim' | 'insect' | 'tilt' | 'wings' | 'rate' | 'sparkSize' | 'speed';

export default defineEffect({
  id: 'light.amber-insect', title: 'Trapped insect sparks inside amber', category: 'light',
  use: 'Place at the centre of a fossil relic while sparks light up a winged insect sealed in translucent resin.',
  find: {
    en: ['trapped insect sparks inside amber', 'wasp suspended in glowing resin', 'fossil bug in sparkling tree sap', 'sparks around a preserved insect'],
    zh: ['琥珀中被困的昆虫闪出火花', '树脂里封住的黄蜂', '发光的虫珀', '昆虫化石周围的闪光'],
  },
  events: ['charge.gather'], timing: 'loop', duration: 2, release: 0.55,
  extent: 1.8, extentMax: 2.4, kind: 'glow', objects: ['resin', 'insect'],
  params: {
    radius: { default: 1.8, min: 1.2, max: 2.4, about: 'Half-size of the amber casting in units.' },
    breadth: { default: 0.9, min: 0.78, max: 1, about: 'Width of the nugget relative to its height.' },
    rim: { default: 0.15, min: 0.08, max: 0.25, about: 'Thickness of the refracting outer edge.' },
    insect: { default: 0.58, min: 0.41, max: 0.66, about: 'Size of the wasp relative to the stone.' },
    tilt: { default: -0.44, min: -1.2, max: 1.2, about: 'Angle of the trapped insect in radians.' },
    wings: { default: 1, min: 0.7, max: 1.08, about: 'How far the wings spread from the thorax.' },
    rate: { default: 46, min: 20, max: 86, about: 'Sparks per second between the insect and the resin surface.' },
    sparkSize: { default: 0.064, min: 0.034, max: 0.085, about: 'Width of the brightest sparks relative to the amber radius.' },
    speed: { default: 0.48, min: 0.14, max: 0.82, about: 'Spark launch speed in amber radii per second.' },
  },
  variants: {
    honey: { about: 'A broad honey droplet with a large upright insect and slow pinpricks of light.',
      params: { tilt: 0.08, insect: 0.66, breadth: 1, rim: 0.21, speed: 0.18, rate: 24 }, speed: 0.76 },
    glacier: { about: 'A pale frozen specimen with narrow wings and a rush of blue ice sparks.',
      colors: ['#95edff', '#21487d', '#e2ffff'], params: { tilt: 0.83, wings: 0.72, rate: 74, speed: 0.74, rim: 0.09 } },
    ancientSap: { about: 'Deep red resin flecked with large gold sparks around a tiny fossil.',
      colors: ['#e56426', '#6c1b25', '#ffd24a'], params: { insect: 0.42, breadth: 0.8, rim: 0.24, sparkSize: 0.065, rate: 32 } },
  },
  build(fx) {
    const { radius, breadth, rim, insect, tilt, wings, rate, sparkSize, speed } = fx.p as Record<Controls, number>;
    const angle = tilt + 0.19 * (fx.rand.next() - 0.5);
    const phase = fx.rand.next();
    const lean = (fx.rand.next() - 0.5) * 0.15;
    const cast = fx.recoloured('resin');
    const bug = fx.recoloured('insect');
    const close = { size: keys([0, 1], [0.17, 0.97], [0.53, 0.34], [0.77, 0]) };
    const flicker = (u: number) => Math.cos(TAU * (phase + u)) * (fx.reduced ? 0.12 : 1);
    fx.shape(fossilResin, {
      name: 'resin', size: radius, close, color: cast ? 'primary' : 'gold', color2: 'secondary', color3: 'accent', glow: 0,
      p: { breadth, rim, lean, sweep: u => flicker(u) * 1.12, natural: cast ? 0 : 1 },
    });
    fx.field({
      name: 'flecks', sprite: 'mote', from3d: { shape: 'sphere', r: 0.55 * radius, at: [0, 0, -0.14 * radius] },
      rate: rate * 0.68 * fx.intensity, life: [0.54, 1], speed: radius * speed * 0.12, drag: 3,
      size: [radius * sparkSize * 0.26, radius * sparkSize * 0.72], sizeOver: keys([0, 0], [0.32, 1], [1, 0]),
      color: ['accent', 'core', 'gold'], glow: 0.65, close: { size: keys([0, 1], [0.23, 0]) },
    });
    fx.shape(resinWasp, {
      name: 'insect', size: radius * insect, rot: angle, close, glow: 0,
      color: bug ? 'primary' : 'gold', color2: 'secondary', color3: 'accent',
      p: { wings, natural: bug ? 0 : 1, glint: u => 0.5 + 0.5 * flicker(u) },
    });
    // Short sprays occupy separate pockets around the fossil, alternating near and far in the resin.
    for (let i = 0; i < 6; i++) {
      const bearing = TAU * (phase + (i + fx.rand.next() * 0.35) / 6);
      const distance = (0.38 + 0.16 * fx.rand.next()) * radius;
      const x = Math.cos(bearing) * distance * breadth;
      const y = Math.sin(bearing) * distance;
      const z = (i % 2 === 0 ? 0.19 : -0.17) * radius;
      const travel = speed * radius * (fx.reduced ? 0.18 : 1);
      const peak = fx.rand.next();
      if (i % 2 === 0) {
        fx.shape(trappedGlint, {
          name: 'glints', size: radius, close, color: 'core', color2: 'accent', glow: 0.32,
          p: { x: x / radius, y: y / radius, reach: u => sparkSize * (0.48 + (fx.reduced ? 0.6 : 1.8) *
            (0.5 + 0.5 * Math.cos(TAU * (u * 2 + peak))) ** 4) },
        });
      }
      fx.field({
        name: 'sparks', sprite: i % 2 ? 'flare' : 'spark', rate: rate * fx.intensity / 6, life: [0.24, 0.5],
        from3d: { shape: 'sphere', at: [x, y, z], r: 0.105 * radius },
        speed: [travel * 0.4, travel], drag: 5.5, dragZ: 4,
        size: [radius * sparkSize * 0.5, radius * sparkSize * (fx.look.solid > 0 ? 0.78 : 1)],
        aspect: i % 2 ? [1, 1.28] : [1.35, 2.2],
        sizeOver: keys([0, 0], [0.2, 1], [0.46, 0.73], [1, 0]),
        color: ['core', 'core', 'gold', 'primary'], glow: 0.88, close: { size: keys([0, 1], [0.22, 0]) },
      });
    }
    fx.sound('shield', { volume: 0.2, pitch: 1.38 });
  },
});
