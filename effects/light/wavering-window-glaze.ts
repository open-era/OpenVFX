import { defineEffect, fade, keys, type Fx } from '../../core/index.ts';
import { glazeCrest, glazeSlab, glazeWindow } from '../../shapes/glaze-window-waver.ts';

const params = {
  radius: { default: 2.35, min: 1.6, max: 3.1, about: 'Half-width of the glazed slab in world units.' },
  depth: { default: 0.74, min: 0.5, max: 0.94, about: 'Depth of the glazed slab toward the viewer relative to its width.' },
  panes: { default: 3, min: 2, max: 5, about: 'Number of panes across the reflected window.' },
  rows: { default: 2, min: 1, max: 3, about: 'Number of rows of panes in the reflected window.' },
  span: { default: 0.62, min: 0.4, max: 0.82, about: 'Size of the reflected window on the glaze.' },
  waver: { default: 0.85, min: 0.3, max: 1.5, about: 'How far the swells bend and stretch the reflected window.' },
  ripples: { default: 2.6, min: 1.2, max: 4.2, about: 'Number of swells across the glaze.' },
  sheen: { default: 0.9, min: 0.35, max: 1.5, about: 'Brightness of the glossy wave crests and glaze lip.' },
  echo: { default: 0.14, min: 0.04, max: 0.26, about: 'Offset of the faint inner double reflection.' },
  glints: { default: 10, min: 3, max: 24, about: 'Sparkles drifting above the glaze each second.' },
};

type P = keyof typeof params;

function wavering(fx: Fx<P>, calm: boolean) {
  const { radius, depth, panes, rows, span, waver, ripples, sheen, echo, glints } = fx.p;
  const k = Math.sqrt(fx.intensity);
  const W = radius * k;
  const H = W * depth;
  const phase = fx.rand.range(0, Math.PI * 2);
  const offX = fx.rand.range(-0.07, 0.07);
  const offY = fx.rand.range(-0.05, 0.05);
  const motion = calm ? 0.4 : 1;
  const wave = waver * (calm ? 0.42 : 1);
  const flat = fx.look.solid > 0;
  const surface = { space: 'ground' as const, size: [W, H] as const };
  const close = { size: keys([0, 1], [0.33, 0]) };

  // The thick glazed slab: convex, undulating, with a lit lip and broad glossy swells.
  fx.shape(glazeSlab, {
    ...surface, name: 'glaze', close,
    color: 'primary', color2: 'secondary', color3: 'accent', glow: 0.1,
    p: { sheen, ripples, waver: wave },
  });

  // Glossy highlight crests sliding along the swells of the glaze.
  fx.shape(glazeCrest, {
    ...surface, name: 'crests', close,
    color: 'accent', color2: 'core', glow: 0.35,
    p: { sheen, ripples, waver: wave },
  });
  // The reflected window: bright panes and dark mullions bent by the same swells.
  const windowP = {
    span, panes, rows, waver: wave, ripples, echo, sheen,
    shiftX: (u: number) => offX + 0.03 * wave * Math.sin(2 * Math.PI * u + phase + 1.7),
    shiftY: (u: number) => offY + 0.05 * wave * Math.sin(2 * Math.PI * u + phase),
  };
  // Light sinking through the clear coat returns a fainter, more bent second window behind the first.
  fx.shape(glazeWindow, {
    ...surface, name: 'ghost', close, alpha: flat ? 1 : 0.56,
    color: 'accent', color2: 'primary', color3: 'secondary', glow: 0.2,
    p: { ...windowP, ghost: 1 },
  });
  fx.shape(glazeWindow, {
    ...surface, name: 'reflection', close,
    color: 'core', color2: 'primary', color3: 'secondary', glow: 0.30,
    p: { ...windowP, ghost: 0 },
  });

  // Tiny sparkles in a thin volume above the glaze: they catch the window light and rise gently off it.
  fx.field({
    name: 'glints', space: 'ground', sprite: 'spark',
    rate: glints * fx.intensity * (calm ? 0.5 : 1),
    life: [0.75, 1.5],
    from: { shape: 'box', w: W * 1.45, h: H * 1.35 },
    from3d: { shape: 'box', at: [0, 0, 0.14], w: W * 1.45, h: H * 1.35, d: 0.3 },
    speed: [0.04, 0.24 * motion], gravityZ: -0.12, drag: 0.6, dragZ: 0.8,
    size: [0.06, 0.14], aspect: [1, 1.5],
    sizeOver: keys([0, 0], [0.18, 1], [0.72, 0.82], [1, 0]),
    alphaOver: fade(0.14, 0.42),
    color: ['core', 'accent', 'primary'], glow: 0.85,
    close: { size: keys([0, 1], [0.32, 0]) },
  });

  fx.sound('shimmer', { loop: true, pitch: 0.72, volume: 0.06 });
}

export default defineEffect({
  id: 'light.wavering-window-glaze',
  title: 'Wavering window reflection in glaze',
  category: 'light',
  use: 'Lay across a glazed ceramic slab or vessel shoulder to show a window reflection bending and wavering in thick glaze.',
  find: {
    en: [
      'window reflection wavering in glaze',
      'wavy window reflection on glazed ceramic',
      'distorted window reflection in glaze',
      'rippling window light on glazed tile',
      'shimmering window reflected in thick glaze',
    ],
    zh: ['釉面中摇晃的窗户倒影', '釉面窗影晃动', '陶釉上的扭曲窗影', '波动釉光窗格', '釉面反光窗影'],
  },
  events: ['ambient.fireflies'],
  timing: 'loop', duration: 6, release: 0.9, attack: 0.35,
  extent: 2.5, extentMax: 3.2,
  kind: 'reflect', objects: ['glaze'],
  params,
  variants: {
    porcelain: {
      about: 'A pale ivory-blue porcelain slab with a small, tight two-pane window and calm swells.',
      colors: ['#e8f4ff', '#7ba3c4', '#fffdf0', '#ffffff'],
      params: { panes: 2, rows: 2, span: 0.52, waver: 0.58, ripples: 2.2, sheen: 1.2, glints: 6 },
      speed: 0.85,
    },
    celadon: {
      about: 'A deep jade celadon glaze with slow broad waves dragging a wide four-pane window out of square.',
      colors: ['#9ff0d0', '#1f6b62', '#f4ffe6', '#ffffff'],
      params: { panes: 4, rows: 2, span: 0.76, waver: 1.32, ripples: 1.7, sheen: 1.08, echo: 0.19, glints: 14 },
      speed: 0.75,
    },
    nightWindow: {
      about: 'A warm lit house window shivering in a dark cobalt glaze sprinkled with bright sparkles.',
      colors: ['#ffd27a', '#2e2f6b', '#fff2c4', '#fffbe8'],
      params: { panes: 3, rows: 3, span: 0.56, waver: 1.02, ripples: 3.4, sheen: 0.72, glints: 22 },
      speed: 1.15,
    },
  },
  build(fx) { wavering(fx, false); },
  reduced(fx) { wavering(fx, true); },
});
