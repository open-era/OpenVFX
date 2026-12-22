import { bump, clamp01, defineEffect, ease, fade, fall, keys, ramp } from '../../core/index.ts';
import type { Fx, Vec2 } from '../../core/index.ts';
import { ring } from '../../shapes/basic.ts';
import { solidRing } from '../../shapes/solid.ts';
import { courtyardStones, dawnCourtyardRay, hookHeelGlint } from '../../shapes/trail-hook-kick-curved-banner.ts';

type Params =
  | 'heelGlow'
  | 'dustCount'
  | 'lightAngle'
  | 'arcReach'
  | 'kickHeight'
  | 'hookCurl'
  | 'bannerWidth'
  | 'yardSpan';

const DURATION = 0.96;

/** Smooth exit curve: 1 until start, then smoothly down to 0 by end. */
function exitScale(u: number, start = 0.74, end = 0.91): number {
  if (u <= start) return 1;
  if (u >= end) return 0;
  return 1 - ease.in((u - start) / (end - start));
}

function make(fx: Fx<Params>, calm: boolean): void {
  const flat = fx.look.solid > 0;
  const soft = fx.look.edge > 0.2;
  const pixel = fx.look.theme.pixel > 0;
  const k = Math.sqrt(fx.intensity);

  const heelGlow = fx.p.heelGlow;
  const lightAngle = fx.p.lightAngle;
  const reach = fx.p.arcReach;
  const height = fx.p.kickHeight;
  const curl = fx.p.hookCurl;
  const bannerW = fx.p.bannerWidth;
  const yardW = fx.p.yardSpan;

  // Per-play natural martial stance variation: slight arc pitch & lift offset.
  const pitchJitter = fx.rand.range(-0.06, 0.06);
  const floorY = -0.78;
  const activeDur = DURATION * 0.92;

  /**
   * Smooth elliptical-spiral martial-arts hook-kick curve for s in [0, 1]:
   * Sweeps cleanly from lower-left flagstones up over the high zenith, wide around the far right,
   * and hooks smoothly inward & down onto the courtyard stones with continuous curvature (zero ribbon fold).
   */
  const kickPath = (s: number, outerBias = 0): Vec2 => {
    const t = clamp01(s);
    const aStart = Math.PI + 0.42;
    const aEnd = -0.44 - curl * 0.48;
    const ang = aStart + (aEnd - aStart) * t;
    // Radius stays full across the lift & zenith, then tightens smoothly into the inward martial hook.
    const hookIn = 1 - curl * 0.36 * (t * t);
    const rx = reach * 0.96 * hookIn;
    const ry = height * 1.12 * hookIn;
    const cy = floorY + height * 0.46;
    const xBase = Math.cos(ang) * rx;
    const yRaw = cy + Math.sin(ang) * ry + pitchJitter * Math.sin(t * Math.PI);
    const yBase = Math.max(floorY + 0.02, yRaw);
    const nx = Math.cos(ang);
    const ny = Math.sin(ang);
    return [xBase + nx * outerBias, yBase + ny * outerBias];
  };

  // Approximate tangent angle along the hook-kick curve at s.
  const kickTangent = (s: number): number => {
    const a = kickPath(Math.max(0, s - 0.02));
    const b = kickPath(Math.min(1, s + 0.02));
    return Math.atan2(b[1] - a[1], b[0] - a[0]);
  };

  const liftPos = kickPath(0.02);
  const apexPos = kickPath(0.46);
  const landPos = kickPath(0.98);

  // ---- 1. dawnLight: first sun slanting across the swept courtyard behind the kick.
  const rayW = Math.max(1.45, yardW * 1.05);
  const rayH = Math.max(1.15, height * 1.15);
  fx.shape(dawnCourtyardRay, {
    name: 'dawnLight',
    dur: activeDur,
    pos: [0, floorY + rayH * 0.82],
    size: [
      (u) => rayW * (flat ? exitScale(u, 0.64, 0.82) : 1),
      (u) => rayH * (flat ? exitScale(u, 0.64, 0.82) : 1),
    ],
    color: 'accent',
    color2: 'primary',
    alpha: flat ? 1 : keys([0, 0], [0.10, 0.78], [0.64, 0.72], [0.90, 0]),
    glow: soft ? 0.75 : 0,
    p: {
      angle: lightAngle,
      width: 0.36 + 0.14 * heelGlow,
      bloom: soft ? 0.72 : 0,
    },
  });

  fx.light({
    name: 'dawnLight',
    dur: activeDur,
    pos: apexPos,
    color: 'accent',
    radius: 2.5,
    intensity: keys([0, 0.25], [0.35, 0.95], [0.72, 0.65], [0.96, 0]),
  });

  // ---- 2. courtyard: swept pale flagstone floor beneath the student's form.
  const yardH = 0.42;
  fx.shape(courtyardStones, {
    name: 'courtyard',
    dur: activeDur,
    pos: [0, floorY],
    size: [
      (u) => yardW * (0.88 + 0.12 * ease.outCubic(clamp01(u / 0.12))) * (flat ? exitScale(u, 0.76, 0.92) : 1),
      (u) => yardH * (0.88 + 0.12 * ease.outCubic(clamp01(u / 0.12))) * (flat ? exitScale(u, 0.76, 0.92) : 1),
    ],
    color: 'primary',
    color2: 'secondary',
    color3: 'accent',
    alpha: flat ? 1 : keys([0, 0], [0.08, 0.94], [0.76, 0.92], [0.96, 0]),
    glow: soft ? 0.26 : 0,
    p: {
      angle: lightAngle,
      glow: heelGlow,
      bloom: soft ? 0.48 : 0,
    },
  });

  // ---- 3. kickBanner: sweeping curved martial-arts air banner trailing behind the leg's arc.
  // Reduced motion holds the complete curved form softly glowing without rapid whipping motion.
  const kickDur = DURATION * 0.78;
  const headCurve = calm ? 1 : ramp(0, 1, ease.outCubic);
  const tailCurve = calm ? 0 : keys([0, 0], [0.22, 0], [0.92, 1]);

  fx.ribbon({
    name: 'kickBanner',
    at: 0.02,
    dur: kickDur,
    segments: 46,
    path: (s) => kickPath(s, 0),
    head: headCurve,
    tail: tailCurve,
    width: (u) => bannerW * (0.85 + 0.15 * k) * (calm ? bump(0.38)(u) * 0.85 : keys([0, 0.45], [0.24, 1], [0.68, 0.72], [0.92, 0])(u)),
    taper: (s) => Math.sin(s * Math.PI) ** 0.72,
    color: ['secondary', 'primary', 'accent'],
    alpha: flat ? keys([0, 1], [0.92, 1], [0.94, 0]) : keys([0, 0.92], [0.65, 0.85], [0.94, 0]),
    glow: soft ? 0.72 : 0,
  });

  // ---- 4. heelBand: thin band of warm dawn light following the heel through the arc and fading as the foot lands.
  const heelW = (pixel ? 0.085 : flat ? 0.075 : 0.072) * heelGlow * (0.85 + 0.15 * k);
  fx.ribbon({
    name: 'heelBand',
    at: 0.02,
    dur: kickDur * 1.02,
    segments: 46,
    path: (s) => kickPath(s, bannerW * 0.24),
    head: headCurve,
    tail: calm ? 0 : keys([0, 0], [0.18, 0], [0.90, 1]),
    width: (u) => heelW * (calm ? bump(0.38)(u) * 0.95 : keys([0, 0.55], [0.28, 1.15], [0.68, 0.65], [0.90, 0])(u)),
    taper: (s) => (s ** 0.85) * (1 - 0.12 * s),
    color: ['accent', 'core', 'core'],
    alpha: flat ? keys([0, 1], [0.90, 1], [0.92, 0]) : keys([0, 1], [0.68, 0.92], [0.94, 0]),
    glow: soft ? 0.96 : 0,
  });

  // ---- 5. heelFlash: bright moving heel-glint star riding the leading arc + crisp touchdown ring on the stones.
  const glintHalf = (0.28 + 0.14 * heelGlow) * Math.min(1.25, k);
  fx.shape(hookHeelGlint, {
    name: 'heelFlash',
    at: 0.03,
    dur: kickDur * 0.94,
    pos: calm ? apexPos : (u) => kickPath(ramp(0, 1, ease.outCubic)(u), bannerW * 0.26),
    rot: calm ? kickTangent(0.46) : (u) => kickTangent(ramp(0, 1, ease.outCubic)(u)),
    size: [
      (u) => glintHalf * 1.25 * (flat ? keys([0, 0.15], [0.30, 1], [0.76, 0.65], [0.92, 0])(u) : 1),
      (u) => glintHalf * (flat ? keys([0, 0.15], [0.30, 1], [0.76, 0.65], [0.92, 0])(u) : 1),
    ],
    color: 'core',
    color2: 'accent',
    color3: 'primary',
    alpha: flat ? 1 : keys([0, 0], [0.22, 1], [0.72, 0.85], [0.95, 0]),
    glow: soft ? 0.95 : 0,
    p: {
      flash: keys([0, 0.15], [0.36, 1.15], [0.72, 0.65], [0.94, 0]),
      bloom: soft ? 0.95 : 0,
    },
  });

  // Subtle touchdown ripple on the swept flagstones as the foot comes back down.
  const landRingR = (0.36 + 0.14 * heelGlow) * Math.min(1.2, k);
  if (flat) {
    fx.shape(solidRing, {
      name: 'heelFlash',
      at: 0.50,
      dur: 0.30,
      pos: [landPos[0], floorY + 0.04],
      size: [landRingR, landRingR * 0.42],
      color: 'accent',
      color2: 'core',
      glow: 0,
      p: { radius: ramp(0.16, 0.86, ease.outCubic), width: ramp(0.24, 0, ease.out) },
    });
  } else {
    fx.shape(ring, {
      name: 'heelFlash',
      at: 0.50,
      dur: 0.32,
      pos: [landPos[0], floorY + 0.04],
      size: [landRingR, landRingR * 0.42],
      color: 'accent',
      color2: 'core',
      alpha: fall(0.25, ease.out),
      glow: 0.85,
      p: { radius: ramp(0.16, 0.88, ease.outCubic), width: ramp(0.20, 0.02, ease.out), bloom: 0.85 },
    });
  }

  // ---- 6. courtyardDust: swept stone dust & crisp heel sparks under real downward gravity.
  if (fx.p.dustCount >= 1) {
    const total = Math.max(2, Math.round(fx.p.dustCount * fx.intensity * (calm ? 0.5 : 1)));
    const liftN = Math.max(1, Math.round(total * 0.35));
    const apexN = Math.max(1, Math.round(total * 0.35));
    const landN = Math.max(1, total - liftN - apexN);

    // Lift-off courtyard dust from the pale flagstones.
    fx.sprites({
      name: 'courtyardDust',
      sprite: 'mote',
      at: 0.03,
      count: liftN,
      emit: 0.08,
      life: [0.32, 0.56],
      from: { shape: 'point', at: [liftPos[0], floorY + 0.06] },
      dir: Math.PI * 0.35,
      spread: 1.3,
      speed: [0.65, 1.85],
      drag: 2.6,
      gravity: 2.8,
      size: [0.055, 0.095],
      sizeOver: flat ? keys([0, 0.35], [0.22, 1], [0.70, 0.5], [0.71, 0]) : bump(0.26),
      color: ['accent', 'secondary'],
      alphaOver: flat ? fade(0, 0) : fade(0.08, 0.38),
      glow: soft ? 0.72 : 0,
    });

    // Heel-light sparks whipped off the curved hook apex.
    fx.sprites({
      name: 'courtyardDust',
      sprite: 'spark',
      at: 0.22,
      count: apexN,
      emit: 0.14,
      life: [0.24, 0.44],
      from: { shape: 'disc', r: 0.22, at: apexPos },
      dir: -0.25,
      spread: 1.6,
      speed: [0.85, 2.35],
      drag: 3.2,
      gravity: 3.0,
      size: [0.052, 0.085],
      aspect: pixel ? 1 : [1.8, 3.4],
      sizeOver: flat ? keys([0, 0.35], [0.2, 1], [0.70, 0.5], [0.71, 0]) : bump(0.24),
      color: ['core', 'primary', 'secondary'],
      alphaOver: flat ? fade(0, 0) : fade(0.06, 0.35),
      glow: soft ? 0.94 : 0,
    });

    // Touchdown stone dust puff as the foot sets back down.
    fx.sprites({
      name: 'courtyardDust',
      sprite: 'mote',
      at: 0.50,
      count: landN,
      emit: 0.06,
      life: [0.24, 0.38],
      from: { shape: 'line', from: [landPos[0] - 0.18, floorY + 0.06], to: [landPos[0] + 0.18, floorY + 0.06] },
      dir: Math.PI / 2,
      spread: 2.0,
      speed: [0.55, 1.55],
      drag: 3.2,
      gravity: 2.8,
      size: [0.055, 0.09],
      sizeOver: flat ? keys([0, 0.38], [0.22, 1], [0.70, 0.5], [0.71, 0]) : bump(0.25),
      color: ['accent', 'secondary'],
      alphaOver: flat ? fade(0, 0) : fade(0.08, 0.38),
      glow: soft ? 0.70 : 0,
    });
  }

  // ---- Sound & martial feel.
  fx.sound('whoosh', { at: 0.04, pitch: 1.18, volume: 0.52 });
  fx.sound('slash', { at: 0.22, pitch: 1.32, volume: 0.44 });
  fx.sound('hit', { at: 0.52, pitch: 0.88, volume: 0.36 });

  if (!calm) {
    fx.feel({ at: 0.22, shake: 0.08, zoom: 0.025 });
  }
}

export default defineEffect({
  id: 'trail.hook-kick-curved-banner',
  title: 'Hook Kick Curved Banner',
  category: 'trail',
  kind: 'trail',
  objects: ['courtyard'],
  use: 'A student lifts one leg into a curved martial hook kick across a sunlit flagstone courtyard: a sweeping motion banner and thin warm heel-light band trace the arc and fade as the foot comes down.',
  find: {
    en: ['hook kick', 'kick trail', 'martial arts', 'curved banner', 'heel glow', 'courtyard', 'dawn kick', 'whip arc', 'flagstones', 'sweep'],
    zh: ['钩踢', '踢腿轨迹', '武术', '弧形光带', '脚跟微光', '庭院晨光', '石板', '旋踢'],
  },
  events: ['attack.melee', 'attack.slash', 'dash'],
  timing: 'once',
  duration: DURATION,
  extent: 1.95,
  center: [0, 0],
  // At max arcReach 1.85, kickHeight 1.48, yardSpan 2.05, bannerWidth 0.62, heelGlow 1.9, dustCount 32.
  extentMax: 2.95,
  elemental: true,
  source: 'hook-kick-curved-banner/dawn-courtyard-hooked-heel-glow',
  params: {
    heelGlow: { default: 1, min: 0.35, max: 1.9, about: 'Thickness and radiance of the thin band of warm dawn light and flare following the heel.' },
    dustCount: { default: 16, min: 0, max: 32, about: 'Courtyard dust motes and heel sparks kicked up at lift-off, apex and touchdown; 0 for none.' },
    lightAngle: { default: 0.48, min: -0.85, max: 0.85, about: 'Slant angle in radians of the first morning sun crossing the courtyard.' },
    arcReach: { default: 1.25, min: 0.72, max: 1.85, about: 'Horizontal reach of the curved hook-kick sweep across the courtyard, in units.' },
    kickHeight: { default: 1, min: 0.58, max: 1.48, about: 'Peak elevation of the curved kick arc above the courtyard stones, in units.' },
    hookCurl: { default: 0.55, min: 0.15, max: 1.0, about: 'How sharply the heel whips and hooks inward before descending to the stones.' },
    bannerWidth: { default: 0.34, min: 0.14, max: 0.62, about: 'Breadth of the curved motion banner trailing behind the kicking leg, in units.' },
    yardSpan: { default: 1.45, min: 0.85, max: 2.05, about: 'Half-width of the swept pale flagstone courtyard floor beneath the kick, in units.' },
  },
  variants: {
    dawnGold: {
      about: 'Warm sunrise amber and pale limestone courtyard with a bright golden heel band and crisp swirling stone dust.',
      colors: ['#ffb347', '#5c4b42', '#fff0a6', '#ffffff'],
      params: { heelGlow: 1.45, dustCount: 22, lightAngle: 0.62, bannerWidth: 0.42 },
    },
    indigoSpar: {
      about: 'A swift, high blue-moonlight practice whip with a tight inward hook and crisp icy heel streak.',
      colors: ['#5c8aff', '#232e54', '#7ce8ff', '#f2fbff'],
      params: { kickHeight: 1.38, hookCurl: 0.92, heelGlow: 1.35, lightAngle: -0.55, dustCount: 10 },
      speed: 1.25,
    },
    festivalSilk: {
      about: 'A broad crimson-and-gold martial banner sweeping wide across the yard in a slow dramatic form.',
      colors: ['#ff4558', '#6b182e', '#ffd54a', '#fffbe6'],
      params: { bannerWidth: 0.58, arcReach: 1.72, kickHeight: 1.25, dustCount: 26, heelGlow: 1.65 },
      speed: 0.78,
    },
    cleanForm: {
      about: 'A restrained, dust-free technical arc with a narrow heel trace and no slanting sunbeam.',
      params: { bannerWidth: 0.20, heelGlow: 0.75, dustCount: 0, hookCurl: 0.45 },
      parts: { dawnLight: { off: true } },
    },
    linkedStrike: {
      about: 'A turquoise trail and a pink outer streak sweep together into a bright strike flash.',
      colors: ['#00eacb', '#3265ff', '#20ffff', '#ff287b'],
      params: { arcReach: 1.53, kickHeight: 1.08, hookCurl: 0.84, bannerWidth: 0.49, heelGlow: 1.85, dustCount: 0 },
      parts: {
        dawnLight: { off: true }, courtyard: { off: true },
        kickBanner: { size: 0.43 }, heelBand: { size: 1.48 }, heelFlash: { size: 0.95 },
      },
    },
    glowingWhip: {
      about: 'A bright violet-white glowing whip trail that kicks up thick pale flagstone dust on lift-off and landing, with no slanting sunbeam.',
      colors: ['#a878ff', '#4a3a70', '#f2e6ff', '#ffffff'],
      params: { dustCount: 32, heelGlow: 1.9, bannerWidth: 0.42, arcReach: 1.42, kickHeight: 1.12, hookCurl: 0.78 },
      parts: { dawnLight: { off: true }, courtyardDust: { size: 1.55, glow: 1.35, density: 1.25 } },
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
