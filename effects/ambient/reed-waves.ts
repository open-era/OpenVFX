import { defineEffect, ease, fade, keys } from '../../core/index.ts';

type Builder = Parameters<Parameters<typeof defineEffect>[0]['build']>[0];
const pi = Math.PI;

function marsh(fx: Builder, calm: boolean) {
  const { height, span, curl, thickness, waves, reeds, pollen, interval } = fx.p as Record<'height' | 'span' | 'curl' | 'thickness' | 'waves' | 'reeds' | 'pollen' | 'interval', number>;
  const k = Math.sqrt(fx.intensity);
  const flat = fx.look.solid > 0;
  const sway = calm ? 0 : 0.085;
  const fan = (s: number) => Math.sin(pi * s);
  const grow = keys([0, 0], [0.12, 1], [0.68, 1], [0.94, 0]);

  // The same bent centreline carries the stalk, the seed head and its fine tip.
  for (let i = -1; i <= 1; i++) {
    const h = reeds * (i === 0 ? 1.22 : i < 0 ? 0.87 : 1.03);
    const stem = (s: number, u: number): [number, number] => [
      i * 0.46 + (i === 0 ? 0.09 : 0) + grow(u) * s * s * (0.31 * i - 0.095 + sway * Math.sin(2 * pi * u + i)),
      h * s * Math.sqrt(grow(u)),
    ];
    fx.ribbon({
      name: 'reeds', dur: 2.22, segments: 12, path: stem, width: u => (flat ? 0.092 : 0.07) * grow(u) * k,
      taper: s => 1.1 - 0.5 * s, color: ['secondary', 'primary'], glow: 0,
    });
    fx.ribbon({
      name: 'reeds', dur: 2.22, segments: 12, path: (s, u) => stem(0.67 + 0.26 * s, u),
      width: u => 0.145 * grow(u) * k, taper: s => Math.pow(fan(s), 0.24),
      color: ['secondary', 'accent', 'accent'], glow: 0.08,
    });
    for (const side of [-1, 1]) {
      const outward = side === i;
      fx.ribbon({
        name: 'reeds', dur: 2.22, segments: 12,
        path: (s, u) => {
          const [x, y] = stem(s * (outward ? 0.67 : 0.48), u);
          return [x + side * (outward ? 0.54 : 0.29) * s * s * grow(u), y + 0.13 * fan(s) * grow(u)];
        },
        width: u => grow(u) * k * (outward ? 0.13 : 0.095), taper: s => (1 - s) * (0.6 + 2.2 * s),
        color: ['secondary', side < 0 ? 'primary' : 'accent'], glow: 0,
      });
    }
  }

  // The crests unroll from the centre and shed their edges before the next one settles.
  const count = Math.round(waves);
  for (let j = 0; j < count; j++) {
    const at = 0.12 + j * interval;
    const dur = 1.38;
    const crest = (s: number, u: number, offset: number): [number, number] => {
      const t = calm ? 0.76 - 0.17 * j + 0.09 * u : ease.out(u);
      const x = (s * 2 - 1) * span * (0.46 + 0.54 * t);
      const phase = (s * 2.7 - (calm ? 0 : u * 1.35) + j * 0.18) * pi;
      return [x, 0.38 * reeds + height * t + curl * Math.sin(phase) + offset * fan(s)];
    };
    const weight = keys([0, 0], [0.17, 1], [0.43, 0.96], [0.73, 0.58], [0.97, 0]);
    const taper = (s: number) => fan(s) * (1 + 0.25 * Math.sin(4 * pi * s + j));
    if (!flat) {
      fx.ribbon({
        name: 'waves', at, dur, path: (s, u) => crest(s, u, 0),
        width: u => thickness * k * 3.2 * weight(u), taper,
        color: ['secondary', 'primary', 'accent'], alpha: u => 0.23 * weight(u), glow: 0.9,
      });
    }
    fx.ribbon({
      name: 'waves', at, dur, path: (s, u) => crest(s, u, 0),
      width: u => thickness * k * weight(u), taper,
      color: j % 2 ? ['secondary', 'accent', 'primary'] : ['accent', 'primary', 'secondary'],
      alpha: flat ? 1 : fade(0.15, 0.56), glow: 0.38,
    });
    fx.ribbon({
      name: 'waves', at, dur, path: (s, u) => crest(s, u, 0.41 * thickness * k * weight(u)),
      width: u => 0.25 * thickness * k * weight(u), taper,
      color: ['primary', 'core', 'accent'], alpha: flat ? 1 : fade(0.16, 0.52), glow: 0.65,
    });
  }

  fx.sprites({
    name: 'pollen', sprite: 'mote', at: 0.14, count: pollen * fx.intensity, emit: 0.94,
    gravity: calm ? -0.3 : -2.9, dir: pi / 2, spread: 1.46, speed: [0.54, 1.24],
    life: [0.68, 1.03], size: flat ? [0.028, 0.047] : [0.046, 0.08], sizeOver: fade(0.32, 0.47),
    color: ['accent', 'core', 'primary'], glow: 0.65,
  });
  fx.sound('sparkle', { at: 0.14, volume: 0.28 });
}

export default defineEffect({
  id: 'ambient.reed-waves',
  title: 'Soft waves rising from reeds',
  category: 'ambient',
  use: 'Place at the waterline to send gentle waves of light up through a clump of swaying cattails.',
  find: {
    en: ['soft waves rising from reeds', 'cattail ripples', 'marsh grass breeze', 'glowing waves drifting upward'],
    zh: ['芦苇间升起的柔和波纹', '香蒲摇曳', '湿地微风', '上升的光波'],
  },
  events: ['levelup'],
  timing: 'once', duration: 2.4, extent: 1.78, center: [0, 1.18], extentMax: 2.25,
  kind: 'sweep', objects: ['reeds'], elemental: true,
  params: {
    height: { default: 1.95, min: 1.35, max: 2.4, about: 'Distance each crest travels above the stems.' },
    span: { default: 1.62, min: 1.12, max: 2.1, about: 'Half the width of an unfurled wave.' },
    curl: { default: 0.18, min: 0.06, max: 0.32, about: 'Depth of the undulation along each wave.' },
    thickness: { default: 0.15, min: 0.09, max: 0.23, about: 'Width of the luminous wave bands.' },
    waves: { default: 3, min: 2, max: 4, about: 'Number of crests released in sequence.' },
    reeds: { default: 1.12, min: 0.8, max: 1.46, about: 'Height of the reed clump at the waterline.' },
    pollen: { default: 19, min: 6, max: 38, about: 'Number of drifting grains among the stems.' },
    interval: { default: 0.25, min: 0.16, max: 0.29, about: 'Seconds between the starts of successive waves.' },
  },
  variants: {
    milestone: {
      about: 'A quick fan of golden light rises behind a newly reached milestone.',
      parts: { reeds: { off: true } }, colors: ['#ffc13d', '#f66b24', '#fff38c'],
      speed: 1.45, params: { waves: 4, curl: 0.08, thickness: 0.22, pollen: 36, height: 2.3 },
    },
    moonpool: {
      about: 'Two broad, slow silver waves float above low blue reeds in a quiet pool.',
      colors: ['#73d6ed', '#485294', '#d9eeff'], speed: 0.73,
      params: { span: 2.03, waves: 2, reeds: 0.83, curl: 0.12, pollen: 8 },
    },
    yellowPollen: {
      about: 'Bending cattails release a cloud of yellow pollen from their seed heads.',
      colors: ['#9bb83e', '#37663a', '#bd7728'], density: 3,
      params: { reeds: 1.08, pollen: 38 },
      parts: {
        waves: { off: true },
        pollen: {
          colors: ['#ffce16', '#fba30c', '#ffda24', '#ffcf12'], size: 3.8, opacity: 0.3,
          offset: [0, 1.02], stretch: [1.85, 1.05],
        },
      },
    },
    duskRim: {
      about: 'The last amber light catches the tips of dark reeds and a few drifting grains of pollen.',
      colors: ['#ab513a', '#241633', '#ffb24f', '#ffe29c'], speed: 0.62, glow: 1.45,
      params: { reeds: 1.46, pollen: 13, curl: 0.06, thickness: 0.23, waves: 4, span: 2.05, height: 1.35 },
      parts: {
        waves: {
          colors: ['#ff9736', '#aa3241', '#fc5a28', '#ffcf62'], opacity: 0.23, size: 3.5,
          offset: [0.34, 0.59], stretch: [0.39, 0.24],
        },
        pollen: { offset: [0.24, 0.67], size: 0.9 },
      },
    },
    wildRushes: {
      about: 'High green rushes shed a thick cloud of pollen in a curling gust.',
      colors: ['#88cb50', '#236854', '#ffce56'],
      params: { reeds: 1.44, curl: 0.31, span: 1.24, height: 1.48, pollen: 38 },
    },
  },
  build(fx) { marsh(fx, false); },
  reduced(fx) { marsh(fx, true); },
});
