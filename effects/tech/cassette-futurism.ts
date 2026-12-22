import { bump, defineEffect, ease } from '../../core/index.ts';
import type { Role } from '../../core/index.ts';
import { glow } from '../../shapes/basic.ts';
import { crtCase, crtGlass, crtText } from '../../shapes/tech-crt.ts';

/** The whole play, in seconds: the case comes up cold, the tube warms, the text stands, the power goes. */
const DURATION = 3.2;
/** When the raster starts to swell. */
const START = 0.4;
/** The collapse at the end: the picture shrinks to a line, then to one bright point, then nothing. */
const OFF = 2.65;
const POP = 0.22;

const clamp01 = (x: number): number => Math.min(1, Math.max(0, x));

export default defineEffect({
  id: 'tech.cassette-futurism',
  title: 'Tube monitor warm-up',
  category: 'tech',
  kind: 'hud',
  objects: ['case'],
  use: 'A heavy glass monitor wakes up: a grey line swells into a raster and the first line of text stands out; play it on a terminal, a console or a ship computer.',
  find: {
    en: ['crt', 'monitor', 'terminal', 'warm up', 'power on', 'boot', 'retro computer', 'cassette futurism', 'phosphor', 'scanlines', 'tube', 'console'],
    zh: ['显像管', '显示器', '终端', '开机', '启动', '复古电脑', '荧光', '扫描线', '控制台'],
  },
  events: ['level.start', 'ui.ready', 'ui.confirm'],
  source: 'cassette-futurism/slow-tube-warm-up',
  timing: 'once',
  duration: DURATION,
  extent: 1.25,
  extentMax: 2.1,
  params: {
    warm: { default: 1, min: 0.5, max: 1.8, about: 'Seconds the tube takes to warm up from a thin grey line to a full lit screen; high is a slow, stubborn tube.' },
    glow: { default: 1, min: 0.3, max: 1.6, about: 'How brightly the phosphor burns: the screen, the halo it throws on the cabin and the lamp.' },
    lines: { default: 24, min: 12, max: 40, about: 'Scan lines across the glass; few are coarse bars, many a fine grain.' },
    scan: { default: 0.6, min: 0, max: 1, about: 'How dark the gaps between scan lines are; 0 for a clean screen with no lines.' },
    rows: { default: 6, min: 3, max: 7, about: 'Lines of text on the screen. Rounded to a whole number.' },
    typing: { default: 0.45, min: 0.15, max: 1.0, about: 'Seconds the first line takes to type itself in before the rest catch up.' },
    static: { default: 14, min: 2, max: 40, about: 'Flickering specks of snow while the tube warms.' },
    size: { default: 0.9, min: 0.6, max: 1.4, about: 'Size of the monitor, as a share of its usual size.' },
  },
  variants: {
    amber: {
      about: 'An amber monochrome terminal, warm and a little dim, like an old mainframe console.',
      colors: ['#ffb000', '#5a3a14', '#ff7a1a', '#fff0c0'], params: { glow: 0.9, lines: 30 },
    },
    ice: {
      about: 'A cold blue-white screen for a clean cabin computer or a deep-space terminal.',
      colors: ['#47e1ff', '#25466a', '#7aa8ff', '#effcff'], params: { warm: 0.7, scan: 0.35 },
    },
    stubborn: {
      about: 'A tired tube that takes ages to wake: slow warm-up, a dim screen and lots of snow.',
      params: { warm: 1.8, glow: 0.5, static: 36, typing: 1, scan: 0.9 },
    },
    mini: {
      about: 'A small status screen with three lines, a quick warm-up and no snow, for a corner of the interface.',
      params: { size: 0.65, rows: 3, warm: 0.6, static: 2, typing: 0.2 },
    },
    blazing: {
      about: 'An overdriven tube: white-hot phosphor, heavy halo and a storm of snow, for a surge or a hacked console.',
      colors: ['#7dff9a', '#1a5c3a', '#2bd4a0', '#f2fff4'], params: { glow: 1.6, static: 40, scan: 1, lines: 18 },
    },
    tvPowerOff: {
      about: 'A blue-white TV raster collapses to a bright horizontal line and then a single fading dot.',
      colors: ['#8dcaff', '#101824', '#586a7b', '#faffff'],
      params: { warm: 0.5, glow: 1.45, lines: 32, scan: 0.5, size: 1.12 },
      parts: { text: { off: true }, snow: { off: true } },
    },
    frozenGlow: {
      about: 'A frozen TV picture without text or snow whose pale glow slowly returns over a long, quiet warm-up.',
      colors: ['#9bd6ff', '#1a2c3e', '#5c8fbd', '#f6fcff'],
      params: { warm: 1.8, glow: 1.2, lines: 40, scan: 0.22, static: 2, typing: 1, size: 1.05 },
      speed: 0.7,
      parts: { text: { off: true }, snow: { off: true } },
    },
  },
  build(fx) {
    const S = fx.p.size;
    const W = fx.p.warm;
    const rows = Math.round(fx.p.rows);
    const flat = fx.look.solid > 0;
    const soft = fx.look.edge > 0.2;
    const chunk = Math.min(1.6, fx.look.chunk);
    const at = (t: number): number => t / DURATION;
    // Unrecoloured, a tube glows its own phosphor green; given colours, the phosphor is the main colour. The first
    // line is the hot core, and the rest of the text and the lamp take the accent so a list of colours shows in all.
    const phosphor: Role = fx.recoloured('glass') ? 'primary' : 'good';
    const textRest: Role = fx.recoloured('text') ? 'accent' : 'good';

    // Popping in and out is a solid grow and shrink, never a fade: flat themes have no see-through paint.
    const pop = (u: number): number => {
      const t = u * DURATION;
      const grow = t < POP ? ease.outBack(Math.max(0, t) / POP) : 1;
      const k = clamp01((t - (OFF + 0.28)) / 0.22);
      return grow * (1 - ease.in(k));
    };
    // The raster: swells over the warm-up, then collapses at the end into a line and a point.
    const swell = (u: number): number => {
      const t = u * DURATION;
      const up = clamp01((t - START) / W);
      const down = clamp01((t - OFF) / 0.28);
      return up * (1 - ease.out(down));
    };
    const first = (u: number): number => clamp01((u * DURATION - (START + 0.55 * W)) / fx.p.typing) * (u * DURATION < OFF ? 1 : 0);
    const rest = (u: number): number => clamp01((u * DURATION - (START + 0.55 * W + fx.p.typing * 0.6)) / (0.7 * W + 0.3)) * (u * DURATION < OFF ? 1 : 0);
    const glass = (u: number): number => clamp01((swell(u) - 0.55) / 0.45);
    const ledOn = (u: number): number => (u * DURATION > 0.2 ? 1 : 0.15);

    // The halo the phosphor throws on the cabin wall, soft themes only: flat ones cannot draw a soft light.
    if (soft) {
      fx.shape(glow, {
        name: 'halo', size: [1.15 * S + 0.2 * fx.p.glow, 0.95 * S + 0.2 * fx.p.glow], pos: [0, 0.07 * S, -0.35 * S], facing: 'upright', color: phosphor, color2: 'core', glow: 1,
        alpha: (u) => 0.3 * fx.p.glow * glass(u) * Math.min(1, pop(u) * 4), p: { power: 1.3 },
      });
    }

    // Hollow rear cabinet slices give the CRT real 3D casing depth and keep the glass opening completely clear,
    // so the phosphor-green screen colour and thin stand bars stay unchanged in both 2D and 3D.
    for (const [depth, shade] of [[-0.48, 0.2], [-0.36, 0.26], [-0.24, 0.32], [-0.12, 0.38]] as const) {
      fx.shape(crtCase, {
        name: 'case', pos: (u) => [0, 0, depth * S * pop(u)], facing: 'upright',
        size: (u) => S * pop(u), color: 'secondary', color2: 'accent', color3: 'core',
        glow: 0, p: { led: 0, shade },
      });
    }
    // The case, always there once it pops in; its lamp comes on first.
    fx.shape(crtCase, {
      name: 'case', pos: [0, 0, 0], facing: 'upright',
      size: (u) => S * pop(u), color: 'secondary', color2: 'accent', color3: 'core', glow: 0.4, p: { led: ledOn, shade: 0.5 },
    });
    // The tube: dark, then a thin grey line, then the raster swells and takes on the phosphor's colour.
    fx.shape(crtGlass, {
      name: 'glass', pos: (u) => [0, 0, -0.05 * S * pop(u)], facing: 'upright',
      size: (u) => S * pop(u), color: phosphor, color2: 'secondary', color3: 'core', glow: 0.3,
      p: { swell, glow: fx.p.glow, lines: Math.round(fx.p.lines / (flat ? chunk : 1)), scan: fx.p.scan, hot: (u: number) => clamp01((u * DURATION - OFF) / 0.18) },
    });
    // The text: the first line stands out before the rest of the glass catches up.
    fx.shape(crtText, {
      name: 'text', pos: (u) => [0, 0, 0.02 * S * pop(u)], facing: 'upright',
      size: (u) => S * pop(u), color: 'core', color2: textRest, glow: 0.8,
      p: { swell, first, rest, rows },
    });

    // Snow on the tube while the raster swells.
    fx.sprites({
      name: 'snow', at: at(START), dur: W + 0.2, sprite: 'mote', count: fx.p.static * fx.intensity, emit: W, life: [0.08, 0.2],
      from: { shape: 'box', w: 0.7 * S, h: 0.5 * S, at: [0, 0.07 * S] },
      depthOffset: (p) => (p.r[3] - 0.5) * 0.08 * S, speed: 0, size: [0.02 * S + 0.012, 0.04 * S + 0.02], sizeOver: bump(0.4),
      color: ['core', phosphor], glow: 1,
    });

    fx.light({
      name: 'lamp', pos: [0, 0.07 * S], color: phosphor, radius: 3 * S + 1,
      intensity: (u) => 0.9 * fx.p.glow * glass(u) * (u * DURATION < OFF + 0.2 ? 1 : 0),
    });

    fx.sound('charge', { at: START - 0.1, volume: 0.6 });
    fx.sound('pop', { at: OFF + 0.28, volume: 0.6 });
  },
});
