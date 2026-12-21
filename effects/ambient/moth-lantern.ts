import { defineEffect, keys, TAU } from '../../core/index.ts';
import { lanternCase, lanternGlass, lanternMoth, mothLight } from '../../shapes/moth-lantern.ts';

export default defineEffect({
  id: 'ambient.moth-lantern', title: 'Glowing moth in a hanging lantern', category: 'ambient',
  use: 'Centre on a hanging path light to show a single luminous moth keeping the lamp alight from within.',
  find: {
    en: ['moth glowing inside hanging lantern', 'fluttering moth in a glass lamp', 'pendant lantern lit by a moth', 'luminous insect behind glass'],
    zh: ['吊灯里发光的飞蛾', '悬挂的玻璃灯笼', '灯内振翅的夜蛾', '飞蛾照亮提灯'],
  },
  events: ['ambient.dust'], timing: 'loop', duration: 4, release: 0.65,
  kind: 'glow', objects: ['glass', 'frame', 'moth'], elemental: true,
  extent: 1.7, extentMax: 2.15,
  params: {
    size: { default: 1.7, min: 1.15, max: 2.15, about: 'Half height of the lantern including its hanging cord.' },
    width: { default: 1, min: 0.84, max: 1.23, about: 'Breadth of the glass chamber and flared metal cap.' },
    span: { default: 0.37, min: 0.24, max: 0.42, about: 'Open wing span as a share of the lantern height.' },
    beats: { default: 9, min: 4, max: 14, about: 'Wingbeats during each four-second hover.' },
    hover: { default: 0.1, min: 0.025, max: 0.145, about: 'Height of the moth’s excursions within the glass.' },
    swing: { default: 0.087, min: 0, max: 0.19, about: 'Swing angle in radians, 0 for a fixed lantern.' },
    radiance: { default: 0.78, min: 0.25, max: 1.2, about: 'Reach and strength of the light emitted by the moth.' },
  },
  variants: {
    amber: { about: 'A small amber travel lamp rocks briskly on its hook.', scale: 0.78,
      colors: ['#ff9638', '#732740', '#ffe379', '#fff9de'], params: { swing: 0.18, beats: 13, width: 0.87 } },
    moonSilk: { about: 'A broad moonlit lantern holds a pale blue moth with slow, sweeping wings.',
      colors: ['#62adff', '#453286', '#84ffed', '#edffff'], params: { width: 1.22, span: 0.415, beats: 4, radiance: 1.12 } },
    nightWatch: { about: 'A small green moth bobs up and down inside a stationary watch light.',
      colors: ['#269a8b', '#282750', '#b7ff59', '#ffffcb'], params: { swing: 0, hover: 0.144, span: 0.255, radiance: 0.5 } },
  },
  build(fx) {
    const { size, width, span, beats, hover, swing, radiance } = fx.p as Record<
      'size' | 'width' | 'span' | 'beats' | 'hover' | 'swing' | 'radiance', number>;
    const phase = fx.rand.angle();
    const start = fx.rand.angle();
    const motion = fx.reduced ? 0.14 : 1;
    const cycles = fx.reduced ? 2 : Math.round(beats);
    const wave = (u: number) => TAU * u + phase;
    const flap = (u: number) => 0.5 + 0.5 * Math.cos(cycles * TAU * u + start + 0.6 * Math.sin(3 * wave(u)));
    const pivot = {
      breadth: width,
      swing: (u: number) => motion * swing * Math.sin(2 * wave(u)),
    };
    const flight = {
      ...pivot,
      dx: (u: number) => motion * (0.472 - span) * 0.46 * Math.sin(2 * wave(u) + start),
      dy: (u: number) => motion * hover * (0.78 * Math.sin(3 * wave(u)) + 0.22 * Math.cos(5 * wave(u) + start)),
      shine: (u: number) => radiance * Math.sqrt(fx.intensity) * (0.92 + motion * (0.17 * Math.cos(3 * wave(u) - 0.5) - 0.13 * flap(u))),
    };
    // The panes, inner light and fittings share one pivot and contract together when the lamp goes out.
    const close = { size: keys([0, 1], [0.14, 0.97], [0.55, 0.29], [0.76, 0]) };
    fx.shape(lanternGlass, { name: 'glass', size, close, color: 'secondary', color2: 'primary', color3: 'accent',
      p: flight, glow: 0 });
    fx.shape(mothLight, { name: 'radiance', size, close, color: 'primary', color2: 'accent', color3: 'core',
      p: { ...flight, span }, glow: 0.8 });
    fx.light({ name: 'radiance', radius: size * 0.95, color: 'accent', intensity: flight.shine,
      close: { alpha: keys([0, 1], [0.52, 0]) } });
    fx.shape(lanternMoth, { name: 'moth', size, close, color: 'accent', color2: 'secondary', color3: 'core', glow: 0.18,
      p: { ...flight, span, fold: u => motion * flap(u), tilt: u => motion * 0.17 * Math.cos(2 * wave(u) + start) } });
    fx.shape(lanternCase, { name: 'frame', size, close, color: 'secondary', color2: 'primary', color3: 'accent',
      p: pivot, glow: 0 });
    fx.sound('whoosh', { loop: true, volume: 0.04, pitch: 1.85 });
  },
});
