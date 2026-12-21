import { clamp01, defineEffect, ease, fade, fall, keys, lerp, TAU } from '../../core/index.ts';
import type { Fx, Vec3 } from '../../core/index.ts';
import { ring } from '../../shapes/basic.ts';
import { clamshellBase, clamshellLid } from '../../shapes/tech-flip-phone-clamshell-open.ts';

const BASE_SHIFT = 0.74;
const PHONE_DEPTH = 0.56;

const BASE_OUTLINE: readonly [number, number][] = [
  [-0.08, -0.28],
  [1.26, -0.28],
  [1.31, -0.21],
  [1.31, 0.08],
  [1.26, 0.14],
  [-0.04, 0.14],
  [-0.09, 0.07],
  [-0.09, -0.21],
];

const LID_OUTLINE: readonly [number, number][] = [
  [-0.06, 0.00],
  [1.28, 0.00],
  [1.28, 0.16],
  [1.46, 0.16],
  [1.46, 0.28],
  [1.28, 0.28],
  [1.20, 0.35],
  [-0.02, 0.35],
  [-0.08, 0.28],
  [-0.08, 0.06],
];

const HINGE_BARREL: readonly [number, number][] = Array.from({ length: 12 }, (_, i): [number, number] => {
  const a = (i / 12) * TAU;
  return [0.15 * Math.cos(a), 0.15 * Math.sin(a)];
});

const KEYPAD_DECK: readonly [number, number][] = [
  [0.18, 0.125],
  [1.02, 0.125],
  [1.02, 0.185],
  [0.18, 0.185],
];

const SCREEN_STRIP: readonly [number, number][] = [
  [0.16, -0.012],
  [1.00, -0.012],
  [1.00, 0.045],
  [0.16, 0.045],
];

type Param =
  | 'latchForce'
  | 'lidSpeed'
  | 'sparkCount'
  | 'phoneScale'
  | 'lockAngle'
  | 'arcWidth'
  | 'ringReach'
  | 'screenGlow';

function buildClamshell(fx: Fx<Param>, calm: boolean): void {
  const { latchForce, lidSpeed, sparkCount, phoneScale, lockAngle, arcWidth, ringReach, screenGlow } = fx.p;
  const soft = fx.look.edge > 0.2;
  const lightBg = fx.look.backdrop === 'light';
  const own = (part: string): boolean => fx.recoloured(part, true);

  const TOTAL_DUR = 1.24;
  const LATCH_U = 0.08;
  const SWING_SPAN = 0.34 / Math.max(0.5, lidSpeed);
  const LOCK_U = Math.min(0.58, LATCH_U + SWING_SPAN * 0.78);
  const LATCH_TIME = LATCH_U * TOTAL_DUR;
  const LOCK_TIME = LOCK_U * TOTAL_DUR;

  // Hinge pin coordinates in world space (left side of horizontal lower handset base, resting flush on z = 0).
  const baseQuadW = 1.44 * phoneScale;
  const baseQuadH = 1.28 * phoneScale;
  const basePosY = 0.28 * baseQuadH;
  const hingeX = -0.5 * baseQuadW;
  const hingeY = basePosY + 0.04 * baseQuadH;
  const frontZ = PHONE_DEPTH * 0.5 * baseQuadH;
  const lidHalfLen = 0.54 * baseQuadW;
  const latchX = 0.52 * baseQuadW;
  const latchY = basePosY + 0.11 * baseQuadH;

  // Mechanical lid angle: closed (0) until latch press, then springs rapidly up to lockAngle with crisp snap overshoot.
  const lidAngleAt = (u: number): number => {
    if (u <= LATCH_U) return 0;
    const t = clamp01((u - LATCH_U) / Math.max(0.14, SWING_SPAN));
    if (calm) return lockAngle * ease.outCubic(t);
    // Custom spring-snap curve: snappy outBack overshoot scaled by latchForce, then locks crisply at lockAngle.
    const over = 0.08 + 0.1 * latchForce;
    const swing = ease.outCubic(t) + Math.sin(t * Math.PI) * over * (1 - t * 0.5);
    return lockAngle * Math.min(1 + over * 0.55, swing);
  };

  // Clean geometric entrance and exit finishing by u = 0.92 so flat themes leave zero ghost and zero end dots.
  const openScale = (u: number): number => {
    const enter = ease.out(clamp01(u / 0.06));
    const exit = 1 - ease.inCubic(clamp01((u - 0.78) / 0.14));
    return enter * exit;
  };

  // Latch thumb-press pulse right at LATCH_U.
  const latchAt = (u: number): number => {
    const d = (u - LATCH_U) / 0.07;
    if (d < -0.5 || d > 1.2) return 0;
    return clamp01(1 - Math.abs(d - 0.25) / 0.85);
  };

  // Inner monochrome screen wakes up smoothly once the lid springs past halfway.
  const wakeAt = (u: number): number => {
    const t = clamp01((u - (LATCH_U + SWING_SPAN * 0.45)) / 0.18);
    return ease.out(t) * screenGlow;
  };

  // 1. Lower retro handset body with steel hinge barrel, keypad bumps and silver latch.
  fx.mesh({
    name: 'handsetBase',
    at: 0,
    dur: TOTAL_DUR,
    pos: [hingeX, 0, hingeY],
    size: (u) => baseQuadH * openScale(u),
    geometry: { kind: 'extrude', outline: BASE_OUTLINE, depth: PHONE_DEPTH, bevel: 0.036 },
    color: 'primary',
    color2: 'secondary',
    color3: 'accent',
    rim: 0.36,
    emissive: 0.22,
    fallback: 'none',
  });
  fx.mesh({
    name: 'handsetBase',
    at: 0,
    dur: TOTAL_DUR,
    pos: [hingeX, 0, hingeY],
    size: (u) => baseQuadH * openScale(u),
    geometry: { kind: 'extrude', outline: HINGE_BARREL, depth: PHONE_DEPTH + 0.08, bevel: 0.025 },
    color: 'secondary',
    color2: 'accent',
    color3: 'primary',
    rim: 0.4,
    emissive: 0.24,
    fallback: 'none',
  });
  fx.mesh({
    name: 'handsetBase',
    at: 0,
    dur: TOTAL_DUR,
    pos: [hingeX, 0, hingeY],
    size: (u) => baseQuadH * openScale(u),
    geometry: { kind: 'extrude', outline: KEYPAD_DECK, depth: PHONE_DEPTH - 0.14, bevel: 0.015 },
    color: 'secondary',
    color2: 'primary',
    color3: 'accent',
    rim: 0.25,
    emissive: 0.14,
    fallback: 'none',
  });
  fx.shape(clamshellBase, {
    name: 'handsetBase',
    at: 0,
    dur: TOTAL_DUR,
    facing: 'upright',
    pos: (u): Vec3 => {
      const sc = openScale(u);
      return [hingeX + 0.5 * baseQuadW * sc, hingeY - 0.04 * baseQuadH * sc, frontZ + 0.018 * baseQuadH];
    },
    size: [baseQuadW, baseQuadH],
    color: 'primary',
    color2: 'accent',
    color3: 'secondary',
    alpha: keys([0, 0.2], [0.04, 1], [0.85, 1], [0.95, 0]),
    glow: soft && !lightBg ? 0.16 : 0,
    p: { scale: openScale, latch: latchAt },
  });

  // 2. Upper clamshell lid pinned cleanly to the steel hinge barrel, springing up to lock at a right angle.
  fx.mesh({
    name: 'clamshellLid',
    at: 0,
    dur: TOTAL_DUR,
    pos: [hingeX, 0, hingeY],
    size: (u) => baseQuadH * openScale(u),
    tilt: (u) => -lidAngleAt(u),
    geometry: { kind: 'extrude', outline: LID_OUTLINE, depth: PHONE_DEPTH, bevel: 0.025 },
    color: 'primary',
    color2: 'secondary',
    color3: own('clamshellLid') ? 'primary' : 'accent',
    rim: 0.36,
    emissive: 0.22,
    fallback: 'none',
  });
  fx.mesh({
    name: 'clamshellLid',
    at: 0,
    dur: TOTAL_DUR,
    pos: [hingeX, 0, hingeY],
    size: (u) => baseQuadH * openScale(u),
    tilt: (u) => -lidAngleAt(u),
    geometry: { kind: 'extrude', outline: SCREEN_STRIP, depth: PHONE_DEPTH - 0.14, bevel: 0.015 },
    color: own('clamshellLid') ? 'primary' : 'accent',
    color2: 'primary',
    color3: 'secondary',
    rim: 0.45,
    emissive: 0.85,
    fallback: 'none',
  });
  fx.shape(clamshellLid, {
    name: 'clamshellLid',
    at: 0,
    dur: TOTAL_DUR,
    facing: 'upright',
    pos: (u): Vec3 => {
      const ang = lidAngleAt(u);
      const sc = openScale(u);
      const r = lidHalfLen * sc;
      const seamLift = 0.15 * baseQuadH * sc;
      return [
        hingeX + Math.cos(ang) * r - Math.sin(ang) * seamLift,
        hingeY + Math.sin(ang) * r + Math.cos(ang) * seamLift,
        frontZ + 0.022 * baseQuadH,
      ];
    },
    size: [baseQuadW, baseQuadH],
    rot: lidAngleAt,
    color: 'primary',
    color2: own('clamshellLid') ? 'primary' : 'accent',
    color3: 'secondary',
    alpha: keys([0, 0.2], [0.04, 1], [0.85, 1], [0.95, 0]),
    glow: soft && !lightBg ? clamp01(0.18 + screenGlow * 0.22) : 0,
    p: { scale: openScale, wake: wakeAt },
  });

  // 3. Sweeping circular motion-arc ribbon trailing the springing lid tip from closed to right-angle lock.
  const arcR = lidHalfLen * 1.98;
  const arcW = (0.08 + 0.065 * arcWidth) * phoneScale * (soft ? 1.0 : 1.15);
  fx.ribbon({
    name: 'swingArc',
    at: LATCH_TIME,
    dur: Math.max(0.24, (LOCK_U - LATCH_U) * TOTAL_DUR + 0.14),
    path: (s): Vec3 => {
      const a = lerp(0.06, lockAngle, s);
      return [hingeX + Math.cos(a) * arcR, hingeY + Math.sin(a) * arcR, Math.sin(s * Math.PI) * 0.16 * phoneScale];
    },
    head: (u) => ease.outCubic(clamp01(u / 0.72)),
    tail: (u) => ease.inOut(clamp01((u - 0.26) / 0.64)),
    width: keys([0, arcW * 0.6], [0.3, arcW], [0.75, arcW * 0.65], [0.94, 0]),
    taper: (s) => 0.28 + 0.72 * Math.sin(s * Math.PI),
    color: ['secondary', 'primary', 'accent', 'accent'],
    alpha: fall(0.72),
    glow: soft && !lightBg ? 0.65 : 0,
    segments: 24,
  });

  // 4. Crisp latch-click ring on the silver latch + hinge-lock seam dust ring when the lid snaps at a right angle.
  const clickR = (0.48 + 0.22 * ringReach) * phoneScale;
  fx.shape(ring, {
    name: 'snapRings',
    at: LATCH_TIME,
    dur: 0.24,
    facing: 'upright',
    pos: [latchX, latchY, frontZ + 0.03 * baseQuadH],
    size: clickR,
    color: 'accent',
    color2: 'primary',
    alpha: fall(0.35),
    glow: soft && !lightBg ? 0.72 : 0,
    p: {
      radius: (u) => lerp(0.16, 0.84, ease.outCubic(u)),
      width: (u) => lerp(0.2, 0.02, ease.out(u)),
      bloom: soft ? 0.55 : 0,
    },
  });

  const lockR = (0.68 + 0.36 * ringReach * Math.sqrt(latchForce)) * phoneScale;
  fx.shape(ring, {
    name: 'snapRings',
    at: LOCK_TIME,
    dur: calm ? 0.36 : 0.3,
    facing: 'upright',
    pos: [hingeX, hingeY, frontZ + 0.03 * baseQuadH],
    size: lockR,
    color: 'accent',
    color2: 'primary',
    alpha: fall(0.38),
    glow: soft && !lightBg ? 0.78 : 0,
    p: {
      radius: (u) => lerp(0.16, 0.86, ease.outCubic(u)),
      width: (u) => lerp(0.22, 0.025, ease.out(u)),
      bloom: soft ? 0.6 : 0,
    },
  });

  fx.light({
    name: 'snapRings',
    at: LATCH_TIME,
    dur: 0.68,
    pos: [hingeX + 0.3 * phoneScale, hingeY + 0.4 * phoneScale],
    color: 'accent',
    radius: 2.1 * phoneScale,
    intensity: keys([0, 0.65 * fx.intensity], [0.45, (0.85 + 0.45 * screenGlow) * fx.intensity], [1, 0]),
  });

  // 5. Short ring of seam dust & crisp hinge sparks flicked off on latch click and right-angle snap, falling with real gravity.
  if (sparkCount >= 1) {
    const total = Math.max(4, Math.round(sparkCount * (calm ? 0.45 : 1) * fx.intensity));
    const seamN = Math.max(2, Math.round(total * 0.5));
    const lockN = Math.max(2, total - seamN);
    const sz = (0.058 + 0.024 * phoneScale) * (soft ? 1.18 : 1.06);

    // Fine seam dust flicked off the seam line as the lid lifts.
    fx.sprites({
      name: 'seamDust',
      sprite: 'mote',
      at: LATCH_TIME + 0.02,
      emit: 0.08,
      count: seamN,
      life: [0.28, 0.48],
      from: { shape: 'line', from: [hingeX + 0.1 * phoneScale, latchY], to: [latchX, latchY] },
      depthOffset: (p) => (p.r[3] - 0.5) * PHONE_DEPTH * baseQuadH,
      dir: Math.PI * 0.42,
      spread: 1.15,
      speed: calm ? [0.45, 0.95] : [0.9, 2.1 * Math.sqrt(latchForce)],
      gravity: calm ? 2.6 : 5.4,
      drag: 1.8,
      size: [sz * 0.78, sz * 1.35],
      sizeOver: keys([0, 0.5], [0.2, 1], [0.7, 0.7], [1, 0]),
      color: own('seamDust') ? ['primary', 'secondary'] : ['primary', 'secondary', 'accent'],
      alpha: 0.94,
      alphaOver: fade(0.08, 0.4),
      glow: soft && !lightBg ? 0.35 : 0,
    });

    // Crisp little snap sparks flicked off the steel hinge when the lid locks at a right angle.
    const lockMaxLife = Math.min(0.42, Math.max(0.18, TOTAL_DUR - LOCK_TIME - 0.14));
    fx.sprites({
      name: 'seamDust',
      sprite: 'spark',
      at: LOCK_TIME,
      emit: 0.04,
      count: lockN,
      life: [lockMaxLife * 0.55, lockMaxLife],
      from: { shape: 'ring', r: 0.18 * phoneScale, at: [hingeX, hingeY] },
      depthOffset: (p) => (p.r[3] - 0.5) * (PHONE_DEPTH + 0.18) * baseQuadH,
      dir: Math.PI * 0.65,
      spread: Math.PI * 1.35,
      speed: calm ? [0.55, 1.1] : [1.2, 2.7 * Math.sqrt(latchForce)],
      gravity: calm ? 2.8 : 6.0,
      drag: 1.6,
      size: [sz * 0.72, sz * 1.3],
      aspect: [1.5, 2.8],
      sizeOver: fall(0.45),
      color: own('seamDust') ? ['accent', 'primary'] : ['accent', 'primary', 'secondary'],
      alpha: 0.96,
      alphaOver: fall(0.5),
      glow: soft && !lightBg ? 0.68 : 0,
    });
  }

  fx.feel(calm ? { hitstop: 15 } : { shake: 0.14 * latchForce, hitstop: 20, zoom: 0.012 });
  fx.sound('pop', { at: LATCH_TIME, pitch: 1.55, volume: 0.42 });
  fx.sound('whoosh', { at: LATCH_TIME + 0.03, pitch: 1.35, volume: 0.26 });
  fx.sound('hit', { at: LOCK_TIME, pitch: 1.45, volume: 0.48 });
}

export default defineEffect({
  id: 'tech.flip-phone-clamshell-open',
  title: 'Flip phone clamshell open',
  category: 'tech',
  use: 'A thumb presses the silver latch of a retro folding handset, springing the lid open on its steel hinge with a crisp right-angle snap and seam dust.',
  find: {
    en: ['flip phone', 'clamshell open', 'hinge snap', 'retro handset', 'latch click', 'lid spring', 'tech open'],
    zh: ['翻盖手机弹开', '铰链卡扣声', '折叠机开盖', '卡扣微尘'],
  },
  events: ['ui.confirm', 'ui.ready'],
  timing: 'once',
  duration: 1.35,
  extent: 2.35,
  extentMax: 4.8,
  center: [0, 0.35 + BASE_SHIFT],
  kind: 'peel',
  objects: ['handsetBase', 'clamshellLid'],
  elemental: false,
  params: {
    latchForce: {
      default: 1.0,
      min: 0.4,
      max: 1.75,
      about: 'Spring tension of the silver release latch: drives lid snap overshoot, hinge ring punch and dust kick.',
    },
    lidSpeed: {
      default: 1.0,
      min: 0.55,
      max: 1.8,
      about: 'How swiftly the clamshell lid swings open around its steel hinge before locking.',
    },
    sparkCount: {
      default: 16,
      min: 0,
      max: 36,
      about: 'How many fine seam dust motes and metallic hinge sparks flick off during release and lock; 0 for none.',
    },
    phoneScale: {
      default: 1.0,
      min: 0.65,
      max: 1.45,
      about: 'Overall size of the folding handset base, lid, hinge and latch.',
    },
    lockAngle: {
      default: 1.57,
      min: 1.15,
      max: 2.05,
      about: 'Angle at which the clamshell lid locks open on its hinge stop, in radians (1.57 is a right angle).',
    },
    arcWidth: {
      default: 1.0,
      min: 0.4,
      max: 1.85,
      about: 'Thickness of the sweeping circular motion arc trailing the springing lid.',
    },
    ringReach: {
      default: 1.0,
      min: 0.45,
      max: 1.7,
      about: 'Radius of the latch-click and hinge-lock dust rings expanding from the seam.',
    },
    screenGlow: {
      default: 0.9,
      min: 0.2,
      max: 1.6,
      about: 'Brightness of the waking inner display strip inside the open clamshell lid.',
    },
  },
  variants: {
    retroBeige: {
      about: 'Classic late-1990s putty-beige folding handset with charcoal keypad, green LCD wake and crisp dust snap.',
      colors: ['#d8ccb4', '#524b42', '#7ef2a6'],
      params: { latchForce: 1.2, sparkCount: 22, screenGlow: 1.3 },
    },
    chromeFlip: {
      about: 'Brushed-silver executive clamshell snapping open briskly with vivid cyan hinge sparks and a wide arc.',
      colors: ['#c4d2e0', '#384659', '#3cf0ff'],
      speed: 1.3,
      params: { lidSpeed: 1.65, latchForce: 1.55, sparkCount: 30, arcWidth: 1.45 },
    },
    midnightPocket: {
      about: 'A compact matte-indigo handset swinging wide open with a warm amber screen glow and no motion arc.',
      colors: ['#63709c', '#22263b', '#ffbe55'],
      params: { phoneScale: 0.8, lockAngle: 1.92, screenGlow: 1.45 },
      parts: { swingArc: { off: true } },
    },
    gentleFlip: {
      about: 'A soft, unhurried one-handed open with light latch tension and no loose seam dust.',
      speed: 0.78,
      params: { lidSpeed: 0.65, latchForce: 0.5, lockAngle: 1.35 },
      parts: { seamDust: { off: true } },
    },
  },
  source: 'flip-phone-clamshell-open/latch-click-hinge-snap',
  build(fx) {
    buildClamshell(fx, false);
  },
  reduced(fx) {
    buildClamshell(fx, true);
  },
});
