import { bump, clamp01, defineEffect, ease, fade, keys, lerp, TAU } from '../../core/index.ts';
import type { Fx, Role } from '../../core/index.ts';
import { lowSunbeam, spokeDisc, wheelchairRim } from '../../shapes/light-wheelchair-spoke-glint.ts';

type WheelParams =
  | 'spokeCount'
  | 'flashRate'
  | 'sunAngle'
  | 'wheelRadius'
  | 'discBlur'
  | 'beamWidth'
  | 'glintRate'
  | 'rimSparks';

// Two seconds: exact whole drawings in 15 fps toon (30) and 12 fps pixel (24), so the loop never stutters.
const PERIOD = 2;
const RELEASE = 0.6;
// Wheel outer radius inside its quad (leaves clean margin for halo and outline without border clipping).
const WHEEL_FIT = 0.82;

function closeScale(flat: boolean): (e: number) => number {
  return (e) => {
    const s = e >= 0.86 ? 0 : 1 - ease.inCubic(e / 0.86);
    return flat && s < 0.14 ? 0 : s;
  };
}

function buildWheelGlint(fx: Fx<WheelParams>, calm: boolean): void {
  const flat = fx.look.solid > 0;
  const soft = fx.look.edge > 0.2;
  const pixel = fx.look.theme.pixel > 0;
  const k = Math.sqrt(fx.intensity);

  const R = fx.p.wheelRadius * (0.9 + 0.1 * k);
  const quadR = R / WHEEL_FIT;
  const spokes = Math.round(fx.p.spokeCount);
  const turns = calm ? 0 : Math.round(fx.p.flashRate);
  const surge = calm ? 0 : 0.45;
  const sunAngle = fx.p.sunAngle;
  const blur = fx.p.discBlur * (calm ? 0.45 : 0.72 + 0.12 * turns);
  const beamW = fx.p.beamWidth;
  const phase = fx.rand.next();

  const own = (part: string): boolean => fx.recoloured(part, true);
  const hot = (part: string): Role => (own(part) ? 'primary' : 'core');
  const shut = closeScale(flat);

  // 1. Slanted low sunbeam cutting diagonally across and beyond the wheel.
  const beamQuad = R * (1.42 + 0.28 * beamW);
  fx.shape(lowSunbeam, {
    name: 'sunbeam',
    size: beamQuad,
    color: 'accent',
    color2: 'secondary',
    color3: hot('sunbeam'),
    alpha: flat ? 1 : 0.84,
    glow: soft ? 0.58 : 0,
    p: {
      angle: sunAngle,
      width: clamp01(0.18 + 0.19 * beamW),
      rays: 5,
      pulse: calm ? 0.04 : 0.14,
      phase,
      solid: flat ? 1 : 0,
    },
    close: { size: shut },
  });

  // 2. Radial steel spokes that flash bright white across the low sun axis and blur into a silver disc at speed.
  fx.shape(spokeDisc, {
    name: 'spokes',
    size: quadR,
    color: 'primary',
    color2: 'accent',
    color3: hot('spokes'),
    alpha: 1,
    glow: soft ? 0.7 : 0,
    p: {
      radius: WHEEL_FIT * 0.91,
      hub: WHEEL_FIT * 0.17,
      spokes,
      turns,
      surge,
      sunAngle,
      blur,
      phase,
      solid: flat ? 1 : 0,
    },
    close: { size: shut },
  });

  // Warm sunlit light pulsing smoothly with the wheel's silver-disc peak (shares 'spokes' part name).
  fx.light({
    name: 'spokes',
    color: 'primary',
    intensity: (u) => (0.7 + 0.35 * (0.5 - 0.5 * Math.cos(u * TAU))) * k,
    radius: R * 2.4,
    close: { alpha: keys([0, 1], [0.85, 0]) },
  });

  // 3. Wheelchair tyre, alloy rim, parallel push-rim (handrim) with mounting tabs, and quick-release axle hub.
  fx.shape(wheelchairRim, {
    name: 'wheel',
    size: quadR,
    color: 'primary',
    color2: 'secondary',
    color3: hot('wheel'),
    alpha: 1,
    glow: soft ? 0.28 : 0,
    p: {
      radius: WHEEL_FIT,
      turns,
      surge,
      sunAngle,
      phase,
      solid: flat ? 1 : 0,
    },
    close: { size: shut },
  });

  // 4. Twin curved spoke-glint flash arcs sweeping through the sunlit sector on both sides of the hub.
  // Period 1 s divides PERIOD = 2 cleanly so it loops seamlessly.
  const arcColors: readonly Role[] = own('glintArc')
    ? ['secondary', 'primary', 'primary']
    : ['accent', hot('glintArc'), 'primary'];
  const arcSpan = 0.52 + 0.22 * clamp01(blur);
  const arcWidthBase = (0.065 + 0.045 * clamp01(blur)) * (R / 1.35) * (pixel ? 1.2 : 1);
  for (let side = 0; side < 2; side += 1) {
    const centerA = sunAngle + side * Math.PI;
    const radFrac = side === 0 ? 0.62 : 0.78;
    const arcR = R * radFrac;
    fx.ribbon({
      name: 'glintArc',
      dur: 1,
      path: (s, u) => {
        const sweep = calm ? 0 : (u - 0.5) * 0.42;
        const a = centerA + sweep + lerp(-arcSpan * 0.5, arcSpan * 0.5, s);
        return [Math.cos(a) * arcR, Math.sin(a) * arcR];
      },
      head: calm ? 1 : keys([0, 0.2], [0.35, 1], [1, 1]),
      tail: calm ? 0 : keys([0, 0], [0.55, 0], [1, 0.85]),
      width: (u) => {
        const pulse = calm ? 0.72 + 0.16 * Math.sin(u * Math.PI) : Math.sin(u * Math.PI);
        const w = arcWidthBase * pulse;
        return flat && w < 0.024 ? 0 : w;
      },
      taper: (s) => Math.sin(s * Math.PI) ** 0.7,
      color: arcColors,
      alpha: flat ? 1 : keys([0, 0.2], [0.3, 0.95], [0.75, 0.7], [1, 0]),
      glow: soft ? 0.9 : 0,
      segments: 16,
      close: { size: keys([0, 1], [0.32, 0]), alpha: keys([0, 1], [0.32, 0]) },
    });
  }

  // 5. Crisp star flares flashing along the sunlit spoke diameter as spokes cross the low sun.
  // Max life 0.5 s divides PERIOD = 2 evenly for an exact loop.
  const sunX = Math.cos(sunAngle) * R * 0.72;
  const sunY = Math.sin(sunAngle) * R * 0.72;
  const flareRate = fx.p.glintRate * fx.intensity * (pixel ? 0.75 : 1);
  const flareColors: readonly Role[] = own('flares')
    ? ['primary', 'primary', 'secondary']
    : [hot('flares'), 'accent', 'primary'];
  const flareSize: readonly [number, number] = pixel
    ? [0.1, 0.16]
    : flat
      ? [0.12, 0.19]
      : [0.14, 0.24];
  fx.sprites({
    name: 'flares',
    sprite: 'flare',
    rate: flareRate,
    life: [0.22, 0.5],
    from: { shape: 'line', from: [-sunX, -sunY], to: [sunX, sunY] },
    dir: sunAngle + Math.PI * 0.5,
    spread: calm ? 1.2 : 2.2,
    speed: calm ? [0.2, 0.55] : [0.55, 1.45],
    drag: 2.6,
    gravity: calm ? 1.2 : 2.2,
    size: flareSize,
    sizeOver: flat ? keys([0, 0.22], [0.22, 1], [0.72, 0.52], [0.721, 0]) : bump(0.24),
    rot: pixel ? 0 : [0, 1.5],
    spin: calm || pixel ? 0 : [-2.5, 2.5],
    color: flareColors,
    alphaOver: flat ? fade(0, 0) : fade(0.08, 0.36),
    glow: soft ? 0.95 : 0,
    close: { size: keys([0, 1], [0.32, 0]) },
  });

  // 6. Sunlit dust & rim glint sparks flung tangentially off the turning wheel, arcing under real gravity.
  const sparkRate = fx.p.rimSparks * fx.intensity * (pixel ? 0.78 : 1);
  if (fx.p.rimSparks >= 1) {
    const sparkColors: readonly Role[] = own('sparks')
      ? ['primary', 'primary', 'secondary']
      : [hot('sparks'), 'accent', 'secondary'];
    const sparkSize: readonly [number, number] = pixel
      ? [0.07, 0.105]
      : flat
        ? [0.08, 0.125]
        : [0.075, 0.125];
    fx.sprites({
      name: 'sparks',
      sprite: 'spark',
      rate: sparkRate,
      life: [0.25, 0.5],
      from: { shape: 'ring', r: R * 0.88 },
      dir: sunAngle - Math.PI * 0.25,
      spread: calm ? 1.1 : 1.9,
      speed: calm ? [0.55, 1.25] : [1.85, 3.7],
      drag: 2.0,
      gravity: calm ? 2.6 : 5.8,
      size: sparkSize,
      aspect: pixel ? 1 : [1.4, 2.8],
      sizeOver: flat ? keys([0, 0.24], [0.2, 1], [0.72, 0.5], [0.721, 0]) : bump(0.2),
      color: sparkColors,
      alphaOver: flat ? fade(0, 0) : fade(0.06, 0.35),
      glow: soft ? 0.9 : 0,
      close: { size: keys([0, 1], [0.3, 0]) },
    });
  }

  // Gentle tactile feel and clean looping + stop sounds.
  fx.feel({ at: 0.04, zoom: 0.012 });
  fx.sound('sparkle', { loop: true, pitch: 1.06, volume: 0.34 });
  fx.sound('whoosh', { loop: true, pitch: 0.94, volume: 0.28 });
  fx.sound('sweep', { when: 'stop', pitch: 0.86, volume: 0.44 });
}

export default defineEffect<WheelParams>({
  id: 'light.wheelchair-spoke-glint',
  title: 'Wheelchair Spoke Glint',
  category: 'light',
  kind: 'glints',
  objects: ['spokes', 'wheel'],
  use: 'Low sunlight strikes the spokes of a spinning wheelchair wheel, flashing white across the light axis and blurring into a gleaming silver disc at speed.',
  find: {
    en: ['wheelchair', 'spoke glint', 'wheel flash', 'sunlit spokes', 'silver disc', 'push rim', 'spinning wheel', 'low sun'],
    zh: ['轮椅辐条闪光', '车轮反光', '旋转辐条', '银色光盘', '斜阳反光'],
  },
  events: ['buff.speed', 'slide'],
  timing: 'loop',
  duration: PERIOD,
  release: RELEASE,
  attack: 0.18,
  extent: 2.5,
  extentMax: 4.3,
  elemental: true,
  source: 'wheelchair-spoke-glint/sunlit-spoke-flash-cycle',
  params: {
    spokeCount: {
      default: 14,
      min: 6,
      max: 24,
      about: 'Number of radial steel spokes in the wheel; rounded to a whole number.',
    },
    flashRate: {
      default: 2,
      min: 1,
      max: 4,
      about: 'Full wheel revolutions per 2 s loop, setting how briskly spokes flash across the sun; rounded to a whole number.',
    },
    sunAngle: {
      default: 0.48,
      min: -1.35,
      max: 1.35,
      about: 'Angle of the low sunbeam crossing the wheel, in radians.',
    },
    wheelRadius: {
      default: 1.35,
      min: 0.7,
      max: 2.15,
      about: 'Outer radius of the wheelchair wheel in units.',
    },
    discBlur: {
      default: 0.85,
      min: 0.15,
      max: 1.6,
      about: 'Strength of the metallic silver motion-blur disc as the wheel gathers pace.',
    },
    beamWidth: {
      default: 0.85,
      min: 0.35,
      max: 1.5,
      about: 'Width and reach of the slanted low sunbeam cutting across the spokes.',
    },
    glintRate: {
      default: 14,
      min: 4,
      max: 32,
      about: 'How many bright spoke star-flares flash per second along the sunlit diameter.',
    },
    rimSparks: {
      default: 12,
      min: 0,
      max: 32,
      about: 'Sunlit dust and glint sparks flung off the turning wheel rim per second; 0 for none.',
    },
  },
  variants: {
    goldenHour: {
      about: 'Warm amber low sunset cutting across a brisk brass-toned wheel with wide sunlit rays and flying sparks.',
      colors: ['#ffcf6b', '#b85c18', '#ff9b3d', '#fff8db'],
      params: { sunAngle: 0.28, beamWidth: 1.3, flashRate: 3, discBlur: 1.15, rimSparks: 22 },
    },
    fullSpeed: {
      about: 'High-pace silver disc blur: dense spokes spinning rapidly into a bright metallic sheet with fast rim sparks.',
      colors: ['#dce9ff', '#587299', '#88d4ff', '#ffffff'],
      params: { spokeCount: 22, flashRate: 4, discBlur: 1.55, glintRate: 24, rimSparks: 28 },
      speed: 1.35,
    },
    slowRoll: {
      about: 'An unhurried park roll: few bold spokes catching crisp individual white flashes with a quiet beam and no sparks.',
      colors: ['#b8f2e6', '#337a73', '#ffdf85', '#ffffff'],
      params: { spokeCount: 8, flashRate: 1, discBlur: 0.22, glintRate: 8, rimSparks: 0, sunAngle: 0.85 },
      speed: 0.75,
    },
    moonlitChrome: {
      about: 'Cool indigo-violet evening light glinting off a wide chrome wheel with a narrow beam and bright star flares.',
      colors: ['#c7b8ff', '#3a2c7a', '#66f0ff', '#ffffff'],
      params: { wheelRadius: 1.6, sunAngle: -0.65, beamWidth: 0.55, spokeCount: 18, glintRate: 28 },
      parts: { sunbeam: { opacity: 0.7 } },
    },
    wireGlints: {
      about: 'Crisp silver-steel wires flashing with dense bright metallic glints and sweeping reflections.',
      colors: ['#e6f0ff', '#62738c', '#c7e8ff', '#ffffff'],
      params: { spokeCount: 18, flashRate: 1, discBlur: 0.15, glintRate: 32, rimSparks: 0, sunAngle: 0.15, wheelRadius: 1.25 },
      parts: { wheel: { off: true }, sunbeam: { off: true }, glintArc: { opacity: 0.75 } },
      glow: 1.2,
    },
    copperBlurLoop: {
      about: 'Luminous copper blur spinning at high speed with bright sweeping arcs and warm trailing sparks.',
      colors: ['#ff8c42', '#b34212', '#ffd180', '#fff6e5'],
      params: { spokeCount: 24, flashRate: 4, discBlur: 1.6, glintRate: 24, rimSparks: 18, wheelRadius: 1.2 },
      parts: { wheel: { off: true }, sunbeam: { off: true }, glintArc: { size: 1.15 } },
      speed: 1.55,
      intensity: 1.25,
      glow: 1.3,
    },
    brassSpokes: {
      about: 'Sharp radiating brass light spokes with bright golden star glints and no wheel rim or sunbeam.',
      colors: ['#ffd452', '#a86e10', '#ffea8a', '#fffbe6'],
      params: { spokeCount: 10, flashRate: 2, discBlur: 0.15, glintRate: 26, rimSparks: 0, sunAngle: 0.55, wheelRadius: 1.5 },
      parts: { wheel: { off: true }, sunbeam: { off: true }, glintArc: { off: true } },
      intensity: 1.2,
      glow: 1.15,
    },
    wheelShadow: {
      about: 'A dark wheel shadow turns slowly with distinct spokes and a narrow rim.',
      colors: ['#727d90', '#727d90', '#727d90', '#727d90'],
      params: { spokeCount: 10, flashRate: 1, wheelRadius: 1.65, discBlur: 0.15, rimSparks: 0 },
      parts: {
        sunbeam: { off: true },
        glintArc: { off: true },
        flares: { off: true },
        sparks: { off: true },
        wheel: { opacity: 0.95 },
        spokes: { opacity: 0.7 },
      },
      speed: 0.55,
      glow: 0,
    },
    winchRing: {
      about: 'Dense dark-iron winch spokes spinning at full pace inside narrow continuous steel rim rings, with no sunbeam, star flares or sparks.',
      colors: ['#cdd6e0', '#3f4855', '#ffe0a8', '#ffffff'],
      params: { spokeCount: 24, flashRate: 4, discBlur: 0.2, glintRate: 4, rimSparks: 0, wheelRadius: 1.3, sunAngle: 0.2 },
      parts: { sunbeam: { off: true }, flares: { off: true }, sparks: { off: true }, glintArc: { off: true } },
      speed: 1.6,
      intensity: 1.2,
      glow: 1.35,
    },
    spokeArcTrails: {
      about: 'Distinct rotating steel spokes leaving thin luminous cyan arcs through space, with no motion-blur disc, sunbeam, rim, flares or sparks.',
      colors: ['#e6f2ff', '#25344f', '#5ad9ff', '#ffffff'],
      params: { spokeCount: 12, flashRate: 2, discBlur: 0.2, glintRate: 6, rimSparks: 0, wheelRadius: 1.45, sunAngle: 0.48 },
      parts: {
        sunbeam: { off: true },
        wheel: { off: true },
        flares: { off: true },
        sparks: { off: true },
        glintArc: { size: 4.4, stretch: [1.5, 1.15], glow: 1.6, colors: ['#4fd8ff', '#c9f8ff', '#ffffff'] },
      },
      speed: 0.75,
      intensity: 1.2,
      glow: 1.3,
    },
    openPulleyShadow: {
      about: 'Turning bands of dark open-pulley spoke shade sweep round without any rim, sunbeam, glint, spark or glow.',
      colors: ['#4b5567', '#4b5567', '#4b5567', '#4b5567'],
      params: { spokeCount: 8, flashRate: 1, wheelRadius: 1.55, discBlur: 0.95, glintRate: 4, rimSparks: 0, sunAngle: 0.48 },
      parts: {
        sunbeam: { off: true },
        wheel: { off: true },
        glintArc: { off: true },
        flares: { off: true },
        sparks: { off: true },
        spokes: { opacity: 1 },
      },
      speed: 0.6,
      glow: 0,
    },
  },
  build(fx) {
    buildWheelGlint(fx, false);
  },
  reduced(fx) {
    buildWheelGlint(fx, true);
  },
});
