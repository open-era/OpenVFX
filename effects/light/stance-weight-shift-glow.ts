import { bump, defineEffect, ease, fade, keys, lerp, pulse, ramp, TAU } from '../../core/index.ts';
import type { Fx, Role } from '../../core/index.ts';
import { dampCatchSheen, heelPressureRings, packedEarthPrint } from '../../shapes/light-stance-weight-shift-glow.ts';

type Params =
  | 'ringRadius'
  | 'pressureStrength'
  | 'fadeTime'
  | 'ringWaves'
  | 'radialLines'
  | 'dampSheen'
  | 'dustRate';

// 2.0 s period = exact whole frames at both 15 fps (toon: 30) and 12 fps (pixel: 24), so the loop never stutters.
const PERIOD = 2;
const RELEASE = 0.7;
const ATTACK = 0.25;

function closeRing(fadeScale: number): (e: number) => number {
  // Higher fadeTime lingers longer into the release, always reaching 0 well before e = 1.0.
  const endE = Math.min(0.84, 0.50 + 0.22 * fadeScale);
  return (e) => {
    if (e < 0.08) return 1 + 0.03 * ease.out(e / 0.08);
    return 1.03 * Math.max(0, 1 - ease.in(Math.min(1, (e - 0.08) / Math.max(0.25, endE - 0.08))));
  };
}

function buildStanceGlow(fx: Fx<Params>, calm: boolean): void {
  const flat = fx.look.solid > 0;
  const pixel = fx.look.theme.pixel > 0;
  const k = Math.sqrt(fx.intensity);
  const R = fx.p.ringRadius * k;
  const pres = fx.p.pressureStrength;
  const fadeT = fx.p.fadeTime;
  const waves = Math.max(1, Math.round(fx.p.ringWaves));
  const radials = Math.max(4, Math.round(fx.p.radialLines));
  const damp = fx.p.dampSheen;
  const phase = fx.rand.next();

  const quadR = 1.38 * R;
  const ringShut = closeRing(fadeT);
  const closeEarth = flat
    ? { size: (e: number) => (ringShut(e) < 0.22 ? 0 : ringShut(e)) }
    : { size: ringShut, alpha: keys([0, 1], [0.68, 0.24], [0.84, 0]) };
  const closePress = flat
    ? { size: (e: number) => (ringShut(e) < 0.22 ? 0 : ringShut(e)), p: { width: keys([0, 1], [0.58, 0]) } }
    : { size: ringShut, alpha: keys([0, 1], [0.55, 0.18], [0.76, 0]), p: { width: keys([0, 1], [0.62, 0.2]) } };
  const closeParticles = { size: keys([0, 1], [0.35, 0]) };

  // 1) Compacted earth ground bed & bare-heel pressure depression (space: 'ground').
  fx.shape(packedEarthPrint, {
    name: 'earthPrint',
    space: 'ground',
    size: quadR,
    color: 'secondary',
    color2: 'primary',
    color3: 'accent',
    alpha: flat ? 1 : 0.92,
    glow: flat ? 0 : 0.18,
    p: {
      pressure: pres,
      damp,
      waves,
      phase,
      solid: flat ? 1 : 0,
    },
    close: closeEarth,
  });

  // Ground-contact light for lit 3D hosts, sharing the earthPrint part name.
  fx.light({
    name: 'earthPrint',
    color: 'primary',
    intensity: (u) => (0.45 + 0.42 * pulse(waves)(u)) * Math.min(1.5, 0.55 + 0.45 * pres),
    radius: 2.6 * R,
    pos: [0, 0.12 * R],
    close: { alpha: keys([0, 1], [0.76, 0]) },
  });

  // 2) Spreading pale rings of pressed earth & radial load-bearing lines (space: 'ground').
  fx.shape(heelPressureRings, {
    name: 'pressureRings',
    space: 'ground',
    size: quadR,
    color: 'primary',
    color2: 'core',
    color3: 'accent',
    alpha: 1,
    glow: flat ? 0 : Math.min(1, 0.62 + 0.28 * pres),
    p: {
      pressure: calm ? pres * 0.72 : pres,
      linger: fadeT,
      waves,
      radials,
      damp,
      phase,
      width: 1,
      solid: flat ? 1 : 0,
    },
    close: closePress,
  });

  // Brief dampness catch-light gliding across the heel imprint when the foot lifts on stop().
  fx.shape(dampCatchSheen, {
    name: 'earthPrint',
    when: 'stop',
    space: 'ground',
    at: 0.04,
    dur: Math.min(RELEASE - 0.08, 0.42 + 0.12 * fadeT),
    size: quadR * 0.85,
    color: 'core',
    color2: 'accent',
    alpha: flat ? fade(0, 0) : keys([0, 0], [0.22, 0.85], [0.75, 0.55], [1, 0]),
    glow: flat ? 0 : 0.75,
    p: {
      sweep: ramp(-0.55, 0.55, ease.inOut),
      damp,
      width: flat ? keys([0, 0.3], [0.22, 1], [0.72, 0.85], [0.85, 0]) : keys([0, 0.5], [0.25, 1], [1, 0.6]),
      solid: flat ? 1 : 0,
    },
  });

  // 3) Symmetric ground-hugging weight-shift balance arcs sweeping smoothly around the heel (space: 'ground').
  const arcW = (flat ? 0.072 : 0.064) * R * (0.6 + 0.4 * pres);
  const arcSides: readonly number[] = [0, Math.PI];
  for (const baseAng of arcSides) {
    fx.ribbon({
      name: 'weightArcs',
      space: 'ground',
      path: (s, u) => {
        const rad = (0.48 + 0.24 * Math.sin(u * TAU * waves + s * Math.PI)) * R;
        const a = baseAng + lerp(-0.85, 0.85, s) + (calm ? 0 : u * 0.35);
        return [Math.cos(a) * rad, Math.sin(a) * rad];
      },
      head: keys([0, 0], [0.68, 1], [1, 1]),
      tail: keys([0, 0], [0.24, 0], [0.90, 1], [1, 1]),
      width: (u) => arcW * bump(0.45)(u) * (calm ? 0.55 : 1.0),
      taper: (s) => Math.sin(s * Math.PI),
      color: ['core', 'accent', 'primary'],
      alpha: flat ? 1 : (u) => bump(0.45)(u) * 0.85,
      glow: flat ? 0 : 0.78,
      segments: 16,
      close: { size: keys([0, 1], [0.42, 0]), alpha: keys([0, 1], [0.42, 0]) },
    });
  }

  // 4) Delicate damp catch-light glints rising gently off the pressed earth (real negative gravity; max life 0.5 s divides PERIOD 2 s).
  const glintRate = Math.max(4, (6 + 5 * damp) * fx.intensity * (calm ? 0.5 : 1) * (pixel ? 0.7 : 1));
  const glintColors: readonly Role[] = ['core', 'accent', 'primary'];
  fx.sprites({
    name: 'dampGlints',
    sprite: 'flare',
    rate: glintRate,
    life: [0.28, 0.5],
    from: { shape: 'ring', r: 0.52 * R },
    dir: Math.PI / 2,
    spread: 1.4,
    speed: calm ? [0.14, 0.36] : [0.26, 0.65],
    drag: 1.8,
    gravity: -1.15,
    size: pixel ? [0.075 * R, 0.13 * R] : [0.085 * R, 0.155 * R],
    sizeOver: flat ? keys([0, 0.25], [0.3, 1], [0.68, 0.5], [0.69, 0]) : bump(0.28),
    rot: pixel ? 0 : [0, 1.57],
    spin: pixel ? 0 : [-2.0, 2.0],
    alphaOver: flat ? fade(0, 0) : fade(0.12, 0.36),
    color: glintColors,
    glow: flat ? 0 : 0.88,
    close: closeParticles,
  });

  // 5) Fine compacted-earth dust grains kicking outward from the heel & settling under real downward gravity (max life 1.0 s divides PERIOD 2 s).
  if (fx.p.dustRate >= 1) {
    const dRate = fx.p.dustRate * fx.intensity * (calm ? 0.5 : 1) * (pixel ? 0.72 : 1);
    fx.sprites({
      name: 'earthDust',
      sprite: 'mote',
      rate: dRate,
      life: [0.5, 1.0],
      from: { shape: 'ring', r: 0.42 * R },
      dir: Math.PI / 2,
      spread: 2.4,
      speed: calm ? [0.45, 0.9] : [0.85, 1.75],
      drag: 1.5,
      gravity: 3.1,
      size: [0.055 * R, 0.10 * R],
      sizeOver: flat
        ? keys([0, 0.4], [0.22, 1], [0.72, 0.55], [0.73, 0])
        : keys([0, 0.3], [0.22, 1], [0.76, 0.72], [1, 0]),
      alphaOver: flat ? fade(0, 0) : fade(0.14, 0.36),
      color: ['primary', 'accent', 'secondary'],
      glow: flat ? 0 : 0.65,
      close: closeParticles,
    });
  }

  // Quiet dojo earth-stance audio & subtle grounded tap feel.
  fx.sound('hit', { loop: false, pitch: 0.65, volume: 0.32 });
  fx.sound('charge', { loop: true, pitch: 0.72, volume: 0.18 });
  fx.sound('sparkle', { when: 'stop', pitch: 1.24, volume: 0.32 });
  fx.feel({ at: 0.04, shake: 0.03, zoom: 0.015 });
}

export default defineEffect({
  id: 'light.stance-weight-shift-glow',
  title: 'Stance Weight Shift Glow',
  category: 'light',
  kind: 'rings',
  objects: [],
  use: 'A pale ring of pressed earth spreads outward from a bare heel as stance weight settles onto packed ground, fading on lift to leave a brief damp catch-light.',
  find: {
    en: [
      'stance weight shift glow',
      'heel pressure ring',
      'packed earth',
      'martial arts stance',
      'footwork pressure',
      'grounded weight',
      'damp footprint',
      'dojo ground ring',
    ],
    zh: ['步法重心光环', '脚跟压地纹', '夯土压环', '武道站桩', '落步光纹', '地面重心'],
  },
  events: ['buff.defense', 'charge.gather'],
  timing: 'sustained',
  duration: PERIOD,
  release: RELEASE,
  attack: ATTACK,
  extent: 1.72,
  extentMax: 2.75,
  elemental: true,
  source: 'stance-weight-shift-glow/heel-pressure-ring-on-packed-earth',
  params: {
    ringRadius: {
      default: 1.0,
      min: 0.65,
      max: 1.5,
      about: 'Radius of the packed-earth pressure ring spreading outward from the heel, in units.',
    },
    pressureStrength: {
      default: 1.0,
      min: 0.35,
      max: 1.9,
      about: 'Strength and crispness of the heel pressure lines, radial load ticks and ground glow.',
    },
    fadeTime: {
      default: 1.0,
      min: 0.45,
      max: 1.8,
      about: 'How gradually the spreading pressure lines fade as they travel outward and as the foot lifts; higher lingers longer.',
    },
    ringWaves: {
      default: 1,
      min: 1,
      max: 3,
      about: 'Number of spreading pressure-ring pulses per 2 s loop; rounded to a whole number.',
    },
    radialLines: {
      default: 10,
      min: 4,
      max: 18,
      about: 'Number of fine radial earth-load lines radiating around the settled heel; rounded to a whole number.',
    },
    dampSheen: {
      default: 1.0,
      min: 0.25,
      max: 1.9,
      about: 'Brightness of the damp earth moisture sheen and light-catching glints around the heel imprint.',
    },
    dustRate: {
      default: 14,
      min: 0,
      max: 32,
      about: 'Rate of fine packed-earth dust grains kicking outward around the heel per second; 0 for none.',
    },
  },
  variants: {
    courtyardClay: {
      about: 'Warm sun-baked dojo clay with pale ochre pressure rings, bold radial load lines and kicking earth dust.',
      colors: ['#f0d4a4', '#5c412c', '#9ee0e8'],
      params: { pressureStrength: 1.55, radialLines: 14, dustRate: 26, ringRadius: 1.2 },
    },
    pressedClay: {
      about: 'Warm light catches the rings and fine radial grooves of a stamp pressed into damp terracotta.',
      colors: ['#b84c2a', '#60211a', '#ffb578', '#ffe4ae'],
      params: { pressureStrength: 1.75, radialLines: 16, dampSheen: 1.6, fadeTime: 1.65, dustRate: 0 },
      parts: { weightArcs: { off: true }, dampGlints: { size: 0.55 }, pressureRings: { size: 0.85 } },
      speed: 0.55,
      glow: 0.28,
    },
    morningDew: {
      about: 'Cool damp dawn earth with shimmering cyan-white moisture sheen, slow lingering rings and scarce dust.',
      colors: ['#a8ebff', '#273a47', '#e0fff9'],
      params: { dampSheen: 1.8, fadeTime: 1.65, dustRate: 4, pressureStrength: 1.15 },
      speed: 0.85,
    },
    ironStance: {
      about: 'Heavy rooted stance with wide double-wave pressure rings, eighteen sharp radial stress lines and heavy dust.',
      params: { ringRadius: 1.42, pressureStrength: 1.85, ringWaves: 2, radialLines: 18, dustRate: 30 },
      scale: 1.12,
      volume: 1.2,
    },
    featherStep: {
      about: 'A light, subtle heel print with quick-fading rings and no earth dust or weight arcs, for quiet stances.',
      params: { ringRadius: 0.72, pressureStrength: 0.55, fadeTime: 0.55, dustRate: 0 },
      parts: { weightArcs: { off: true } },
      speed: 1.2,
      volume: 0.65,
    },
    bareSoil: {
      about: 'A round patch of dark bare soil where a plant was picked, with a pale loose-earth rim and a few scattering soil crumbs.',
      colors: { primary: '#c9a06a', secondary: '#4a2f1c', accent: '#a67c4e', core: '#ffe4ba' },
      params: { ringRadius: 1.35, pressureStrength: 1.15, fadeTime: 0.85, radialLines: 9, dampSheen: 0.35, dustRate: 22 },
      parts: {
        earthPrint: { size: 1.08 },
        pressureRings: { size: 0.84 },
        weightArcs: { off: true },
        dampGlints: { off: true },
      },
      speed: 0.8,
      glow: 0.22,
    },
  },
  build(fx) {
    buildStanceGlow(fx, false);
  },
  reduced(fx) {
    buildStanceGlow(fx, true);
  },
});
