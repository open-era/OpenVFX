import { bump, clamp01, defineEffect, ease, fade, keys, lerp, TAU } from '../../core/index.ts';
import type { Fx, Role } from '../../core/index.ts';
import { ring } from '../../shapes/basic.ts';
import { waterDomeFill, waterDomeShell } from '../../shapes/water-rising-stream-dome.ts';

type Params =
  | 'radius'
  | 'height'
  | 'fillSpeed'
  | 'streamWidth'
  | 'sway'
  | 'bubbleCount'
  | 'dropletCount'
  | 'rippleReach'
  | 'sheen';

const SHELL_AT = 0.02;
const SHELL_DUR = 2.2;
const FILL_START = 0.24;
const FILL_BASE = 0.95;

function buildStreamDome(fx: Fx<Params>, calm: boolean): void {
  const { radius, height, fillSpeed, streamWidth, sway, bubbleCount, dropletCount, rippleReach, sheen } = fx.p;
  const flat = fx.look.solid > 0;
  const pixel = fx.look.theme.pixel > 0;
  const k = Math.sqrt(fx.intensity);
  const R = radius * k;
  const H = R * height;
  const halfH = H / 2;
  const flatN = flat ? 1 : 0;

  // Timing: the water climbs from FILL_START to fillEnd; faster fillSpeed fills sooner.
  const fillDur = Math.max(0.12, FILL_BASE / fillSpeed);
  const fillEnd = FILL_START + fillDur;
  const levelAt = (t: number): number => ease.outCubic(clamp01((t - FILL_START) / fillDur));
  const shellT = (u: number): number => SHELL_AT + u * SHELL_DUR;

  const phase = fx.rand.range(0, TAU);
  const shift = fx.rand.range(0, 1);

  // The dome swells up from the ground as the stream rises, holds full, then collapses cleanly to nothing.
  const shellGrow = (u: number): number => {
    if (u < 0.36) return ease.outCubic(clamp01(u / 0.36));
    if (u < 0.84) return 1;
    return 1 - ease.inCubic(clamp01((u - 0.84) / 0.16));
  };
  // The dome is drawn inside a quad 10% larger than itself on every side (see the shape file).
  const sx = (u: number): number => (R / 0.9) * shellGrow(u);
  const sy = (u: number): number => (H / 1.8) * shellGrow(u);
  // The dome stays grounded while it swells and while it collapses.
  const syPos = (u: number): [number, number] => [0, halfH * shellGrow(u)];

  // 1) The rising water inside the dome: a wavy surface that climbs as the stream feeds it.
  fx.shape(waterDomeFill, {
    name: 'water',
    at: SHELL_AT,
    dur: SHELL_DUR,
    pos: syPos,
    size: [sx, sy],
    color: 'primary',
    color2: 'secondary',
    color3: 'core',
    alpha: flat ? 1 : fade(0.04, 0.10),
    glow: flat ? 0 : 0.22,
    p: { level: (u) => levelAt(shellT(u)), flat: flatN, sheen, shift },
  });

  // 2) The clear dome shell: a glassy cap with sheen arcs; in flat styles it stays above the water surface.
  fx.shape(waterDomeShell, {
    name: 'dome',
    at: SHELL_AT,
    dur: SHELL_DUR,
    pos: syPos,
    size: [sx, sy],
    color: 'primary',
    color2: 'accent',
    color3: 'core',
    alpha: flat ? 1 : fade(0.06, 0.12),
    glow: flat ? 0 : 0.42,
    p: { flat: flatN, fill: (u) => levelAt(shellT(u)), sheen, shift },
  });

  // 3) Ground ripples spreading out from the foot of the stream, and one as the dome collapses.
  const ripples: readonly (readonly [number, number, number, number])[] = [
    [0.08, 1.0, 1.0, 0.12],
    [0.36, 1.0, 0.9, 0.1],
    [0.66, 1.0, 0.8, 0.085],
    [1.82, 0.52, 0.98, 0.095],
  ];
  const reachX = R * (1.25 + 0.5 * rippleReach);
  for (let i = 0; i < ripples.length; i += 1) {
    const [at, dur, scale, w0] = ripples[i] as readonly [number, number, number, number];
    const late = at > 1.5;
    const grow = (u: number): number => 0.18 + 0.82 * ease.outCubic(u);
    fx.shape(ring, {
      name: 'ripples',
      at,
      dur,
      space: 'ground',
      pos: [0, 0],
      size: [(u) => reachX * scale * grow(u), (u) => 0.42 * reachX * scale * grow(u)],
      color: late ? 'accent' : 'primary',
      color2: 'core',
      alpha: flat ? 1 : fade(late ? 0.04 : 0.1, 0.45),
      glow: flat ? 0 : 0.45,
      p: {
        radius: late ? 0.72 : 0.74,
        width: keys([0, w0], [0.25, w0 * 0.72], [0.78, w0 * 0.22], [0.94, 0.0], [1, 0]),
        bloom: 0.7,
      },
    });
  }

  // 4) The rising stream: two intertwined ribbons climbing from the ground into the crown of the dome.
  const topY = H * 0.94;
  const amp = sway * R * (calm ? 0.5 : 1);
  const baseW = 0.23 * R * streamWidth;
  const streamDur = 1.74;
  const domeAt = (t: number): number => shellGrow(clamp01((t - SHELL_AT) / SHELL_DUR));
  const wave = (s: number, u: number, phaseOff: number): number =>
    Math.sin(s * TAU * 0.95 + phase + phaseOff - u * 4.2) * amp * s;
  fx.ribbon({
    name: 'stream',
    at: 0.04,
    dur: streamDur,
    path: (s, u) => [wave(s, u, 0), topY * domeAt(0.04 + u * streamDur) * s],
    head: keys([0, 0], [0.13, 1], [1, 1]),
    tail: keys([0, 0], [0.78, 0], [1, 1]),
    width: (u) => baseW * keys([0, 0], [0.08, 0.85], [0.2, 1], [0.72, 0.94], [0.9, 0.32], [1, 0])(u),
    taper: (s) => lerp(1.15, 0.55, s),
    color: ['accent', 'primary', 'core'],
    alpha: flat ? 1 : fade(0.06, 0.16),
    glow: flat ? 0 : 0.68,
    segments: 14,
  });
  fx.ribbon({
    name: 'stream',
    at: 0.07,
    dur: streamDur - 0.06,
    path: (s, u) => [wave(s, u, 2.1) * 0.82, topY * domeAt(0.07 + u * (streamDur - 0.06)) * s],
    head: keys([0, 0], [0.14, 1], [1, 1]),
    tail: keys([0, 0], [0.76, 0], [1, 1]),
    width: (u) => baseW * 0.6 * keys([0, 0], [0.08, 0.85], [0.2, 1], [0.72, 0.92], [0.9, 0.3], [1, 0])(u),
    taper: (s) => lerp(1.05, 0.5, s),
    color: ['primary', 'accent', 'core'],
    alpha: flat ? 1 : fade(0.06, 0.16),
    glow: flat ? 0 : 0.6,
    segments: 14,
  });

  // 5) Buoyant bubbles rising through the water column (negative gravity so they float up).
  const bubLife: readonly [number, number] = [0.42, 0.68];
  const bubStart = Math.min(0.62, FILL_START + fillDur * 0.36);
  const bubEnd = Math.min(1.82, fillEnd + 0.55);
  const bubEmit = Math.max(0.16, bubEnd - bubLife[1] - bubStart);
  const bubbleN = Math.max(2, Math.round(bubbleCount * fx.intensity * (calm ? 0.55 : 1) * (pixel ? 0.8 : 1)));
  const bubColors: readonly Role[] = ['core', 'primary', 'accent'];
  fx.sprites({
    name: 'bubbles',
    sprite: 'mote',
    at: bubStart,
    count: bubbleN,
    emit: bubEmit,
    life: [bubLife[0], bubLife[1]],
    from: { shape: 'box', w: 0.82 * R, h: 0.2 * R, at: [0, 0.14 * R] },
    dir: Math.PI / 2,
    spread: 0.38,
    speed: calm ? [0.16 * H, 0.38 * H] : [0.28 * H, 0.62 * H],
    drag: 1.1,
    gravity: -1.15 * H,
    size: [0.048 * R, 0.09 * R],
    sizeOver: flat
      ? keys([0, 0.38], [0.2, 1], [0.7, 0.58], [0.72, 0])
      : keys([0, 0.32], [0.22, 1], [0.78, 0.72], [1, 0]),
    alphaOver: flat ? fade(0, 0) : fade(0.12, 0.34),
    color: bubColors,
    glow: flat ? 0 : 0.82,
    wobble: calm ? undefined : { amp: 0.07, freq: 4.5 },
  });

  // 6) Splash droplets flung off the foot of the stream under real downward gravity.
  const dropLife: readonly [number, number] = [0.36, 0.6];
  const dropStart = 0.1;
  const dropEnd = Math.min(1.55, fillEnd + 0.22);
  const dropEmit = Math.max(0.25, dropEnd - dropLife[1] - dropStart);
  const dropN = Math.max(3, Math.round(dropletCount * fx.intensity * (calm ? 0.5 : 1) * (pixel ? 0.85 : 1)));
  fx.sprites({
    name: 'splash',
    sprite: 'spark',
    at: dropStart,
    count: dropN,
    emit: dropEmit,
    life: [dropLife[0], dropLife[1]],
    from: { shape: 'box', w: 0.7 * R, h: 0.06 * R, at: [0, 0.05 * R] },
    dir: Math.PI / 2,
    spread: 1.35,
    speed: calm ? [0.42 * R, 0.85 * R] : [0.75 * R, 1.45 * R],
    drag: 1.2,
    gravity: 2.4 * R,
    size: [0.05 * R, 0.095 * R],
    aspect: [1.15, 2.2],
    rot: 'velocity',
    velocityStretch: calm ? undefined : 0.16,
    sizeOver: flat ? keys([0, 0.24], [0.3, 1], [0.68, 0.5], [0.7, 0]) : bump(0.26),
    alphaOver: flat ? fade(0, 0) : fade(0.1, 0.34),
    color: ['core', 'primary', 'accent'],
    glow: flat ? 0 : 0.78,
  });

  // Water audio and a soft zoom when the dome fills.
  fx.sound('water', { at: 0.04, pitch: 1.25, volume: 0.42 });
  fx.sound('rise', { at: 0.12, pitch: 1.1, volume: 0.34 });
  fx.sound('bubble', { at: Math.min(1.4, fillEnd * 0.62 + 0.12), pitch: 1.35, volume: 0.3 });
  fx.sound('shimmer', { at: Math.min(1.65, fillEnd), pitch: 1.15, volume: 0.3 });
  fx.sound('splash', { at: 1.84, pitch: 0.95, volume: 0.42 });
  if (!calm) fx.feel({ at: Math.min(1.5, fillEnd), zoom: 0.012 });
}

export default defineEffect({
  id: 'water.rising-stream-dome',
  title: 'Rising water dome',
  category: 'water',
  kind: 'liquid',
  objects: [],
  use: 'Place on the ground where a rising water stream should swell and fill a clear dome, on a pickup, charge or healing moment.',
  find: {
    en: [
      'rising water stream filling dome',
      'water dome fill',
      'rising stream',
      'filling dome',
      'water bell',
      'fountain dome',
      'water sphere fill',
    ],
    zh: ['水流上升填满穹顶', '水穹顶', '上升水流', '注水穹顶', '水罩充水'],
  },
  events: ['pickup.health', 'pickup.powerup', 'levelup'],
  timing: 'once',
  duration: 2.4,
  extent: 2.3,
  extentMax: 4.1,
  center: [0, 0.75],
  elemental: true,
  params: {
    radius: {
      default: 1.5,
      min: 1.1,
      max: 2.0,
      about: 'Radius of the water dome when it is full.',
    },
    height: {
      default: 1.0,
      min: 0.72,
      max: 1.32,
      about: 'Height of the dome as a multiple of its radius.',
    },
    fillSpeed: {
      default: 1.0,
      min: 0.6,
      max: 1.7,
      about: 'How quickly the rising water fills the dome; higher fills sooner and holds full longer.',
    },
    streamWidth: {
      default: 1.0,
      min: 0.5,
      max: 1.8,
      about: 'Thickness of the rising stream that feeds the dome.',
    },
    sway: {
      default: 0.16,
      min: 0.0,
      max: 0.34,
      about: 'Sideways wave of the rising stream in dome radii; 0 for a straight column.',
    },
    bubbleCount: {
      default: 14,
      min: 4,
      max: 30,
      about: 'Number of bubbles rising through the water inside the dome.',
    },
    dropletCount: {
      default: 18,
      min: 6,
      max: 36,
      about: 'Number of droplets splashing out around the base of the stream.',
    },
    rippleReach: {
      default: 1.0,
      min: 0.55,
      max: 1.55,
      about: 'How far the ground ripples spread out from the foot of the dome.',
    },
    sheen: {
      default: 1.0,
      min: 0.4,
      max: 1.7,
      about: 'Size and strength of the curved highlights and glints on the dome and water.',
    },
  },
  variants: {
    tidal: {
      about: 'A broad, low tide dome with wide ripples, a fat stream and many rising bubbles.',
      colors: ['#35b8ff', '#0c3b66', '#c8f4ff'],
      params: { radius: 1.85, height: 0.82, fillSpeed: 1.25, streamWidth: 1.5, rippleReach: 1.45, bubbleCount: 24, dropletCount: 30 },
    },
    fountain: {
      about: 'A tall narrow fountain dome that fills quickly with a lively shower of droplets.',
      colors: ['#8ff7ff', '#0f4f73', '#ffffff'],
      params: { radius: 1.22, height: 1.3, fillSpeed: 1.6, streamWidth: 1.3, dropletCount: 34, sway: 0.26, sheen: 1.35 },
    },
    slowWell: {
      about: 'A slow, gentle golden fill with few bubbles, small ripples and a soft pearl sheen.',
      colors: ['#ffd27a', '#6e4318', '#fff3c6'],
      speed: 0.8,
      params: { fillSpeed: 0.62, bubbleCount: 6, dropletCount: 8, rippleReach: 0.65, sheen: 1.55, streamWidth: 0.65 },
    },
    brine: {
      about: 'A low murky green brine dome fed by a thick slow stream with heavy bubbles and a dim sheen.',
      colors: ['#6fe06a', '#163d28', '#d9f7b0'],
      params: { radius: 1.42, height: 0.84, fillSpeed: 0.85, streamWidth: 1.7, bubbleCount: 28, sheen: 0.55, rippleReach: 1.25 },
    },
  },
  build(fx) {
    buildStreamDome(fx, false);
  },
  reduced(fx) {
    buildStreamDome(fx, true);
  },
});
