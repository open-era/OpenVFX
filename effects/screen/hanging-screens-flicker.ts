import { clamp01, defineEffect, ease, keys, type Fx } from '../../core/index.ts';
import { hangingCords, hangingScreens } from '../../shapes/hanging-screens-flicker.ts';

type Params = 'count' | 'spacing' | 'drop' | 'panel' | 'flicker' | 'waves' | 'cascade' | 'bars' | 'glitch';

/** Three seconds: a whole number of drawings at both 15 fps (toon: 45) and 12 fps (pixel: 36). */
const PERIOD = 3;
/** Seconds the whole row takes to fold away after stop(). */
const RELEASE = 0.5;

/**
 * Layout shared by every layer and the shape shaders: how many screens hang, how far apart, how big, and the
 * half-size of the rectangle that holds the row with its spill.
 */
function layout(fx: Fx<Params>) {
  const n = Math.max(2, Math.round(fx.p.count));
  const sc = fx.p.panel;
  const hw = 0.63 * sc;
  const hh = 0.46 * sc;
  const span = (n - 1) * fx.p.spacing;
  const halfW = span * 0.5 + hw + 0.26;
  const halfH = (fx.p.drop + 2 * hh) * 0.5 + 0.32;
  return { n, hw, hh, span, halfW, halfH };
}

/** Shared builder for the full-motion play and the calm reduced-motion play. */
function make(fx: Fx<Params>, calm: boolean): void {
  const { n, hw, hh, span, halfW, halfH } = layout(fx);
  const seed = fx.rand.next();
  const soft = fx.look.edge > 0.2;
  const flat = fx.look.solid > 0;
  const pix = fx.look.theme.pixel > 0;
  const size: [number, number] = [halfW, halfH];
  const shut = (e: number): number => 1 - ease.in(clamp01(e / 0.78));
  const close = { size: shut, alpha: shut };

  // Every shape pass reads the same rounded counts, layout and play seed, so the row lines up exactly.
  const common = {
    extX: halfW,
    extY: halfH,
    count: n,
    spacing: fx.p.spacing,
    drop: fx.p.drop,
    scale: fx.p.panel,
    waves: Math.max(1, Math.round(fx.p.waves)),
    flicker: fx.p.flicker,
    cascade: fx.p.cascade,
    bars: Math.max(1, Math.round(fx.p.bars)),
    glitch: fx.p.glitch,
    seed,
    calm: calm ? 1 : 0,
  };

  // 3D staging: z runs toward the viewer and the row stands upright in space on the play plane z = 0,
  // turned a little across the room so its ends recede. The light spill gilds the back wall behind the
  // row, the rail and cords hang behind the screen faces, the screen bodies hang at the play plane, and
  // the flicker bars ride just in front of the glass. The 2D view ignores z and facing, so its
  // straight-on projection keeps every curve, colour and timing.
  const YAW = 0.12;
  const FACE: [number, number, number] = [Math.sin(YAW), 0, Math.cos(YAW)];
  const WALL_Z = -0.5;
  const RAIL_Z = -0.2;
  const SCREEN_Z = 0;
  const GLASS_Z = 0.06;

  // ---- 1. Light spill behind each screen, the first thing on the wall as the room darkens.
  fx.shape(hangingScreens, {
    name: 'spill',
    size,
    color: 'primary',
    color2: 'secondary',
    glow: soft ? 0.7 : 0,
    facing: FACE,
    pos: [0, 0, WALL_Z],
    p: { ...common, mode: 2 },
    close,
  });

  // ---- 2. Overhead rail and the hanging cords with their clamps and plugs.
  fx.shape(hangingCords, {
    name: 'cords',
    size,
    color: 'secondary',
    color2: 'accent',
    color3: 'primary',
    glow: 0,
    facing: FACE,
    pos: [0, 0, RAIL_Z],
    p: {
      extX: halfW,
      extY: halfH,
      count: n,
      spacing: fx.p.spacing,
      drop: fx.p.drop,
      scale: fx.p.panel,
      seed,
      cord: pix ? 0.060 : flat ? 0.036 : 0.026,
    },
    close,
  });

  // ---- 3. Screen bodies: bezel frame and lit glass face that dims during each flicker dip.
  fx.shape(hangingScreens, {
    name: 'screens',
    size,
    color: 'primary',
    color2: 'secondary',
    color3: 'accent',
    glow: 0,
    facing: FACE,
    pos: [0, 0, SCREEN_Z],
    p: { ...common, mode: 0 },
    close,
  });

  // ---- 4. Bright flicker: rolling scan bars and torn glitch blocks on the glass, cascading top to bottom.
  fx.shape(hangingScreens, {
    name: 'flicker',
    size,
    color: 'core',
    color2: 'accent',
    color3: 'primary',
    glow: soft ? 0.75 : 0,
    facing: FACE,
    pos: [0, 0, GLASS_Z],
    p: { ...common, mode: 1 },
    close,
  });

  // ---- 5. Tiny falling flecks of static shed from the flickering screens.
  const boxW = span + hw * 1.8;
  const boxH = fx.p.drop + 2 * hh;
  fx.sprites({
    name: 'sparks',
    sprite: 'mote',
    rate: 7 * n * fx.intensity,
    life: [0.5, 0.75],
    from: { shape: 'box', at: [0, -0.06], w: boxW, h: boxH },
    // Shed flecks come loose at staggered depths around the glass, drifting out toward the viewer.
    depthOffset: p => 0.02 + (p.r[3] - 0.5) * 0.5 * (0.4 + 0.6 * p.u),
    dir: -Math.PI / 2,
    spread: 1.5,
    speed: [0.12, 0.55],
    gravity: 1.9,
    drag: 0.7,
    size: [0.045, 0.08],
    alphaOver: keys([0, 0], [0.15, 1], [0.7, 0.8], [1, 0]),
    color: ['core', 'accent', 'primary'],
    glow: 0.85,
  });

  fx.sound('hum', { loop: true, pitch: 0.74, volume: 0.22 });
  fx.sound('zap', { at: 0.38, pitch: 1.12, volume: 0.09 });
}

export default defineEffect({
  id: 'screen.hanging-screens-flicker',
  title: 'Hanging screens flicker top down',
  category: 'screen',
  use: 'Hang a row of flickering display screens across a dark room, boss arena or surveillance wall, their light and scan bars stuttering in a top-to-bottom wave.',
  find: {
    en: [
      'hanging screens flicker top down',
      'hanging display screens flickering',
      'flickering monitors on cables',
      'cascade flicker down a row of screens',
      'suspended monitors glitch top to bottom',
      'row of screens blinking downward',
    ],
    zh: ['悬挂屏幕从上到下闪烁', '吊挂显示屏闪烁', '屏幕列自上而下频闪', '悬挂监视器故障闪烁', '吊屏波浪闪烁'],
  },
  events: ['objective', 'ambient.fireflies'],
  timing: 'loop',
  duration: PERIOD,
  release: RELEASE,
  attack: 0.18,
  extent: 2.7,
  extentMax: 4.5,
  kind: 'lamprow',
  objects: ['screens', 'cords'],
  params: {
    count: { default: 4, min: 2, max: 6, about: 'How many screens hang in the row, rounded to a whole number.' },
    spacing: { default: 1.18, min: 0.85, max: 1.35, about: 'Distance between neighbouring screen centres in units; wider spreads the row out.' },
    drop: { default: 0.95, min: 0.2, max: 1.8, about: 'How much lower the lowest screen hangs than the highest, in units; 0.2 hangs them nearly level.' },
    panel: { default: 1, min: 0.7, max: 1.3, about: 'Size of each screen, as a multiplier on its width and height.' },
    flicker: { default: 0.82, min: 0.2, max: 1, about: 'Depth of each flicker dip; 0.2 a faint shimmer, 1 blacks the screens out to a dim glow.' },
    waves: { default: 2, min: 1, max: 3, about: 'Flicker cascades sweeping top to bottom per loop, rounded to a whole number.' },
    cascade: { default: 0.34, min: 0.08, max: 0.5, about: 'How far the flicker is delayed from the top screen to the bottom, as a share of one cascade.' },
    bars: { default: 2, min: 1, max: 4, about: 'Bright roll bars sweeping down each screen per loop, rounded to a whole number.' },
    glitch: { default: 0.65, min: 0, max: 1, about: 'Strength of torn glitch blocks on the glass during each flicker dip; 0 for none.' },
  },
  variants: {
    mini: {
      about: 'Two small screens hang close together and flicker gently in a single slow sweep.',
      params: { count: 2, spacing: 1.0, drop: 0.45, panel: 0.78, flicker: 0.55, waves: 1, cascade: 0.22, bars: 1, glitch: 0.2 },
      speed: 0.8,
      volume: 0.7,
    },
    blackout: {
      about: 'A failing row of cold steel screens drops out hard in heavy glitching cascades.',
      colors: ['#9fb6d8', '#2b3550', '#ffe8a8', '#ffffff'],
      params: { flicker: 1, waves: 3, cascade: 0.42, bars: 3, glitch: 1 },
      speed: 0.9,
    },
    warning: {
      about: 'An amber alert board blinks its screens in brisk cascades with sharp red glitch tears.',
      colors: ['#ff9d1c', '#5e1f12', '#ff3d2e', '#fff4c7'],
      params: { flicker: 0.9, waves: 3, cascade: 0.3, bars: 4, glitch: 0.85 },
      pitch: 1.15,
    },
    wall: {
      about: 'A dense wall of six smaller screens hangs nearly level and blinks in a tight ripple.',
      params: { count: 6, spacing: 1.08, drop: 0.35, panel: 0.82, flicker: 0.75, waves: 2, cascade: 0.4, bars: 2, glitch: 0.45 },
    },
    gentle: {
      about: 'A wide, calm row of screens with a faint soft flicker, one slow bar and no glitch.',
      params: { flicker: 0.25, waves: 1, cascade: 0.15, bars: 1, glitch: 0, spacing: 1.3, drop: 0.75 },
      speed: 0.7,
      volume: 0.6,
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
