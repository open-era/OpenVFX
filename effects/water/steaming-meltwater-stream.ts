import { defineEffect } from '../../core/index.ts';
import { meltwater } from '../../shapes/steaming-meltwater-stream.ts';

export default defineEffect({
  id: 'water.steaming-meltwater-stream',
  title: 'Steaming meltwater stream',
  category: 'water',
  use: 'Place at the middle of a thawing ice channel for a winding current running toward the right under rising steam.',
  find: {
    en: ['steaming meltwater stream', 'glacier runoff', 'snowmelt creek', 'vapor rising from icy water', 'thawing river'],
    zh: ['冒着蒸汽的融水溪流', '冰川融水', '融雪小溪', '冰河水汽', '解冻河流'],
  },
  events: ['weather.rain'],
  kind: 'liquid', objects: ['iceBanks'], elemental: true,
  timing: 'loop', duration: 3, release: 0.65,
  extent: 3.1, extentMax: 3.9,
  params: {
    length: { default: 6, min: 4.5, max: 7.6, about: 'Length of the channel in world units.' },
    width: { default: 0.21, min: 0.13, max: 0.27, about: 'Width of the running water as a share of the channel length.' },
    bend: { default: 0.21, min: 0.08, max: 0.26, about: 'How far the stream bends around each ice shelf.' },
    shelf: { default: 0.09, min: 0.04, max: 0.14, about: 'Width of the broken ledges along the banks.' },
    flowRate: { default: 2, min: 1, max: 4, about: 'Whole waves of current crossing the shallows each period.' },
    steam: { default: 12, min: 6, max: 21, about: 'Puffs per second rising from each warm patch.' },
    plume: { default: 0.24, min: 0.16, max: 0.34, about: 'Radius of each billow of water vapour.' },
    rise: { default: 1.35, min: 0.7, max: 1.9, about: 'Buoyant acceleration of the steam.' },
  },
  variants: {
    trickle: { about: 'A thin thread through thick ice with just a trace of mist.', params: { width: 0.13, shelf: 0.14, flowRate: 1, steam: 6, plume: 0.16 } },
    hotSpring: { about: 'Dense columns of steam rise from a short, wide thermal spring.', params: { length: 4.5, width: 0.27, steam: 21, plume: 0.33, rise: 1.8 }, colors: ['#2cbbc5', '#12647f', '#97ffdc', '#edffff'] },
    freshet: { about: 'Fast glacial floodwater sweeps past the last slivers of ice.', params: { length: 7.5, bend: 0.1, flowRate: 4, shelf: 0.04, width: 0.26, rise: 0.75 }, colors: ['#6ad7ff', '#23519e', '#8aeaff', '#eafaff'] },
  },
  build(fx) {
    const { length, width, bend, shelf, flowRate, steam, plume, rise } = fx.p as Record<
      'length' | 'width' | 'bend' | 'shelf' | 'flowRate' | 'steam' | 'plume' | 'rise', number>;
    const phase = (fx.rand.next() - 0.5) * 0.64;
    const half = length * 0.5;
    const flow = fx.reduced ? 0 : Math.round(flowRate);
    const close = { size: (u: number) => Math.max(0, 1 - u * 1.18) ** 1.4 };
    const p = { width, bend, phase, shelf, flow };
    const soft = fx.look.edge > 0.2;
    fx.shape(meltwater, {
      name: 'iceBanks', space: 'ground', size: half, close, p: { ...p, ice: 1 },
      color: soft ? 'accent' : 'primary', color2: 'secondary', color3: 'core',
    });
    fx.shape(meltwater, {
      name: 'current', space: 'ground', size: half, close, p,
      color: soft ? 'primary' : 'secondary', color2: soft ? 'secondary' : 'accent', color3: 'core',
    });

    // Project the same bends onto the flat view and into the depth of the floor view.
    for (let i = 0; i < 5; i++) {
      const s = (i - 2) * 0.32 + 0.08 * (fx.rand.next() - 0.5);
      const x = s * half;
      const y = (-0.44 * s - bend * Math.sin(5.5 * s + phase)) * half;
      const r = width * half * 0.26;
      const billow = plume * (0.86 + 0.42 * fx.rand.next()) * (fx.look.edge > 0.2 ? 1.5 : 0.82);
      fx.sprites({
        name: 'steam', sprite: 'puff', rate: steam * fx.intensity, life: [1.1, 1.5],
        from: { shape: 'disc', at: [x, y], r },
        flight: { from3d: { shape: 'sphere', at: [x, 0.04, -y], r }, flowZ: 0.1, dragZ: 1 },
        dir: 0.65, spread: 0.7, speed: [0.18, 0.48], drag: 1.6, gravity: -rise * (fx.reduced ? 0.4 : 1.1),
        wobble: { amp: fx.reduced ? 0.02 : 0.1, freq: 4 }, spin: [-0.7, 0.7],
        size: [billow * 0.65, billow * 1.3], sizeOver: u => (0.45 + 1.7 * u) * (1 - u ** 5),
        color: ['primary', 'accent', 'core', 'core'], material: 'steam',
        alpha: soft ? 0.74 : 0.44, alphaOver: u => Math.sin(Math.PI * u),
        close: { size: u => Math.max(0, 1 - 3 * u) },
      });
    }
    fx.sound('rain', { loop: true, volume: 0.27, pitch: 0.75 });
  },
});
