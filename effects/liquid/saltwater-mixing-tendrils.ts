import { defineEffect } from '../../core/index.ts';
import type { Fx } from '../../core/types.ts';

type Controls = 'count' | 'span' | 'depth' | 'width' | 'curl' | 'mixTime' | 'drift';

function smooth(x: number) {
  const v = Math.max(0, Math.min(1, x));
  return v * v * (3 - 2 * v);
}

function mixing(calm: boolean) {
  return function build(fx: Fx<Controls>) {
    const { count, span, depth, width, curl, mixTime, drift } = fx.p as Record<Controls, number>;
    const k = Math.sqrt(fx.intensity);
    const n = Math.round(count);
    const phase = fx.rand.angle();
    const flat = fx.look.solid > 0;
    const flow = calm ? 0.18 : 1;
    const seam = (x: number, t: number) => 0.085 * Math.sin(4.8 * x + phase - flow * t * 4)
      + 0.035 * Math.sin(9 * x - phase + flow * t * 5);
    const seamZ = (x: number, t: number) => 0.34 * Math.sin(2.1 * x + phase * 0.7 - flow * t * 3.5)
      + 0.14 * Math.cos(4.2 * x - phase);
    const level = (u: number) => smooth(u / 0.14) * smooth((0.84 - u) / 0.39);

    // The moving boundary curves in 3D space, shared by both fluids and their narrow reflection.
    for (const shine of [false, true]) {
      fx.ribbon({
        name: 'boundary', dur: fx.duration, segments: 24,
        path: (s, u) => {
          const x = (s * 2 - 1) * span;
          return [x * k, (seam(x, u) + (shine ? 0.038 : 0)) * k, (seamZ(x, u) + (shine ? 0.03 : 0)) * k];
        },
        width: u => width * k * (shine ? 0.26 : 1.1) * level(u),
        taper: s => Math.sin(Math.PI * s) ** 0.65,
        color: shine ? ['primary', 'core', 'primary'] : ['secondary', 'primary', 'secondary'],
        alpha: flat ? 1 : shine ? 0.86 : 0.48, glow: shine ? 0.32 : 0,
      });
    }

    // Interleave rising fresh water with the denser descending brine. Each head rolls
    // back into the current in 3D; a finer thread peels away around the fold.
    for (let i = 0; i < n * 2 - 1; i++) {
      const salt = i % 2 === 0;
      const sign = salt ? -1 : 1;
      const lane = i / (n - 1) - 1;
      const root = span * (0.81 * lane + fx.rand.range(-0.12, 0.12) / n);
      const reach = depth * (salt ? 1 : 0.7) * (1 - 0.24 * lane * lane) * fx.rand.range(0.62, 1.04);
      const radius = curl * fx.rand.range(0.78, 1.16) * (salt ? 1 : 0.84);
      const hand = fx.rand.sign();
      const depthHand = fx.rand.sign();
      const wave = fx.rand.angle();
      const weight = width * (salt ? 1 : 0.77) * fx.rand.range(0.82, 1.2);
      const at = (salt ? 0.035 : 0.16) + fx.rand.range(0, 0.27);
      const dur = fx.duration - at - fx.rand.range(0.07, 0.32);
      const envelope = (u: number) => smooth(u / 0.15) * smooth((1 - u) / 0.31);
      const disperse = (u: number) => 0.92 * smooth((u - 0.61) / 0.4);
      const path = (along: number, u: number, thread: boolean): [number, number, number] => {
        // Spend the last two fifths of the samples on the tight roll, not the straight stem.
        const distance = along < 0.6 ? along * (0.7 / 0.6) : 0.7 + (along - 0.6) * 0.75;
        const s = distance + (1 - distance) * disperse(u);
        const grow = calm ? 0.68 + 0.12 * u : 0.05 + 0.95 * smooth(u / mixTime);
        const stem = Math.min(1, s / 0.7);
        const roll = Math.max(0, (s - 0.7) / 0.3);
        const angle = roll * (4.5 + grow * 1.75);
        const r = radius * grow * (1 - 0.64 * roll * roll);
        const t = (at + u * dur) / fx.duration;
        const bend = drift * stem * (0.95 * Math.sin(wave + 7.5 * stem - t * 5 * flow) + 0.48 * Math.sin(phase + t * 4 * flow));
        const x = root + grow * bend + hand * (radius * grow - r * Math.cos(angle))
          + (thread ? weight * Math.sin(s * 8 + wave) * stem * 0.62 : 0);
        const y = seam(root, t) + sign * (reach * grow * stem + r * Math.sin(angle));
        const z = seamZ(root, t)
          + depthHand * grow * stem * (0.48 + 0.42 * Math.sin(wave * 0.8 + 5.5 * stem - t * 4.5 * flow))
          + depthHand * r * 0.95 * (1 - Math.cos(angle * 0.85))
          + (thread ? weight * Math.cos(s * 8 + wave) * stem * 0.72 : 0);
        return [x * k, y * k, z * k];
      };
      fx.ribbon({
        name: salt ? 'brine' : 'upwelling', at, dur, segments: 20,
        path: (s, u) => path(s, u, false),
        width: u => weight * k * envelope(u),
        taper: s => (0.56 + 0.68 * Math.exp(-((s - 0.72) ** 2) / 0.018) + 0.55 * (1 - s) ** 5)
          * smooth(s / 0.12) * smooth((1 - s) / 0.24),
        color: salt ? ['secondary', 'primary', 'secondary'] : ['primary', 'accent', 'accent'],
        alpha: flat ? 1 : 0.77, glow: 0.09,
      });
      if (salt) fx.ribbon({
        name: 'filaments', at, dur, segments: 20,
        path: (s, u) => path(s, u, true),
        width: u => weight * k * 0.29 * envelope(u),
        taper: s => Math.sin(Math.PI * s) ** 0.55,
        color: ['primary', 'core', 'accent'],
        alpha: flat ? 1 : 0.85, glow: 0.26,
      });
    }
    fx.sound('pop', { at: 0.12, volume: 0.16, pitch: 0.66 });
  };
}

export default defineEffect({
  id: 'liquid.saltwater-mixing-tendrils',
  title: 'Saltwater mixing tendrils',
  category: 'liquid',
  kind: 'liquid', objects: [], elemental: true,
  use: 'Place at the boundary where dense brine sinks in curling fingers between returning streams of fresh water.',
  find: {
    en: ['saltwater mixing tendrils', 'salt fingers', 'brine diffusion', 'halocline', 'salt water mixing with fresh water', 'underwater density currents'],
    zh: ['盐水混合细流', '盐指现象', '盐度跃层', '咸淡水交汇', '盐水扩散', '水下密度流'],
  },
  events: ['water.splash'], timing: 'once', duration: 3.2,
  center: [0, -0.22], extent: 2.15, extentMax: 3.1,
  params: {
    count: { default: 5, min: 3, max: 7, about: 'Number of sinking salt fingers across the interface.' },
    span: { default: 1.8, min: 1.3, max: 2.3, about: 'Half the width of the rippled boundary between the two waters.' },
    depth: { default: 1.9, min: 1.1, max: 2.6, about: 'How far the strongest brine finger penetrates the fresh water.' },
    width: { default: 0.25, min: 0.14, max: 0.33, about: 'Thickness of the fluid streams and their trailing threads.' },
    curl: { default: 0.21, min: 0.11, max: 0.29, about: 'Radius of the eddy at the end of each current.' },
    mixTime: { default: 0.7, min: 0.42, max: 0.94, about: 'Fraction of each stream’s life spent reaching full depth.' },
    drift: { default: 0.21, min: 0.06, max: 0.36, about: 'Sideways bend of the fluids as they cross the boundary.' },
  },
  variants: {
    estuary: { about: 'A broad, shallow fan of turquoise currents for an incoming tide.', colors: ['#2ac6b8', '#165397', '#96e9c3'], params: { span: 2.3, depth: 1.2, count: 7, width: 0.15 } },
    deepBrine: { about: 'Three heavy blue plumes descend slowly into a deep pool.', colors: ['#318dce', '#293979', '#76eafa'], speed: 0.78, params: { depth: 2.6, count: 3, width: 0.28, mixTime: 0.85 } },
    stirred: { about: 'Tight, fast mixing with pronounced curls after a sudden disturbance.', speed: 1.36, params: { drift: 0.36, curl: 0.26, mixTime: 0.45, span: 1.4 } },
    inkSpread: {
      about: 'Dark ink tendrils spread slowly and widely through clear water until they fill it.',
      colors: { primary: '#231e40', secondary: '#1e1a38', accent: '#39335f', core: '#433c6e' },
      speed: 0.86, glow: 0.28,
      params: { count: 7, span: 2.3, depth: 2.4, width: 0.33, mixTime: 0.6, curl: 0.29, drift: 0.32 },
    },
    saltWedge: {
      about: 'Dense saltwater slides shallowly under a wide band of green river water, without the rising fresh streams.',
      colors: { primary: '#3da98f', secondary: '#183b73', accent: '#8fe0c2', core: '#d8f7e8' },
      speed: 0.62,
      params: { count: 6, span: 2.3, depth: 1.35, width: 0.33, curl: 0.11, mixTime: 0.94, drift: 0.36 },
      parts: { upwelling: { off: true } },
    },
  },
  build: mixing(false), reduced: mixing(true),
});
