import { defineEffect, keys, type Fx } from '../../core/index.ts';
import { pendantCord, pendantGlass, pendantRadiance } from '../../shapes/flickering-bulb-cluster.ts';

type Controls = 'count' | 'radius' | 'spread' | 'drop' | 'depth' | 'speed' | 'reach' | 'gauge';

// A short brownout followed by a slower return to incandescence. Integer harmonics wrap at the seam.
function voltage(u: number, phase: number, beats: number, depth: number) {
  const t = 2 * Math.PI * (u * beats + phase);
  const carrier = 0.5 + 0.5 * Math.cos(t + 0.46 * Math.sin(t + phase));
  const uneven = 0.75 + 0.25 * Math.sin(2 * Math.PI * u + phase * 9);
  return 1 - depth * (0.89 * uneven * carrier ** 4 + 0.11 * (1 - carrier));
}

function pendants(calm: boolean) {
  return function build(fx: Fx<Controls>) {
    const { count, radius, spread, drop, depth, speed, reach, gauge } = fx.p;
    const n = Math.round(count);
    const scale = Math.sqrt(fx.intensity);
    const flat = fx.look.solid > 0;
    const close = { size: keys([0, 1], [0.16, 0.93], [0.65, 0], [1, 0]) };
    const bulbs = Array.from({ length: n }, (_, i) => {
      const slot = i - (n - 1) / 2;
      const x = slot * spread * scale;
      const r = radius * scale * fx.rand.range(0.92, 1.06);
      const y = scale * (-0.26 + drop * (0.23 * Math.abs(slot) + (i % 2 ? 0.32 : -0.37) + fx.rand.range(-0.12, 0.12)));
      const phase = fx.rand.range(0, 1);
      const beats = calm ? 1 : Math.round(speed) + i % 2;
      const heat = (u: number) => voltage(u, phase, beats, depth * (calm ? 0.13 : 1));
      return { x, y, r, heat };
    });
    for (const { x, y, r, heat } of bulbs) {
      fx.shape(pendantRadiance, {
        name: 'halo', pos: [x, y - r * 0.25], size: u => r * reach * (flat ? 0.77 : 0.59 + 0.41 * heat(u)),
        color: fx.recoloured('halo') ? 'primary' : 'gold', color2: fx.recoloured('halo') ? 'accent' : 'gold',
        color3: 'secondary', glow: flat ? 0 : 0.84,
        p: { heat, inner: 0.87 / reach }, close,
      });
    }
    for (let start = 0; start < n; start += 4) {
      const group = bulbs.slice(start, start + 4);
      const half = 1.89 * scale;
      const heights = group.map(bulb => bulb.y / half);
      fx.shape(pendantCord, {
        name: 'cords', pos: [(group[0]!.x + group[group.length - 1]!.x) / 2, 0],
        size: [spread * scale * group.length / 2, half], color: 'secondary', color2: 'accent', glow: 0,
        p: { a: heights[0]!, b: heights[1] ?? 0, c: heights[2] ?? 0, d: heights[3] ?? 0,
          gauge: 0.297 * gauge / spread, count: group.length, neck: 0.79 * radius * scale / half, retract: 1 },
        close: { p: { retract: close.size }, alpha: keys([0, 1], [0.53, 1], [0.64, 0], [1, 0]) },
      });
    }
    for (const { x, y, r, heat } of bulbs) {
      fx.shape(pendantGlass, {
        name: 'bulbs', pos: [x, y], size: r, color: fx.recoloured('bulbs') ? 'primary' : 'gold',
        color2: 'secondary', color3: fx.recoloured('bulbs') ? 'accent' : 'core', glow: 0, p: { heat }, close,
      });
    }
    fx.sound('hum' as Parameters<typeof fx.sound>[0], { loop: true, volume: 0.09 });
  };
}

export default defineEffect({
  id: 'light.flickering-bulb-cluster',
  title: 'Flickering warm bulb cluster',
  category: 'light',
  use: 'Place at the centre of a cafe window or market stall to hang a group of warm bulbs that dim and recover independently.',
  find: {
    en: ['flickering warm bulb clusters', 'hanging filament bulbs', 'warm pendant lights', 'flickering cafe lights', 'incandescent light cluster'],
    zh: ['闪烁的暖色灯泡群', '暖光吊灯组合', '忽明忽暗的白炽灯', '咖啡馆灯串', '钨丝灯泡'],
  },
  events: ['objective'],
  kind: 'glow', objects: ['cords', 'bulbs'],
  timing: 'loop', duration: 4, release: 0.5,
  extent: 2.52, extentMax: 4.16,
  params: {
    count: { default: 5, min: 3, max: 7, about: 'Number of separately wired hanging bulbs.' },
    radius: { default: 0.48, min: 0.36, max: 0.55, about: 'Size of the glass envelopes, sockets and coils.' },
    spread: { default: 0.72, min: 0.59, max: 0.89, about: 'Horizontal distance between neighbouring cords.' },
    drop: { default: 1.06, min: 0.48, max: 1.38, about: 'Difference in height between short and long pendants.' },
    depth: { default: 0.94, min: 0.25, max: 1, about: 'How far each bulb dims during a voltage dip.' },
    speed: { default: 5, min: 2, max: 8, about: 'Base number of irregular dips in a four-second cycle.' },
    reach: { default: 2.1, min: 1.62, max: 2.55, about: 'How far the glow reaches beyond the glass.' },
    gauge: { default: 0.21, min: 0.13, max: 0.36, about: 'Thickness of the hanging cables and crimps.' },
  },
  variants: {
    readingNook: {
      about: 'Three large low pendants glow almost steadily over a reading table.',
      params: { count: 3, radius: 0.55, spread: 0.88, drop: 0.54, depth: 0.33, speed: 2 },
    },
    nightMarket: {
      about: 'Seven small amber bulbs twinkle in a deep stagger above a market counter.',
      colors: ['#ffae3e', '#8c3c23', '#ff752f', '#fff7cb'],
      params: { count: 7, radius: 0.37, drop: 1.33, spread: 0.6, speed: 7 },
    },
    failingCircuit: {
      about: 'A row of cold workshop lamps flickers rapidly on thick cords as the power fails.',
      colors: ['#a1e8ff', '#464273', '#728fff', '#f5ffff'],
      params: { count: 4, drop: 0.5, gauge: 0.35, depth: 1, speed: 8, reach: 1.68 },
    },
    chatteringStall: {
      about: 'A bright even row of stall bulbs pulses fast and shallow in a lively run of chatter.',
      colors: ['#ffd27a', '#b3541e', '#ff9d3c', '#fffbe0'],
      params: { count: 7, radius: 0.41, spread: 0.66, drop: 0.55, depth: 0.78, speed: 8, reach: 2.4 },
    },
    flickeringCoil: {
      about: 'Three large glass bulbs hang close together with their bright filament coils clearly flickering inside.',
      colors: ['#ffc25c', '#3b1c0e', '#fff3c4', '#fffdf4'],
      glow: 0.45,
      params: { count: 3, radius: 0.55, spread: 0.74, drop: 0.62, depth: 1, speed: 6, reach: 1.62 },
    },
  },
  build: pendants(false), reduced: pendants(true),
});
