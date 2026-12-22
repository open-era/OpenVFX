import { defineEffect, fade, keys, ramp, TAU } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { cockpitPanel, glassArch, glassGlare } from '../../shapes/tech-cockpit.ts';

type Params = 'width' | 'bank' | 'offset' | 'curve' | 'tint' | 'sway' | 'lights' | 'ghost' | 'glare' | 'dust';

// Six seconds, a whole number of drawings in the stepped themes. The aircraft banks `sway` whole times in it.
const PERIOD = 6;
const RELEASE = 0.6;
// The window is this much lower than it is wide.
const DEPTH = 0.55;

/** Both versions share one builder; `calm` is the reduced-motion one: the aircraft banks gently and no glare crosses. */
function make(fx: Fx<Params>, calm: boolean): void {
  const W = fx.p.width / 2;
  const H = W * DEPTH;
  const flat = fx.look.solid > 0;
  const soft = fx.look.edge > 0.2;
  const chunk = Math.min(1.6, fx.look.chunk);
  // The aircraft rolls to one side and the other: `sway` whole rolls per period, so the loop closes.
  const roll = TAU * (calm ? 1 : Math.round(fx.p.sway));
  const tilt = (fx.p.bank * Math.PI / 180) * (calm ? 0.4 : 1);
  const bank = (u: number): number => tilt * Math.sin(roll * u);
  // The ghost slides across the glass as the bank grows, and never past the window: a soft limit of 0.3 widths.
  const slide = (u: number): number => 0.3 * W * Math.tanh(fx.p.offset * bank(u) * 2.5);
  const frame = 0.16 * chunk;
  const shut = { size: ramp(1, 0) };
  const shutBand = { size: keys([0, 1], [0.55, 0]), alpha: keys([0, 1], [0.55, 0]) };

  // The horizon: a line that rolls with the aircraft over a fainter one under it, seen through the glass.
  const horizon = (name: string, drop: number, wide: number, colour: 'accent' | 'secondary' | 'primary', alpha: number) => {
    fx.ribbon({
      name, path: (s, u) => {
        const x = (s - 0.5) * 1.7 * W;
        return [x, -0.02 * H - drop + x * Math.tan(bank(u))];
      },
      width: wide * chunk, taper: () => 1, color: colour, alpha, glow: 0.6, segments: 12, close: shutBand,
    });
  };
  horizon('horizon', 0, 0.09, 'accent', 0.85);
  horizon('horizon', 0.22 * H, 0.05, 'primary', 0.6);

  // The reflection: the panel turned over, floating above the horizon, faint in soft themes and drawn in frames only
  // in flat ones. It slides sideways with the bank and tilts a little against it.
  const gx = fx.p.ghost;
  fx.shape(cockpitPanel, {
    name: 'ghost', pos: (u) => [slide(u), 0.36 * H], rot: (u) => -0.3 * bank(u), size: [W * 0.6, H * 0.3],
    color: 'core', color2: 'accent', color3: 'primary', glow: 0.5, alpha: soft ? 0.18 + 0.4 * gx : 1, close: shut,
    p: { cells: Math.max(3, Math.round(fx.p.lights * 0.7)), lit: flat ? 0 : 0.8, flip: -1, dbl: gx * 0.35, frame: flat ? 1 : 0.7 },
  });
  // The panel itself, lit, along the bottom of the window.
  fx.shape(cockpitPanel, {
    name: 'panel', pos: [0, -0.72 * H], size: [W * 0.9, H * 0.3],
    color: 'core', color2: 'accent', color3: 'primary', glow: 0.7, close: shut,
    p: { cells: fx.p.lights, lit: 1, flip: 1, dbl: 0, frame: 1 },
  });
  // The windshield frame and its tint, and a slanting glint that crosses it once a period.
  fx.shape(glassArch, {
    name: 'glass', size: [W, H], color: 'secondary', color2: 'primary', color3: 'secondary', glow: 0.5, close: shut,
    p: { curve: fx.p.curve, frame, tint: fx.p.tint },
  });
  if (!calm && fx.p.glare > 0) {
    fx.shape(glassGlare, {
      name: 'glare', size: [W, H], color: 'core', glow: 0.8, alpha: soft ? 0.18 + 0.35 * fx.p.glare : 1, close: shut,
      p: { curve: fx.p.curve, frame, width: (flat ? 0.1 : 0.06) * (0.5 + fx.p.glare) * chunk },
    });
  }
  // Dust hanging in the cabin light. Longest life is half the period, so the loop closes.
  const dust = fx.p.dust * fx.intensity * (calm ? 0.5 : 1);
  if (dust > 0) {
    fx.sprites({
      name: 'dust', sprite: 'mote', rate: dust, life: [1.5, 3], from: { shape: 'box', w: W * 1.6, h: H * 1.5 },
      dir: Math.PI / 2, spread: 1.2, speed: [0.03, 0.15], gravity: -0.05, size: [0.035, 0.065],
      sizeOver: flat ? keys([0, 0.3], [0.2, 1], [0.7, 1], [1, 0]) : keys([0, 0.3], [0.2, 1], [1, 0.6]),
      alphaOver: flat ? undefined : fade(0.2, 0.3), color: ['core', 'secondary', 'accent'], glow: 0.9,
      close: { size: keys([0, 1], [0.4, 0]) },
    });
  }

  fx.sound('sweep', { loop: true, volume: 0.15 });
}

export default defineEffect({
  id: 'tech.cockpits',
  title: 'Cockpit Glass Reflection',
  category: 'tech',
  kind: 'echo',
  objects: ['panel', 'glass'],
  use: 'The player looks out through a cockpit canopy or bridge window: play it centred on the window and stop it when they leave the seat.',
  find: {
    en: ['cockpit', 'canopy', 'windshield', 'reflection', 'double image', 'glass reflection', 'instrument panel', 'bridge window', 'aircraft banking'],
    zh: ['驾驶舱', '座舱盖', '挡风玻璃', '玻璃反光', '重影', '仪表盘', '舰桥', '倾斜飞行'],
  },
  events: ['objective'],
  timing: 'sustained',
  duration: PERIOD,
  release: RELEASE,
  attack: 0.4,
  extent: 3.4,
  // At the widest window.
  extentMax: 5.2,
  source: 'cockpits/double-image-on-the-bubble',
  params: {
    width: { default: 6.4, min: 3, max: 10, about: 'Width of the window in units; it is a little over half as tall.' },
    bank: { default: 16, min: 2, max: 35, about: 'How far the aircraft rolls each way, in degrees: 2 is level flight, 35 a hard bank.' },
    offset: { default: 1, min: 0.2, max: 2.5, about: 'How far the ghost image slides across the glass for each degree of bank: 0.2 barely moves, 2.5 slides it far.' },
    curve: { default: 0.5, min: 0, max: 1, about: 'How round the top corners of the glass are: 0 is a square-cornered window, 1 a dome.' },
    tint: { default: 0.6, min: 0, max: 1, about: 'How deep the dome tint is, darkening toward the frame; 0 for clear glass.' },
    sway: { default: 1, min: 1, max: 3, about: 'Rolls in each 6 s loop, rounded to a whole number: 1 is a slow banking turn, 3 a rocking aircraft.' },
    lights: { default: 6, min: 3, max: 8, about: 'Number of instruments in the panel, rounded to a whole number.' },
    ghost: { default: 1, min: 0, max: 1.5, about: 'How strong the reflected second image is and how far its own faint double sits beside it; 0 leaves a single plain image.' },
    glare: { default: 0.6, min: 0, max: 1, about: 'How strong the slanting streaks of light on the glass are; 0 for none.' },
    dust: { default: 5, min: 0, max: 14, about: 'Specks of dust hanging in the cabin light per second; 0 for none.' },
  },
  variants: {
    night: {
      about: 'A night flight: a dim cool window, a bright green panel and a strong ghost on the glass.',
      colors: ['#4cff9a', '#0f3a5c', '#e6fff2', '#2fa6ff'], params: { tint: 0.9, ghost: 1.4, glare: 0.2 },
    },
    stormy: {
      about: 'A rough flight: the aircraft rocks hard from side to side and the ghost swings wide.',
      params: { bank: 32, sway: 3, offset: 2, dust: 10 }, speed: 1.2,
    },
    warning: {
      about: 'A red alert: an amber-red window and panel with a sharp ghost and no dust.',
      colors: ['#ff4a2a', '#5a0f10', '#ffd0a0', '#ffb02a'], params: { ghost: 1.2, tint: 0.8, dust: 0, bank: 24 },
    },
    bubble: {
      about: 'A big round bubble canopy: a domed window with a deeper tint and a few big instruments.',
      params: { width: 8.5, curve: 1, lights: 4, tint: 0.9 },
    },
    level: {
      about: 'Calm level flight: the aircraft barely rolls, so the ghost hardly slides.',
      params: { bank: 3, offset: 0.6, glare: 0.3 }, speed: 0.7,
    },
    recedeUp: {
      about: 'An upright windshield whose reflection sits high and small as it recedes up the glass while the aircraft barely banks.',
      colors: ['#9be7ff', '#173a52', '#ffffff', '#ffc46b'],
      params: { bank: 2, offset: 0.2, ghost: 1.5, glare: 0.8, tint: 0.7, dust: 3 },
      parts: { ghost: { offset: [0, 0.38], stretch: [0.84, 0.72], opacity: 1 } },
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
