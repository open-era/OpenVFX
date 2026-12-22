import { bump, clamp01, defineEffect, ease, fade, fall, keys, ramp } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { burst, glow, ring } from '../../shapes/basic.ts';
import { solidRing } from '../../shapes/solid.ts';
import { hitchJaws, hitchLockPin, noseStrut } from '../../shapes/vehicle-aircraft-pushback-tug.ts';

type Params =
  | 'hitchSize'
  | 'clampTravel'
  | 'jawAngle'
  | 'pinSeatSpeed'
  | 'hitchGlint'
  | 'ringWidth'
  | 'sparks'
  | 'dust';

// Total duration in seconds: steel hitch swings in, clamps shut, locking pin drives home with a bright glint, then settles.
const DURATION = 1.38;
// Margin on soft ring quads so glow never clips into square borders.
const ROOM = 1.25;

/** Shared builder; `calm` is the reduced-motion version: shorter travel, gentle settle, no camera feel. */
function make(fx: Fx<Params>, calm: boolean): void {
  const S = fx.p.hitchSize;
  const travel = fx.p.clampTravel * (calm ? 0.45 : 1);
  const openMax = fx.p.jawAngle * (calm ? 0.5 : 1);
  const pinSpeed = fx.p.pinSeatSpeed;
  const glintAmt = fx.p.hitchGlint;
  const ringW = fx.p.ringWidth;
  const k = Math.sqrt(fx.intensity);

  const soft = fx.look.edge > 0.2;
  const flat = fx.look.solid > 0;
  const pix = fx.look.theme.pixel > 0;
  const chunk = fx.look.chunk;

  // Key mechanical choreography timestamps.
  const clampEnd = 0.42;
  const pinShow = 0.22;
  const pinDriveStart = clampEnd - 0.02;
  const pinDur = Math.max(0.18, Math.min(0.4, 0.26 / pinSpeed));
  const pinSeated = pinDriveStart + pinDur;
  // Shared absolute close window (1.02..1.20 s) so strut, jaws and locking pin vanish in lockstep before 1.25 s.
  const closeStart = 1.02;
  const closeEnd = 1.2;
  const bodyDur = 1.24;

  const absClose = (t: number): number => {
    if (t < closeStart) return 1;
    if (t < closeEnd) return 1 - ease.in((t - closeStart) / (closeEnd - closeStart));
    return 0;
  };
  const absAlpha = (t: number): number => (flat ? 1 : absClose(t));
  const settledCurve = (u: number): number => ease.out(clamp01((u * bodyDur - clampEnd) / 0.26));

  // Front jaw lug X position where the locking pin drives straight through.
  const jawQuad = 1.22 * S;
  const pinX = 0.41 * jawQuad;
  const pinQuad = 0.84 * S;

  // ---- Upright chrome nose-gear strut cylinder at [0, 0].
  fx.shape(noseStrut, {
    name: 'strut',
    at: 0,
    dur: bodyDur,
    pos: [0, 0],
    size: (u) => {
      const t = u * bodyDur;
      const open = t < 0.08 ? 0.38 + 0.62 * ease.out(t / 0.08) : 1;
      return 1.06 * S * open * absClose(t);
    },
    color: 'primary',
    color2: 'secondary',
    color3: 'core',
    glow: 0.42,
    alpha: (u) => absAlpha(u * bodyDur),
    p: { scale: 1, settled: settledCurve },
  });

  // ---- Twin curved steel hitch jaws swinging in from -x and clamping shut around the chrome strut.
  fx.shape(hitchJaws, {
    name: 'jaws',
    at: 0,
    dur: bodyDur,
    pos: (u) => {
      const t = u * bodyDur;
      const moveU = clamp01(t / clampEnd);
      const x = -travel * (1 - ease.outCubic(moveU));
      const recoil = !calm && t >= clampEnd ? 0.04 * S * Math.sin(clamp01((t - clampEnd) / 0.12) * Math.PI) : 0;
      return [x + recoil, 0];
    },
    size: (u) => {
      const t = u * bodyDur;
      const open = t < 0.08 ? 0.45 + 0.55 * ease.out(t / 0.08) : 1;
      return jawQuad * open * absClose(t);
    },
    color: 'primary',
    color2: 'secondary',
    color3: 'core',
    glow: 0.48,
    alpha: (u) => absAlpha(u * bodyDur),
    p: {
      open: (u) => {
        const t = u * bodyDur;
        if (t <= 0.1) return openMax;
        const closeU = clamp01((t - 0.1) / (clampEnd - 0.1));
        return openMax * (1 - ease.inCubic(closeU));
      },
      scale: 1,
      settled: settledCurve,
    },
  });

  // ---- High-visibility locking pin riding poised above the lug as jaws close, then driving home with a bright glint.
  const pinTotalDur = bodyDur - pinShow;
  fx.shape(hitchLockPin, {
    name: 'lockPin',
    at: pinShow,
    dur: pinTotalDur,
    pos: (u) => {
      const t = pinShow + u * pinTotalDur;
      const moveU = clamp01(t / clampEnd);
      const xShift = -travel * (1 - ease.outCubic(moveU));
      const seatU = clamp01((t - pinDriveStart) / pinDur);
      const startY = (calm ? 0.34 : 0.72) * S;
      const y = startY * (1 - ease.outCubic(seatU));
      // Keep the seated locking pin locked inside the jaw lugs as the assembly shrinks cleanly away.
      return [(pinX + xShift) * absClose(t), y];
    },
    size: (u) => {
      const t = pinShow + u * pinTotalDur;
      const popIn = t < pinShow + 0.08 ? 0.45 + 0.55 * ease.out((t - pinShow) / 0.08) : 1;
      return pinQuad * popIn * absClose(t);
    },
    color: 'accent',
    color2: 'secondary',
    color3: 'core',
    glow: 0.65,
    alpha: (u) => {
      const t = pinShow + u * pinTotalDur;
      if (flat) return 1;
      const fadeIn = clamp01((t - pinShow) / 0.07);
      return fadeIn * absClose(t);
    },
    p: {
      scale: 1,
      glintPos: (u) => {
        const t = pinShow + u * pinTotalDur;
        return clamp01((t - pinDriveStart) / (pinDur * 1.15));
      },
      glintStrength: (u) => {
        const t = pinShow + u * pinTotalDur;
        const gu = clamp01((t - pinDriveStart) / (pinDur * 1.45));
        return glintAmt * keys([0, 0.25], [0.35, 1.45], [0.72, 1.15], [1, 0.2])(gu);
      },
    },
  });

  // ---- Sharp metallic glint starburst flashing on the seated locking pin head when it bottoms out.
  const glintPeak = (0.52 * S + 0.34 * glintAmt) * 0.95;
  fx.shape(burst, {
    name: 'glint',
    at: pinSeated - 0.02,
    dur: 0.24,
    pos: [pinX, 0.08 * S],
    size: (u) => {
      if (u < 0.25) return glintPeak * (0.25 + 0.75 * ease.outExpo(u / 0.25));
      return glintPeak * (1 - ease.in((u - 0.25) / 0.75));
    },
    rot: calm ? 0 : ramp(0, 0.35, ease.out),
    color: 'accent',
    color2: 'core',
    glow: 1,
    alpha: flat ? 1 : keys([0, 0.92], [0.28, 1], [0.85, 0.1], [1, 0]),
    p: { radius: 0.92, spikes: 4, sharp: 2.8, inner: 0.16, jitter: 0.08 },
  });
  if (soft) {
    fx.shape(glow, {
      name: 'glint',
      at: pinSeated - 0.02,
      dur: 0.22,
      pos: [pinX, 0.08 * S],
      size: glintPeak * 1.35,
      color: 'accent',
      color2: 'core',
      glow: 1,
      alpha: keys([0, 0], [0.24, 0.88], [1, 0]),
      p: { power: 1.6 },
    });
  }

  // ---- Mechanical clank confirmation ring expanding off the locked collar.
  const lockRingQuad = (1.15 * S + 0.32 * ringW) * ROOM;
  const flatRingW = Math.max(0.075 * chunk * Math.sqrt(ringW), pix ? 0.1 / lockRingQuad : 0);
  if (flat) {
    fx.shape(solidRing, {
      name: 'lockRing',
      at: clampEnd,
      dur: 0.34,
      pos: [0, 0],
      size: lockRingQuad,
      color: 'accent',
      color2: 'core',
      glow: 0,
      p: {
        radius: ramp(0.28 / ROOM, 0.9 / ROOM, ease.outCubic),
        width: keys([0, flatRingW], [0.24, flatRingW * 0.92], [0.62, flatRingW * 0.6], [0.72, 0], [1, 0]),
      },
    });
  } else {
    fx.shape(ring, {
      name: 'lockRing',
      at: clampEnd,
      dur: 0.34,
      pos: [0, 0],
      size: lockRingQuad,
      color: 'accent',
      color2: 'core',
      glow: 0.95,
      alpha: keys([0, 0.9], [0.22, 1], [0.82, 0], [1, 0]),
      p: {
        radius: ramp(0.28 / ROOM, 0.9 / ROOM, ease.outCubic),
        width: ramp((0.088 * Math.sqrt(ringW)) / ROOM, 0.02 / ROOM, ease.out),
        bloom: 0.9,
      },
    });
  }

  // ---- Steel-on-chrome contact sparks bursting off the hitch seam under real gravity.
  fx.sprites({
    name: 'sparks',
    at: clampEnd,
    sprite: 'spark',
    count: fx.p.sparks * k,
    emit: 0.05,
    life: [0.22, 0.38],
    from: { shape: 'ring', r: 0.25 * S, at: [pinX * 0.75, 0] },
    speed: [2.2 * Math.sqrt(S), 4.6 * Math.sqrt(S)],
    gravity: 5.5,
    drag: 3.6,
    rot: 'velocity',
    size: [0.055, 0.092],
    aspect: [2.4, 4.2],
    sizeOver: fall(0.32),
    alphaOver: pix ? undefined : fall(0.45),
    color: ['core', 'accent', 'primary'],
    glow: 1,
  });

  // ---- Apron grit and oil mist specks shaken loose around the lower strut when the hitch locks.
  fx.sprites({
    name: 'dust',
    at: clampEnd + 0.02,
    sprite: 'mote',
    count: fx.p.dust * k,
    emit: 0.14,
    life: [0.3, 0.5],
    from: { shape: 'box', w: 1.35 * S, h: 0.38 * S, at: [-0.15 * S, -0.45 * S] },
    dir: Math.PI / 2,
    spread: 1.8,
    speed: [0.35, 1.15],
    gravity: 2.4,
    drag: 1.8,
    size: [0.058, 0.11],
    sizeOver: pix ? keys([0, 0.45], [0.2, 1], [0.76, 0.75], [1, 0]) : bump(0.3),
    alphaOver: pix ? undefined : fade(0.1, 0.35),
    color: ['secondary', 'primary', 'accent'],
    glow: 0.55,
  });

  // ---- Dynamic flash light on clamp impact and locking-pin glint.
  fx.light({
    name: 'light',
    at: clampEnd - 0.02,
    dur: 0.48,
    pos: [pinX * 0.6, 0],
    color: 'accent',
    intensity: keys([0, 0.2], [0.16, 1.4], [0.52, 1.85 * (0.6 + 0.4 * glintAmt)], [1, 0]),
    radius: (1.5 + 0.6 * glintAmt) * S,
  });

  // ---- Audio and mechanical clank camera feel
  fx.sound('whoosh', { at: 0.04, volume: 0.45, pitch: 0.78 });
  fx.sound('heavy', { at: clampEnd, volume: 0.72, pitch: 0.92 });
  fx.sound('hit', { at: pinSeated, volume: 0.65, pitch: 1.25 });
  fx.sound('sparkle', { at: pinSeated + 0.02, volume: 0.55, pitch: 1.15 });
  if (!calm) {
    fx.feel({ at: clampEnd, shake: 0.1, zoom: 0.02, hitstop: 28 });
    fx.feel({ at: pinSeated, shake: 0.06 });
  }
}

export default defineEffect({
  id: 'vehicle.aircraft-pushback-tug',
  title: 'Aircraft Pushback Tug',
  category: 'vehicle',
  kind: 'jolt',
  objects: ['strut', 'jaws', 'lockPin'],
  source: 'aircraft-pushback-tug/pushback-tug-hitch-lock',
  use: 'A steel pushback tug hitch swings in and clamps around an aircraft nose-gear strut, driving a locking pin home with a bright metallic glint before settling into a locked steel collar.',
  find: {
    en: ['pushback tug', 'hitch lock', 'nose gear', 'tow bar', 'steel clamp', 'locking pin', 'aircraft hitch', 'mechanical lock', 'apron tug'],
    zh: ['飞机牵引车', '拖杆锁扣', '起落架挂钩', '机械锁紧', '插销反光', '钢制夹钳', '停机坪牵引'],
  },
  events: ['ui.confirm'],
  timing: 'once',
  duration: DURATION,
  extent: 2.35,
  center: [-0.2, 0],
  // At max params (hitchSize 1.65, clampTravel 1.65, ringWidth 1.9, hitchGlint 2.0), the yoke & lock ring reach ~3.95 from center.
  extentMax: 4.3,
  elemental: true,
  params: {
    hitchSize: { default: 1.18, min: 0.65, max: 1.65, about: 'Overall scale of the nose-gear strut, hitch jaws and locking pin, in units.' },
    clampTravel: { default: 0.95, min: 0.35, max: 1.65, about: 'Horizontal distance the steel hitch swings in from the tug along -x before clamping shut, in units.' },
    jawAngle: { default: 0.82, min: 0.3, max: 1.2, about: 'How wide the twin curved steel hitch jaws open in radians as they approach the strut.' },
    pinSeatSpeed: { default: 1.0, min: 0.55, max: 1.8, about: 'How quickly the locking pin drives home across the jaw lugs once the clamp closes.' },
    hitchGlint: { default: 1.0, min: 0.3, max: 2.0, about: 'Brightness and size of the metallic glint running along the locking pin and flashing on lock.' },
    ringWidth: { default: 1.0, min: 0.45, max: 1.9, about: 'Thickness of the lock confirmation ring expanding off the seated steel clamp.' },
    sparks: { default: 14, min: 0, max: 34, about: 'Steel-on-chrome contact sparks snapping off the hitch seam on lock; 0 for none.' },
    dust: { default: 12, min: 0, max: 28, about: 'Apron grit and oil specks shaken loose when the hitch seats; 0 for none.' },
  },
  variants: {
    apronYellow: {
      about: 'High-visibility ground-crew steel with safety-amber locking pin, bright chrome glint and crisp clank sparks.',
      colors: ['#9db4cc', '#2e3d4f', '#ffb81c'],
      params: { hitchGlint: 1.45, sparks: 22, ringWidth: 1.25 },
    },
    nightShift: {
      about: 'A cool blue-steel nocturnal hookup with wide jaw swing, slow methodical pin seating and bright cyan glint.',
      colors: ['#6e96cc', '#1c2b47', '#38f2ff'],
      speed: 0.8,
      pitch: 0.85,
      params: { clampTravel: 1.35, jawAngle: 1.1, pinSeatSpeed: 0.65, hitchGlint: 1.6 },
    },
    heavyWidebody: {
      about: 'A massive widebody airliner hitch with broad heavy jaws, thick lock ring and a shower of steel sparks.',
      colors: ['#c4ccd6', '#3d4450', '#ff6b2b'],
      shake: 1.8,
      pitch: 0.78,
      params: { hitchSize: 1.5, clampTravel: 1.25, ringWidth: 1.65, sparks: 32, dust: 24 },
    },
    quickSnap: {
      about: 'A brisk regional-jet clamp with short travel, fast pin drive and minimal apron grit.',
      colors: ['#8ce0b8', '#22594a', '#e8ff99'],
      speed: 1.3,
      volume: 0.75,
      params: { hitchSize: 0.75, clampTravel: 0.45, pinSeatSpeed: 1.7, dust: 4, sparks: 8 },
    },
    cleanHangar: {
      about: 'A spotless maintenance-bay lock check with no sparks or apron dust, highlighting the jaws and pin glint.',
      colors: ['#a8c0d8', '#394c66', '#ffde59'],
      volume: 0.6,
      params: { sparks: 0, dust: 0, hitchGlint: 1.5, jawAngle: 0.95 },
      parts: { sparks: { off: true }, dust: { off: true } },
    },
    slidingBolt: {
      about: 'A steel bolt slides down into its locked position with a sharp silver glint.',
      colors: ['#8c9cab', '#293947', '#b6c3cc'],
      glow: 0.55,
      shake: 0.25,
      params: { hitchSize: 1.45, clampTravel: 0.35, pinSeatSpeed: 0.7, hitchGlint: 1.2, sparks: 0, dust: 0 },
      parts: {
        strut: { off: true }, jaws: { off: true }, lockRing: { off: true },
        glint: { size: 0.54 }, lockPin: { size: 1.12 },
        sparks: { off: true }, dust: { off: true }, light: { off: true },
      },
    },
    notchCollar: {
      about: 'A slow, wide-swinging steel locking collar turns shut around the strut and then lights a pink alignment notch light along its rim.',
      colors: ['#b9c7d6', '#2c3642', '#ff5ad1'],
      speed: 0.85,
      glow: 1.3,
      params: { hitchSize: 1.22, clampTravel: 0.72, jawAngle: 1.2, pinSeatSpeed: 0.85, hitchGlint: 1.5, ringWidth: 1.4, sparks: 12, dust: 0 },
      parts: {
        dust: { off: true },
        jaws: { size: 1.05 },
        lockRing: { delay: 0.08, size: 1.12, glow: 1.25 },
        glint: { delay: 0.18, size: 0.66, glow: 1.4 },
        light: { delay: 0.18 },
        sparks: { delay: 0.16, density: 0.75 },
      },
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
