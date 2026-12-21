import { defineEffect, ease } from '../../core/index.ts';
import { dryErase } from '../../shapes/whiteboard-wipe.ts';

export default defineEffect({
  id: 'ambient.whiteboard-wipe',
  title: 'Fading whiteboard streaks',
  category: 'ambient',
  use: 'Play over the centre of erased writing to leave faint dry-erase marker streaks that fade across the board.',
  find: {
    en: ['erased whiteboard streaks fading', 'dry erase marker residue', 'whiteboard eraser smear', 'ghost writing fading', 'felt wipe marks'],
    zh: ['白板擦痕渐隐', '白板笔残留', '擦除字迹', '板擦拖痕', '白板墨迹淡出'],
  },
  events: ['scene.change'],
  timing: 'once',
  duration: 1.6,
  center: [0, 1.18],
  extent: 2.25,
  extentMax: 3,
  kind: 'sweep',
  objects: [],
  params: {
    reach: { default: 2, min: 1.3, max: 2.65, about: 'Half the length of the area wiped, in units.' },
    pad: { default: 0.93, min: 0.58, max: 1.28, about: 'Half the height of the eraser impression in units.' },
    tracks: { default: 8, min: 4, max: 13, about: 'Number of felt grooves per pad half-height.' },
    bow: { default: 0.32, min: -0.48, max: 0.48, about: 'Curvature of the wipe in pad heights, positive for raised ends.' },
    slant: { default: 0.09, min: -0.32, max: 0.32, about: 'Angle of the wipe in radians.' },
    ink: { default: 1, min: 0.78, max: 1.19, about: 'How much pigment remains in the grooves after wiping.' },
    linger: { default: 0.96, min: 0.62, max: 1, about: 'Fraction of the play taken by the last streaks to clear.' },
  },
  variants: {
    quickRub: { about: 'A short, tilted scrub clears one small correction.', params: { reach: 1.35, pad: 0.64, slant: -0.28, tracks: 5, linger: 0.62 } },
    blueGhost: { about: 'Old blue marker leaves a broad, stubborn stain on a light board.', colors: ['#32649b', '#152d68', '#527cb5'], params: { ink: 1.17, pad: 1.22, linger: 1 }, speed: 0.76 },
    longSwipe: { about: 'A long, narrow wipe curves down at both ends and leaves fine lines.', params: { reach: 2.6, pad: 0.65, bow: -0.46, tracks: 11, slant: 0.02 } },
    thumbStreak: {
      about: 'A thumb leaves a narrow streak of ground spice that fades on a pestle.',
      colors: ['#be602c', '#74351f', '#dfac6c'], scale: 0.78,
      params: { reach: 2.54, pad: 0.58, bow: 0.24, slant: 0.22, tracks: 4, ink: 1.19, linger: 1 },
      parts: { writing: { off: true }, grooves: { off: true } },
    },
  },
  build(fx) {
    const { reach, pad, tracks, bow, slant, ink, linger } = fx.p as Record<
      'reach' | 'pad' | 'tracks' | 'bow' | 'slant' | 'ink' | 'linger', number>;
    const k = Math.sqrt(fx.intensity);
    const grain = fx.rand.range(2, 21);
    const rot = slant + fx.rand.range(-0.04, 0.04);
    const drag = fx.rand.sign();
    const travel = fx.reduced ? 0 : 1;
    // Keep the wipe upright on its receiving surface, including the ghost ink beneath the felt ridges.
    const height = k * (pad + reach * Math.abs(Math.sin(slant)) + 0.07);
    fx.sound('hit', { at: 0, volume: 0.12, pitch: 0.76 });
    for (const [name, layer, color, life] of [
      ['smear', 1, 'primary', 0.88],
      ['writing', 0, 'secondary', 0.72],
      ['grooves', 2, 'accent', 1],
    ] as const) {
      fx.shape(dryErase, {
        facing: 'upright', pos: [0, height, layer * 0.008 * pad * k],
        name, color, color2: 'secondary', size: [reach*k, pad*k], rot, dur: 1.6*linger*life, glow: 0,
        alpha: fx.look.solid > 0 ? 1 : u => 1 - ease.smooth(Math.max(0, (u - 0.7) / 0.3)),
        p: { layer, grain, bow, tracks, ink, drag, travel, age: u => 0.32*u + 0.96*u*u*u },
      });
    }
  },
});
