import { defineEffect, ease } from '../../core/index.ts';
import { pressedNote } from '../../shapes/crumpled-paper-unroll.ts';

export default defineEffect({
  id: 'ambient.crumpled-paper-unroll', category: 'ambient', title: 'Crumpled paper unrolling fast',
  use: 'Play at the centre of a clue reveal when a crushed paper ball springs open into a wrinkled note.',
  find: {
    en: ['crumpled paper unrolling fast', 'uncrumple a paper ball', 'scrunched note snaps open', 'rapidly flatten a wrinkled sheet', 'unfold balled up letter'],
    zh: ['皱纸团快速展开', '揉成团的纸摊开', '纸球展开成信纸', '迅速抚平皱纸', '展开纸条'],
  },
  timing: 'once', duration: 1.05, events: ['level.complete'], kind: 'peel', objects: ['paper', 'curl'],
  extent: 2.08, extentMax: 2.71,
  params: {
    size: { default: 1.95, min: 1.3, max: 2.55, about: 'Half-size of the frame around the opened sheet in units.' },
    height: { default: 0.56, min: 0.36, max: 0.72, about: 'Half-height of the flat paper relative to the frame.' },
    wad: { default: 0.27, min: 0.19, max: 0.36, about: 'Radius of the initial ball relative to the frame.' },
    release: { default: 0.43, min: 0.31, max: 0.59, about: 'Fraction of the play before the last fold springs flat.' },
    crush: { default: 0.87, min: 0.38, max: 1.2, about: 'Depth of the creases and roughness of the balled edges.' },
    curl: { default: 0.18, min: 0.1, max: 0.27, about: 'Width of the moving roll and the turned-down corner.' },
    lines: { default: 4, min: 2, max: 6, about: 'Number of handwritten lines caught between the folds.' },
  },
  variants: {
    receipt: { about: 'A tightly squeezed narrow receipt flicks open in a hurry.', speed: 1.27, params: { size: 1.68, height: 0.37, wad: 0.2, release: 0.32, lines: 3 } },
    oldLetter: { about: 'An old cream letter opens reluctantly with deep creases and a bent corner.', colors: { primary: '#d7af73', secondary: '#623923', core: '#fff1ce' }, params: { height: 0.68, curl: 0.26, release: 0.58, crush: 1.17, lines: 6 } },
    sketchbook: { about: 'A large blank drawing page springs out of a loosely crushed ball.', parts: { writing: { off: true } }, params: { size: 2.42, height: 0.71, wad: 0.35, crush: 0.52, curl: 0.12 } },
  },
  build(fx) {
    const { size, height, wad, release, crush, curl, lines } = fx.p as Record<'size' | 'height' | 'wad' | 'release' | 'crush' | 'curl' | 'lines', number>;
    const lean = fx.rand.range(-0.115, 0.095);
    const calm = fx.reduced;
    const smooth = (t: number) => ease.smooth(Math.max(0, Math.min(1, t)));
    const open = (u: number) => calm ? 0.57 + 0.43 * smooth(u / 0.63) : smooth((u - 0.065) / (release - 0.065));
    const frame = size * Math.pow(fx.intensity, 0.3);
    const sheet = {
      size: (u: number) => frame * (1 - smooth((u - 0.7) / 0.265)) * (calm ? 1 : 1 + 0.045 * Math.sin(6.28 * (u - release)) * (1 - smooth((u - release) / 0.26))),
      rot: (u: number) => lean + (calm ? 0 : (1 - open(u)) * (0.39 - 0.65 * open(u))), glow: 0,
    };
    const p = { open, height, wad, crush, curl, lines: Math.round(lines) };
    fx.shape(pressedNote, { ...sheet, name: 'paper', pos: [0, 0, 0], facing: 'upright', color: 'core', color2: 'primary', color3: 'secondary', p: { ...p, pass: 0 } });
    fx.shape(pressedNote, { ...sheet, name: 'writing', pos: [0, 0, 0.025], facing: 'upright', color: 'secondary', color2: 'primary', p: { ...p, pass: 1 } });
    fx.shape(pressedNote, { ...sheet, name: 'curl', pos: (u: number) => [0, 0, 0.065 + 0.08 * (1 - open(u))], facing: 'upright', color: 'secondary', color2: 'primary', color3: 'core', p: { ...p, pass: 2 } });
    fx.sound('sweep', { at: 0.08, pitch: 1.48, volume: 0.34 });
    fx.sound('sweep', { at: release * 0.83, pitch: 1.12, volume: 0.18 });
  },
});
