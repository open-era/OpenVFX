import { defineEffect, type Fx } from '../../core/index.ts';
import { exposure } from '../../shapes/lens.ts';
import { shirtPoints, silkBlade, studioFlash } from '../../shapes/silk-tie-flash.ts';

function smooth(t: number) {
  const x = Math.max(0, Math.min(1, t));
  return x * x * (3 - 2 * x);
}

const chest = 1.62;
function cloth(fx: Fx, size: (u: number) => number, spread: number, p: Record<string, number | ((u: number) => number)>) {
  for (const panel of [-1, 1]) {
    fx.shape(shirtPoints, { name: 'collar', size, pos: [0, chest, 0], facing: [panel * 0.34, 0, 1],
      color: 'core', color2: 'accent', color3: 'secondary', glow: 0, p: { spread, panel } });
  }
  // The blade hangs forward from the underside of the raised knot.
  for (const panel of [-1, 1]) {
    fx.shape(silkBlade, { name: 'tie', size, pos: u => [0, chest, (panel < 0 ? 0.128 : 0.065) * size(u)],
      facing: panel < 0 ? [0, 0.18, 1] : 'upright',
      color: 'primary', color2: 'secondary', color3: 'accent', glow: 0, p: { ...p, panel } });
  }
}

export default defineEffect({
  id: 'ambient.silk-tie-flash',
  title: 'Silk tie straightening before a flash',
  category: 'ambient',
  use: 'Centre on the chest for a portrait pose as a loose silk tie pulls straight and the camera fires.',
  find: {
    en: ['silk tie straightening before flash', 'adjust necktie knot', 'formal portrait camera flash', 'straighten striped tie', 'suit collar satin sheen'],
    zh: ['闪光灯亮前整理丝绸领带', '拉正领带', '调整领结', '正装拍照', '条纹丝质领带'],
  },
  events: ['ui.confirm'],
  timing: 'once', duration: 1.6, extent: 1.75, extentMax: 1.85,
  center: [0, chest],
  kind: 'sweep', objects: ['collar', 'tie'],
  params: {
    angle: { default: 0.53, min: 0.22, max: 0.69, about: 'How far the loose tip swings out before the tug.' },
    tug: { default: 0.43, min: 0.26, max: 0.55, about: 'Fraction of the pose spent pulling the knot into place.' },
    breadth: { default: 1, min: 0.72, max: 1.26, about: 'Width of the knot and the pointed blade.' },
    lengthScale: { default: 1, min: 0.81, max: 1.09, about: 'Length of the silk below the knot.' },
    bands: { default: 4, min: 2, max: 7, about: 'Number of diagonal double stripes woven into the tie.' },
    spread: { default: 1, min: 0.8, max: 1.34, about: 'How wide the shirt collar opens.' },
    flare: { default: 0.81, min: 0.48, max: 1.04, about: 'Radius of the camera reflection at the knot.' },
  },
  variants: {
    slim: { about: 'A narrow midnight tie with fine stripes for a formal portrait.', colors: ['#354685', '#121633', '#8ebeea', '#e7efff'], params: { breadth: 0.73, bands: 7, spread: 0.85 } },
    gala: { about: 'A broad crimson silk tie catches a generous flash under a wide collar.', colors: ['#c52047', '#580f38', '#ffbc76', '#fff4e4'], params: { spread: 1.28, breadth: 1.24, bands: 2, flare: 1.02 } },
    quickChange: { about: 'A short tie snaps into place for a hurried costume change.', speed: 1.32, params: { angle: 0.68, tug: 0.27, lengthScale: 0.83, bands: 3 } },
  },
  reduced(fx) {
    const { breadth, lengthScale, bands, spread, angle, flare } = fx.p as Record<'breadth' | 'lengthScale' | 'bands' | 'spread' | 'angle' | 'flare', number>;
    const phase = fx.rand.range(0, 1);
    const size = (u: number) => 1.72 * smooth(u / 0.2) * (1 - smooth((u - 0.7) / 0.27));
    cloth(fx, size, spread, { breadth, lengthScale, bands, phase, bend: u => 0.2 * angle * (1 - smooth(u / 0.58)), gleam: 0.27 });
    fx.shape(studioFlash, { name: 'flash', at: 0.87, dur: 0.48, pos: [0.16, chest + 0.87, 0.22],
      size: u => 0.34 * flare * Math.sin(u * Math.PI), color: 'core', color2: 'accent', glow: 0 });
    fx.sound('hit', { at: 1.09, volume: 0.27 });
  },
  build(fx) {
    const { angle, tug, breadth, lengthScale, bands, spread, flare } = fx.p as Record<'angle' | 'tug' | 'breadth' | 'lengthScale' | 'bands' | 'spread' | 'flare', number>;
    const phase = fx.rand.range(0, 1);
    const swing = angle * fx.rand.range(0.86, 1) * (fx.rand.range(0, 1) < 0.5 ? -1 : 1);
    const size = (u: number) => 1.72 * smooth(u / 0.105) * (1 - smooth((u - 0.77) / 0.205));
    const pull = (u: number) => smooth((u - 0.13) / (tug - 0.065));
    const settle = (u: number) => Math.sin(Math.PI * smooth((u - tug) / 0.135));
    cloth(fx, size, spread, { breadth, lengthScale, bands, phase,
      bend: u => swing * (1 - pull(u) - 0.115 * settle(u)),
      lift: u => -0.045 * (1 - pull(u)) + 0.018 * settle(u),
      gleam: u => -0.28 + 1.6 * smooth((u - 0.2) / 0.54),
    });
    const shutter = 1.09;
    fx.shape(studioFlash, {
      name: 'flash', at: shutter, dur: 0.29, pos: [0.16, chest + 0.87, 0.22], rot: 0.08 + 0.17 * phase,
      size: u => flare * smooth(u / 0.18) * (1 - smooth((u - 0.18) / 0.8)),
      color: 'core', color2: 'accent', glow: 0.85, p: { rays: 0.95 },
    });
    fx.post(exposure, { name: 'flash', at: shutter, dur: 0.17, color: 'core', color2: 'secondary',
      p: { peak: 0.32 * flare, dip: 0.055, split: 0.29 } });
    fx.sound('hit', { at: shutter, volume: 0.27 });
  },
});
