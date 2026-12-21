import { defineEffect, keys } from '../../core/index.ts';
import type { Fx, Vec3 } from '../../core/index.ts';
import { stormProjection } from '../../shapes/lightning-window.ts';

type Controls = 'span' | 'lean' | 'rows' | 'bars' | 'forkWidth' | 'echo' | 'linger';
const duration = 1.05;

// 3D-first: the storm light is a window standing in space, not a card. The cast mullion shadow sits on the
// wall plane a little behind the lit glass, the glowing panes hold the wall plane facing the default viewer,
// and the reflected fork floats on its own lane in front, turned toward the room. The wall normal is tilted
// back to face the room's viewer at the same elevation the floor view looks from.
const WALL: Vec3 = [0, 0.43, 0.9];
const REFLECTION: Vec3 = [0.14, 0.5, 0.86];
const SHADOW_Z = -0.08;
const PANES_Z = 0;
const LIGHTNING_Z = 0.34;

function project(fx: Fx<Controls>, calm: boolean) {
  const { span, lean, rows, bars, forkWidth, echo, linger } = fx.p;
  const size = span * Math.sqrt(fx.intensity);
  const strike = fx.rand.range(-0.18, 0.18);
  const peak = calm ? keys([0, 0.28], [0.28, 0.68], [linger, 0.15], [1, 0])
    : keys([0, 0.4], [0.055, 1], [0.22, 0.17], [echo, 0.91], [linger, 0.14], [1, 0]);
  const fade = keys([0, 1], [linger - 0.12, 1], [0.94, 0], [1, 0]);
  // In a flat style, let darkness reclaim each pane from its edges.
  const close = (u: number) => fx.look.solid * 0.31 * (1 - fade(u));
  const alpha = (u: number) => fx.look.solid > 0 ? (fade(u) > 0 ? 1 : 0) : (0.45 + 0.55 * peak(u)) * fade(u);
  const p = { lean, rows: Math.round(rows), bars, strike, width: forkWidth, power: peak, close };
  fx.shape(stormProjection, {
    name: 'shadow', dur: duration, size, color: 'dark', alpha, glow: 0,
    pos: [0, 0, SHADOW_Z], facing: WALL, p: { ...p, layer: 0 },
  });
  fx.shape(stormProjection, {
    name: 'panes', dur: duration, size, color: 'primary', color2: 'secondary', color3: 'accent',
    alpha, glow: 0.16, pos: [0, 0, PANES_Z], facing: WALL, p: { ...p, layer: 1 },
  });
  fx.shape(stormProjection, {
    name: 'lightning', dur: duration, size, color: 'core', color2: 'secondary',
    alpha, glow: 0.12, pos: [0, 0, LIGHTNING_Z], facing: REFLECTION, p: { ...p, layer: 2 },
  });
  fx.sound('thunder', { at: echo * duration, volume: 0.52, pitch: fx.rand.range(0.82, 1.08) });
}

export default defineEffect({
  id: 'light.lightning-window',
  title: 'Lightning-lit window shadow',
  category: 'light',
  kind: 'shadow',
  objects: [],
  use: 'Place on an interior wall where lightning casts the shadow of window bars before the thunder rolls.',
  find: {
    en: ['lightning lit window shadow', 'storm light through glass', 'lightning flash indoors', 'window pane shadows', 'thunderstorm window reflection'],
    zh: ['闪电照亮的窗影', '雷雨窗影', '窗格投影', '室内闪电'],
  },
  events: ['weather.thunder'],
  timing: 'once',
  duration,
  extent: 2.6,
  extentMax: 3.4,
  params: {
    span: { default: 2.6, min: 1.7, max: 3.4, about: 'Half the size of the projected light field in units.' },
    lean: { default: 0.29, min: -0.36, max: 0.36, about: 'Direction and slope of the shadow on the wall.' },
    rows: { default: 3, min: 2, max: 5, about: 'Number of horizontal rows of panes.' },
    bars: { default: 0.035, min: 0.018, max: 0.067, about: 'Width of the dark divisions between panes.' },
    forkWidth: { default: 0.027, min: 0.012, max: 0.055, about: 'Thickness of the lightning reflected in the light.' },
    echo: { default: 0.36, min: 0.27, max: 0.47, about: 'Fraction of the play before the return stroke and thunder.' },
    linger: { default: 0.69, min: 0.56, max: 0.83, about: 'How long the afterglow holds as a fraction of the play.' },
  },
  variants: {
    attic: {
      about: 'A small, low window throws a violet cross shadow.',
      colors: ['#b9a0ff', '#4d49b9', '#e88ffd'], params: { rows: 2, lean: -0.28, span: 1.85, bars: 0.057 },
    },
    factory: {
      about: 'A high factory window cuts a green flash into ten thin panes.',
      colors: ['#7bffdf', '#2b718d', '#b6efcd'], params: { rows: 5, lean: 0.02, bars: 0.022, span: 3.12 },
    },
    heatLightning: {
      about: 'A broad amber fork lights up heavy bars and lingers in the room.',
      colors: ['#ffc471', '#da535a', '#ff883f'], params: { forkWidth: 0.053, bars: 0.063, linger: 0.82, echo: 0.45 },
    },
    rainSoaked: {
      about: 'Cold blue storm light flashes a thin white bolt through ten rain-darkened panes.',
      colors: ['#cfe8ff', '#0c2850', '#2b7fcf'],
      params: { rows: 5, bars: 0.019, forkWidth: 0.022, lean: -0.02, span: 2.9, echo: 0.29, linger: 0.6 },
      glow: 1.3,
      parts: { panes: { saturation: 1.45, brightness: 1.08 }, lightning: { brightness: 1.5, glow: 1.6 } },
    },
    chimeQuiver: {
      about: 'Pale silver-gold window light shivers in quick double flickers as the thunder turns into ringing chimes.',
      colors: ['#eef4ff', '#4d4a6b', '#ffcc5c'],
      params: { bars: 0.055, lean: 0.08, span: 2.3, forkWidth: 0.021, echo: 0.27, linger: 0.56 },
      saturation: 1.1,
      glow: 1.35,
      pitch: 1.35,
      sounds: { thunder: 'chime' },
      parts: { shadow: { brightness: 0.82 }, panes: { brightness: 1.05 }, lightning: { brightness: 1.6, glow: 1.55 } },
    },
    sharpGlass: {
      about: 'Fine dark bars and a hairline white bolt snap sharply across pale glass.',
      colors: ['#ffffff', '#7fb6c8', '#c9f4ff'],
      params: { bars: 0.018, forkWidth: 0.012, rows: 5, lean: -0.03, span: 3.24, echo: 0.28, linger: 0.57 },
      edge: 0.08,
      glow: 0.8,
      parts: { shadow: { brightness: 1.35 }, panes: { saturation: 1.25, brightness: 1.15 }, lightning: { brightness: 1.75, glow: 1.2 } },
    },
    emptyFrames: {
      about: 'Bare dark window frames cast thick hollow shadows that deepen and linger on the wall.',
      colors: { primary: '#4b5c7d', secondary: '#222e48', accent: '#394765', core: '#5e7196', dark: '#02040a' },
      params: { rows: 2, bars: 0.067, lean: 0.18, span: 2.95, echo: 0.27, linger: 0.83, forkWidth: 0.03 },
      saturation: 0.75,
      glow: 0.4,
      speed: 0.8,
      parts: { lightning: { off: true }, shadow: { brightness: 0.85 } },
    },
    skaterFlash: {
      about: 'A fast neon flash slashes across slanted bar shadows as if a skater flashed past the shade.',
      colors: { primary: '#35e8ff', secondary: '#14103e', accent: '#ff3b9a', core: '#ffffff', dark: '#050512' },
      params: { rows: 4, bars: 0.055, lean: -0.36, span: 2.55, forkWidth: 0.038, echo: 0.29, linger: 0.58 },
      glow: 0.95,
      saturation: 1.3,
      parts: {
        shadow: { brightness: 1.1 },
        panes: { brightness: 1.05, saturation: 1.35 },
        lightning: { brightness: 1.6, glow: 1.45, offset: [0.08, -0.05], rotation: -0.42, stretch: [1.2, 1.05], speed: 1.3, delay: -0.03 },
      },
    },
  },
  build(fx) { project(fx, false); },
  reduced(fx) { project(fx, true); },
});
