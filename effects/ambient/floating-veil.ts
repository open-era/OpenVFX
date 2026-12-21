import { defineEffect, fade, keys, type Fx } from '../../core/index.ts';
import { floatingVeil } from '../../shapes/floating-veil.ts';

type Controls = 'width' | 'drop' | 'folds' | 'billow' | 'drift' | 'trimWidth' | 'aura' | 'pulse' | 'pace' | 'glints';

function dress(fx: Fx<Controls>, calm: number): void {
  const { width, drop, folds, billow, drift, trimWidth, aura, pulse, pace, glints } = fx.p;
  const k = Math.sqrt(fx.intensity);
  const hw = width * 1.15 * k;
  const hh = drop * 1.15 * k;
  const cloth = { layer: 0, folds, billow, drift, trim: trimWidth, aura, pulse, pace: Math.round(pace), calm };
  const close = { size: keys([0, 1], [0.12, 0.96], [0.5, 0.55], [0.72, 0]) };
  // The halo is laid first so the cloth and its trim cover its inner spill.
  fx.shape(floatingVeil, {
    name: 'halo', dur: fx.duration, size: [hw, hh],
    color: 'accent', color2: 'core', color3: 'primary', glow: 0.65,
    p: { ...cloth, layer: 2 }, close,
  });
  fx.shape(floatingVeil, {
    name: 'veil', dur: fx.duration, size: [hw, hh],
    color: 'primary', color2: 'secondary', color3: 'accent', glow: 0.04,
    p: { ...cloth, layer: 0 }, close,
  });
  fx.shape(floatingVeil, {
    name: 'trim', dur: fx.duration, size: [hw, hh],
    color: 'accent', color2: 'core', color3: 'primary', glow: 0.9,
    p: { ...cloth, layer: 1 }, close,
  });
  // Sparkles drift up off the folds: buoyant, so the game's gravity and wind still act on them.
  fx.sprites({
    name: 'glints', sprite: 'flare', rate: glints * fx.intensity, life: [0.4, 0.8],
    from: { shape: 'box', w: 1.4 * width * k, h: 0.8 * drop * k },
    spread: 0.3, speed: [0.03, 0.14], gravity: -0.55, drag: 0.6,
    wobble: { amp: 0.05, freq: 2.2 }, spin: [-0.6, 0.6],
    size: [0.035, 0.075],
    color: ['core', 'accent', 'primary'], alphaOver: fade(0.16, 0.5), glow: 0.9,
    close: { size: keys([0, 1], [0.3, 0.8], [0.6, 0]) },
  });
  fx.sound('sparkle', { loop: true, volume: 0.35, pitch: 1.15 });
}

export default defineEffect({
  id: 'ambient.floating-veil',
  title: 'Floating veil with glowing edges',
  category: 'ambient',
  use: 'Place at the centre of a floating shroud, ghostly drapery or mystery veil so its sheer folds drift with a luminous embroidered trim and rising glints.',
  find: {
    en: ['floating veil with glowing edges', 'translucent veil', 'glowing trim cloth', 'floating shroud', 'luminous edged drapery'],
    zh: ['发光边缘的漂浮薄纱', '漂浮纱幔', '发光镶边面纱', '飘浮的透光薄纱'],
  },
  events: ['ambient.fireflies'],
  timing: 'loop',
  duration: 4,
  release: 0.7,
  attack: 0.3,
  extent: 1.6,
  extentMax: 2.1,
  elemental: true,
  kind: 'strips',
  objects: ['veil'],
  params: {
    width: { default: 1.3, min: 1, max: 1.75, about: 'Half-width of the veil cloth in units.' },
    drop: { default: 1.35, min: 0.9, max: 1.65, about: 'Half-height of the veil from its drape to the hem in units.' },
    folds: { default: 4, min: 2, max: 6, about: 'Number of pleats across the cloth.' },
    billow: { default: 0.16, min: 0.05, max: 0.26, about: 'Depth of the travelling waves along the folds and hem.' },
    drift: { default: 0.07, min: 0.02, max: 0.09, about: 'How far the veil floats and sways from its centre, as a share of its width.' },
    trimWidth: { default: 0.06, min: 0.035, max: 0.085, about: 'Thickness of the luminous trim running around the veil edges.' },
    aura: { default: 0.55, min: 0.2, max: 1, about: 'Strength and reach of the light spilling off the glowing trim.' },
    pulse: { default: 2, min: 1, max: 4, about: 'Number of bright light pulses that run around the trim.' },
    pace: { default: 1, min: 1, max: 3, about: 'Number of full billow and sway cycles the veil makes per loop.' },
    glints: { default: 14, min: 5, max: 30, about: 'Sparkles twinkling off the veil per second.' },
  },
  variants: {
    gildedVeil: {
      about: 'A wide, short festival veil with rich golden trim, dense glints and quick pulses.',
      colors: ['#ff3d7a', '#7a1f8a', '#ffd24a'], speed: 1.15,
      params: { width: 1.7, drop: 0.98, folds: 5, billow: 0.24, trimWidth: 0.08, glints: 24, pulse: 4, pace: 2 },
    },
    shroud: {
      about: 'A tall, narrow pale shroud that hangs low and drifts slowly with a wide soft aura.',
      colors: ['#9cc8ff', '#31386f', '#e9f8ff'], speed: 0.65,
      params: { width: 1.02, drop: 1.58, folds: 3, billow: 0.07, drift: 0.05, aura: 0.95, trimWidth: 0.05, glints: 8, pulse: 1 },
    },
    edgeOnly: {
      about: 'Only the glowing trim, its halo and sparkles, to lay over a veil the game draws itself.',
      parts: { veil: { off: true } },
      params: { trimWidth: 0.08, aura: 0.9, glints: 22, pulse: 3 },
    },
  },
  build(fx) {
    dress(fx, 1);
  },
  reduced(fx) {
    dress(fx, 0.25);
  },
});
