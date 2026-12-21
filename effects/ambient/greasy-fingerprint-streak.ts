import { clamp01, defineEffect, ease, fade, keys } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { greasyFilm } from '../../shapes/greasy-fingerprint-streak.ts';

type Knobs = 'reach' | 'breadth' | 'ridges' | 'bow' | 'dragTime' | 'oil' | 'beads' | 'flecks';

const DURATION = 2.35;
/** Seconds the fingertip rests before it starts to drag. */
const PRESS_TIME = 0.17;

function make(fx: Fx<Knobs>, calm: boolean): void {
  const { reach, breadth, ridges, bow, dragTime, oil, beads, flecks } = fx.p as Record<Knobs, number>;
  const k = Math.sqrt(fx.intensity);
  const D = fx.duration;
  const R = reach * k;
  const B = breadth * k;
  const ratio = B / R;
  const soft = fx.look.edge > 0.2;
  const phase = fx.rand.range(0, Math.PI * 2);

  const dragStart = PRESS_TIME;
  const dragEnd = dragStart + dragTime;
  const lift = Math.min(dragEnd + 0.1, D - 0.38);
  const gone = D - 0.05;
  const span = Math.max(0.2, gone - lift);

  const press = (u: number): number => ease.outCubic(clamp01(u * D / PRESS_TIME));
  const front = (u: number): number => {
    const t = clamp01((u * D - dragStart) / dragTime);
    // A steady drag with a soft start and finish; the calm build glides without the quick pull.
    return calm ? t * t * (3 - 2 * t) : 0.32 * t + 0.68 * (t * t * (3 - 2 * t));
  };
  const evap = (u: number): number => ease.smooth(clamp01((u * D - lift) / span));
  const dry = (u: number): number => ease.smooth(clamp01((u * D - (dragEnd - 0.12)) / Math.max(0.2, gone - dragEnd + 0.12)));
  const fadeOut = (u: number): number => 1 - ease.smooth(clamp01((u * D - (D - 0.55)) / 0.34));

  const shared = { press, front, evap, dry, ridges, ratio, bow, oil, phase };

  // The greasy film on the pane: looped print at the first press, stretched into ridges along the drag.
  fx.shape(greasyFilm, {
    name: 'smear', space: 'ground', dur: D, size: [R, B], alpha: fadeOut,
    color: 'primary', color2: 'secondary', color3: 'accent', glow: soft ? 0.1 : 0,
    p: { ...shared, pass: 0 },
  });
  // Wet sheen running along the ridge crests and the pressed pad.
  fx.shape(greasyFilm, {
    name: 'sheen', space: 'ground', dur: D, size: [R, B], alpha: fadeOut,
    color: 'core', color2: 'accent', color3: 'primary', glow: soft ? 0.34 : 0,
    p: { ...shared, pass: 1 },
  });

  // Oil beads squeezed out to either side of the dragging pad, settling on the glass.
  const beadAt = dragStart;
  const beadEmit = Math.min(dragTime * 0.86, Math.max(0.18, dragTime * 0.86));
  const beadLifeMax = Math.min(1.15, Math.max(0.36, D - 0.16 - (beadAt + beadEmit)));
  fx.field({
    name: 'beads', sprite: 'mote', space: 'ground',
    at: beadAt, count: Math.max(1, Math.round(beads * fx.intensity)), emit: beadEmit,
    life: [Math.min(0.78, beadLifeMax * 0.7), beadLifeMax],
    from: { shape: 'box', at: [0.02 * R, 0.01], w: 1.42 * R, h: 1.14 * B },
    from3d: { shape: 'box', at: [0.02 * R, 0.01, 0.028], w: 1.42 * R, h: 1.14 * B, d: 0.05 },
    dir: 0, spread: 2.7, speed: [0.14 * k, 0.5 * k], drag: 3.2,
    size: [0.055 * k, 0.105 * k],
    sizeOver: keys([0, 0.24], [0.14, 1], [0.74, 0.84], [1, 0]),
    alphaOver: keys([0, 0], [0.1, 1], [0.74, 0.9], [1, 0]),
    color: ['accent', 'core', 'primary'], glow: soft ? 0.34 : 0.05,
  });

  // Fine grease flecks lifted off the pane along the drag, drifting up in the air above it.
  const fleckAt = dragStart + 0.04;
  const fleckEmit = Math.min(dragTime * 0.82, Math.max(0.16, dragTime * 0.82));
  const fleckLifeMax = Math.min(0.72, Math.max(0.3, D - 0.16 - (fleckAt + fleckEmit)));
  fx.field({
    name: 'flecks', sprite: 'mote', space: 'ground',
    at: fleckAt, count: Math.max(1, Math.round(flecks * fx.intensity)), emit: fleckEmit,
    life: [Math.min(0.46, fleckLifeMax * 0.68), fleckLifeMax],
    from: { shape: 'box', at: [0.02 * R, 0.02], w: 1.36 * R, h: 0.82 * B },
    from3d: { shape: 'box', at: [0.02 * R, 0.02, 0.055], w: 1.36 * R, h: 0.82 * B, d: 0.05 },
    dir: 0, spread: 2.8, speed: [0.12 * k, 0.46 * k],
    tilt: 0.95, drag: 2.4, dragZ: 2.1, gravityZ: 0.3,
    size: [0.034 * k, 0.066 * k],
    sizeOver: keys([0, 0.20], [0.18, 1], [0.7, 0.78], [1, 0]),
    alphaOver: fade(0.08, 0.3),
    color: ['core', 'accent', 'primary'], glow: soft ? 0.62 : 0.12,
  });

  fx.sound('sweep', { at: dragStart, volume: 0.32, pitch: 1.28 });
  fx.sound('hiss', { at: dragStart + 0.05, volume: 0.11, pitch: 1.42 });
}

export default defineEffect({
  id: 'ambient.greasy-fingerprint-streak',
  title: 'Greasy fingerprint streak',
  category: 'ambient',
  use: 'Place on a glass pane when a fingertip presses down and drags across it, leaving an oily ridge print stretched into a greasy streak with beads.',
  find: {
    en: ['greasy fingerprint streak on glass', 'fingerprint smeared across a pane', 'oily finger drag on glass', 'smudged thumbprint trailing streak', 'grease smear with ridges'],
    zh: ['玻璃上的油指纹拖痕', '手指在玻璃上拖出油迹', '指纹被拖成长条油痕', '玻璃上的油腻指印', '手指抹过玻璃留下油渍'],
  },
  events: ['ui.confirm', 'ui.select'],
  timing: 'once',
  duration: DURATION,
  extent: 1.95,
  extentMax: 2.6,
  kind: 'trace',
  objects: [],
  params: {
    reach: { default: 1.58, min: 1.25, max: 2.1, about: 'Half-length of the smear across the glass in units.' },
    breadth: { default: 0.6, min: 0.4, max: 0.74, about: 'Half-width of the fingertip pad and the band it drags.' },
    ridges: { default: 8, min: 5, max: 12, about: 'Number of fingerprint ridges across the fingertip.' },
    bow: { default: 0.16, min: -0.3, max: 0.3, about: 'Gentle arc of the drag path across the pane.' },
    dragTime: { default: 1.05, min: 0.62, max: 1.45, about: 'Seconds the fingertip takes to drag across the glass.' },
    oil: { default: 0.85, min: 0.35, max: 1.35, about: 'Thickness and sheen of the greasy film.' },
    beads: { default: 14, min: 4, max: 28, about: 'Oil beads squeezed onto the glass along the drag.' },
    flecks: { default: 20, min: 6, max: 40, about: 'Fine grease specks lifted off the pane above the smear.' },
  },
  variants: {
    thumbPrint: {
      about: 'A broad heavy thumb presses and drags a wide slow streak with many oil beads.',
      params: { breadth: 0.73, reach: 1.44, ridges: 11, dragTime: 1.36, beads: 26, flecks: 26, oil: 1.15, bow: -0.2 },
    },
    quickFlick: {
      about: 'A narrow fingertip flicks across the glass in under a second, leaving a thin pale streak.',
      params: { reach: 2.05, breadth: 0.42, ridges: 6, dragTime: 0.64, beads: 6, flecks: 8, oil: 0.55, bow: 0.3 },
    },
    oilyPane: {
      about: 'A long slow smear of thick bright grease leaves a broad glistening track packed with beads.',
      params: { reach: 2.06, breadth: 0.68, ridges: 10, dragTime: 1.42, oil: 1.35, beads: 28, flecks: 40, bow: 0.06 },
    },
    coldGlass: {
      about: 'A cool blue smudge spreads thin across a cold pane with sparse beads.',
      colors: ['#9bdcf2', '#2f5b84', '#e9fbff', '#ffffff'],
      params: { breadth: 0.5, ridges: 7, oil: 0.6, beads: 8, dragTime: 1.2, bow: -0.28 },
    },
  },
  build(fx) { make(fx, fx.reduced === true); },
});
