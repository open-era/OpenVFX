import { defineEffect, fall, keys } from '../../core/index.ts';
import { powderSocket } from '../../shapes/gem-socket-powder.ts';

export default defineEffect({
  id: 'pickup.gem-socket-powder',
  title: 'Powder filling a gem socket',
  category: 'pickup',
  use: 'Play at the centre of an empty gem socket as crushed jewels pour in and charge it.',
  find: {
    en: ['blue powder filling gem socket', 'gem dust pouring into a setting', 'crushed crystal piling up', 'fill jewel slot with powder'],
    zh: ['蓝色粉末填满宝石槽', '宝石粉尘堆积', '水晶粉末注入镶孔'],
  },
  events: ['pickup.gem', 'pickup.item'],
  kind: 'grains', objects: ['socket'], elemental: true,
  timing: 'once', duration: 2.4, center: [0, 0.39], extent: 1.76, extentMax: 2.42,
  params: {
    radius: { default: 1.38, min: 1.05, max: 1.65, about: 'Half width of the setting including space for its bevel.' },
    wall: { default: 0.19, min: 0.14, max: 0.29, about: 'Bevel thickness as a fraction of the radius.' },
    height: { default: 1.4, min: 1.05, max: 1.58, about: 'Height of the pour in socket radii.' },
    count: { default: 216, min: 96, max: 360, about: 'Number of loose grains in the stream.' },
    grain: { default: 0.04, min: 0.028, max: 0.064, about: 'Coarseness of the loose grains and the packed powder.' },
    spread: { default: 0.12, min: 0.05, max: 0.24, about: 'Half width of the stream in socket radii.' },
    slope: { default: 0.47, min: 0.22, max: 0.78, about: 'Steepness of the pile under the pour.' },
    pour: { default: 1.12, min: 0.78, max: 1.32, about: 'Seconds from first contact to a full socket.' },
  },
  variants: {
    sapphire: { about: 'A fine stream of blue sapphire dust fills a silver setting.', colors: ['#198aff', '#14369c', '#93eaff', '#ecffff'], params: { grain: 0.031, spread: 0.085, count: 320, pour: 1.28 } },
    rubyChips: { about: 'Coarse ruby chips tumble quickly into a broad bevel.', colors: ['#ff315d', '#741347', '#ffb05b'], params: { grain: 0.062, wall: 0.26, count: 124, spread: 0.21, pour: 0.84 } },
    pinch: { about: 'A low, narrow pour for a small trinket socket.', params: { radius: 1.06, height: 1.1, count: 108, spread: 0.06, slope: 0.72 }, speed: 1.2 },
  },
  build(fx) {
    const { radius, wall, height, count, grain, spread, slope, pour } = fx.p as Record<
      'radius' | 'wall' | 'height' | 'count' | 'grain' | 'spread' | 'slope' | 'pour', number>;
    const k = Math.sqrt(fx.intensity);
    const r = radius * k;
    const mouth = 0.85 - wall;
    const peak = fx.rand.range(-0.075, 0.075);
    const source = fx.reduced ? 0.94 : height;
    const first = 0.46;
    const full = first + pour;
    const shapeSize = keys([0, 0.54 * r], [0.055, r], [0.83, r], [0.88, 0.92 * r], [0.96, 0]);
    const level = (t: number) => mouth * ((2 + 0.46 * slope) * Math.min(1, Math.max(0, (t - first) / pour)) - 1);
    const atDepth = (dz: number) => (u: number): [number, number, number] => [0, 0, dz * shapeSize(u)];
    // Stack upright socket and powder slices in depth so the octagonal bezel holds a brimming 3D crystal heap.
    for (const dz of [-0.3, -0.24, -0.18, -0.12, -0.06, 0]) {
      fx.shape(powderSocket, {
        name: 'socket', facing: 'upright', pos: atDepth(dz), size: shapeSize, dur: fx.duration,
        color: 'secondary', color2: 'accent', color3: 'core', glow: 0,
        p: { wall, gleam: u => fx.reduced ? -2 : (u * fx.duration - full) * 5.8 },
      });
    }
    for (const dz of [0.012, 0.028, 0.044]) {
      fx.shape(powderSocket, {
        name: 'powder', facing: 'upright', pos: atDepth(dz), size: shapeSize, dur: fx.duration,
        color: 'primary', color2: 'secondary', color3: 'core', glow: 0,
        p: {
          bed: 1, wall, peak, grit: 1.3 / grain,
          slope: u => slope * (1 - 0.76 * Math.min(1, Math.max(0, (u * fx.duration - full + 0.1) / 0.22))),
          level: u => u * fx.duration < first ? -1 : level(u * fx.duration),
        },
      });
    }

    // Each successive pinch has less distance to fall as the heap rises. Work back
    // from its landing time so gravity stays constant and the feed stays continuous.
    const batches = 14;
    const acceleration = 27;
    const size = grain * k * (1 + 0.68 * fx.look.edge);
    for (let i = 0; i < batches; i++) {
      const hit = first + pour * i / batches;
      const bank = Math.min(mouth, level(hit)) - spread * slope * 0.6;
      const flight = Math.sqrt(2 * (source - bank) / acceleration);
      const nextBank = Math.min(mouth, level(hit + pour / batches)) - spread * slope * 0.6;
      const nextFlight = Math.sqrt(2 * (source - nextBank) / acceleration);
      const x = peak + fx.rand.range(-0.35, 0.35) * spread;
      fx.sprites({
        name: 'stream', sprite: i % 3 === 1 ? 'shard' : 'mote', at: hit - flight,
        count: count * fx.intensity / batches, emit: pour / batches + flight - nextFlight, life: flight,
        alphaOver: fall(0.94),
        from: { shape: 'line', from: [(x - spread) * r, source * r], to: [(x + spread) * r, source * r] },
        depthOffset: p => 0.03 * r + Math.sin(p.i * 2.39996 + i * 1.7) * spread * r * 1.25,
        gravity: acceleration * r, speed: [0.02 * r, 0.17 * r], spin: [-6, 6],
        size: [size * 0.63, size * 1.26], sizeOver: keys([0, 0], [0.15, 0.82], [0.88, 1], [1, 0.35]),
        color: i % 3 === 1 ? ['core', 'accent', 'primary'] : ['primary', 'core', 'primary'], glow: 0.16,
      });
      if (i % 2 === 0) {
        fx.sprites({
          name: 'scatter', sprite: 'mote', at: hit + 0.03, emit: 0.085, life: [0.13, 0.26],
          count: 0.028 * count * fx.intensity, from: { shape: 'point', at: [peak * r, bank * r] },
          depthOffset: p => 0.035 * r + Math.sin(p.i * 2.39996 + i * 1.3) * 0.36 * r * p.u,
          dir: Math.PI * 0.5, spread: 2.85, speed: [0.8 * r, 2.1 * r], gravity: 11 * r,
          size: [0.54 * size, size], sizeOver: fall(0.22), color: ['core', 'primary', 'secondary'], glow: 0.12,
        });
      }
    }
    fx.signal('filled', full);
    fx.sound('hit', { at: first, pitch: 1.4, volume: 0.18 });
    fx.sound('sparkle', { at: full, volume: 0.52 });
  },
});
