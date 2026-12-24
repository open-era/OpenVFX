import { defineEffect, ease, fade, keys, lerp, pulse, ramp, TAU } from '../../core/index.ts';
import type { Fx, Role } from '../../core/index.ts';
import { iceBiteFlash, iceGroovePatch, studdedTyre } from '../../shapes/ice-ice-speedway-bike-slide.ts';

type Params =
  | 'studCount'
  | 'biteDepth'
  | 'chipSpeed'
  | 'tyreSize'
  | 'spinTurns'
  | 'wakeLength'
  | 'chipRate'
  | 'sprayRate';

// 1 second: whole number of frames at both 15 fps (toon: 15) and 12 fps (pixel: 12), so the loop never stutters.
const PERIOD = 1;
const GROW = 0.2;
const RELEASE = 0.5;

/** Clean solid shrink-shut curve over the release (0 at stop, 1 at end), snapping to 0 before hairline scraps form. */
function closeShut(e: number): number {
  if (e < 0.12) return 1 + 0.05 * ease.out(e / 0.12);
  if (e >= 0.76) return 0;
  const v = 1.05 * (1 - ease.in((e - 0.12) / 0.64));
  return v < 0.16 ? 0 : v;
}

/** Shared builder for full and reduced-motion versions so they stay in sync. */
function make(fx: Fx<Params>, calm: boolean): void {
  const studs = Math.round(fx.p.studCount);
  const bite = fx.p.biteDepth;
  const chipSpd = fx.p.chipSpeed * (calm ? 0.5 : 1);
  const tyreR = fx.p.tyreSize;
  // Whole turns per 1 s period so the wheel spin and groove scroll wrap seamlessly with zero jump.
  const spin = calm ? 1 : Math.round(fx.p.spinTurns);
  const wakeLen = fx.p.wakeLength;
  const k = Math.sqrt(fx.intensity);

  const soft = fx.look.edge > 0.2;
  const flat = fx.look.solid > 0;
  const pix = fx.look.theme.pixel > 0;
  const lightBg = fx.look.backdrop === 'light';

  // Single-colour part overrides use primary in place of core so single-part recolours keep their exact hue.
  const hot = (part: string): Role => (fx.recoloured(part, true) ? 'primary' : 'core');

  // Place the studded rear tyre slightly forward (+x) so its carved ice groove, frost wake and arcing ice chips trail cleanly behind (-x).
  const tyrePos: readonly [number, number] = [0.36, 0.16 * tyreR];
  const biteX = tyrePos[0] - 0.08 * tyreR;
  const biteY = tyrePos[1] - 0.64 * tyreR;
  const patchPos: readonly [number, number] = [tyrePos[0] - wakeLen * 0.34, biteY - 0.02];

  const introAlpha = flat ? 1 : keys([0, 0.55], [0.18, 1], [1, 1]);
  const closeAlpha = flat ? 1 : keys([0, 1], [0.55, 1], [0.76, 0], [1, 0]);
  const closeRibbonSize = keys([0, 1], [0.52, 0], [1, 0]);
  const closeRibbonAlpha = keys([0, 1], [0.42, 1], [0.54, 0], [1, 0]);
  const closeParticles = { size: keys([0, 1], [0.34, 0]) };
  const bitePulse = pulse(spin * 2);

  // ---- 1. Ground ice patch scored with scrolling parallel white stud scratches (space: 'ground').
  const patchW = Math.max(tyreR * 1.4, wakeLen * 0.88 + tyreR * 0.55);
  const patchH = tyreR * 0.64;
  const patchParams = { studs, bite, scroll: spin, bloom: soft && !lightBg ? 1 : 0 };

  fx.shape(iceGroovePatch, {
    name: 'icePatch',
    loop: false,
    dur: GROW,
    space: 'ground',
    pos: patchPos,
    size: [(u) => patchW * (0.4 + 0.6 * ease.outCubic(u)), (u) => patchH * (0.4 + 0.6 * ease.outCubic(u))],
    color: 'secondary',
    color2: 'primary',
    color3: hot('icePatch'),
    alpha: introAlpha,
    glow: lightBg ? 0.08 : 0.32,
    p: { ...patchParams, scroll: 0 },
  });
  fx.shape(iceGroovePatch, {
    name: 'icePatch',
    at: GROW,
    space: 'ground',
    pos: patchPos,
    size: [patchW, patchH],
    color: 'secondary',
    color2: 'primary',
    color3: hot('icePatch'),
    alpha: flat ? 1 : 0.94,
    glow: lightBg ? 0.08 : 0.32,
    p: patchParams,
    close: { size: closeShut, alpha: closeAlpha },
  });

  // ---- 2. Curling ice-groove frost wake ribbons peeling backward off the tyre bite patch.
  const grooveHot = hot('grooves');
  const makeWakeRibbon = (yLift: number, wScale: number, arch: number, colors: readonly Role[]) => {
    fx.ribbon({
      name: 'grooves',
      at: GROW,
      path: (s, u) => {
        const x = lerp(biteX + 0.04, biteX - wakeLen, s);
        const ripple = calm ? 0 : Math.sin(s * 8 - u * TAU * spin) * 0.065 * bite * s;
        const y = biteY + yLift + Math.sin(Math.pow(s, 0.7) * Math.PI) * arch * (0.42 + 0.58 * bite) + ripple;
        return [x, y];
      },
      head: 1,
      tail: 0,
      width: (u) => (0.11 + 0.085 * bite) * wScale * (0.85 + 0.2 * bitePulse(u)),
      taper: (s) => Math.sin(Math.pow(s, 0.65) * Math.PI) * (1 - 0.18 * s),
      color: colors,
      alpha: flat ? 1 : (u) => 0.74 + 0.2 * bitePulse(u),
      glow: lightBg ? 0.16 : 0.85,
      segments: 24,
      close: { size: closeRibbonSize, alpha: closeRibbonAlpha },
    });
  };
  makeWakeRibbon(0.08, 1.0, 0.58, [grooveHot, 'accent', 'primary']);
  makeWakeRibbon(-0.01, 0.75, 0.24, ['accent', 'secondary', 'primary']);

  // ---- 3. Spinning studded rear speedway tyre with radial rows of gleaming steel studs.
  const tyreQuad = tyreR * 1.15;
  const tyreParams = { studs, spin, bite, bloom: soft && !lightBg ? 1 : 0 };
  fx.shape(studdedTyre, {
    name: 'tyre',
    loop: false,
    dur: GROW,
    pos: tyrePos,
    size: (u) => tyreQuad * (0.45 + 0.55 * ease.outBack(u)),
    color: 'primary',
    color2: 'secondary',
    color3: 'accent',
    alpha: introAlpha,
    glow: lightBg ? 0.08 : 0.36,
    p: { ...tyreParams, spin: 0 },
  });
  fx.shape(studdedTyre, {
    name: 'tyre',
    at: GROW,
    pos: tyrePos,
    size: tyreQuad,
    color: 'primary',
    color2: 'secondary',
    color3: 'accent',
    alpha: flat ? 1 : 0.98,
    glow: lightBg ? 0.08 : 0.36,
    p: tyreParams,
    close: { size: closeShut, alpha: closeAlpha },
  });

  // ---- 4. Crisp contact-bite frost burst flaring where the steel studs chew into the ice.
  const flashSize = (0.28 + 0.14 * bite) * tyreR;
  fx.shape(iceBiteFlash, {
    name: 'biteFlash',
    at: GROW,
    pos: [biteX - 0.08, biteY + 0.06],
    size: flashSize,
    color: 'accent',
    color2: 'primary',
    color3: hot('biteFlash'),
    alpha: flat ? 1 : (u) => 0.74 + 0.24 * bitePulse(u),
    glow: lightBg ? 0.18 : 0.95,
    p: { bite, pulse: bitePulse, bloom: soft && !lightBg ? 1 : 0 },
    close: { size: closeShut, alpha: closeAlpha },
  });

  // ---- 5. Sunlit glittering ice chips popped high out of every stud bite, arcing briefly and settling back into the groove (real gravity!).
  // Longest life 0.5 s divides PERIOD = 1 s cleanly so the stream loops seamlessly!
  const chipRate = fx.p.chipRate * fx.intensity;
  const chipSizeCurve = pix
    ? keys([0, 0.65], [0.16, 1], [0.72, 0.78], [0.94, 0], [1, 0])
    : keys([0, 0.5], [0.16, 1], [0.76, 0.85], [1, 0]);
  const partAlpha = pix ? undefined : fade(0.06, 0.32);

  if (chipRate > 0) {
    fx.sprites({
      name: 'chips',
      sprite: 'shard',
      rate: chipRate,
      life: [0.28, 0.5],
      from: { shape: 'box', w: 0.26 * tyreR, h: 0.12 * tyreR, at: [biteX - 0.06, biteY + 0.08] },
      dir: Math.PI * 0.68,
      spread: 0.42,
      speed: [chipSpd * 0.68, chipSpd * 1.12],
      gravity: 6.2,
      drag: 0.9,
      size: [0.068, 0.125],
      aspect: pix ? 1 : [1.4, 2.5],
      sizeOver: chipSizeCurve,
      alphaOver: partAlpha,
      rot: 'velocity',
      color: [hot('chips'), 'accent', 'primary'],
      glow: lightBg ? 0.18 : 1,
      close: closeParticles,
    });
  }

  // ---- 6. Swirling frost powder roost & cold ice mist behind the rear tyre (real gravity, max life 0.5 s divides PERIOD = 1 s).
  const sprayRate = fx.p.sprayRate * fx.intensity;
  if (sprayRate > 0) {
    fx.sprites({
      name: 'spray',
      sprite: 'puff',
      rate: sprayRate,
      life: [0.28, 0.5],
      from: { shape: 'box', w: 0.32 * tyreR, h: 0.14 * tyreR, at: [biteX - 0.12, biteY + 0.08] },
      dir: Math.PI * 0.78,
      spread: 0.52,
      speed: [chipSpd * 0.48, chipSpd * 0.85],
      gravity: 2.8,
      drag: 2.2,
      size: [0.115 * Math.sqrt(tyreR / 0.9), 0.21 * Math.sqrt(tyreR / 0.9)],
      sizeOver: pix ? keys([0, 0.55], [0.2, 1], [0.72, 0.78], [0.92, 0], [1, 0]) : keys([0, 0.42], [0.22, 1], [0.76, 0.84], [1, 0]),
      alphaOver: flat ? undefined : fade(0.08, 0.42),
      rot: [-1, 1],
      spin: [-2.8, 2.8],
      color: ['secondary', 'primary', 'accent'],
      glow: lightBg ? 0.08 : 0.28,
      close: closeParticles,
    });
  }

  // ---- 7. Closing settle burst on stop(): a last flick of settling ice powder as the bike pulls out of the slide.
  if (sprayRate > 0) {
    fx.sprites({
      name: 'spray',
      when: 'stop',
      sprite: 'puff',
      count: Math.max(4, Math.round(fx.p.sprayRate * 0.35 * k)),
      emit: 0.06,
      life: [0.16, 0.24],
      from: { shape: 'box', w: 0.45 * tyreR, h: 0.16 * tyreR, at: [biteX - 0.18, biteY + 0.06] },
      dir: Math.PI * 0.84,
      spread: 0.6,
      speed: [1.2, 2.6],
      gravity: 3.4,
      drag: 2.8,
      size: [0.09, 0.16],
      sizeOver: keys([0, 1], [0.65, 0.8], [0.95, 0], [1, 0]),
      alphaOver: flat ? undefined : fade(0.08, 0.35),
      color: ['secondary', 'accent'],
      glow: lightBg ? 0.08 : 0.26,
    });
  }

  // ---- 8. Dynamic ice-glint light and speedway grind audio.
  fx.light({
    name: 'light',
    loop: false,
    dur: GROW,
    pos: [biteX, biteY],
    color: 'accent',
    intensity: ramp(0.25, 1.0 * k, ease.out),
    radius: Math.max(2.2, tyreR * 3.0),
  });
  fx.light({
    name: 'light',
    at: GROW,
    pos: [biteX, biteY],
    color: 'accent',
    intensity: (u) => (0.85 + 0.35 * bitePulse(u)) * k,
    radius: Math.max(2.2, tyreR * 3.0),
    close: { alpha: keys([0, 1], [0.76, 0]) },
  });

  fx.sound('whoosh', { loop: false, volume: 0.48, pitch: 1.25 });
  fx.sound('rain', { loop: true, volume: 0.34, pitch: 1.5 });
  fx.sound('sweep', { when: 'stop', volume: 0.42, pitch: 1.08 });
}

export default defineEffect({
  id: 'ice.ice-speedway-bike-slide',
  title: 'Ice Speedway Bike Slide',
  category: 'ice',
  kind: 'trace',
  objects: ['icePatch', 'tyre'],
  use: 'A studded rear speedway tyre grinds continuously across a frozen ice patch, carving bright scratch grooves and throwing an arcing roost of glittering ice chips and frost mist until stopped.',
  find: {
    en: ['ice speedway', 'studded tyre', 'ice slide', 'bike drift', 'ice chips', 'frost roost', 'ice groove', 'tire spray'],
    zh: ['冰上摩托', '钉胎漂移', '冰屑飞溅', '冰面划痕', '雪雾拖尾', '冰道侧滑'],
  },
  events: ['slide', 'buff.speed'],
  timing: 'loop',
  duration: PERIOD,
  release: RELEASE,
  attack: GROW,
  extent: 2.15,
  center: [-0.25, 0.1],
  // At tyreSize 1.15, wakeLength 2.4, chipSpeed 6.8:
  // tyre right reaches ~+1.75, wake/arcing ice chips reach ~-3.1 (~2.85 left of center x=-0.25) and +2.1 high.
  extentMax: 3.4,
  elemental: true,
  source: 'ice-speedway-bike-slide/studded-tyre-bite-ring',
  params: {
    studCount: {
      default: 14,
      min: 8,
      max: 22,
      about: 'Number of steel traction studs bristling around the spinning tyre tread; rounded to a whole number.',
    },
    biteDepth: {
      default: 0.85,
      min: 0.2,
      max: 1.5,
      about: 'Depth and brightness of the white scratch grooves, stud protrusion and contact bite on the ice patch.',
    },
    chipSpeed: {
      default: 4.4,
      min: 1.8,
      max: 6.8,
      about: 'Launch speed in units per second of the ice chips arcing backward from every stud bite.',
    },
    tyreSize: {
      default: 0.9,
      min: 0.52,
      max: 1.15,
      about: 'Radius in units of the spinning studded rear tyre and its contact ice patch.',
    },
    spinTurns: {
      default: 2,
      min: 1,
      max: 4,
      about: 'Whole rotations the studded tyre completes per 1 s loop; rounded to a whole number so the loop has no jump.',
    },
    wakeLength: {
      default: 1.55,
      min: 0.75,
      max: 2.4,
      about: 'Length in units of the curling frost-roost wake ribbons and grooved ice patch trailing behind the wheel.',
    },
    chipRate: {
      default: 32,
      min: 0,
      max: 60,
      about: 'Glittering ice chips popped off the biting studs per second; 0 for none.',
    },
    sprayRate: {
      default: 16,
      min: 0,
      max: 38,
      about: 'Fine frost powder puffs kicked into the roost behind the wheel per second; 0 for none.',
    },
  },
  variants: {
    ovalDrift: {
      about: 'A high-speed glacial oval drift: twenty aggressive cyan-and-steel studs spinning fast with a long arcing roost of ice chips.',
      colors: ['#0284c7', '#1e3a5f', '#38bdf8'],
      params: { studCount: 20, spinTurns: 4, chipSpeed: 6.2, chipRate: 52, wakeLength: 2.15 },
    },
    lowSunGold: {
      about: 'A late-afternoon stadium slide: warm amber sunlight glinting off flying ice shards over deep slate grooved ice.',
      colors: ['#d97706', '#334155', '#fbbf24'],
      params: { biteDepth: 1.35, chipSpeed: 5.2, chipRate: 44, sprayRate: 22 },
    },
    frozenGroove: {
      about: 'A heavy slow-grind crawl: oversized indigo tyre carving deep icy ruts with dense frost mist and no flying chips.',
      colors: ['#4f46e5', '#1e1b4b', '#06b6d4'],
      speed: 0.72,
      params: { tyreSize: 1.08, spinTurns: 1, biteDepth: 1.45, chipRate: 0, sprayRate: 30 },
    },
    cinderSparks: {
      about: 'A fierce crimson-and-orange studded grind: fast wheel spin throwing sharp sparks with frost mist and wake ribbons hidden.',
      colors: ['#dc2626', '#450a0a', '#f97316'],
      speed: 1.25,
      params: { studCount: 18, spinTurns: 3, chipSpeed: 5.8, sprayRate: 0, chipRate: 48 },
      parts: { grooves: { off: true } },
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
