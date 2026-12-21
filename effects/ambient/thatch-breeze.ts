import { clamp01, defineEffect, keys, TAU } from '../../core/index.ts';

export default defineEffect({
  id: 'ambient.thatch-breeze', title: 'Breeze over a thatched roof', category: 'ambient',
  use: 'Place on the ridge of a straw roof to let a light crosswind tease up the thatch and carry loose stems to the right.',
  find: {
    en: ['gentle wind lifting roof straw', 'breeze ruffling a thatched roof', 'loose reeds blowing off the ridge', 'straw fluttering on cottage eaves'],
    zh: ['微风吹起屋顶的稻草', '茅草屋顶随风起伏', '风吹屋脊上的茅草', '屋檐草屑飘起'],
  },
  events: ['ambient.dust'], timing: 'loop', duration: 3, release: 0.65,
  extent: 2.08, extentMax: 2.9, center: [0.14, 0.17], kind: 'strips', objects: ['thatch', 'binding'],
  params: {
    span: { default: 1.65, min: 1.1, max: 2.05, about: 'Half the width of the thatch at the eaves.' },
    pitch: { default: 0.94, min: 0.62, max: 1.24, about: 'Drop from the ridge to the cut ends of the reeds.' },
    lift: { default: 1, min: 0.5, max: 1.32, about: 'How high the breeze lifts the tuft tips and loose stems.' },
    count: { default: 9, min: 4, max: 17, about: 'Loose stems picked up by the air each second.' },
    length: { default: 1, min: 0.62, max: 1.4, about: 'Length of the straws at the crest and in flight.' },
    drift: { default: 0.94, min: 0.45, max: 1.28, about: 'Speed of the crosswind carrying the straw away.' },
    curl: { default: 0.23, min: 0.09, max: 0.44, about: 'Height of the little waves in the passing air.' },
  },
  variants: {
    harvest: { about: 'Sunlit golden reeds scatter from a broad, low barn roof.', colors: ['#e5a440', '#8e4723', '#ffe090', '#fff5da'], params: { span: 2, pitch: 0.72, count: 14 } },
    hillHut: { about: 'A steep little roof sheds long stems that hang in the air.', params: { span: 1.14, pitch: 1.22, length: 1.34, lift: 1.28, drift: 0.53 }, speed: 0.8 },
    whisper: { about: 'Only a few short tips stir in a barely perceptible draft.', params: { count: 4, length: 0.74, lift: 0.56, drift: 0.6 }, parts: { breeze: { off: true } }, speed: 0.72 },
    furCape: { about: 'A gust rolls through a heavy fur cape as its bound tufts bend and spring back.', colors: ['#8b7355', '#4a3a2b', '#cdb590', '#f2e6d0'], params: { span: 1.34, pitch: 0.98, lift: 1.32, length: 0.86, drift: 0.62, curl: 0.12, count: 4 }, parts: { straw: { off: true }, breeze: { off: true }, binding: { off: true }, thatch: { size: 1.5 }, tips: { size: 1.55 } }, speed: 0.8 },
  },
  build(fx) {
    const { span, pitch, lift, count, length, drift, curl } = fx.p as Record<'span' | 'pitch' | 'lift' | 'count' | 'length' | 'drift' | 'curl', number>;
    const motion = fx.reduced ? 0.38 : 1;
    const power = Math.sqrt(fx.intensity);
    const phase = fx.rand.range(0, TAU);
    const close = {
      size: keys([0, 1], [0.26, 0.76], [0.68, 0], [1, 0]),
      alpha: keys([0, 1], [0.32, 1], [0.67, 0], [1, 0]),
    };
    const fixed = { head: 1, tail: 0, close, glow: 0 };
    const gust = (u: number, x: number) => 0.5 + 0.5 * Math.sin(TAU * u - 3.1 * x + phase);

    // Each fan of reeds hangs from the ridge. Only its unbound end can flex.
    const bundles = 28;
    for (let i = 0; i <= bundles; i++) {
      const x = 2 * i / bundles - 1;
      const drop = pitch * fx.rand.range(0.95, 1.09);
      const bow = fx.rand.range(-0.03, 0.03);
      fx.ribbon({ ...fixed, name: 'thatch', segments: 8,
        path: (s, u) => {
          const bend = motion * lift * gust(u, x) * s ** 4;
          return [span * x * (0.46 + 0.54 * s) + bow * Math.sin(Math.PI * s) + 0.096 * bend,
            -drop * s - 0.048 * (1 - x * x) + bend * 0.09];
        },
        width: 3.2 * span / bundles, taper: s => (0.61 + 0.55 * s) * (1 - 0.98 * s ** 12),
        color: i % 4 === 0 ? ['secondary', 'accent', 'primary'] : i % 3 === 0 ? 'secondary' : ['primary', 'primary', 'secondary'],
      });
    }
    for (const depth of [0.04, 0.58]) {
      fx.ribbon({ ...fixed, name: 'binding', segments: 20,
        path: (s, u) => {
          const flex = motion * lift * gust(u, 2 * s - 1) * (0.014 + depth * 0.036);
          return [span * (2 * s - 1) * (0.49 + 0.54 * depth) + flex,
            -depth * pitch - 0.065 * Math.sin(s * Math.PI) + flex];
        },
        width: depth < 0.1 ? 0.115 : 0.055, taper: s => 0.7 + 0.3 * Math.sin(Math.PI * s), color: 'secondary',
      });
    }

    // A travelling ripple opens the loose ends above the knot before they settle back.
    for (let i = 0; i < 17; i++) {
      const x = (i / 16 - 0.5) * 0.88;
      const reed = length * fx.rand.range(0.25, 0.52);
      const tilt = fx.rand.range(0.14, 0.58);
      fx.ribbon({ ...fixed, name: 'tips', segments: 8,
        path: (s, u) => {
          const angle = tilt + lift * motion * (0.85 * gust(u, x) - 0.22 * s);
          return [x * span + reed * s * Math.cos(angle), -0.055 + reed * s * Math.sin(angle) + 0.056 * Math.sin(Math.PI * s)];
        },
        width: 0.098 * power, taper: s => 1 - s ** 2, color: i % 3 ? 'accent' : 'primary',
      });
    }
    for (let j = 0; j < 2; j++) {
      fx.ribbon({ name: 'breeze', close, segments: 38,
        path: s => [span * (2.15 * s - 1.03), 0.62 + j * 0.27 + 0.31 * s + curl * Math.sin(TAU * s + j * 0.68)],
        head: u => clamp01(1.65 * u - j * 0.17), tail: u => clamp01(1.65 * u - 0.54 - j * 0.17),
        width: u => 0.086 * power * motion * Math.sin(Math.PI * u), taper: s => Math.sin(Math.PI * s),
        color: j ? 'accent' : ['secondary', 'primary', 'core'], glow: 0.09,
      });
    }
    const size = 0.054 * power / Math.sqrt(fx.look.chunk);
    fx.sprites({ name: 'straw', sprite: 'square', rate: count * fx.intensity, life: [1.12, 1.5], close,
      from: { shape: 'line', from: [-0.42 * span, 0.06], to: [0.32 * span, 0.1] },
      dir: 0.53, spread: 0.48, speed: [0.6 * drift * motion, 1.24 * drift * motion], drag: 0.46,
      gravity: -0.85 * lift * motion, wobble: { amp: 0.058 * motion, freq: 1.35 },
      rot: [-0.15, 0.74], spin: [-1.8 * motion, 1.54 * motion], aspect: [3.85 * length, 5.8 * length],
      size: [0.82 * size, 1.12 * size], sizeOver: keys([0, 0], [0.13, 1], [0.68, 0.96], [1, 0]),
      color: ['accent', 'primary', 'core', 'accent'], glow: 0.1,
    });
    fx.sound('wind', { volume: 0.14, loop: true });
  },
});
