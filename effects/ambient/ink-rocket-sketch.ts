import { clamp01, defineEffect, ease } from '../../core/index.ts';
import type { Fx, Vec3 } from '../../core/index.ts';
import { inkCard, inkDoodles, inkExhaust, inkFins, inkHull, inkPorthole } from '../../shapes/ink-rocket.ts';

type Params = 'reach' | 'weight' | 'wobble' | 'hatch' | 'flame' | 'tilt' | 'marks' | 'drawTime';

const DURATION = 2.7;
const DRAW_AT = 0.10;
const ERASE_AT = 1.90;
const ERASE_DUR = 0.38;
const CARD_OUT_AT = 2.34;
const CARD_OUT_DUR = 0.14;

function make(calm: boolean) {
  return function build(fx: Fx<Params>): void {
    const { reach, weight, wobble, hatch, flame, tilt, marks, drawTime } = fx.p as Record<Params, number>;
    const salt = fx.rand.next();
    const phase = fx.rand.next();
    // Each play lands the little sketch at its own slight lean.
    const lean = tilt + (phase - 0.5) * 0.08;
    const sizeBase = reach * Math.sqrt(fx.intensity);
    const dyed = (part: string): boolean => fx.recoloured(part) || fx.look.ramp !== undefined;

    // The pen travel, per layer: on from `from` to `to`, held, then un-drawn as the hand lifts.
    const reveal = (from: number, to: number, offAt: number, offDur: number) => (u: number): number => {
      const t = u * DURATION;
      if (t <= from) return 0;
      if (t < to) return ease.inOut((t - from) / (to - from));
      if (t <= offAt) return 1;
      if (t < offAt + offDur) return 1 - ease.inOut((t - offAt) / offDur);
      return 0;
    };
    const span = (a: number, b: number): readonly [number, number] => [DRAW_AT + a * drawTime, DRAW_AT + b * drawTime];

    const appearAt = calm ? 0.12 : 0.16;
    const size = (u: number): number => {
      const t = u * DURATION;
      const appear = ease.outCubic(clamp01(t / appearAt));
      const out = 1 - ease.in(clamp01((t - CARD_OUT_AT) / CARD_OUT_DUR));
      return sizeBase * appear * out;
    };

    const [hullA, hullB] = span(0, calm ? 0.35 : 0.78);
    const [portA, portB] = span(calm ? 0 : 0.38, calm ? 0.5 : 0.62);
    const [finA, finB] = span(calm ? 0 : 0.34, calm ? 0.5 : 0.72);
    const [flameA, flameB] = span(calm ? 0 : 0.60, calm ? 0.52 : 0.94);
    const [doodleA, doodleB] = span(calm ? 0 : 0.12, calm ? 0.56 : 1.0);

    const hullOff = calm ? 1.98 : ERASE_AT + 0.06;
    const inkOff = calm ? 1.98 : ERASE_AT;

    // Stand the note card upright in world space and lift each ink layer slightly off the paper in pop-up relief.
    const layerPos = (depth: number) => (u: number): Vec3 => [0, 0, depth * size(u)];
    const cardPos: Vec3 = [0, 0, 0];

    fx.shape(inkCard, {
      name: 'card',
      pos: cardPos,
      facing: 'upright',
      size,
      color: 'primary',
      color2: 'secondary',
      color3: 'accent',
      glow: 0,
      p: { wobble, salt },
    });

    // The exhaust sits under the nozzle, the fins behind the hull, the porthole on top of it.
    fx.shape(inkExhaust, {
      name: 'exhaust',
      pos: layerPos(0.02),
      facing: 'upright',
      size,
      color: dyed('exhaust') ? 'accent' : 'ink',
      glow: 0,
      p: { draw: reveal(flameA, flameB, inkOff, calm ? 0.32 : ERASE_DUR - 0.04), weight, flame, wobble, tilt: lean, salt },
    });
    fx.shape(inkFins, {
      name: 'fins',
      pos: layerPos(0.035),
      facing: 'upright',
      size,
      color: dyed('fins') ? 'accent' : 'ink',
      glow: 0,
      p: { draw: reveal(finA, finB, inkOff + 0.03, calm ? 0.32 : ERASE_DUR - 0.02), weight, wobble, tilt: lean, salt },
    });
    fx.shape(inkHull, {
      name: 'hull',
      pos: layerPos(0.06),
      facing: 'upright',
      size,
      color: dyed('hull') ? 'core' : 'ink',
      glow: 0,
      p: { draw: reveal(hullA, hullB, hullOff, calm ? 0.34 : ERASE_DUR), weight, hatch, wobble, tilt: lean, salt },
    });
    fx.shape(inkPorthole, {
      name: 'porthole',
      pos: layerPos(0.088),
      facing: 'upright',
      size,
      color: dyed('porthole') ? 'accent' : 'ink',
      glow: 0,
      p: { draw: reveal(portA, portB, inkOff, calm ? 0.30 : ERASE_DUR - 0.04), weight, wobble, tilt: lean, salt },
    });
    fx.shape(inkDoodles, {
      name: 'doodles',
      pos: layerPos(0.11),
      facing: 'upright',
      size,
      color: dyed('doodles') ? 'accent' : 'ink',
      glow: 0,
      p: { draw: reveal(doodleA, doodleB, inkOff, calm ? 0.32 : ERASE_DUR - 0.04), weight, marks: Math.round(marks), wobble, tilt: lean, salt },
    });

    const done = calm ? 0.22 : hullB;
    fx.sound('hiss', { at: 0.08, volume: 0.22, pitch: 1.15 });
    fx.sound('pop', { at: done, volume: 0.24, pitch: 1.25 });
    fx.sound('sweep', { at: inkOff, volume: 0.14, pitch: 0.85 });
    fx.signal('drawn', done);
  };
}

export default defineEffect({
  id: 'ambient.ink-rocket-sketch',
  title: 'Rocket drawn in black ink',
  category: 'ambient',
  use: 'Play on a note card, briefing screen or objective marker when a hand-drawn rocket sketch is inked onto the paper and then whisked clean.',
  find: {
    en: ['rocket drawn in black ink', 'black ink rocket sketch', 'hand drawn ink rocket', 'ink doodle rocket', 'rocket pen drawing', 'spaceship sketch card'],
    zh: ['黑墨画的火箭', '黑色墨水火箭涂鸦', '手绘墨线火箭草图', '墨笔火箭插画', '火箭简笔画'],
  },
  events: ['level.start', 'ui.select'],
  timing: 'once',
  duration: DURATION,
  extent: 1.55,
  extentMax: 1.95,
  kind: 'trace',
  objects: ['card'],
  params: {
    reach: { default: 1.55, min: 1.15, max: 1.95, about: 'Half-size of the sketch card in units; the whole drawing scales with it.' },
    weight: { default: 1, min: 0.55, max: 1.55, about: 'Thickness of the ink brush strokes, 1 for a bold marker.' },
    wobble: { default: 1, min: 0.2, max: 2, about: 'How much the hand wanders, from 0.2 for a steady hand to 2 for a loose shaking sketch.' },
    hatch: { default: 0.65, min: 0, max: 1, about: 'How many diagonal ink hatching strokes shade the lower hull; 0 for none.' },
    flame: { default: 1, min: 0.55, max: 1.38, about: 'Length and size of the exhaust flame under the nozzle.' },
    tilt: { default: 0.12, min: -0.38, max: 0.38, about: 'Lean of the rocket in radians; positive tips the nose to the left.' },
    marks: { default: 9, min: 4, max: 12, about: 'How many speed lines, sparkles, spatter dots and signature marks frame the rocket.' },
    drawTime: { default: 1.1, min: 0.55, max: 1.55, about: 'Seconds the ink strokes take to draw before the card holds and is whisked away.' },
  },
  variants: {
    boldPoster: {
      about: 'A heavy marker poster sketch with bold strokes, dense hatching and extra doodles drawn slowly.',
      params: { weight: 1.45, wobble: 1.55, hatch: 1, flame: 1.25, tilt: -0.2, marks: 12, drawTime: 1.4 },
    },
    quickMargin: {
      about: 'A small, quick rocket doodled in the margin with a short flame and only a few speed lines.',
      params: { reach: 1.22, weight: 0.82, wobble: 0.7, hatch: 0.15, flame: 0.62, tilt: 0.27, marks: 4, drawTime: 0.62 },
      speed: 1.15,
    },
    slowStudy: {
      about: 'A large, careful study with a slow steady hand, gentle wobble and a long fiery plume.',
      params: { reach: 1.78, weight: 1.05, wobble: 0.55, hatch: 0.55, flame: 1.38, tilt: 0.08, marks: 7, drawTime: 1.5 },
      speed: 0.85,
    },
  },
  build: make(false),
  reduced: make(true),
});
