import { defineEffect } from '../../core/index.ts';
import { corridorBay } from '../../shapes/corridor-blackout.ts';

export default defineEffect({
  id: 'light.corridor-blackout',
  title: 'Corridor lights out',
  category: 'light',
  use: 'Centre on the far end of a hallway when a power failure knocks out its ceiling lights one by one.',
  find: {
    en: ['corridor lights shutting off sequentially', 'hallway blackout', 'ceiling lights going out one by one', 'power failure creeping closer'],
    zh: ['走廊灯依次熄灭', '过道停电', '顶灯一盏盏灭掉', '黑暗逼近'],
  },
  events: ['game.over'],
  timing: 'once',
  duration: 2.4,
  extent: 3.2,
  kind: 'lamprow',
  objects: ['passage', 'sockets'],
  params: {
    count: { default: 5, min: 3, max: 7, about: 'Number of bays with independently switched lights.' },
    depth: { default: 1.55, min: 1.1, max: 1.95, about: 'Perspective depth from the entrance to the last bay.' },
    width: { default: 0.49, min: 0.29, max: 0.72, about: 'Width of each ceiling strip relative to the corridor.' },
    thickness: { default: 0.19, min: 0.11, max: 0.28, about: 'Depth of each luminous panel along the ceiling.' },
    spread: { default: 0.76, min: 0.48, max: 0.95, about: 'Width of the reflected light on the floor.' },
    sweep: { default: 1.44, min: 0.86, max: 1.58, about: 'Seconds between the first switch and the last.' },
    reverse: { default: 0, min: 0, max: 1, about: 'Start at the far end below halfway or at the entrance above it.' },
  },
  variants: {
    lightsTurningOff: {
      about: 'Cool white corridor lights turn off in sequence from the nearest doorway to the far end.',
      colors: ['#8fd5ff', '#334d89', '#6bdbff', '#f4fcff'],
      params: { reverse: 1, count: 6, width: 0.65, depth: 1.3 },
    },
    emergency: {
      about: 'Three broad amber panels cut out in quick succession during an emergency shutdown.',
      colors: ['#ff9938', '#942643', '#ff6433', '#fff5af'],
      params: { count: 3, sweep: 0.92, thickness: 0.27, width: 0.68 }, speed: 1.28,
    },
    serviceTunnel: {
      about: 'Narrow utility lights die slowly down a long tunnel with a dry floor.',
      params: { count: 7, depth: 1.86, width: 0.32, thickness: 0.14 },
      parts: { reflections: { off: true } }, speed: 0.76,
    },
    reflectionChase: {
      about: 'Cool ceiling strips snap out in quick sequence while a bright golden chase of reflections runs down the wet floor behind them.',
      colors: ['#d8f3ff', '#22365e', '#ffb84a', '#ffffff'],
      params: { count: 7, depth: 1.68, width: 0.44, thickness: 0.17, spread: 0.9, sweep: 1.34 },
      parts: {
        lamps: { speed: 2 },
        reflections: { speed: 1.2, brightness: 1.2, colors: { accent: '#ff8a14', primary: '#ffc96b' } },
      },
    },
    pinlightsOn: {
      about: 'Small warm ceiling pinlights switch on one after another down a long dark corridor.',
      colors: ['#fff2cc', '#353b47', '#ffd27a', '#ffffff'],
      reverse: true,
      params: { count: 7, depth: 1.95, width: 0.29, thickness: 0.11, spread: 0.48, sweep: 1.58 },
      parts: { reflections: { brightness: 0.55 } },
    },
    skylightBeams: {
      about: 'Broad pale daylight skylights high overhead cut out one after another, their soft shafts on the floor snapping away in sequence.',
      colors: ['#fff3d6', '#1c2836', '#6f9bc4', '#ffffff'],
      params: { count: 4, depth: 1.5, width: 0.72, thickness: 0.26, spread: 0.95, sweep: 1.58 },
      parts: {
        wallWash: { off: true },
        reflections: { brightness: 1.15, colors: { accent: '#ffd88a', primary: '#fff6e0' } },
      },
    },
  },
  build(fx) {
    const { depth, width, thickness, spread, sweep } = fx.p;
    const count = Math.round(fx.p.count);
    const reverse = Math.round(fx.p.reverse);
    const interval = sweep / (count - 1);
    const start = 0.24;
    const size = 3.2 * Math.sqrt(fx.intensity);
    const offset = 0.16;
    const scaleAt = (u: number) => Math.pow(Math.max(0, Math.min(1, (0.95 - u) / 0.14)), 1.6);
    const common = {
      dur: 2.4,
      facing: 'upright' as const,
      size: (u: number) => size * scaleAt(u),
      p: {
        count, depth, width, thickness, spread, reverse, offset,
        phase: (u: number) => (u * 2.4 - start) / interval,
      },
    };
    const bay = (layer: number, decay: number, z: number) => ({
      ...common, pos: (u: number): [number, number, number] => [0, 0, z * scaleAt(u) * Math.sqrt(fx.intensity)],
      p: { ...common.p, layer, decay: decay * Math.min(1, 0.28 / interval) },
    });
    // Extrude the corridor portal frame backward with solid housing slices and slight forward steps for lit layers.
    for (const z of [-0.42, -0.34, -0.26, -0.18]) {
      fx.shape(corridorBay, { ...bay(0, 0.6, z), name: 'passage', color: 'secondary', color2: 'secondary', color3: 'secondary', glow: 0 });
    }
    fx.shape(corridorBay, { ...bay(0, 0.6, -0.1), name: 'passage', color: 'secondary', color2: 'primary', color3: 'accent', glow: 0 });
    fx.shape(corridorBay, { ...bay(1, 0.3, -0.06), name: 'sockets', color: 'secondary', color2: 'accent', glow: 0 });
    fx.shape(corridorBay, { ...bay(4, 0.52, -0.02), name: 'wallWash', color: 'secondary', color2: 'primary', color3: 'accent', glow: 0.26 });
    fx.shape(corridorBay, { ...bay(3, 0.68, 0.02), name: 'reflections', color: 'accent', color2: 'primary', glow: 0.34 });
    fx.shape(corridorBay, { ...bay(2, 0.28, 0.06), name: 'lamps', color: 'primary', color2: 'core', glow: 0.72 });
    for (let i = 0; i < count; i++) {
      const near = (reverse ? count - 1 - i : i) / (count - 1);
      fx.sound('click' as Parameters<typeof fx.sound>[0], { at: start + interval * i, volume: 0.25 + 0.5 * near, pitch: 1.18 - 0.45 * near });
    }
  },
});
