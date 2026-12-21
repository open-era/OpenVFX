import { defineEffect, fade, TAU, type Fx, type Role } from '../../core/index.ts';
import { boardFloor, boardShadows, hangingLamp, lampCord, lampPool } from '../../shapes/lamp-board-shadows.ts';

type Controls = 'span' | 'boards' | 'swing' | 'stretch' | 'grain' | 'cycles' | 'cord' | 'flame' | 'motes';

const PIVOT = 2.62;
const LAMP_W = 0.70;
const LAMP_H = 0.95;
// Local height of the bail top in the lantern quad, in its own -1..1 coordinates.
const BAIL_UV = 0.52;
const BAIL_TOP = BAIL_UV * LAMP_H;

function build(fx: Fx<Controls>) {
  const { span, boards, swing, stretch, grain, cycles, cord, flame, motes } = fx.p;
  const k = Math.sqrt(fx.intensity);
  const calm = !!fx.reduced;
  // The calm version keeps a slow, short sway so the shadows still breathe.
  const motion = calm ? 0.14 : 1;
  const phase = fx.rand.range(-0.45, 0.45);
  const seed = fx.rand.range(0, 1);
  const pivotX = fx.rand.range(-0.14, 0.14);
  const swings = Math.max(1, Math.round(cycles));
  // Wave: -1..1, the lamp at one end of its arc and back, repeating seamlessly each period.
  const wave = (u: number) => Math.sin(phase + TAU * swings * u) * motion;
  const angle = (u: number) => swing * wave(u);
  const lampX = (u: number) => pivotX + cord * Math.sin(angle(u));
  const lampY = (u: number) => PIVOT - cord * Math.cos(angle(u));
  // The cord runs from the top of the lamp's bail up to the ceiling pivot, in the lamp's turned frame.
  const cordLen = Math.max(cord - BAIL_TOP, 0.18);
  const cordPos = (u: number): [number, number] => {
    const a = angle(u);
    const d = BAIL_TOP + cordLen * 0.5;
    return [(lampX(u) - Math.sin(a) * d) * k, (lampY(u) + Math.cos(a) * d) * k];
  };
  const lampPos = (u: number): [number, number] => [lampX(u) * k, lampY(u) * k];
  const poolPos = (u: number): [number, number] => [lampX(u) * 0.92 * k, 0];
  // Pool centre and radius in the floor shader's own units (its shorter half-axis is 0.84 * span).
  const floorHalf = 0.84 * span;
  const poolX = (u: number) => (lampX(u) * 0.92) / floorHalf;
  const boardCount = Math.round(boards);
  const floorSize: [number, number] = [span * k, floorHalf * k];
  const shut = { size: (u: number) => Math.max(0, 1 - u * u) };
  // Real cast shadows keep the theme's dark role unless the play recolours them.
  const shadowRole: Role = fx.recoloured('shadows') ? 'secondary' : 'dark';

  fx.shape(boardFloor, {
    name: 'boards', space: 'ground', pos: [0, 0], size: floorSize, close: shut,
    color: 'primary', color2: 'secondary', color3: 'accent', glow: 0,
    p: { boards: boardCount, grain, seed, poolX, poolR: 1.42 / span },
  });
  fx.shape(lampPool, {
    name: 'lamplight', space: 'ground', pos: poolPos, size: [1.5 * k, 1.05 * k], close: shut,
    color: 'secondary', color2: 'accent', color3: 'core', glow: 0.3,
    p: { radius: 0.9, flicker: calm ? 0.35 : 0.7 },
  });
  fx.shape(boardShadows, {
    name: 'shadows', space: 'ground', pos: [0, 0], size: floorSize, close: shut,
    color: shadowRole, color2: shadowRole, glow: 0,
    p: { boards: boardCount, swing: (u: number) => wave(u), stretch },
  });
  fx.shape(lampCord, {
    name: 'lantern', pos: cordPos, size: [0.16 * k, (cordLen * 0.5 + 0.04) * k], rot: (u: number) => angle(u),
    close: shut, color: 'secondary', color2: 'primary', glow: 0,
    p: { thick: 0.20 },
  });
  fx.shape(hangingLamp, {
    name: 'lantern', pos: lampPos, size: [LAMP_W * k, LAMP_H * k], rot: (u: number) => angle(u),
    close: shut, color: 'accent', color2: 'secondary', color3: 'core', glow: 0.5,
    p: { flame },
  });
  fx.field({
    name: 'motes', sprite: 'mote', rate: (motes / 2) * fx.intensity, life: [1, 2],
    from3d: { shape: 'box', w: 4.0 * k, h: 1.6 * k, d: 2.4, at: [0, 1.5 * k, 0] },
    speed: [0.02, 0.1], drag: 0.5, size: [0.035 * k, 0.075 * k],
    color: ['core', 'accent', 'primary'], alphaOver: fade(0.25, 0.35), glow: 0.75,
    flow: { strength: 0.05, scale: 0.7, scroll: 0.35, z: 0.04 },
  });
  fx.sound('wind', { loop: true, volume: 0.07, pitch: 0.72 });
}

export default defineEffect({
  id: 'shadow.swinging-lamp-board-shadows',
  title: 'Swinging lamp stretching board shadows',
  category: 'shadow',
  use: 'Place on a wooden plank floor beneath a hanging lantern that swings, so the long parallel shadows of the boards stretch and slide across the floor.',
  find: {
    en: ['swinging lamp stretches board shadows', 'lantern swinging over wooden floorboards', 'hanging lamp stretching plank shadows', 'pendulum lantern casting long board shadows', 'sway of an oil lamp over boards'],
    zh: ['摆动吊灯拉长木板影子', '摇晃的灯笼在木地板上投下长影', '吊灯摇晃拉长木板阴影', '摆动油灯的木板长影'],
  },
  events: ['ambient.dust'],
  timing: 'loop', duration: 4, release: 0.55,
  extent: 2.6, extentMax: 3.3, center: [0, 0.5],
  kind: 'shadow', objects: ['lantern'],
  params: {
    span: { default: 2.5, min: 1.9, max: 3.2, about: 'Half-size of the floorboards in floor units.' },
    boards: { default: 6, min: 4, max: 9, about: 'Number of boards across the floor.' },
    swing: { default: 0.44, min: 0.14, max: 0.62, about: 'Swing arc of the hanging lamp to either side in radians.' },
    stretch: { default: 0.9, min: 0.25, max: 1.2, about: 'How far the board shadows stretch at the end of the swing.' },
    grain: { default: 0.55, min: 0.1, max: 0.95, about: 'Contrast of the wood grain and knots in the boards.' },
    cycles: { default: 1, min: 1, max: 3, about: 'Whole swings of the lamp in each four second loop.' },
    cord: { default: 1.15, min: 0.85, max: 1.35, about: 'Length of the cord from the ceiling hook to the lantern.' },
    flame: { default: 1, min: 0.55, max: 1.45, about: 'Size of the flickering flame inside the lantern.' },
    motes: { default: 24, min: 8, max: 48, about: 'Dust motes drifting in the lamplight.' },
  },
  variants: {
    cellar: { about: 'Wide boards and a slow, heavy swing throw deep amber shadows across a cellar floor.',
      colors: ['#ffb347', '#7a3b1e', '#fff0c2'], speed: 0.8,
      params: { boards: 4, swing: 0.58, stretch: 1.1, grain: 0.8 } },
    draught: { about: 'A short cord swings fast and narrow over many thin boards in a cool draught.',
      colors: ['#8fdcff', '#22406e', '#e9f8ff'], speed: 1.25,
      params: { boards: 9, swing: 0.2, cycles: 3, stretch: 0.55, grain: 0.35, cord: 0.9 } },
    longNight: { about: 'A long cord and a tall flame stretch few broad board shadows slowly across the floor.',
      colors: ['#ffcf7a', '#5c2d1a', '#fff4d6'], speed: 0.72,
      params: { boards: 5, cord: 1.35, stretch: 1.2, flame: 1.4, cycles: 1 } },
  },
  build, reduced: build,
});
