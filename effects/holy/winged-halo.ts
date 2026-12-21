import { defineEffect } from '../../core/index.ts';
import { ring } from '../../shapes/basic.ts';

function smooth(t: number) {
  const v = Math.min(1, Math.max(0, t));
  return v * v * (3 - 2 * v);
}

export default defineEffect({
  id: 'holy.winged-halo',
  title: 'Glowing ring linking outstretched wings',
  category: 'holy',
  use: 'Center the ring behind a hero’s shoulders when a heavy holy strike unleashes wings of light.',
  find: {
    en: ['glowing ring linking outstretched wings', 'winged halo', 'angel wings unfurl', 'radiant feathered crest', 'divine blessing'],
    zh: ['光环连接展开的双翼', '天使光翼', '羽翼展开', '圣光祝福'],
  },
  events: ['hit.heavy'],
  timing: 'once', duration: 1.65, elemental: true,
  extent: 3.35, extentMax: 4.25,
  kind: 'glyph', objects: [],
  params: {
    radius: { default: 0.69, min: 0.48, max: 0.93, about: 'Radius of the open halo between the wings.' },
    width: { default: 0.15, min: 0.1, max: 0.23, about: 'Thickness of the luminous band.' },
    span: { default: 2.35, min: 1.65, max: 2.95, about: 'Reach of each wing from the halo to its longest tip.' },
    sweep: { default: 1.32, min: 0.78, max: 1.85, about: 'Height of the highest flight feather above the hinge.' },
    feathers: { default: 6, min: 4, max: 8, about: 'Number of long feathers fanning out on either side.' },
    spread: { default: 0.72, min: 0.46, max: 1, about: 'Depth of the trailing feathers below the hinge.' },
    unfurl: { default: 0.27, min: 0.15, max: 0.41, about: 'Fraction of the play spent opening the wings.' },
    sparks: { default: 16, min: 6, max: 30, about: 'Total dust sparks shaken from both hinges.' },
  },
  variants: {
    ascendant: { about: 'Long raised golden wings for a grand ascension.', colors: ['#ffbf45', '#c14a1e', '#fff29f'], params: { sweep: 1.85, span: 2.92, feathers: 8, sparks: 28 } },
    brooch: { about: 'A small silver crest with short wings for a rank badge.', scale: 0.68, colors: ['#72c8ff', '#4357a7', '#dbfff7'], params: { radius: 0.89, span: 1.69, feathers: 4, sweep: 0.89, width: 0.22 } },
    dusk: { about: 'A slow violet blessing with low sweeping tips and no drifting dust.', speed: 0.77, colors: ['#b182ff', '#561ba9', '#ff87ce'], parts: { dust: { off: true } }, params: { sweep: 0.79, spread: 0.98, unfurl: 0.4 } },
  },
  build(fx) {
    const { radius, width, span, sweep, feathers, spread, unfurl, sparks } = fx.p as Record<
      'radius' | 'width' | 'span' | 'sweep' | 'feathers' | 'spread' | 'unfurl' | 'sparks', number>;
    const k = Math.sqrt(fx.intensity);
    const n = Math.round(feathers);
    const phase = fx.rand.range(0, Math.PI * 2);
    const flat = fx.look.solid > 0;
    const seal = (u: number) => k * smooth(u / 0.14) * (1 - smooth((u - 0.72) / 0.21));
    const reach = (u: number) => smooth((u - 0.04) / unfurl) * (1 - smooth((u - 0.64) / 0.25));
    const hinge = (u: number) => radius * seal(u);
    const finish = (u: number) => 1 - smooth((u - 0.8) / 0.12);

    // The feathers fold into the two hinges before the empty ring closes.
    for (const side of [-1, 1]) {
      for (let i = n - 1; i >= 0; i--) {
        const f = i / (n - 1);
        const length = span * (1 - 0.63 * Math.pow(f, 1.45));
        const tip = sweep * (1 - f) - spread * f;
        const breadth = (sweep + spread) / (n - 1);
        fx.ribbon({ alpha: finish,
          name: 'wings', segments: 16, color: ['secondary', 'primary', 'accent'], glow: 0.26,
          width: u => breadth * 0.87 * reach(u) * seal(u),
          taper: s => Math.pow(Math.sin(Math.PI * s), 0.72) * (1.21 - 0.46 * s),
          path: (s, u) => {
            const open = reach(u);
            const bend = Math.sin(Math.PI * s) * (0.16 - 0.51 * s + 0.14 * f);
            const wave = 0.13 * Math.sin(phase + u * 8 - s * 2 - f) * s;
            const y = tip * s + bend + wave - (1 - open) * 0.68 * s;
            return [side * (hinge(u) + s * length * open * seal(u)), y * open * seal(u)];
          },
        });
      }
      // Short overlapping coverts catch the light above the flight feathers.
      for (let j = 0; j < 3; j++) {
        fx.ribbon({ alpha: finish,
          name: 'coverts', segments: 12, color: ['core', 'accent', 'primary'], glow: 0.45,
          width: u => 0.25 * reach(u) * seal(u), taper: s => Math.sin(Math.PI * Math.pow(s, 0.76)),
          path: (s, u) => {
            const r = reach(u) * seal(u);
            const y = s * (sweep * 0.52 - j * 0.29) + 0.19 * Math.sin(Math.PI * s);
            return [side * (hinge(u) + r * span * (0.61 - j * 0.095) * s), r * y];
          },
        });
      }
      fx.sprites({
        name: 'dust', at: 1.65 * unfurl, sprite: 'mote', count: Math.round(sparks * 0.5 * fx.intensity),
        from: { shape: 'point', at: [side * (radius + span * 0.2) * k, 0] }, emit: 0.14, life: [0.4, 0.64],
        dir: side > 0 ? 0 : Math.PI, spread: 3.1, speed: [2.2 * k, 4.2 * k], gravity: 3.8 * k, drag: 1.5,
        size: [0.055 * k, 0.115 * k], sizeOver: t => Math.sin(Math.PI * t), color: ['core', 'accent', 'primary'], glow: 0.84,
      });
    }

    for (const band of flat ? [0, 1] : [0, 1, 2]) {
      const thickness = width * (band === 0 ? (flat ? 1.65 : 2.1) : band === 1 ? 1 : 0.42);
      const box = radius * 1.5 + thickness * 1.6;
      fx.shape(ring, {
        name: 'halo', size: u => box * seal(u), color: band === 0 ? 'secondary' : band === 1 ? 'primary' : 'core',
        alpha: band === 0 && !flat ? 0.43 : 1, glow: band === 0 ? 0.4 : 0.92,
        p: { radius: radius / box, width: thickness / box },
      });
    }
    for (const side of [-1, 1]) {
      fx.ribbon({ alpha: finish,
        name: 'clasps', segments: 8, color: ['primary', 'core', 'accent'], glow: 0.8,
        width: u => (2 * width + 0.12) * seal(u), taper: s => 1 - Math.abs(2 * s - 1),
        path: (s, u) => [side * hinge(u), (s - 0.5) * (width * 2 + 0.44) * seal(u)],
      });
    }
    fx.sound('hit', { at: 1.65 * unfurl, volume: 0.26, pitch: 1.6 });
  },
});
