import { defineEffect, ease, fade, fall, keys } from '../../core/index.ts';
import type { Fx, Role, Vec2 } from '../../core/index.ts';
import { grinderWheel, wheelGuard } from '../../shapes/tech-skate-sharpening-sparks.ts';

type Param =
  | 'spinUpTime'
  | 'wheelGlow'
  | 'wheelSize'
  | 'sparkCount'
  | 'sparkReach'
  | 'sparkFan'
  | 'shavingCount'
  | 'gritDust';

/** Total play duration in seconds. */
const DURATION = 1.06;

/** Build the rink workshop grinder wheel spin-up, glowing half-guard rim, tangent sharpening spark fan and steel shavings. */
function buildSkateSharpening(fx: Fx<Param>, calm: boolean): void {
  const spinUp = fx.p.spinUpTime;
  const glowAmt = fx.p.wheelGlow;
  const wheelS = fx.p.wheelSize;
  const reach = fx.p.sparkReach;
  const fan = fx.p.sparkFan;
  const k = Math.sqrt(fx.intensity);
  const n = fx.intensity;

  const soft = fx.look.edge > 0.2;
  const flat = fx.look.solid > 0;
  const pix = fx.look.theme.pixel > 0;

  // Per-part recolour helper so single-part recolours clearly show the requested colour.
  const own = (part: string): boolean => fx.recoloured(part, true);
  const hot = (part: string): Role => (own(part) ? 'primary' : 'core');

  const reachScale = reach / 1.85;
  const wheelDur = 0.94;
  const cx = -0.28 * k;
  const cy = 0.08 * k;
  const wheelQuad = 1.24 * wheelS * k;

  // Lower-right blade contact point at the open mouth of the spark guard (-22 deg).
  const contactAngle = -0.38;
  const stoneRadius = 0.57 * wheelQuad;
  const contactX = cx + stoneRadius * Math.cos(contactAngle);
  const contactY = cy + stoneRadius * Math.sin(contactAngle);

  // Smooth acceleration from rest (0 rad/s) up to full operating speed at spinUpTime.
  const topOmega = calm ? 5.2 : 15.5;
  const spinAngle = (u: number): number => {
    const t = u * wheelDur;
    if (t <= spinUp) {
      return 0.5 * topOmega * ((t * t) / Math.max(0.05, spinUp));
    }
    return 0.5 * topOmega * spinUp + topOmega * (t - spinUp);
  };
  const speedFrac = (u: number): number => ease.inOut(Math.min(1, (u * wheelDur) / Math.max(0.05, spinUp)));
  const heatFrac = (u: number): number => {
    const t = u * wheelDur;
    const ramp = ease.in(Math.min(1, t / Math.max(0.05, spinUp)));
    return Math.min(1.45, (0.12 + 0.88 * ramp) * glowAmt);
  };

  // Scale/fade envelope shared by wheel and guard so flat themes shrink out with strictly 1.0 alpha.
  const bodySize = (u: number): number => {
    if (flat) {
      return wheelQuad * keys([0, 0.35], [0.08, 1], [0.85, 1], [1, 0])(u);
    }
    return wheelQuad * keys([0, 0.65], [0.09, 1], [0.85, 1], [1, 0.92])(u);
  };
  const bodyAlpha = flat ? 1 : keys([0, 0.55], [0.1, 1], [0.84, 1], [1, 0]);

  // ---- 1. Spinning abrasive grinder stone wheel blurring into a pale ring as RPM climbs.
  fx.shape(grinderWheel, {
    name: 'wheel',
    at: 0,
    dur: wheelDur,
    pos: [cx, cy],
    size: bodySize,
    color: 'primary',
    color2: hot('wheel'),
    color3: own('wheel') ? 'primary' : 'secondary',
    alpha: bodyAlpha,
    glow: 0.48 * Math.min(1.3, 0.6 + 0.45 * glowAmt),
    p: {
      spin: spinAngle,
      blur: speedFrac,
      heat: heatFrac,
      bloom: soft ? 0.72 : 0,
    },
  });

  // ---- 2. Curved industrial metal spark hood wrapping the upper-left wheel with a warming inner rim glow.
  fx.shape(wheelGuard, {
    name: 'guard',
    at: 0,
    dur: wheelDur,
    pos: [cx, cy],
    size: bodySize,
    color: 'secondary',
    color2: own('guard') ? 'primary' : 'accent',
    color3: hot('guard'),
    alpha: bodyAlpha,
    glow: 0.62 * Math.min(1.4, 0.5 + 0.6 * glowAmt),
    p: {
      glow: heatFrac,
      bloom: soft ? 0.78 : 0,
    },
  });

  // ---- 3. Concentric blurred spin streaks sweeping clockwise around the stone perimeter once speed builds.
  const spinStart = Math.min(0.46, spinUp * 0.42);
  const spinStreakDur = Math.max(0.32, 0.9 - spinStart);
  const spinW = (flat ? 0.072 : 0.062) * (0.55 + 0.48 * glowAmt) * wheelS * k;
  const spinWidth = keys([0, 0.18 * spinW], [0.22, spinW], [0.76, spinW * 0.72], [0.95, 0]);
  const spinTaper = (s: number): number => Math.sin(Math.min(1, Math.max(0, s)) * Math.PI) ** 0.55;

  const arcSpecs: readonly { rad: number; startA: number; sweep: number; rate: number; paint: readonly Role[] }[] = [
    { rad: 0.54, startA: 0.9, sweep: 1.55, rate: calm ? 2.4 : 6.4, paint: ['accent', 'primary', hot('spinStreaks')] },
    { rad: 0.46, startA: -0.7, sweep: 1.35, rate: calm ? 2.8 : 7.8, paint: ['secondary', 'accent', hot('spinStreaks')] },
    { rad: 0.6, startA: 0.15, sweep: 1.1, rate: calm ? 2.0 : 5.2, paint: ['primary', 'secondary', hot('spinStreaks')] },
  ];

  arcSpecs.forEach((spec, idx) => {
    const paint: readonly Role[] = own('spinStreaks') ? ['primary', 'secondary', 'primary'] : spec.paint;
    const arcPath = (s: number, u: number): Vec2 => {
      const a = spec.startA - u * spec.rate - s * spec.sweep;
      const r = spec.rad * wheelQuad;
      return [cx + Math.cos(a) * r, cy + Math.sin(a) * r];
    };
    fx.ribbon({
      name: 'spinStreaks',
      at: spinStart + idx * 0.025,
      dur: Math.max(0.3, spinStreakDur - idx * 0.025),
      path: arcPath,
      head: keys([0, 0.25], [0.2, 1], [1, 1]),
      tail: keys([0, 0], [0.74, 0], [1, 1]),
      width: spinWidth,
      taper: spinTaper,
      color: paint,
      alpha: flat ? 1 : fall(0.55, ease.out),
      glow: 0.82 * Math.min(1.3, 0.6 + 0.45 * glowAmt),
      segments: 20,
    });
  });

  // ---- 4. Long-exposure tangent spark ribbons arcing off the lower-right skate blade contact notch.
  const sparkAt = Math.min(0.44, spinUp * 0.6);
  const streakDur = Math.min(0.44, 0.94 - sparkAt);
  const streakW = (flat ? 0.086 : 0.072) * (0.65 + 0.36 * glowAmt) * k;
  const streakWidth = keys([0, streakW * 0.72], [0.28, streakW], [0.72, streakW * 0.36], [0.94, 0]);
  const streakHead = calm ? keys([0, 0.1], [1, 1]) : keys([0, 0], [0.85, 1], [1, 1]);
  const streakTail = keys([0, 0], [0.25, 0], [1, 1]);

  const sparkSpecs: readonly { angleOff: number; span: number; drop: number; paint: readonly Role[] }[] = [
    { angleOff: 0.42, span: 1.04, drop: 0.46, paint: ['accent', 'accent', hot('sparkStreaks')] },
    { angleOff: -0.02, span: 1.12, drop: 0.54, paint: ['primary', 'accent', hot('sparkStreaks')] },
    { angleOff: -0.45, span: 0.92, drop: 0.62, paint: ['secondary', 'primary', hot('sparkStreaks')] },
  ];

  sparkSpecs.forEach((spec, idx) => {
    const paint: readonly Role[] = own('sparkStreaks') ? ['primary', 'secondary', 'primary'] : spec.paint;
    const sparkPath = (s: number, u: number): Vec2 => {
      const dir = -0.2 + spec.angleOff * fan;
      const dist = reach * spec.span * (0.9 + 0.14 * u) * ease.out(s) * k;
      const x = contactX + Math.cos(dir) * dist;
      const y = contactY + Math.sin(dir) * dist - spec.drop * s * s * k;
      return [x, y];
    };
    fx.ribbon({
      name: 'sparkStreaks',
      at: sparkAt + idx * 0.028,
      dur: Math.max(0.28, streakDur - idx * 0.02),
      path: sparkPath,
      head: streakHead,
      tail: streakTail,
      width: streakWidth,
      taper: spinTaper,
      color: paint,
      alpha: flat ? 1 : fall(0.5, ease.out),
      glow: 0.9,
      segments: 20,
    });
  });

  // ---- 5. Crisp sharpening spark fan shooting off the spinning wheel under real positive gravity.
  const sparkEmit = Math.min(0.38, Math.max(0.14, 0.68 - sparkAt));
  const sparkLifeMax = Math.min(0.32, 0.98 - (sparkAt + sparkEmit));
  const sparkLifeMin = Math.max(0.14, sparkLifeMax * 0.52);
  const sparkTotal = Math.max(4, Math.round(fx.p.sparkCount * n));

  fx.sprites({
    name: 'contactSparks',
    sprite: 'spark',
    at: sparkAt,
    emit: sparkEmit,
    count: sparkTotal,
    life: [sparkLifeMin, sparkLifeMax],
    from: { shape: 'disc', r: 0.09 * wheelS, at: [contactX, contactY] },
    dir: -0.18,
    spread: fan,
    speed: calm ? [2.8 * reachScale, 4.8 * reachScale] : [4.4 * reachScale, 7.6 * reachScale],
    gravity: 6.8,
    drag: 1.38,
    size: [0.062, 0.112],
    aspect: pix ? [1, 1.25] : [2.6, 5.0],
    sizeOver: keys([0, 0.48], [0.16, 1], [0.72, 0.65], [1, 0]),
    alphaOver: pix ? undefined : fade(0.05, 0.25),
    color: own('contactSparks') ? ['primary', 'secondary'] : ['accent', hot('contactSparks'), 'primary'],
    glow: 0.92,
  });

  // ---- 6. Fine steel shavings & abrasive stone chips tumbling off the blade notch under gravity.
  const shavingTotal = Math.max(3, Math.round(fx.p.shavingCount * n));
  const shavingAt = sparkAt + 0.02;
  const shavingEmit = Math.min(0.32, Math.max(0.12, 0.64 - shavingAt));
  fx.sprites({
    name: 'shavings',
    sprite: 'shard',
    at: shavingAt,
    emit: shavingEmit,
    count: shavingTotal,
    life: [0.18, Math.min(0.32, 0.96 - (shavingAt + shavingEmit))],
    from: { shape: 'disc', r: 0.15 * wheelS, at: [contactX - 0.04, contactY - 0.05] },
    dir: -0.46,
    spread: 0.48 + 0.5 * fan,
    speed: calm ? [1.8 * reachScale, 3.2 * reachScale] : [2.8 * reachScale, 5.2 * reachScale],
    gravity: 9.2,
    drag: 1.5,
    size: [0.072, 0.132],
    aspect: pix ? [1, 1.2] : [1.3, 2.2],
    rot: [0, Math.PI * 2],
    spin: calm ? [-1.8, 1.8] : [-6.5, 6.5],
    sizeOver: keys([0, 0.55], [0.18, 1], [0.74, 0.85], [1, 0]),
    alphaOver: pix ? undefined : fade(0.06, 0.24),
    color: own('shavings') ? ['primary', 'secondary'] : ['secondary', 'primary'],
    glow: 0.5,
  });

  // ---- 7. Fine workshop grinding dust puffs rising off the open blade mouth (buoyant negative gravity).
  if (fx.p.gritDust >= 1) {
    const dustTotal = Math.round(fx.p.gritDust * n);
    const puffBoost = soft ? 1.32 : 0.86;
    const dustAt = Math.min(0.34, sparkAt * 0.72);
    fx.sprites({
      name: 'workshopHaze',
      sprite: 'puff',
      at: dustAt,
      emit: 0.28,
      count: dustTotal,
      life: [0.24, 0.38],
      from: { shape: 'disc', r: 0.22 * wheelS, at: [contactX + 0.12, contactY + 0.32] },
      dir: 0.92,
      spread: 0.85,
      speed: calm ? [0.65, 1.45] : [1.1, 2.3],
      gravity: -1.35,
      drag: 2.3,
      size: [0.11 * puffBoost, 0.2 * puffBoost],
      sizeOver: keys([0, 0.3], [0.24, 1], [0.7, 0.8], [1, 0]),
      alphaOver: pix ? undefined : fade(0.1, 0.34),
      spin: [-1.6, 1.6],
      wobble: { amp: calm ? 0.04 : 0.14, freq: 2.2 },
      color: own('workshopHaze') ? ['primary', 'secondary'] : ['secondary', 'accent'],
      glow: 0.38,
    });
  }

  // ---- 8. Warm workshop guard-glow light, electric hum feel, and metallic sharpening audio.
  fx.light({
    name: 'light',
    at: 0.04,
    dur: 0.86,
    pos: [cx + 0.28 * wheelQuad, cy - 0.08 * wheelQuad],
    color: 'accent',
    intensity: (u) => {
      const ramp = ease.in(Math.min(1, (u * 0.86) / Math.max(0.05, spinUp)));
      const fadeOut = u > 0.76 ? 1 - (u - 0.76) / 0.24 : 1;
      return (0.25 + 1.15 * ramp) * glowAmt * Math.max(0, fadeOut);
    },
    radius: (1.5 + wheelQuad * 1.4) * k,
  });

  fx.feel({ at: sparkAt, shake: 0.16, zoom: 0.015 });
  fx.sound('charge', { at: 0, pitch: 0.72 + (0.45 / Math.max(0.18, spinUp)) * 0.25, volume: 0.58 });
  fx.sound('zap', { at: sparkAt, pitch: 1.22, volume: 0.72 });
  fx.sound('sparkle', { at: Math.min(0.75, spinUp), pitch: 1.08, volume: 0.48 });
}

export default defineEffect({
  id: 'tech.skate-sharpening-sparks',
  title: 'Skate Sharpening Sparks',
  category: 'tech',
  kind: 'spray',
  objects: ['wheel', 'guard'],
  source: 'skate-sharpening-sparks/rink-grinder-wheel-spin-up',
  use: 'An electric grinder wheel winds up from rest, blurring its stone face into a pale ring while its guard rim glows and throws sharpening sparks along +x.',
  find: {
    en: ['grinder wheel', 'skate sharpening', 'sharpening sparks', 'bench grinder', 'spin up', 'metal sparks', 'workshop grinder', 'blade grind'],
    zh: ['砂轮机', '磨冰刀火花', '电动砂轮启动', '金属磨削火花', '冰场工坊', '磨刀火花'],
  },
  events: ['charge.release', 'ui.ready', 'hit.blocked'],
  timing: 'once',
  duration: DURATION,
  extent: 1.95,
  // At max params (wheelSize 1.5, sparkReach 2.9, sparkFan 1.25), wheel hood and full tangent spark fan stay within
  // 4.5 units of center [0.45, -0.05].
  extentMax: 4.5,
  center: [0.45, -0.05],
  elemental: true,
  params: {
    spinUpTime: { default: 0.46, min: 0.18, max: 0.72, about: 'Seconds the grinder wheel takes to wind up from rest to full spinning speed.' },
    wheelGlow: { default: 0.85, min: 0.2, max: 1.5, about: 'Brightness and thickness of the warm rim glow ringing the grinder guard at full speed.' },
    wheelSize: { default: 1, min: 0.6, max: 1.5, about: 'Radius scale of the grinding stone wheel and its curved metal spark guard.' },
    sparkCount: { default: 32, min: 8, max: 60, about: 'Number of bright sharpening sparks thrown tangentially off the blade contact notch.' },
    sparkReach: { default: 1.85, min: 0.95, max: 2.9, about: 'How far the tangent fan of sharpening sparks and trails streams outward along +x, in units.' },
    sparkFan: { default: 0.62, min: 0.22, max: 1.25, about: 'Angular spread of the sharpening spark fan leaving the blade contact point, in radians.' },
    shavingCount: { default: 14, min: 4, max: 32, about: 'Number of fine steel shavings and abrasive stone chips dropping off the contact notch.' },
    gritDust: { default: 10, min: 0, max: 24, about: 'Fine workshop grinding dust puffs drifting up from the guard hood; 0 for none.' },
  },
  variants: {
    coarseDress: {
      about: 'A heavy coarse-stone dressing pass: ember-orange heat glow, large stone wheel, slow heavy wind-up and dense shavings.',
      colors: ['#ff8c38', '#423a36', '#ffd24d', '#fff7e0'],
      shake: 1.8,
      params: { wheelSize: 1.35, spinUpTime: 0.66, wheelGlow: 1.4, shavingCount: 28 },
    },
    coldRink: {
      about: 'An after-hours cold rink sharpening pass: electric ice-blue glow, fast wind-up and a tight high-reach jet of sparks with no dust.',
      colors: ['#6ecbff', '#263a52', '#c2f0ff', '#f5fcff'],
      speed: 1.28,
      params: { spinUpTime: 0.22, sparkReach: 2.65, sparkFan: 0.28, sparkCount: 52, gritDust: 0 },
    },
    nibGrind: {
      about: 'A light pen-nib touch-up on a fine grinding wheel: pale silver-lilac stone, ink-navy guard, quick gentle spin and a tight fan of golden sparks with no heavy shavings.',
      colors: ['#d9d4e8', '#2b3158', '#ffc65c', '#fffdf5'],
      speed: 1.08,
      params: { wheelSize: 0.66, spinUpTime: 0.24, wheelGlow: 0.7, sparkCount: 22, sparkReach: 1.4, sparkFan: 0.4, gritDust: 5 },
      parts: { shavings: { off: true } },
    },
    fineHone: {
      about: 'A gentle final-pass hollow hone: pale brass and slate wheel spinning steadily with a compact radius and soft dust haze.',
      colors: ['#d9c282', '#4c465c', '#ffad66', '#fff9eb'],
      speed: 0.78,
      params: { wheelSize: 0.72, wheelGlow: 0.45, sparkCount: 12, sparkReach: 1.15, gritDust: 20 },
    },
    openStone: {
      about: 'An unguarded bench stone spin-up: copper-and-teal glow with the spark guard removed and a wide spraying spark fan.',
      colors: ['#e87a48', '#22595e', '#6bf0d5', '#f2fffd'],
      params: { sparkFan: 1.15, sparkCount: 46, wheelGlow: 1.25 },
      parts: { guard: { off: true } },
    },
    spinningSteel: {
      about: 'Three bright streaks of light spin around the rim of a polished steel disc.',
      colors: ['#92a1b2', '#192637', '#94c9ec', '#778697'],
      params: { wheelSize: 1.46, spinUpTime: 0.29, wheelGlow: 0.45, gritDust: 0 },
      parts: {
        guard: { off: true },
        contactSparks: { off: true },
        sparkStreaks: { off: true },
        shavings: { off: true },
        spinStreaks: { size: 2.1, colors: ['#ffffff', '#8adeff'] },
      },
    },
  },
  build(fx) {
    buildSkateSharpening(fx, false);
  },
  reduced(fx) {
    buildSkateSharpening(fx, true);
  },
});
