import { clamp01, defineEffect, ease, fall, keys } from '../../core/index.ts';
import { ring } from '../../shapes/basic.ts';

const smooth = (x: number) => ease.smooth(clamp01(x));
const front = (u: number) => u * (1.35 - 0.35 * u);
// Invert the expanding front so a tuft moves only when the pressure reaches its root.
const crossing = (r: number) => 2 * r / (1.35 + Math.sqrt(1.35 ** 2 - 1.4 * r));

export default defineEffect({
  id: 'nature.stomp-grass-ripples', title: 'Stomp sends ripples through grass', category: 'nature',
  use: 'Place at a heavy footfall to press a tread into the grass and bend the surrounding tufts in two outward waves.',
  find: {
    en: ['stomp sends ripples through grass', 'grass shockwave', 'heavy footstep in a meadow', 'grass bends in rings', 'footfall flattens turf'],
    zh: ['跺脚掀起草浪', '脚下草地泛起涟漪', '踩踏草丛', '草叶环形倒伏', '重踏冲击波'],
  },
  events: ['hit.heavy'], timing: 'once', duration: 1.55, extent: 2.85, extentMax: 3.75,
  kind: 'wave', objects: [],
  params: {
    radius: { default: 2.24, min: 1.6, max: 2.9, about: 'Distance the first ripple travels from the foot.' },
    tufts: { default: 46, min: 28, max: 62, about: 'Number of three-blade tufts around the print.' },
    length: { default: 0.52, min: 0.34, max: 0.7, about: 'Length of a grass blade laid flat by the stomp.' },
    bend: { default: 0.92, min: 0.48, max: 1.14, about: 'Outward sweep of the bent tips in blade lengths.' },
    travel: { default: 0.76, min: 0.52, max: 0.92, about: 'Seconds for the leading wave to reach the outer grass.' },
    echo: { default: 0.52, min: 0.22, max: 0.76, about: 'Strength of the second ripple relative to the first.' },
    tread: { default: 0.46, min: 0.32, max: 0.61, about: 'Half length of the compressed boot print.' },
    clippings: { default: 17, min: 6, max: 32, about: 'Number of loose grass tips kicked up at contact.' },
  },
  variants: {
    meadow: { about: 'A heavy step rolls slowly through long green meadow grass.', colors: ['#67bd4a', '#146049', '#cde95a', '#fff3ae'], params: { length: 0.68, tufts: 59, travel: 0.91 } },
    tiptoe: { about: 'A small quick footprint barely stirs the short grass.', params: { radius: 1.62, tread: 0.33, bend: 0.54, clippings: 7, length: 0.38, travel: 0.54 }, shake: 0 },
    giant: { about: 'A wide boot kicks up golden straw with a strong second wave.', colors: ['#e8a640', '#a34c25', '#ffe878', '#fff5d3'], params: { radius: 2.86, tread: 0.6, echo: 0.75, bend: 1.12, clippings: 31 }, speed: 0.84 },
  },
  build(fx) {
    const { radius, tufts, length, bend, travel, echo, tread, clippings } = fx.p as Record<
      'radius' | 'tufts' | 'length' | 'bend' | 'travel' | 'echo' | 'tread' | 'clippings', number>;
    const k = Math.sqrt(fx.intensity), calm = fx.reduced ? 0.42 : 1;
    const reach = radius * k, boot = tread * k, lag = 0.27 * travel;
    const turn = fx.rand.range(-0.34, 0.34), c = Math.cos(turn), d = Math.sin(turn);

    // The sole leaves a short separated heel and three chevrons under the ball of the foot.
    for (let i = 0; i < 5; i++) {
      const heel = i < 2, y = [-0.83, -0.57, 0.02, 0.33, 0.64][i]!;
      const span = [0.3, 0.35, 0.4, 0.46, 0.38][i]!;
      fx.ribbon({ name: 'tread', space: 'ground', dur: 0.78, segments: 2,
        color: heel ? 'secondary' : ['secondary', 'primary', 'secondary'], glow: 0.05,
        width: u => boot * (heel ? 0.23 : 0.25) * fall(0.35)(u), taper: s => 1 - 0.26 * (2 * s - 1) ** 4,
        path: s => {
          const x = (2 * s - 1) * span, v = y + (heel ? 0.05 : 0.17) * (1 - Math.abs(2 * s - 1));
          return [boot * (c * x - d * v), boot * (d * x + c * v)];
        },
      });
    }
    for (const second of [false, true]) {
      const strength = second ? echo : 1;
      fx.shape(ring, { name: second ? 'echo' : 'crest', space: 'ground', at: second ? lag : 0,
        dur: travel, size: reach * 1.12, color: second ? 'primary' : 'accent', color2: second ? 'secondary' : 'core',
        glow: 0.47 * calm, alpha: fall(0.7, ease.in),
        p: { radius: u => (0.11 + 0.89 * front(u)) / 1.12, width: u => strength * (0.093 - 0.053 * u), bloom: 0.75 },
      });
    }

    // Stratified rings of roots with independently splayed tips. The root stays put as
    // the blade unfolds outwards, springs back, then yields again to the weaker crest.
    const phase = fx.rand.angle();
    for (let row = 0; row < 4; row++) {
      const count = Math.round(tufts * (0.13 + row * 0.08) * Math.sqrt(k));
      for (let j = 0; j < count; j++) {
        const a = phase + row * 2.4 + 2 * Math.PI * (j + fx.rand.range(-0.27, 0.27)) / count;
        const nx = Math.cos(a), ny = Math.sin(a);
        const inner = Math.min(0.44, (boot * 1.07 + length * k * 0.42) / reach);
        const r = inner + (0.91 - inner) * row / 3 + fx.rand.range(-0.042, 0.042);
        const arrival = travel * crossing((r - 0.11) / 0.89);
        const at = Math.max(0, arrival - 0.32), dur = arrival + lag + 0.37 - at;
        const lean = fx.rand.range(-0.36, 0.36), h = length * k * fx.rand.range(0.9, 1.22);
        const life = (t: number) => smooth((t + 0.32) / 0.18) * smooth((lag + 0.37 - t) / 0.26);
        for (const side of [-1, 1, 0]) {
          const blade = h * (side ? fx.rand.range(0.62, 0.88) : 1);
          const fan = side * fx.rand.range(0.49, 0.81) + lean;
          const width = (side ? 0.155 : 0.19) * k * Math.sqrt(length / 0.52);
          fx.ribbon({ name: 'grass', space: 'ground', at, dur, segments: side ? 2 : 3, glow: 0.08,
            color: side < 0 ? ['secondary', 'primary', 'accent'] : side > 0 ? ['secondary', 'secondary', 'primary'] : ['primary', 'accent', 'core'],
            width: u => width * life(at + u * dur - arrival), taper: s => (1 - s) * (0.78 + 1.63 * s),
            path: (s, u) => {
              const t = at + u * dur - arrival, q = (t - s * 0.045) / (travel * 0.1);
              const push = calm * bend * (Math.exp(-q * q) - 0.24 * Math.exp(-((q - 1.43) ** 2)) + echo * Math.exp(-((q - 2.7) ** 2)));
              const l = blade * life(t) * s;
              const out = reach * r + l * push * (0.48 + 0.54 * s);
              const rise = l * (0.89 - 0.18 * s - 0.49 * Math.abs(push) * s);
              const sway = l * (fan * (0.42 + 0.58 * s) + 0.12 * s * s);
              return [nx * out + sway, ny * out + rise];
            },
          });
        }
      }
    }
    fx.field({ name: 'clippings', sprite: 'shard', count: clippings * fx.intensity, emit: 0.075,
      from3d: { shape: 'cone', r: boot * 0.72, h: boot * 0.35, at: [0, 0, 0] },
      life: [0.33, 0.57], speed: [2.2 * k * calm, 4.7 * k * calm], drag: 1.6, gravity: 8.5 * k * calm,
      size: [0.044 * k, 0.076 * k], aspect: [1.8, 3.2], spin: [-8 * calm, 8 * calm],
      sizeOver: keys([0, 0.72], [0.17, 1], [0.57, 0.84], [1, 0]), color: ['accent', 'primary', 'secondary'], glow: 0.13 });
    fx.feel({ shake: 0.19 });
    fx.sound('hit', { pitch: 0.64, volume: 0.83 });
  },
});
