import { defineEffect, ease, fade, fall, keys, TAU } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { racingPushWheel, rimStrokeRipple } from '../../shapes/dash-wheelchair-racing-lanes.ts';

type Params =
  | 'strokeRate'
  | 'rippleWidth'
  | 'armGlow'
  | 'wheelRadius'
  | 'spokes'
  | 'laneLength'
  | 'chalk'
  | 'sparks';

/** Two seconds: exact whole frames at both 15 fps (30) and 12 fps (24), so stepped themes loop cleanly. */
const PERIOD = 2;
/** Opening grow-in duration for solid flat-theme handoff into the spinning wheel. */
const OPEN = 0.24;
/** Release duration after stop(): the wheel coasts down and shuts cleanly. */
const RELEASE = 0.55;

/** Solid collapse curve over the release, shutting cleanly to zero by 0.6 of release. */
function closeOut(e: number): number {
  if (e < 0.12) return 1 + 0.04 * ease.out(e / 0.12);
  if (e >= 0.6) return 0;
  return 1.04 * (1 - ease.in((e - 0.12) / 0.48));
}

/** Shared builder for both normal and reduced-motion versions. */
function make(fx: Fx<Params>, calm: boolean): void {
  const strokes = Math.round(fx.p.strokeRate);
  const ripW = fx.p.rippleWidth;
  const armGlow = fx.p.armGlow;
  const R = fx.p.wheelRadius;
  const spokes = Math.round(fx.p.spokes);
  const laneL = fx.p.laneLength;
  const k = Math.sqrt(fx.intensity);
  const chunk = fx.look.chunk;
  const soft = fx.look.edge > 0.2;
  const flat = fx.look.solid > 0;
  const pix = fx.look.theme.pixel > 0;

  // Fractional phase within the current arm stroke (0 at each stroke start, 1 right before the next stroke).
  const strokeU = (u: number): number => (u * strokes) % 1;
  // Exact whole turns of the spoked wheel per 2 s period so u = 0 and u = 1 match identically.
  const turnsPerPeriod = calm ? 0 : strokes;
  const wheelQuad = R / 0.8;
  const shrinkParticle = { size: keys([0, 1], [0.36, 0]) };

  // ---- 1. Racing track lane lines streaming rearward beneath the wheel (`laneLines`) ----
  // Two crisp parallel track guide ribbons pulsing cleanly per stroke (width 0 at phase 0 and 1 for seamless loop).
  const laneY1 = -R * 1.04;
  const laneY2 = -R * 1.24;
  const laneWBase = Math.max(0.098 * Math.sqrt(chunk), pix ? 0.115 : 0);
  const laneHead = (u: number): number => (calm ? 0.92 : Math.min(1, ease.outCubic(Math.min(1, strokeU(u) / 0.52))));
  const laneTail = (u: number): number => (calm ? 0.08 : ease.in(Math.max(0, (strokeU(u) - 0.24) / 0.66)));
  const laneWidth = (u: number): number => {
    if (calm) return laneWBase * 0.85;
    return laneWBase * keys([0, 0], [0.08, 1.05], [0.68, 0.88], [0.88, 0], [1, 0])(strokeU(u));
  };

  // On flat themes, alpha drops to 0 right after width has already shrunk to 0 at e = 0.60 (zero grey fade, zero ribbon pop).
  const ribbonClose = {
    size: closeOut,
    alpha: flat ? keys([0, 1], [0.6, 1], [0.62, 0]) : keys([0, 1], [0.58, 0]),
  };

  fx.ribbon({
    name: 'laneLines', dur: PERIOD, segments: 12,
    path: (s): [number, number, number] => [laneL * (1 - 2 * s), laneY1, -R * 0.16],
    head: laneHead, tail: laneTail, width: laneWidth,
    taper: (s) => Math.sin(s * Math.PI) ** 0.5,
    color: ['core', 'primary', 'secondary'], alpha: flat ? 1 : 0.92, glow: soft ? 0.72 : 0,
    close: ribbonClose,
  });
  fx.ribbon({
    name: 'laneLines', dur: PERIOD, segments: 10,
    path: (s): [number, number, number] => [laneL * 0.88 * (1 - 2 * s), laneY2, R * 0.24],
    head: (u) => (calm ? 0.88 : Math.min(1, ease.outCubic(Math.min(1, ((u * strokes + 0.5) % 1) / 0.55)))),
    tail: (u) => (calm ? 0.12 : ease.in(Math.max(0, (((u * strokes + 0.5) % 1) - 0.22) / 0.68))),
    width: (u) => {
      if (calm) return laneWBase * 0.68;
      return laneWBase * 0.72 * keys([0, 0], [0.1, 1], [0.68, 0.85], [0.9, 0], [1, 0])((u * strokes + 0.5) % 1);
    },
    taper: (s) => Math.sin(s * Math.PI) ** 0.5,
    color: ['accent', 'secondary'], alpha: flat ? 1 : 0.78, glow: soft ? 0.55 : 0,
    close: ribbonClose,
  });

  // ---- 2. Carbon-spoked racing wheel with gleaming inner push rim (`racingWheel`) ----
  const openGrow = (u: number): number => 0.58 + 0.42 * ease.outCubic(u);
  const introSpin = (u: number): number => turnsPerPeriod * TAU * (u - 1) * (OPEN / PERIOD);
  fx.shape(racingPushWheel, {
    name: 'racingWheel', loop: false, dur: OPEN,
    pos: [0, 0, 0], facing: 'upright',
    size: (u) => wheelQuad * openGrow(u),
    color: 'secondary', color2: 'primary', color3: 'core', glow: soft ? 0.58 : 0,
    alpha: flat ? (u) => (u < 1 ? 1 : 0) : (u) => (u < 1 ? 0.4 + 0.6 * ease.out(u) : 0),
    p: { spokes, spin: introSpin, strike: (u) => 0.4 * ease.out(u), glow: armGlow, scale: 1 },
  });
  const wheelP = {
    spokes,
    // Clockwise spin (negative angle) so top of wheel moves forward along +x!
    spin: (u: number) => -turnsPerPeriod * TAU * u,
    strike: (u: number) => (calm ? 0.55 : keys([0, 0], [0.12, 1.15], [0.55, 0.35], [0.88, 0], [1, 0])(strokeU(u))),
    glow: armGlow,
    scale: 1,
  };
  const wheelClose = flat
    ? { size: (e: number) => (closeOut(e) < 0.28 ? 0 : closeOut(e)) }
    : { size: closeOut, alpha: keys([0, 1], [0.6, 0]) };
  // Stepped upright tire/rim backing slices give the racing wheel real thickness in 3D while 2D stays crisp.
  for (const dz of [-0.09, -0.045] as const) {
    fx.shape(racingPushWheel, {
      name: 'racingWheel', at: OPEN, size: wheelQuad,
      pos: [0, 0, dz * R], facing: 'upright',
      color: 'secondary', color2: 'secondary', color3: dz < -0.06 ? 'secondary' : 'primary',
      glow: soft ? 0.32 : 0,
      alpha: flat ? 1 : 0.72,
      p: wheelP,
      close: wheelClose,
    });
  }
  fx.shape(racingPushWheel, {
    name: 'racingWheel', at: OPEN, size: wheelQuad,
    pos: [0, 0, 0], facing: 'upright',
    color: 'secondary', color2: 'primary', color3: 'core', glow: soft ? 0.62 : 0,
    alpha: 1,
    p: wheelP,
    close: wheelClose,
  });

  // Subtle rhythmic pulse light sharing `racingWheel`.
  fx.light({
    name: 'racingWheel', pos: [R * 0.35, R * 0.35], color: 'primary', radius: R * 2.8,
    intensity: (u) => (0.45 + 0.65 * keys([0, 0], [0.14, 1], [0.75, 0.15], [1, 0])(strokeU(u))) * (0.65 + 0.35 * armGlow),
    close: { alpha: keys([0, 1], [0.58, 0]) },
  });

  // ---- 3. Expanding pale light ring racing across the proud outer push rim on each stroke (`strokeRipple`) ----
  // Starts on the push rim (r = 0.42 in ripple quad = 0.54 on wheel), rolls past the outer rim, fades cleanly before next stroke!
  const rippleQuad = R * 1.48;
  const rippleWBase = Math.max(0.068 * ripW * (flat ? Math.sqrt(chunk) : 1), pix ? 0.105 : 0);
  const ripAlpha = (u: number): number => {
    if (flat) return 1;
    const su = strokeU(u);
    return Math.min(1, keys([0, 0], [0.09, 0.96], [0.58, 0.62], [0.88, 0], [1, 0])(su) * (0.72 + 0.28 * armGlow));
  };
  const ripWidth = (u: number): number => {
    const su = strokeU(u);
    if (flat) {
      return rippleWBase * keys([0, 0], [0.08, 1.18], [0.58, 0.8], [0.78, 0], [1, 0])(su);
    }
    return rippleWBase * keys([0, 0], [0.1, 1.1], [0.72, 0.38], [0.88, 0], [1, 0])(su);
  };
  fx.shape(rimStrokeRipple, {
    name: 'strokeRipple', at: 0, dur: PERIOD, size: rippleQuad,
    pos: [0, 0, R * 0.1], facing: 'upright',
    color: 'accent', color2: 'primary', color3: 'core', glow: soft ? 0.92 : 0,
    alpha: ripAlpha,
    p: {
      radius: (u) => 0.38 + 0.54 * ease.outCubic(Math.min(1, strokeU(u) / 0.88)),
      width: ripWidth,
      bloom: flat ? 0 : Math.min(1.2, 0.85 * armGlow),
    },
    close: flat
      ? { size: keys([0, 1], [0.4, 1], [0.43, 0]), p: { width: keys([0, 1], [0.4, 0]) } }
      : { alpha: keys([0, 1], [0.58, 0]) },
  });

  // ---- 4. Forward-sweeping arm-push contact ribbon along the outer push rim (`pushArc`) ----
  // Traces the racer's gloved stroke forward-downward along the push rim (120 deg -> -25 deg), closing to width 0 between strokes.
  const arcR = R * 0.72;
  const arcWBase = Math.max(0.11 * (0.65 + 0.35 * armGlow) * (flat ? Math.sqrt(chunk) : 1), pix ? 0.13 : 0);
  fx.ribbon({
    name: 'pushArc', at: 0, dur: PERIOD, segments: 18,
    path: (s): [number, number, number] => {
      const a = 2.15 - s * 2.55;
      return [Math.cos(a) * arcR, Math.sin(a) * arcR, R * 0.14];
    },
    head: (u) => (calm ? 0.88 : Math.min(1, ease.outCubic(Math.min(1, strokeU(u) / 0.42)))),
    tail: (u) => (calm ? 0.12 : ease.in(Math.max(0, (strokeU(u) - 0.18) / 0.62))),
    width: (u) => {
      if (calm) return arcWBase * 0.72;
      return arcWBase * keys([0, 0], [0.08, 1.12], [0.55, 0.78], [0.84, 0], [1, 0])(strokeU(u));
    },
    taper: (s) => Math.sin(s * Math.PI) ** 0.6,
    color: ['accent', 'accent', 'core'], alpha: flat ? 1 : 0.95, glow: soft ? 0.95 : 0,
    close: ribbonClose,
  });

  // ---- 5. Racing-glove grip chalk puffs lifting off the push rim (`chalkPuffs`) ----
  // Longest life (0.5 s) cleanly divides PERIOD (2 s) for seamless looping; negative buoyancy rises gently!
  const chalkRate = fx.p.chalk * fx.intensity * (0.75 + 0.12 * strokes);
  const chalkSizeOver = pix
    ? keys([0, 0.5], [0.22, 1], [0.74, 0.78], [0.82, 0], [1, 0])
    : flat
      ? keys([0, 0.45], [0.22, 1], [0.74, 0.72], [0.84, 0], [1, 0])
      : keys([0, 0.35], [0.22, 1], [0.78, 1.15], [1, 0.25]);
  fx.sprites({
    name: 'chalkPuffs', sprite: 'puff', rate: chalkRate, life: [0.3, 0.5],
    from: { shape: 'arc', r: R * 0.7, a0: 0.25, a1: 1.55 },
    dir: Math.PI * 0.82, spread: calm ? 0.3 : 0.75,
    speed: calm ? [0.25, 0.55] : [0.55, 1.25], gravity: -1.15, drag: 1.4,
    size: flat ? [0.095, 0.145] : [0.14, 0.22], rot: pix ? 0 : [0, 6.283], spin: calm || pix ? 0 : [-2, 2],
    sizeOver: chalkSizeOver, alphaOver: flat ? undefined : fade(0.14, 0.4),
    color: ['core', 'accent', 'secondary'], glow: soft ? 0.55 : 0, close: shrinkParticle,
    depthOffset: (p) => (p.r[3] - 0.5) * 0.48 * R + 0.14 * R,
  });

  // ---- 6. Track speed streaks & anti-tip flecks flicking back beneath the wheel (`trackSparks`) ----
  // Real downward gravity lets gravity: 0 and wind steer them naturally; max life 0.5 s divides PERIOD (2 s).
  const sparkRate = fx.p.sparks * fx.intensity * (0.7 + 0.15 * strokes);
  const sparkSizeOver = pix ? keys([0, 0.8], [0.15, 1], [0.74, 0.75], [1, 0]) : fall(0.38);
  fx.sprites({
    name: 'trackSparks', sprite: 'spark', rate: sparkRate, life: [0.25, 0.5],
    from: { shape: 'line', from: [-R * 0.35, -R * 0.94], to: [R * 0.2, -R * 0.94] },
    dir: Math.PI - 0.18, spread: calm ? 0.22 : 0.48,
    speed: calm ? [0.9, 1.6] : [1.8, 3.6], gravity: 2.2, drag: 2.4,
    size: pix ? [0.055, 0.088] : [0.055, 0.09], aspect: pix ? [1.3, 2.0] : [2.5, 4.4],
    rot: 'velocity', sizeOver: sparkSizeOver, alphaOver: flat ? undefined : fade(0.06, 0.4),
    color: ['core', 'primary', 'accent'], glow: soft ? 0.92 : 0, close: shrinkParticle,
    depthOffset: (p) => (p.r[3] - 0.5) * 0.58 * R * (0.4 + 0.6 * p.u),
  });

  // ---- Rhythmic stroke audio and subtle pace feel ----
  fx.sound('whoosh', { loop: true, pitch: 0.9 + 0.12 * strokes, volume: Math.min(0.85, 0.42 + 0.18 * armGlow) });
  fx.sound('sweep', { when: 'stop', pitch: 0.85, volume: 0.5 });

  if (!calm) {
    fx.feel({ shake: Math.min(0.14, 0.04 * armGlow) });
  }
}

export default defineEffect({
  id: 'dash.wheelchair-racing-lanes',
  title: 'Wheelchair Racing Lanes',
  category: 'dash',
  kind: 'rings',
  objects: ['laneLines', 'racingWheel'],
  use: 'A carbon-spoked racing wheelchair wheel surges down its lane, sending a crisp rhythmic ring of light out across the push rim on every arm stroke.',
  find: {
    en: ['wheelchair racing', 'push rim', 'racing lanes', 'stroke pulse', 'track dash', 'wheel ripple', 'sprint rhythm', 'spoked wheel'],
    zh: ['轮椅竞速', '推圈节奏', '赛道冲刺', '车轮光环', '竞速波纹'],
  },
  events: ['buff.speed', 'slide'],
  timing: 'loop',
  duration: PERIOD,
  release: RELEASE,
  attack: 0.18,
  extent: 2.0,
  // At max wheelRadius (1.9) and laneLength (2.3), strokeRipple (2.81) and rearward sparks stay inside 3.5 units.
  extentMax: 3.5,
  elemental: true,
  source: 'wheelchair-racing-lanes/push-rim-stroke-ripple',
  params: {
    strokeRate: {
      default: 2, min: 1, max: 4,
      about: 'Arm push strokes per 2 s loop; rounded to a whole number so every pulse and spoke turn closes seamlessly.',
    },
    rippleWidth: {
      default: 1, min: 0.5, max: 2,
      about: 'Thickness of the pale light ring spreading out across the wheel rim on each arm stroke.',
    },
    armGlow: {
      default: 1, min: 0.35, max: 2,
      about: 'Brightness and weight of the sweeping arm-push contact ribbon and push-rim strike highlight.',
    },
    wheelRadius: {
      default: 1.2, min: 0.7, max: 1.9,
      about: 'Radius of the carbon-spoked racing wheelchair wheel in units.',
    },
    spokes: {
      default: 6, min: 4, max: 8,
      about: 'Number of spinning carbon spokes inside the racing wheel; rounded to a whole number.',
    },
    laneLength: {
      default: 1.5, min: 0.85, max: 2.3,
      about: 'Length of the racing track lane lines streaming rearward beneath the wheel, in units.',
    },
    chalk: {
      default: 10, min: 0, max: 26,
      about: 'Grip chalk wisps puffing off the push rim per second; 0 for none.',
    },
    sparks: {
      default: 14, min: 0, max: 32,
      about: 'Track speed streaks and anti-tip flecks flicking backward beneath the wheel per second; 0 for none.',
    },
  },
  variants: {
    sprint: {
      about: 'Explosive track sprint: four rapid strokes per cycle in fiery orange-gold with bold rings and dense sparks.',
      colors: ['#ff5a36', '#6e1414', '#ffe066'],
      params: { strokeRate: 4, armGlow: 1.8, rippleWidth: 1.5, sparks: 28 },
      speed: 1.25,
    },
    cruise: {
      about: 'Steady training cruise: calm one-stroke rhythm in cool sky blue with fine ripples and no track sparks.',
      colors: ['#38bdf8', '#1e3a5f', '#e0f2fe'],
      params: { strokeRate: 1, rippleWidth: 0.7, sparks: 0, chalk: 6 },
      speed: 0.8,
    },
    trackSun: {
      about: 'Sun-warmed rubber oval: amber-terracotta glow with long lane lines and bright billowing glove chalk.',
      colors: ['#f59e0b', '#9a3412', '#fff7ed'],
      params: { chalk: 24, laneLength: 2.1, armGlow: 1.4 },
    },
    carbonAero: {
      about: 'Sleek aero time-trial wheel: four crisp cyan carbon spokes turning fast with razor-thin stroke pulses and no chalk.',
      colors: ['#22d3ee', '#164e63', '#cffafe'],
      params: { spokes: 4, rippleWidth: 0.6, strokeRate: 3, chalk: 0 },
    },
    fadingWheelTrack: {
      about: 'A spinning wheel leaves a cyan light track that fades to blue behind the tire.',
      colors: ['#39edff', '#2444bf', '#75baff'],
      params: { wheelRadius: 0.72, spokes: 4, armGlow: 0.35, strokeRate: 3, chalk: 0, sparks: 32, laneLength: 2.2 },
      glow: 1.45,
      parts: {
        pushArc: { off: true },
        strokeRipple: { off: true },
        racingWheel: { colors: ['#6599db', '#2f5193', '#bfeeff'] },
        laneLines: { colors: ['#28d8ff', '#19368d', '#101c43', '#0c1535'] },
        trackSparks: { size: 1.05 },
      },
    },
    rimOnly: {
      about: 'Pure spoked racing wheel and push-rim light ripples with no track lane lines, chalk or sparks.',
      params: { chalk: 0, sparks: 0 },
      parts: { laneLines: { off: true } },
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
