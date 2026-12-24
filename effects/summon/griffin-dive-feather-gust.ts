import { defineEffect, ease, fade, fall, keys, lerp, ramp } from '../../core/index.ts';
import type { Fx, Role, Vec2 } from '../../core/index.ts';
import { glow, ring } from '../../shapes/basic.ts';
import { solidRing } from '../../shapes/solid.ts';
import { stoopWing } from '../../shapes/summon-griffin-dive-feather-gust.ts';

type Param =
  | 'streakLength'
  | 'fadeSpeed'
  | 'diveAngle'
  | 'streakWidth'
  | 'wingSpan'
  | 'feathers'
  | 'dustGust'
  | 'gustRadius';

/** Total play duration in seconds. */
const DURATION = 1.0;
/** Seconds after start when the stoop hits pull-out nadir over the ground. */
const PULL_AT = 0.2;
/** Segments along the stoop path used to shed pinion feathers behind the diving body. */
const SHED_SEGMENTS = 4;
/** Margin around soft ground rings so glow is never clipped by the quad. */
const ROOM = 1.22;

/** Evaluate a cubic Bezier at t in 0..1. */
function cubic(a: Vec2, b: Vec2, c: Vec2, d: Vec2, t: number): Vec2 {
  const m = 1 - t;
  const m2 = m * m;
  const t2 = t * t;
  return [
    m2 * m * a[0] + 3 * m2 * t * b[0] + 3 * m * t2 * c[0] + t2 * t * d[0],
    m2 * m * a[1] + 3 * m2 * t * b[1] + 3 * m * t2 * c[1] + t2 * t * d[1],
  ];
}

/** Unit tangent of a cubic Bezier at t in 0..1. */
function cubicTangent(a: Vec2, b: Vec2, c: Vec2, d: Vec2, t: number): Vec2 {
  const m = 1 - t;
  const dx = 3 * m * m * (b[0] - a[0]) + 6 * m * t * (c[0] - b[0]) + 3 * t * t * (d[0] - c[0]);
  const dy = 3 * m * m * (b[1] - a[1]) + 6 * m * t * (c[1] - b[1]) + 3 * t * t * (d[1] - c[1]);
  const len = Math.hypot(dx, dy) || 1;
  return [dx / len, dy / len];
}

function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = Math.min(1, Math.max(0, (x - edge0) / Math.max(1e-6, edge1 - edge0)));
  return t * t * (3 - 2 * t);
}

/** Build the stoop dive, shedding feathers and wing-downdraft dust gust. `calm` is the reduced-motion version. */
function buildDive(fx: Fx<Param>, calm: boolean): void {
  const L = fx.p.streakLength;
  const angle = fx.p.diveAngle;
  const fadeSpeed = fx.p.fadeSpeed;
  const w = fx.p.streakWidth;
  const span = fx.p.wingSpan;
  const gustR = fx.p.gustRadius;
  const k = Math.sqrt(fx.intensity);
  const n = fx.intensity;

  const soft = fx.look.edge > 0.2;
  const flat = fx.look.solid > 0;
  const pix = fx.look.theme.pixel > 0;
  const chunk = fx.look.chunk;

  // Per-part recolour helper: when a game gives one part its own colour, paint its bright core in `primary`
  // instead of near-white `core` so that part clearly takes the requested colour.
  const own = (part: string): boolean => fx.recoloured(part, true);
  const hot = (part: string): Role => (own(part) ? 'primary' : 'core');

  // Steep stoop curve: drops cleanly from high above-left along `diveAngle`, snaps through pull-out right over
  // the ground near (0, 0.16), and sweeps forward-upward into an athletic climb.
  const sinA = Math.sin(angle);
  const cosA = Math.cos(angle);
  const p0: Vec2 = [-L * sinA, L * cosA + 0.22];
  const p1: Vec2 = [-L * 0.25 * sinA, L * 0.24 * cosA + 0.06];
  const p2: Vec2 = [L * 0.14, -0.06];
  const p3: Vec2 = [L * 0.48, L * 0.36 + 0.24];

  const divePos = (s: number): Vec2 => cubic(p0, p1, p2, p3, s);
  const diveDir = (s: number): Vec2 => cubicTangent(p0, p1, p2, p3, s);

  // Twin wingtip slipstream paths: tucked tightly during the plunge, curling wide as the wings snap open.
  const offsetDive = (side: number) => (s: number, u: number): Vec2 => {
    const pt = divePos(s);
    const tg = diveDir(s);
    const nx = -tg[1];
    const ny = tg[0];
    const flare = smoothstep(0.4, 0.9, s);
    const sep = side * (0.09 + 0.44 * flare) * span * (1 + 0.22 * ease.out(u));
    return [pt[0] + nx * sep, pt[1] + ny * sep];
  };

  // Duration of the bent-air streak scales inversely with fadeSpeed, always finishing cleanly before DURATION.
  const streakDur = Math.min(0.86, Math.max(0.34, 0.56 / fadeSpeed));
  const coreDur = streakDur * 0.84;
  const slipDur = streakDur * 0.92;

  // Shared dive progression in seconds so the ribbon leading tip and the stoop wing crest stay locked together.
  const headDur = calm ? 0.36 : 0.3;
  const diveProgressAt = (sec: number): number => {
    const t = Math.min(1, Math.max(0, sec / headDur));
    return calm ? lerp(0.06, 1, ease.outCubic(t)) : ease.outCubic(t);
  };
  const headFor = (dur: number) => (u: number): number => diveProgressAt(u * dur);

  const tail = keys([0, 0], [0.22, 0], [1, 1]);
  // Keep flat-theme alpha at 1 and narrow width to 0 so toon leaves no grey smudge and pixel no checker.
  const bodyWidth = keys([0, w * 0.92], [0.28, w], [0.68, w * 0.52], [0.93, 0]);
  const coreWidth = keys([0, w * 0.38], [0.26, w * 0.46], [0.66, w * 0.22], [0.89, 0]);
  const streakAlpha = flat ? 1 : fall(0.55, ease.out);
  const taper = (s: number): number => Math.sin(Math.min(1, Math.max(0, s)) * Math.PI) ** 0.55;

  // 1. Bent-air stoop streak: aerodynamic outer wake + hot inner slipstream core.
  fx.ribbon({
    name: 'diveStreak',
    dur: streakDur,
    path: (s) => divePos(s),
    head: headFor(streakDur),
    tail,
    width: bodyWidth,
    taper,
    color: soft ? ['secondary', 'primary', hot('diveStreak')] : ['secondary', 'primary'],
    alpha: streakAlpha,
    glow: 0.75,
    segments: 32,
  });
  fx.ribbon({
    name: 'diveStreak',
    dur: coreDur,
    path: (s) => divePos(s),
    head: headFor(coreDur),
    tail: keys([0, 0], [0.3, 0], [1, 1]),
    width: coreWidth,
    taper,
    color: own('diveStreak') ? ['secondary', 'primary', 'primary'] : ['primary', 'core', 'core'],
    alpha: flat ? 1 : fall(0.5, ease.out),
    glow: 1,
    segments: 28,
  });

  // 2. Twin wingtip slipstream ribbons: tight along the stoop, fanning wide at pull-out in accent/secondary.
  const slipWidth = keys([0, w * 0.24], [0.3, w * 0.3], [0.72, w * 0.14], [0.92, 0]);
  const slipTail = keys([0, 0], [0.25, 0], [1, 1]);
  for (const side of [-1, 1]) {
    fx.ribbon({
      name: 'slipstream',
      at: 0.02,
      dur: slipDur,
      path: offsetDive(side),
      head: (u) => diveProgressAt(0.02 + u * slipDur),
      tail: slipTail,
      width: slipWidth,
      taper,
      color: own('slipstream') ? ['secondary', 'primary', 'primary'] : ['secondary', 'accent', 'primary'],
      alpha: flat ? 1 : fall(0.45, ease.out),
      glow: 0.72,
      segments: 26,
    });
  }

  // 3. Arched diving raptor crest locked to the leading tip of the stoop: tucked narrow in the plunge, flaring wide on pull-out.
  const crestDur = headDur + 0.06;
  const crestT = (u: number): number => diveProgressAt(u * crestDur);
  const crestSize = (u: number): number => {
    const env = keys([0, 0.42], [0.14, 1.0], [0.6, 1.36], [0.84, 0.92], [1, 0])(u);
    return span * k * env;
  };
  fx.shape(stoopWing, {
    name: 'stoopCrest',
    dur: crestDur,
    pos: (u) => divePos(crestT(u)),
    size: crestSize,
    rot: (u) => {
      const tg = diveDir(crestT(u));
      return Math.atan2(tg[1], tg[0]);
    },
    color: 'primary',
    color2: hot('stoopCrest'),
    color3: own('stoopCrest') ? 'secondary' : 'accent',
    alpha: flat ? 1 : keys([0, 0.95], [0.76, 1], [1, 0]),
    glow: 0.85,
    p: {
      spread: keys([0, 0.08], [0.38, 0.18], [0.68, 1.0], [1, 0.95]),
      sweep: keys([0, 0.9], [0.55, 0.75], [1, 0.6]),
      bloom: soft ? 0.88 : 0,
    },
  });

  // 4. Shedding pinion feathers: released behind the diving griffin and snapped wide at pull-out.
  // Real positive gravity pulls them gently downward while wobble & spin give a fluttering descent.
  const totalFeathers = Math.round(fx.p.feathers * n);
  const trailFeathers = Math.max(2, Math.round(totalFeathers * 0.6));
  const burstFeathers = Math.max(2, totalFeathers - trailFeathers);
  const fScale = Math.sqrt(span) * (soft ? 1.12 : 1);
  const featherSize: readonly [number, number] = [0.095 * fScale, 0.155 * fScale];
  const featherSizeOver = keys([0, 0.42], [0.14, 1], [0.72, 0.88], [1, 0]);
  const featherAlpha = pix ? undefined : fade(0.08, 0.26);
  const featherPaint: readonly Role[] = own('feathers') ? ['primary', 'secondary'] : ['accent', 'primary', 'secondary'];

  for (let i = 0; i < SHED_SEGMENTS; i += 1) {
    const share = Math.round((trailFeathers * (i + 1)) / SHED_SEGMENTS) - Math.round((trailFeathers * i) / SHED_SEGMENTS);
    if (share > 0) {
      const s0 = 0.08 + (0.72 * i) / SHED_SEGMENTS;
      const s1 = 0.08 + (0.72 * (i + 1)) / SHED_SEGMENTS;
      const segAt = 0.03 + i * 0.04;
      fx.sprites({
        name: 'feathers',
        sprite: 'petal',
        at: segAt,
        emit: 0.045,
        count: share,
        life: [0.42, 0.64],
        from: { shape: 'line', from: divePos(s0), to: divePos(s1) },
        dir: Math.PI * 0.5 - angle * 0.45,
        spread: 2.3,
        speed: calm ? [0.5, 1.2] : [0.9, 2.3],
        gravity: 2.1,
        drag: 2.4,
        size: featherSize,
        aspect: [2.3, 3.6],
        sizeOver: featherSizeOver,
        alphaOver: featherAlpha,
        rot: [0, Math.PI * 2],
        spin: calm ? [-1.0, 1.0] : [-3.5, 3.5],
        wobble: { amp: calm ? 0.1 : 0.26, freq: 3.5 },
        color: featherPaint,
        glow: 0.52,
      });
    }
  }

  // Pull-out pinion scatter right where the wings snap open.
  fx.sprites({
    name: 'feathers',
    sprite: 'petal',
    at: PULL_AT - 0.01,
    emit: 0.04,
    count: burstFeathers,
    life: [0.44, 0.68],
    from: { shape: 'box', w: 0.72 * span, h: 0.36 * span, at: [0.1, 0.28] },
    dir: Math.PI * 0.38,
    spread: 2.5,
    speed: calm ? [0.9, 1.9] : [1.6, 3.5],
    gravity: 2.0,
    drag: 2.3,
    size: [featherSize[0] * 1.1, featherSize[1] * 1.18],
    aspect: [2.4, 3.7],
    sizeOver: featherSizeOver,
    alphaOver: featherAlpha,
    rot: [0, Math.PI * 2],
    spin: calm ? [-1.2, 1.2] : [-4.2, 4.2],
    wobble: { amp: calm ? 0.12 : 0.3, freq: 3.7 },
    color: own('feathers') ? ['primary', 'secondary'] : ['core', 'accent', 'primary'],
    glow: 0.58,
  });

  // 5. Wing downdraft pressure shock ring on the ground beneath the pull-out nadir.
  const groundAt: Vec2 = [0.06, 0.06];
  const ringDur = 0.32;
  if (flat) {
    fx.shape(solidRing, {
      name: 'downdraft',
      space: 'ground',
      at: PULL_AT - 0.01,
      dur: ringDur,
      pos: groundAt,
      size: gustR * k,
      color: 'primary',
      color2: hot('downdraft'),
      color3: 'secondary',
      glow: 0,
      p: {
        radius: ramp(0.18, 0.94, ease.outCubic),
        width: ramp(0.11 * chunk, 0),
      },
    });
  } else {
    fx.shape(ring, {
      name: 'downdraft',
      space: 'ground',
      at: PULL_AT - 0.01,
      dur: ringDur,
      pos: groundAt,
      size: gustR * k * ROOM,
      color: 'primary',
      color2: hot('downdraft'),
      color3: 'secondary',
      alpha: fall(0.15, ease.out),
      glow: 0.8,
      p: {
        radius: ramp(0.18 / ROOM, 0.94 / ROOM, ease.outCubic),
        width: ramp(0.13 / ROOM, 0.022 / ROOM, ease.out),
        bloom: 0.75,
      },
    });
    fx.shape(glow, {
      name: 'downdraft',
      space: 'ground',
      at: PULL_AT - 0.01,
      dur: 0.28,
      pos: groundAt,
      size: gustR * 0.72 * k,
      color: 'secondary',
      color2: 'primary',
      alpha: keys([0, 0.14], [0.22, 0.52], [1, 0]),
      glow: 0.85,
      p: { power: 1.75 },
    });
  }

  // 6. Wing downdraft dust gust: sweeping bilateral dust billows and wind-whipped grit rolling across the ground.
  const dustTotal = Math.round(fx.p.dustGust * n);
  const leftDust = Math.max(2, Math.round(dustTotal * 0.42));
  const rightDust = Math.max(2, Math.round(dustTotal * 0.48));
  const gritCount = Math.max(2, Math.round(dustTotal * 0.45));
  const gScale = gustR / 1.38;
  // Soft themes draw puff as a translucent smoke wisp that reads smaller than flat inked clouds, so boost slightly there.
  const pBoost = soft ? 1.35 : 1;
  const puffSize: readonly [number, number] = [0.14 * Math.sqrt(gScale) * pBoost, 0.28 * Math.sqrt(gScale) * pBoost];
  const puffSizeOver = keys([0, 0.36], [0.22, 1], [0.68, 0.86], [1, 0]);
  const puffAlpha = pix ? undefined : fade(0.08, 0.32);
  const dustPaint: readonly Role[] = own('dustGust') ? ['primary', 'secondary'] : ['secondary', 'primary'];

  // Leftward rolling downdraft wave.
  fx.sprites({
    name: 'dustGust',
    sprite: 'puff',
    at: PULL_AT,
    emit: 0.055,
    count: leftDust,
    life: [0.32, 0.55],
    from: { shape: 'line', from: [-0.48 * gScale, 0.04], to: [0.06, 0.14] },
    dir: Math.PI - 0.34,
    spread: 0.72,
    speed: calm ? [1.2 * gScale, 2.6 * gScale] : [1.8 * gScale, 4.8 * gScale],
    gravity: 2.5,
    drag: 2.3,
    size: puffSize,
    sizeOver: puffSizeOver,
    alphaOver: puffAlpha,
    spin: [-2.2, 2.2],
    color: dustPaint,
    glow: 0.22,
  });

  // Rightward rolling downdraft wave (sweeping further along the pull-out climb).
  fx.sprites({
    name: 'dustGust',
    sprite: 'puff',
    at: PULL_AT,
    emit: 0.055,
    count: rightDust,
    life: [0.34, 0.58],
    from: { shape: 'line', from: [-0.04, 0.06], to: [0.54 * gScale, 0.16] },
    dir: 0.32,
    spread: 0.72,
    speed: calm ? [1.4 * gScale, 3.0 * gScale] : [2.2 * gScale, 5.4 * gScale],
    gravity: 2.5,
    drag: 2.2,
    size: [puffSize[0] * 1.06, puffSize[1] * 1.12],
    sizeOver: puffSizeOver,
    alphaOver: puffAlpha,
    spin: [-2.2, 2.2],
    color: dustPaint,
    glow: 0.22,
  });

  // Fast wind-whipped grit streaks kicked up out of the downdraft.
  fx.sprites({
    name: 'dustGust',
    sprite: 'spark',
    at: PULL_AT,
    emit: 0.04,
    count: gritCount,
    life: [0.18, 0.36],
    from: { shape: 'box', w: 0.72 * gScale, h: 0.16, at: [0.06, 0.08] },
    dir: Math.PI * 0.5,
    spread: 2.5,
    speed: calm ? [1.8 * gScale, 3.2 * gScale] : [3.0 * gScale, 6.0 * gScale],
    gravity: 6.2,
    drag: 3.4,
    size: [0.048, 0.078],
    aspect: pix ? [1, 1.2] : [2.2, 4.0],
    sizeOver: keys([0, 0.5], [0.2, 1], [0.72, 0.6], [1, 0]),
    color: own('dustGust') ? ['primary', 'secondary'] : ['core', 'accent', 'secondary'],
    glow: 0.78,
  });

  // 7. Pull-out light gleam, impact feel and sound.
  fx.light({
    name: 'light',
    at: 0.04,
    dur: 0.44,
    pos: [0.08, 0.35],
    color: 'primary',
    intensity: keys([0, 0.28], [0.36, 1.45], [0.66, 0.55], [1, 0]),
    radius: gustR * 2.4 + 1.2,
  });

  fx.feel({ at: PULL_AT, shake: 0.24, hitstop: 30, zoom: 0.03 });
  fx.sound('whoosh', { at: 0, pitch: 1.22, volume: 0.85 });
  fx.sound('sweep', { at: PULL_AT, pitch: 0.88, volume: 0.92 });
  fx.sound('sparkle', { at: PULL_AT + 0.05, pitch: 1.15, volume: 0.32 });
}

export default defineEffect({
  id: 'summon.griffin-dive-feather-gust',
  title: 'Griffin Dive Feather Gust',
  category: 'summon',
  kind: 'trail',
  objects: [],
  source: 'griffin-dive-feather-gust/eagle-lion-stoop-tuck-streak',
  use: 'A winged mythic beast stoops steeply from above and pulls out over a target, shedding pinion feathers and kicking up a wing downdraft dust gust. Place at the ground pull-out point.',
  find: {
    en: ['griffin dive', 'stoop dive', 'feather gust', 'eagle dive', 'wing downdraft', 'mythic summon', 'pinion feathers', 'raptor dive', 'aerial strike'],
    zh: ['狮鹫俯冲', '羽风', '鹰袭', '落羽狂风', '神兽召唤', '俯冲气流', '翼风尘浪'],
  },
  events: ['spawn', 'land.heavy', 'attack.heavy'],
  timing: 'once',
  duration: DURATION,
  extent: 2.7,
  // With all size/reach parameters maxed together (streakLength 5.2, diveAngle 0.85, gustRadius 2.25, wingSpan 1.55),
  // top stoop and wide downdraft dust stay inside 5.2 units of center [0, 1.15].
  extentMax: 5.2,
  center: [0, 1.15],
  elemental: true,
  params: {
    streakLength: { default: 3.4, min: 1.8, max: 5.2, about: 'Length and height of the steep stoop dive path in units.' },
    fadeSpeed: { default: 1, min: 0.6, max: 1.6, about: 'How quickly the bent-air dive streak thins and clears after pull-out: 0.6 lingers, 1.6 snaps away.' },
    diveAngle: { default: 0.42, min: 0.1, max: 0.85, about: 'Slant of the steep stoop from vertical in radians: 0.1 is a near-vertical plunge, 0.85 a wide sweeping dive.' },
    streakWidth: { default: 0.36, min: 0.16, max: 0.68, about: 'Thickness of the bent-air stoop streak in units: 0.16 a crisp slipstream, 0.68 a heavy wake.' },
    wingSpan: { default: 0.95, min: 0.5, max: 1.55, about: 'Size of the tucked-wing dive silhouette and pull-out wing flare in units.' },
    feathers: { default: 16, min: 4, max: 36, about: 'Number of pinion feathers shed along the dive line and snapped loose at pull-out.' },
    dustGust: { default: 18, min: 4, max: 38, about: 'Downdraft dust clouds and wind grit kicked up along the ground on pull-out.' },
    gustRadius: { default: 1.38, min: 0.72, max: 2.25, about: 'Ground reach of the downdraft shock ring and rolling dust gust in units.' },
  },
  variants: {
    goldenRoyal: {
      about: 'A gilded royal griffin stoop: radiant gold and amber plumes with a broad wing flare and extra shedding feathers.',
      colors: ['#f5b82e', '#9c4f14', '#ffe89c', '#fffbe6'],
      params: { wingSpan: 1.35, feathers: 28, streakWidth: 0.48 },
    },
    stormRoc: {
      about: 'A thunderous sky-beast plunge: fast electric-blue vertical dive with a wide downdraft shockwave and heavy dust gust.',
      colors: ['#4fd2ff', '#1b4f8a', '#c8f4ff', '#ffffff'],
      speed: 1.32,
      shake: 1.7,
      params: { streakLength: 4.4, diveAngle: 0.18, gustRadius: 2.0, dustGust: 30 },
    },
    falconDart: {
      about: 'A compact, razor-quick crimson falcon dart: crisp fast stoop with fine feathers, bold plumes and no ground ring.',
      colors: ['#ff5c38', '#8c1a16', '#ffd25a', '#fff6dc'],
      scale: 0.88,
      speed: 1.38,
      params: { streakLength: 2.6, streakWidth: 0.28, wingSpan: 0.82, feathers: 14, dustGust: 12, fadeSpeed: 1.35 },
      parts: { downdraft: { off: true } },
    },
    shadowGryph: {
      about: 'A nocturnal violet dive: slow, slanted stoop whose bent-air wake lingers while rolling a heavy dust plume.',
      colors: ['#8b5cf6', '#31145c', '#e0aaff', '#f5e6ff'],
      speed: 0.78,
      params: { diveAngle: 0.72, fadeSpeed: 0.7, dustGust: 32, gustRadius: 1.9 },
      parts: { slipstream: { hue: 28 } },
    },
  },
  build(fx) {
    buildDive(fx, false);
  },
  reduced(fx) {
    buildDive(fx, true);
  },
});
