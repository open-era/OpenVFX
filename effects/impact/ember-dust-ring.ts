import { defineEffect, ease, keys, TAU } from '../../core/index.ts';
import { ashCrest } from '../../shapes/ash-crest.ts';

export default defineEffect({
  id: 'impact.ember-dust-ring',
  title: 'Dust ring scattering embers',
  category: 'impact',
  use: 'Place at a heavy landing in hot ash to push out a grey dust ring and scatter glowing coals from its rim.',
  find: {
    en: ['grey dust ring scatters embers', 'gray dust ring with sparks', 'cinders thrown from an ash shockwave', 'hot ash landing', 'dusty ground slam with embers'],
    zh: ['灰尘环溅出火星', '灰色尘环散落余烬', '落地扬起火山灰', '震地火星四溅'],
  },
  events: ['hit.heavy'], timing: 'once', duration: 1.12,
  extent: 2.65, extentMax: 3.65, kind: 'rings', objects: [], elemental: true,
  params: {
    radius: { default: 1.48, min: 1, max: 1.95, about: 'Settled radius of the powder front in units.' },
    width: { default: 0.17, min: 0.1, max: 0.22, about: 'Thickness of the rolling dust relative to its drawing area.' },
    expansion: { default: 0.36, min: 0.24, max: 0.52, about: 'Seconds for the front to reach its full radius.' },
    clumps: { default: 32, min: 16, max: 52, about: 'Number of loose tufts peeling away from the front.' },
    count: { default: 40, min: 18, max: 70, about: 'Number of hot chips kicked out of the dust.' },
    speed: { default: 6.4, min: 3.6, max: 8.8, about: 'Top launch speed of the sparks in units per second.' },
    chipSize: { default: 0.069, min: 0.045, max: 0.102, about: 'Half-width of the larger glowing coals in units.' },
  },
  variants: {
    stomp: { about: 'A tight, quick stamp that dislodges a handful of large coals.', params: { radius: 1, count: 20, speed: 4, chipSize: 0.098, expansion: 0.24 }, speed: 1.2 },
    furnace: { about: 'A broad wave of soot flings a dense shower of fast red sparks.', params: { count: 67, speed: 8.4, radius: 1.82, width: 0.2 }, parts: { sparks: { colors: ['#ff8825', '#ce3216', '#ffdc66'] }, embers: { colors: '#ff541e' } } },
    moonDust: { about: 'Slow pale dust rolls across the ground with a few suspended blue flecks.', colors: ['#96bbd9', '#496788', '#87faff'], gravity: 0, speed: 0.78, params: { expansion: 0.51, clumps: 48, count: 23, width: 0.13, speed: 3.8 } },
  },
  build(fx) {
    const { radius, width, expansion, clumps, count, speed, chipSize } = fx.p as Record<
      'radius' | 'width' | 'expansion' | 'clumps' | 'count' | 'speed' | 'chipSize', number>;
    const k = Math.sqrt(fx.intensity);
    const flat = fx.look.solid > 0;
    const calm = fx.reduced;
    const R = radius * k;
    const phase = fx.rand.angle();
    const front = (t: number) => 1 - (calm ? 0.35 : 0.76) * (1 - Math.min(1, t / expansion)) ** 3;
    const life = expansion + 0.42;
    const throwSpeed = k * speed * (calm ? 0.25 : 1);
    const chip = chipSize * k * (flat ? 0.97 : 1.72);

    fx.shape(ashCrest, {
      name: 'dust', space: 'ground', dur: life, size: R / 0.71, rot: phase,
      color: 'accent', color2: 'primary', color3: 'secondary', material: 'smoke', glow: 0,
      alpha: flat ? 1 : keys([0, 0.55], [0.13, 1], [0.38, 0.9], [0.96, 0]),
      p: {
        radius: u => front(u * life) * 0.71,
        width: u => width * (0.55 + 0.45 * ease.out(Math.min(1, u * 4))),
        breakup: keys([0, 0], [0.32, 0.02], [0.61, 0.54], [0.93, 1.9]),
        grey: fx.recoloured('dust') ? 0 : 0.94,
      },
    });

    // Loose powder leaves the last moving edge, then thins into separate drifting clumps.
    const peel = expansion * 0.48;
    fx.sprites({
      name: 'powder', space: 'ground', sprite: 'puff', at: peel, emit: 0.075,
      from: { shape: 'ring', r: R * front(peel) }, count: clumps * fx.intensity,
      speed: [0.38 * R, 1.35 * R], drag: 4.4, gravity: -0.35, life: [0.34, 0.71],
      size: [0.46 * width * R, 1.12 * width * R], aspect: [0.85, 1.4], spin: [-2.6, 2.6],
      sizeOver: keys([0, 0.26], [0.28, 1], [0.64, 0.76], [1, 0]),
      alphaOver: keys([0, 0.4], [0.2, 0.82], [1, 0]), glow: 0,
      material: 'smoke', color: ['secondary', 'primary', 'accent'],
    });

    // Several short fans break through the moving crest rather than radiating from the centre.
    for (let i = 0; i < 6; i++) {
      const a = phase + (i + fx.rand.range(-0.21, 0.21)) * TAU / 6;
      const at = expansion * fx.rand.range(0.24, 0.49);
      fx.sprites({
        name: 'sparks', space: 'ground', sprite: 'spark', at, emit: 0.045,
        from: { shape: 'arc', r: R * front(at), a0: a - 0.46, a1: a + 0.46 },
        count: count * fx.intensity / 6, spread: 0.48, speed: [0.46 * throwSpeed, throwSpeed],
        life: [0.32, 0.57], drag: 3.35, gravity: 1.7, rot: 'velocity', velocityStretch: { amount: 0.5, max: 3.1 },
        size: [0.52 * chip, chip], sizeOver: keys([0, 0.65], [0.14, 1], [0.55, 0.72], [1, 0]),
        color: fx.recoloured('sparks') ? ['core', 'accent', 'primary', 'secondary'] : ['core', 'gold', 'bad', 'bad'], glow: 0.88,
      });
    }
    fx.sprites({
      name: 'embers', space: 'ground', sprite: 'mote', at: peel, emit: 0.12,
      from: { shape: 'ring', r: R * front(peel) }, count: count * 0.57 * fx.intensity,
      speed: [0.15 * throwSpeed, 0.47 * throwSpeed], drag: 3.4, gravity: -1.4,
      life: [0.35, 0.7], size: [0.6 * chip, chip * 1.25], spin: [-6, 6], aspect: [1, 1.6],
      sizeOver: keys([0, 0.45], [0.16, 1], [0.45, 0.8], [1, 0]),
      color: fx.recoloured('embers') ? ['accent', 'primary', 'secondary'] : ['gold', 'gold', 'bad'], glow: 0.82,
    });
    fx.feel({ shake: 0.13 });
    fx.sound('hit', { volume: 0.64, pitch: 0.73 });
  },
});
