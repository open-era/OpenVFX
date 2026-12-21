import { defineEffect, ease } from '../../core/index.ts';
import { inkRipple } from '../../shapes/paper-ink-ripple.ts';

const smooth = (x: number) => ease.smooth(Math.max(0, Math.min(1, x)));

export default defineEffect({
  id: 'ambient.paper-ink-ripple',
  title: 'Paper tap with trembling ink',
  category: 'ambient',
  use: 'Play at the centre of a tapped note to send a ripple through the page and shake its handwriting.',
  find: {
    en: ['paper tap ripple shaking ink', 'trembling handwriting', 'tap a note', 'wave through paper', 'ink marks wobble', 'notebook ripple'],
    zh: ['轻敲纸张墨迹震动', '纸面波纹', '字迹颤动', '点按便签', '墨水涟漪'],
  },
  events: ['pickup.item'],
  timing: 'once', duration: 1.35,
  extent: 2.15, extentMax: 2.85,
  kind: 'rings', objects: ['paper'],
  params: {
    size: { default: 2, min: 1.35, max: 2.65, about: 'Half-size of the frame around the note in units.' },
    rows: { default: 5, min: 3, max: 7, about: 'Number of handwritten lines below the heading.' },
    nib: { default: 1, min: 0.68, max: 1.5, about: 'Width of the pen stroke relative to a medium nib.' },
    bend: { default: 0.058, min: 0.018, max: 0.085, about: 'Lift of the page and shake of the ink in frame radii.' },
    spacing: { default: 0.32, min: 0.22, max: 0.46, about: 'Distance in frame radii between the crest and its echo.' },
    travel: { default: 0.52, min: 0.33, max: 0.62, about: 'Fraction of the play for the ripple to cross a frame radius.' },
    blot: { default: 0.112, min: 0.067, max: 0.18, about: 'Radius of the wet ink spot at the tap in frame radii.' },
  },
  variants: {
    ledger: {
      about: 'A blue ruled ledger with fine writing shivers under a light touch.',
      colors: { primary: '#ffefd1', secondary: '#1d3458', accent: '#3783bd', core: '#fffdf2' },
      params: { rows: 7, nib: 0.77, bend: 0.032, blot: 0.07, spacing: 0.23 },
    },
    stamp: {
      about: 'A heavy red stamp buckles a short, boldly lettered notice.',
      colors: { primary: '#ffda94', secondary: '#472127', accent: '#d02b2b', core: '#fff5dc' },
      params: { rows: 3, nib: 1.44, bend: 0.082, blot: 0.18, travel: 0.36 },
    },
    midnight: {
      about: 'A slow, broad wave shakes pale handwriting on dark stationery.',
      colors: { primary: '#242041', secondary: '#fff2be', accent: '#939bff', core: '#554569' },
      params: { rows: 4, spacing: 0.45, travel: 0.61, size: 2.32 }, speed: 0.78,
    },
  },
  build(fx) {
    const { size, rows, nib, bend, spacing, travel, blot } = fx.p as Record<
      'size' | 'rows' | 'nib' | 'bend' | 'spacing' | 'travel' | 'blot', number>;
    const hand = fx.rand.range(1, 45);
    const tilt = fx.rand.range(-0.14, -0.045);
    const scale = size * Math.pow(fx.intensity, 0.24);
    const common = {
      size: (u: number) => scale * (1 - 0.09 * (1 - smooth(u / 0.12))) * (1 - smooth((u - 0.72) / 0.255)),
      rot: tilt, glow: 0,
    };
    const p = {
      hand, rows: Math.round(rows), nib, spacing, blot,
      bend: bend * (fx.reduced ? 0.16 : 1),
      front: (u: number) => (u - 0.045) / travel,
      tap: (u: number) => smooth((u - 0.025) / 0.075) * (1 - 0.27 * smooth((u - 0.1) / 0.18)) * (1 - smooth((u - 0.53) / 0.23)),
    };
    fx.shape(inkRipple, { ...common, name: 'paper', color: 'primary', color2: 'accent', color3: 'secondary', p: { ...p, pass: 0 } });
    fx.shape(inkRipple, { ...common, name: 'ripple', color: 'accent', color2: 'secondary', color3: 'core', p: { ...p, pass: 1 } });
    fx.shape(inkRipple, { ...common, name: 'writing', color: 'secondary', color2: 'accent', p: { ...p, pass: 2 } });
    fx.shape(inkRipple, { ...common, name: 'blot', color: 'secondary', color2: 'accent', color3: 'core', p: { ...p, pass: 3 } });
    fx.sound('pop', { at: 0.06, volume: 0.42 });
  },
});
