import { defineEffect, keys, TAU } from '../../core/index.ts';
import type { Vec3 } from '../../core/index.ts';
import { glassFins } from '../../shapes/glass-fins.ts';

export default defineEffect({
  id: 'ambient.glass-fin-flutter',
  title: 'Clear glass fins fluttering',
  category: 'ambient',
  use: 'Attach at the shoulders of a swimming creature seen from above to give it a pair of fluttering glass fins.',
  find: {
    en: ['clear glass fins fluttering', 'translucent fish fins', 'crystal pectoral fins', 'rippling glass fins'],
    zh: ['透明玻璃鱼鳍扇动', '水晶胸鳍', '半透明鱼鳍摆动'],
  },
  events: ['buff.defense'],
  timing: 'loop', duration: 2, release: 0.38,
  extent: 1.75, extentMax: 2.35,
  kind: 'figure', objects: ['membrane', 'rays'], elemental: true,
  params: {
    span: { default: 1.75, min: 1.1, max: 2.35, about: 'Half span of the outstretched fins in units.' },
    spread: { default: 1.42, min: 1, max: 1.78, about: 'Angle between the leading and trailing fin rays in radians.' },
    rays: { default: 5, min: 3, max: 8, about: 'Number of scalloped panels per fin.' },
    flex: { default: 0.29, min: 0.12, max: 0.42, about: 'How deeply each fin bends on the return stroke.' },
    beats: { default: 4, min: 2, max: 6, about: 'Whole fin beats in each two-second cycle.' },
    notch: { default: 0.065, min: 0.015, max: 0.12, about: 'Depth of the scallops between the ray tips.' },
    rim: { default: 0.026, min: 0.018, max: 0.046, about: 'Thickness of the glass edge and ribs relative to span.' },
    shine: { default: 0.065, min: 0.032, max: 0.12, about: 'Breadth of the sliding pair of reflections.' },
  },
  variants: {
    veil: { about: 'Broad, slow fans for an idle swimmer.', params: { spread: 1.76, rays: 7, beats: 2, flex: 0.16, span: 2.2 } },
    dart: { about: 'Short narrow fins beating fast for a sprint.', params: { span: 1.2, spread: 1.05, rays: 3, beats: 6, flex: 0.4 } },
    cutCrystal: { about: 'Deeply notched facets with heavy polished edges for a crystalline armor buff.', params: { rays: 4, rim: 0.043, shine: 0.105, notch: 0.118 }, colors: ['#5fdbff', '#5050c9', '#deafff', '#fbffff'] },
    turquoiseFin: { about: 'Turquoise fins flaring wide in a pair with bright dappled glints for a spotted reef fish.', params: { spread: 1.76, span: 2, rays: 6, beats: 3, flex: 0.36, notch: 0.108, shine: 0.1 }, colors: ['#40e0d0', '#1fbfb8', '#c8fff9', '#ffffff'] },
  },
  build(fx) {
    const { span, spread, rays, flex, beats, notch, rim, shine } = fx.p as Record<
      'span' | 'spread' | 'rays' | 'flex' | 'beats' | 'notch' | 'rim' | 'shine', number>;
    const start = fx.rand.next() * TAU;
    const cycles = fx.reduced ? 1 : Math.round(beats);
    const phase = (u: number) => start + TAU * cycles * u;
    const surface = {
      phase,
      spread, rays: Math.round(rays), flex: fx.reduced ? flex * 0.22 : flex, notch,
      strokeSize: rim * Math.sqrt(fx.look.chunk), shine,
    };
    const size = span * Math.sqrt(fx.intensity);
    const shell = { size, close: { size: keys([0, 1], [0.18, 0.87], [0.72, 0]) } };
    for (const side of [-1, 1]) {
      // Each fin stands on its own swept-back, slightly tilted glass plane; the two shoulders sit
      // on different depth lanes and every beat sweeps its fin forward and back through space.
      const facing: Vec3 = side > 0 ? [0.5178, 0.1792, 0.8365] : [-0.2808, 0.1805, 0.9426];
      const pos = (u: number): Vec3 => [0, 0, size * (-side * 0.09 + 0.14 * Math.sin(phase(u) + side * 0.25))];
      const fin = { ...shell, pos, facing };
      fx.shape(glassFins, { ...fin, name: 'membrane', color: 'primary', color2: 'secondary', color3: 'accent',
        glow: 0.14, p: { ...surface, side, pass: 0 } });
      fx.shape(glassFins, { ...fin, name: 'rays', color: 'secondary', color2: 'accent',
        glow: 0.28, p: { ...surface, side, pass: 1 } });
      fx.shape(glassFins, { ...fin, name: 'reflections', color: 'accent', color2: 'core',
        glow: 0.45, p: { ...surface, side, pass: 2 } });
    }
    fx.sound('shield', { volume: 0.22 });
  },
});
