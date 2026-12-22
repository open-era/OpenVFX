import { defineEffect } from '../../core/index.ts';
import { disc } from '../../shapes/basic.ts';
import { clockIndices, polygonPointer } from '../../shapes/clock-hand-polygons.ts';

function phase(u: number, start: number, end: number) {
  const t = Math.min(1, Math.max(0, (u - start) / (end - start)));
  return t * t * (3 - 2 * t);
}

const duration = 2;

export default defineEffect({
  id: 'tech.clock-hand-polygons',
  title: 'Clock hands morph into polygons',
  category: 'tech',
  use: 'Center on a timer as its hour and minute hands unfold into two hollow polygons to mark completion.',
  find: {
    en: ['clock hands morph into polygons', 'watch hands turn into geometric shapes', 'hour and minute hands become facets', 'clock polygon transformation'],
    zh: ['钟表指针变成多边形', '时针分针几何变形', '表盘指针展开', '计时结束'],
  },
  events: ['level.complete'], timing: 'once', duration, elemental: true,
  extent: 2, extentMax: 2.6, kind: 'deform', objects: ['dial', 'pivot'],
  params: {
    radius: { default: 2, min: 1.45, max: 2.6, about: 'Half size of the watch including bezel clearance.' },
    weight: { default: 1, min: 0.72, max: 1.36, about: 'Thickness of the two hands and the engraved indices.' },
    marks: { default: 5, min: 2, max: 6, about: 'Number of time divisions per hour, including the hour itself.' },
    sweep: { default: 0.86, min: 0.28, max: 1.4, about: 'Radians the minute hand travels before unfolding.' },
    unfold: { default: 0.32, min: 0.2, max: 0.39, about: 'Fraction of the play spent widening each pointer.' },
    sides: { default: 6, min: 4, max: 8, about: 'Corner count of the minute polygon; the hour polygon has one fewer.' },
    span: { default: 0.34, min: 0.3, max: 0.38, about: 'Radius of the minute polygon relative to the watch.' },
    aperture: { default: 0.55, min: 0.28, max: 0.66, about: 'Fraction of each polygon cut away at its center.' },
  },
  variants: {
    triangle: { about: 'Heavy square and triangle hands snap open on a sparse dial.', params: { sides: 4, weight: 1.3, marks: 2, unfold: 0.21, aperture: 0.36 } },
    filigree: { about: 'A slow fine watch opens into two many-sided frames.', speed: 0.8, params: { sides: 8, aperture: 0.66, span: 0.38, marks: 6, weight: 0.78 } },
    freeHands: { about: 'Two quick pentagonal and square hands unfold over an existing clock face.', parts: { dial: { off: true } }, speed: 1.4, params: { sides: 5, sweep: 1.36, span: 0.36 } },
  },
  build(fx) {
    const { radius, weight, marks, sweep, unfold, sides, span, aperture } = fx.p as Record<
      'radius' | 'weight' | 'marks' | 'sweep' | 'unfold' | 'sides' | 'span' | 'aperture', number>;
    const size = radius * Math.sqrt(fx.intensity);
    const tilt = fx.rand.range(-0.13, 0.13);
    const twist = fx.rand.range(0.32, 0.7);
    const quiet = fx.reduced;
    const enter = (u: number) => 0.8 + 0.2 * phase(u, 0, 0.11);
    const body = (u: number) => size * enter(u) * (1 - phase(u, 0.76, 0.975));
    const settle = 0.28 + unfold;
    fx.shape(clockIndices, {
      name: 'dial', dur: duration, facing: 'upright', pos: [0, 0, -0.08], size: body,
      color: 'secondary', color2: 'primary', color3: 'accent', glow: 0.22,
      p: { marks: 12 * Math.round(marks), weight, withdraw: u => phase(u, settle - 0.27, settle + 0.15) },
    });
    for (const minute of [false, true]) {
      const start = minute ? 0.22 : 0.28;
      const open = (u: number) => phase(u, start, start + unfold);
      const resting = (minute ? 0.52 : 2.62) + tilt;
      const travel = quiet ? 0 : sweep * (minute ? 1 : 1 / 12);
      const finish = minute ? 0 : Math.PI;
      const reach = minute ? 0.72 : 0.52;
      const angle = (u: number) => resting + travel * (1 - phase(u, 0.035, 0.25)) + (finish - resting) * open(u) * (quiet ? 0.2 : 1);
      fx.shape(polygonPointer, {
        name: minute ? 'minuteHand' : 'hourHand', dur: duration, facing: 'upright', size: u => body(u) * 0.5,
        pos: u => {
          const center = body(u) * (reach * 0.5 + (0.415 - reach * 0.5) * open(u));
          const z = (minute ? 0.14 : 0.04) + (minute ? 0.22 : 0.12) * open(u);
          return [center * Math.cos(angle(u)), center * Math.sin(angle(u)), z];
        },
        rot: angle,
        color: minute ? 'primary' : 'accent', color2: 'secondary', color3: 'core', glow: 0.32,
        p: {
          reach, breadth: (minute ? 0.045 : 0.064) * weight,
          sides: Math.round(sides) - (minute ? 0 : 1), radius: span * (minute ? 1 : 0.88),
          open, cut: u => -0.16 + (0.16 + aperture) * phase(u, start + 0.43 * unfold, start + unfold + 0.04),
          turn: u => (minute ? -1 : 1) * twist * (quiet ? 0.12 : 1) * phase(u, start + 0.25 * unfold, settle + 0.1),
        },
      });
    }
    fx.shape(disc, {
      name: 'pivot', dur: duration, facing: 'upright', pos: [0, 0, 0.24], size: u => body(u) * 0.154 * Math.sqrt(weight) * (1 - phase(u, settle - 0.12, settle + 0.09)),
      color: 'secondary', color2: 'core', p: { radius: 0.64, hole: -0.1 }, glow: 0.36,
    });
    fx.sound('sweep', { at: 0.06, pitch: 1.45, volume: 0.22 });
    fx.sound('coin', { at: settle * duration, pitch: 1.24, volume: 0.32 });
  },
});
