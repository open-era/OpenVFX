import { defineEffect } from '../../core/index.ts';
import { BOARD_DEPTH, boardSlab, chalkDeposit, slateChalk, writingSlate } from '../../shapes/chalkboard-line.ts';

const duration = 1.85;
const smooth = (x: number) => {
  const t = Math.max(0, Math.min(1, x));
  return t * t * (3 - 2 * t);
};

function chalkY(x: number, slope: number, bend: number, phase: number): number {
  const wave = Math.sin(x * 6.4 + phase * 5.0) + 0.37 * Math.sin(x * 17.0 - phase * 7.0);
  return -0.054 + slope * x + bend * wave;
}

function draw(fx: Parameters<Parameters<typeof defineEffect>[0]['build']>[0], calm: boolean) {
  const { reach, slope, bend, width, tooth, drawTime, stick, height, rim } = fx.p as Record<'reach' | 'slope' | 'bend' | 'width' | 'tooth' | 'drawTime' | 'stick' | 'height' | 'rim', number>;
  const end = 0.18 + drawTime;
  const phase = fx.rand.next();
  const faceZ = BOARD_DEPTH;
  const size = (u: number) => 2.35 * Math.sqrt(fx.intensity) *
    (calm ? 1 : smooth(u / 0.095)) * (1 - smooth((u - 0.78) / 0.195));
  const progress = (u: number) => smooth((u * duration - 0.18) / drawTime);
  const head = (u: number) => reach * (2 * progress(u) - 1);
  const headAt = (u: number) => calm ? reach : head(u);
  const path = { head: headAt, slope, bend, phase };
  const pressure = (u: number) => width * smooth((u * duration - 0.1) / (calm ? drawTime : 0.1));
  const mark = { ...path, reach, tooth, width: pressure };
  const stickSize = (u: number) => stick * smooth(u / 0.09) * (1 - smooth((u * duration - end) / 0.22));
  const stickLift = (u: number) => calm ? 0 : 0.1 * smooth((u * duration - end) / 0.2);

  // Solid bevelled slate slab resting on the floor plane for real 3D thickness at every angle.
  fx.mesh({
    name: 'board',
    geometry: boardSlab(height),
    dur: duration,
    size,
    variation: 0,
    color: 'accent',
    color2: 'secondary',
    color3: 'primary',
    rim: 0.35,
    emissive: 0,
    fallback: 'none',
  });
  fx.shape(writingSlate, {
    name: 'board', space: 'ground', dur: duration, size,
    pos: (u) => [0, 0, (faceZ + 0.005) * size(u)],
    color: 'secondary', color2: 'primary', color3: 'accent',
    glow: 0, p: { height, rim, pigment: fx.recoloured('board') ? 0.88 : 0.25 },
  });
  fx.shape(chalkDeposit, {
    name: 'powder', space: 'ground', dur: duration, size,
    pos: (u) => [0, 0, (faceZ + 0.011) * size(u)],
    color: 'primary', color2: 'core', glow: 0,
    p: { ...mark, flecks: 1 },
  });
  fx.shape(chalkDeposit, {
    name: 'line', space: 'ground', dur: duration, size,
    pos: (u) => [0, 0, (faceZ + 0.016) * size(u)],
    color: 'core', color2: 'primary', glow: 0,
    p: { ...mark, flecks: 0 },
  });
  // Thin 3D chalk bead tracing the exact hand-drawn path slightly proud of the slate surface.
  fx.ribbon({
    name: 'line',
    space: 'ground',
    dur: duration,
    segments: 24,
    width: (u) => (calm ? 1 : smooth((u * duration - 0.18) / 0.06)) * pressure(u) * 0.34 * size(u),
    taper: (s) => Math.sin(Math.PI * Math.min(1, Math.max(0.05, s))) ** 0.25,
    color: ['primary', 'core'],
    alpha: (u) => 0.42 * (calm ? 1 : smooth((u * duration - 0.18) / 0.06)) * (1 - smooth((u - 0.76) / 0.16)),
    glow: 0,
    path: (s, u) => {
      const k = size(u);
      const x1 = headAt(u);
      const x = -reach + (x1 + reach) * s;
      const y = chalkY(x, slope, bend, phase);
      const arch = 0.006 * Math.sin(Math.PI * s);
      return [x * k, y * k, (faceZ + 0.02 + arch) * k];
    },
  });
  // Chalk stick angled upward off the slate surface, lifting higher in z once the stroke ends.
  fx.shape(slateChalk, {
    name: 'stick', space: 'ground', dur: duration, size, facing: [0, -0.68, 0.73],
    pos: (u) => [0, 0, (faceZ + 0.055 + stickLift(u) * 0.8) * size(u)],
    color: 'core', color2: 'primary', color3: 'accent', glow: 0,
    p: {
      ...path,
      size: stickSize,
      lift: stickLift,
    },
  });
  fx.sound('click' as Parameters<typeof fx.sound>[0], { at: 0.18, volume: 0.25 });
  fx.signal('written', end);
}

export default defineEffect({
  id: 'ambient.chalkboard-line',
  title: 'Chalk line drawn on a board',
  category: 'ambient',
  use: 'Centre on a lesson or hint to draw a dry chalk underline from left to right, with an optional slate and chalk stick.',
  find: {
    en: ['chalk line drawn on board', 'blackboard writing', 'chalkboard underline', 'chalk dust', 'hand drawn chalk stroke'],
    zh: ['黑板上画粉笔线', '粉笔划线', '黑板板书', '粉笔灰', '手绘下划线'],
  },
  events: ['ui.confirm'],
  timing: 'once', duration, extent: 2.4,
  kind: 'trace', objects: ['board', 'stick'],
  params: {
    reach: { default: 0.69, min: 0.36, max: 0.74, about: 'Half the length of the line on the slate.' },
    slope: { default: 0.055, min: -0.16, max: 0.16, about: 'Rise of the stroke per unit to the right.' },
    bend: { default: 0.013, min: 0.002, max: 0.044, about: 'Amount the hand wanders above and below the ruled line.' },
    width: { default: 0.078, min: 0.04, max: 0.13, about: 'Thickness of the chalk deposit under full pressure.' },
    tooth: { default: 0.66, min: 0.18, max: 1, about: 'Roughness of the stroke and spread of stray powder.' },
    drawTime: { default: 0.88, min: 0.46, max: 1.07, about: 'Seconds spent pulling the chalk across the board.' },
    stick: { default: 1, min: 0.7, max: 1.16, about: 'Size of the worn piece of chalk.' },
    height: { default: 0.48, min: 0.34, max: 0.64, about: 'Half the height of the slate including its rim.' },
    rim: { default: 0.068, min: 0.035, max: 0.105, about: 'Width of the bevel around the writing surface.' },
  },
  variants: {
    fineRule: { about: 'A thin, precise line for ruling a column or underlining an answer.', params: { width: 0.043, tooth: 0.25, slope: 0, bend: 0.003, stick: 0.75, drawTime: 1.06 } },
    yellowChalk: { about: 'A powdery yellow swipe for a quick emphasis mark.', colors: ['#ffe78a', '#28443c', '#d79959', '#fffacb'], params: { width: 0.124, drawTime: 0.52, bend: 0.03, tooth: 0.94 } },
    underline: { about: 'Draw just the chalk stroke on an existing surface without the board or stick.', objects: false, params: { slope: -0.06, reach: 0.59, width: 0.1 } },
    scuffedBaseline: {
      about: 'A scuffed white chalk line crosses the ground with flecks of loose dirt along its edges.',
      objects: false, colors: ['#bb946f', '#593c29', '#c89054', '#ffffff'],
      parts: { powder: { colors: ['#c5824a', '#59452d', '#b07641', '#e3ae78'], size: 1.18 } },
      params: { reach: 0.7, slope: -0.035, bend: 0.009, width: 0.124, tooth: 1, drawTime: 0.48 },
    },
    toeStreak: {
      about: 'A short, thick powdery chalk streak slants and curves to scuff across the tip of a shoe.',
      objects: false, colors: ['#b0a894', '#4a4a4a', '#9c947f', '#cfc8b6'],
      parts: {
        line: { colors: ['#b0a894', '#9c947f', '#908875', '#cfc8b6'], size: 1.1 },
        powder: { colors: ['#b0a894', '#9c947f', '#908875', '#cfc8b6'], size: 1.3 },
      },
      params: { reach: 0.5, slope: 0.15, bend: 0.044, width: 0.13, tooth: 1, drawTime: 0.46 },
    },
    fadingStreak: {
      about: 'An isolated white chalk streak draws quickly across the surface, then thins and fades away.',
      objects: false, colors: ['#ffffff'],
      parts: { powder: { size: 1.2 } },
      params: { reach: 0.72, slope: 0, bend: 0.008, width: 0.112, tooth: 0.8, drawTime: 0.52 },
    },
  },
  build(fx) { draw(fx, false); },
  reduced(fx) { draw(fx, true); },
});
