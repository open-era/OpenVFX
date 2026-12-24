import { defineEffect, ease, fade, keys, ramp, TAU } from '../../core/index.ts';
import type { Fx, Role } from '../../core/index.ts';
import { burst, glow, ring } from '../../shapes/basic.ts';
import { solidRing } from '../../shapes/solid.ts';
import { prismFan, unicornHorn } from '../../shapes/summon-unicorn-horn-prism-light.ts';

type Params =
  | 'ridgeCount'
  | 'ignitionSpeed'
  | 'glowWarmth'
  | 'hornLength'
  | 'fanSpread'
  | 'beamCount'
  | 'sparks'
  | 'motes';

const UP = Math.PI / 2;
const DURATION = 1.5;
// Margin so soft ring glow never clips against its quad edge.
const ROOM = 1.18;

/**
 * Shared builder for normal and reduced-motion plays.
 * In `calm` (reduced-motion) mode: the spiral glow climbs smoothly without rapid orbital swirl,
 * the tip star holds steady without spinning, and sounds remain intact.
 */
function make(fx: Fx<Params>, calm: boolean): void {
  const ridges = Math.round(fx.p.ridgeCount);
  const speed = fx.p.ignitionSpeed;
  const warmth = fx.p.glowWarmth;
  const H = fx.p.hornLength;
  const spread = fx.p.fanSpread;
  const beams = Math.round(fx.p.beamCount);
  const k = Math.sqrt(fx.intensity);

  const soft = fx.look.edge > 0.2;
  const flat = fx.look.solid > 0;
  const pix = fx.look.theme.pixel > 0;
  const chunk = fx.look.chunk;

  const hot: Role = 'core';
  const seedAngle = fx.rand.angle();

  // Synchronized climb and tip climax timing across the full ignitionSpeed [0.55, 1.75] range.
  const climbDur = 0.54 / speed;
  const tipAt = Math.min(0.72, climbDur * 0.76);
  const commonEnd = 1.38;
  const tipDur = Math.max(0.56, commonEnd - tipAt);

  // Horn quad geometry: sculpted spiral horn rises from y = 0 (base) to y = H (tip).
  const hornHalfH = H * 0.595;
  const hornHalfW = Math.max(0.54, H * 0.36);

  // ---- 1. Spiral Unicorn Horn (`horn`): pale light crawls up the carved spiral ridges from base to tip.
  fx.shape(unicornHorn, {
    name: 'horn',
    at: 0,
    dur: commonEnd,
    pos: [0, H * 0.5],
    size: [hornHalfW, hornHalfH],
    color: 'primary',
    color2: 'secondary',
    color3: 'accent',
    glow: soft ? 0.55 + 0.25 * warmth : 0,
    alpha: flat ? 1 : keys([0, 0], [0.08, 0.96], [0.72, 0.92], [1, 0]),
    p: {
      ridges,
      progress: (u) => {
        const tSec = u * commonEnd;
        const p = Math.min(1, tSec / Math.max(climbDur, 0.18));
        return ease.inOut(p) * 1.12;
      },
      warmth,
      width: flat ? Math.max(0.44, pix ? 0.34 / Math.max(hornHalfW, 0.5) : 0.42) : 0.4,
      scale: (u) => {
        const open = u < 0.1 ? 0.55 + 0.45 * ease.outCubic(u / 0.1) : 1;
        const close = u > 0.74 ? 1 - ease.in((u - 0.74) / 0.26) : 1;
        return open * (flat ? close : 0.84 + 0.16 * close);
      },
    },
  });

  // ---- 2. Luminous Spiral Groove Trails (`spiralTrail`): two helical ribbons crawling up the horn ridges and lingering briefly.
  const trailDur = Math.min(commonEnd - 0.04, Math.max(0.95, climbDur + 0.55));
  const trailBaseW = (0.075 + 0.035 * warmth) * (flat ? Math.sqrt(chunk) : 1);
  for (let strand = 0; strand < 2; strand += 1) {
    const phaseOff = strand * Math.PI + (calm ? 0 : seedAngle * 0.25);
    const colors: readonly Role[] = strand === 0 ? ['secondary', 'primary', hot] : ['accent', 'primary', hot];

    fx.ribbon({
      name: 'spiralTrail',
      at: strand * 0.04,
      dur: trailDur,
      segments: 32,
      path: (s, u) => {
        const coneR = hornHalfW * 0.44 * (1 - 0.86 * Math.pow(s, 0.86));
        const turns = ridges * 0.55;
        const theta = phaseOff + s * turns * TAU + (calm ? 0 : u * 0.55);
        const x = Math.cos(theta) * coneR * (1 + 0.14 * Math.sin(s * Math.PI));
        const y = s * H;
        return [x, y];
      },
      head: (u) => {
        const tSec = u * trailDur;
        return ease.outCubic(Math.min(1, tSec / Math.max(climbDur * 0.94, 0.16)));
      },
      tail: keys([0, 0], [0.34, 0.04], [0.84, 0.86], [1, 0.98]),
      width: (u) => trailBaseW * keys([0, 0], [0.14, 1], [0.68, 0.85], [1, 0])(u),
      taper: (s) => Math.sin(Math.min(1, Math.max(0, s)) * Math.PI),
      color: colors,
      alpha: flat ? 1 : keys([0, 0], [0.12, 0.94], [0.7, 0.84], [1, 0]),
      glow: soft ? 0.92 : 0,
    });
  }

  // ---- 3. Spectral Prism Fan (`prismFan`): erupts from the ignited horn tip into tapered prismatic light rays.
  const fanSize = Math.max(1.05, H * 0.66);
  fx.shape(prismFan, {
    name: 'prismFan',
    at: tipAt,
    dur: tipDur,
    pos: [0, H + fanSize * 0.4],
    size: [fanSize * 1.15, fanSize],
    color: 'primary',
    color2: 'accent',
    color3: hot,
    glow: soft ? 0.88 : 0,
    alpha: flat ? 1 : keys([0, 0], [0.12, 0.96], [0.62, 0.84], [1, 0]),
    p: {
      beams,
      spread,
      reach: (u) => {
        const out = u < 0.32 ? 0.18 + 0.82 * ease.outCubic(u / 0.32) : 1;
        const back = u > 0.72 ? 1 - ease.in((u - 0.72) / 0.28) : 1;
        return 0.92 * out * (flat ? back : 0.76 + 0.24 * back);
      },
      width: (u) => {
        const peak = (flat ? 0.76 : 0.66) + 0.18 * warmth;
        if (u < 0.14) return peak * ease.out(u / 0.14);
        if (u > 0.66) return peak * (1 - ease.in((u - 0.66) / 0.34));
        return peak * (1 - 0.14 * ((u - 0.14) / 0.52));
      },
      warmth,
    },
  });

  // ---- 4. Crystalline Tip Star & Halo Ring (`tipStar`): marks ignition climax at the horn apex.
  const tipStarSize = Math.max(0.5, H * 0.32) * k;
  fx.shape(burst, {
    name: 'tipStar',
    at: tipAt,
    dur: Math.min(0.68, tipDur * 0.86),
    pos: [0, H],
    size: (u) => {
      const open = u < 0.22 ? 0.2 + 0.8 * ease.outBack(u / 0.22) : 1;
      const close = u > 0.56 ? 1 - ease.in((u - 0.56) / 0.44) : 1;
      return tipStarSize * open * close;
    },
    rot: calm ? 0 : (u) => seedAngle * 0.25 + u * 0.45,
    color: 'accent',
    color2: hot,
    glow: soft ? 0.95 : 0,
    alpha: flat ? 1 : keys([0, 0], [0.15, 0.96], [0.6, 0.8], [1, 0]),
    p: {
      radius: 0.88,
      spikes: 6,
      sharp: 2.2,
      inner: 0.24,
      jitter: 0.18,
    },
  });

  const haloSize = Math.max(0.75, H * 0.44) * k;
  if (flat) {
    fx.shape(solidRing, {
      name: 'tipStar',
      at: tipAt + 0.02,
      dur: Math.min(0.58, tipDur * 0.8),
      pos: [0, H],
      size: haloSize,
      color: 'primary',
      color2: hot,
      color3: 'secondary',
      glow: 0,
      p: {
        radius: ramp(0.22, 0.88, ease.outCubic),
        width: (u) => {
          const minPixW = pix ? 0.19 / Math.max(haloSize, 0.55) : 0;
          const peak = Math.max(0.13 * Math.sqrt(chunk), minPixW);
          return peak * (1 - ease.in(u));
        },
      },
    });
  } else {
    fx.shape(ring, {
      name: 'tipStar',
      at: tipAt + 0.02,
      dur: Math.min(0.64, tipDur * 0.84),
      pos: [0, H],
      size: haloSize * ROOM,
      color: 'primary',
      color2: hot,
      color3: 'secondary',
      glow: 0.88,
      alpha: keys([0, 0], [0.16, 0.9], [0.64, 0.55], [1, 0]),
      p: {
        radius: ramp(0.22 / ROOM, 0.88 / ROOM, ease.outCubic),
        width: ramp(0.12 / ROOM, 0.025 / ROOM, ease.out),
        bloom: 0.75,
      },
    });
  }

  if (soft) {
    fx.shape(glow, {
      name: 'tipStar',
      at: tipAt,
      dur: tipDur * 0.92,
      pos: [0, H],
      size: Math.max(0.82, H * 0.54),
      color: 'accent',
      color2: hot,
      glow: 0.95,
      alpha: keys([0, 0], [0.2, 0.46 + 0.18 * warmth], [0.66, 0.24], [1, 0]),
      p: { power: 1.8 },
    });
  }

  fx.light({
    name: 'tipStar',
    at: tipAt,
    dur: tipDur,
    pos: [0, H],
    color: 'primary',
    intensity: keys([0, 0], [0.18, 1.35], [0.65, 0.7], [1, 0]),
    radius: H * 2.2 + 1,
  });

  // ---- 5. Prismatic Ridge Sparks (`prismSparks`): crisp sparks snapping off the lit horn grooves & tip with real buoyant lift.
  const sparkCount = Math.round(fx.p.sparks * k);
  if (sparkCount >= 1) {
    const sparkEmit = Math.min(0.52, climbDur * 0.85);
    const sparkMaxLife = Math.min(0.68, Math.max(0.42, commonEnd - 0.08 - sparkEmit));
    fx.sprites({
      name: 'prismSparks',
      at: 0.08,
      sprite: 'spark',
      count: sparkCount,
      emit: sparkEmit,
      life: [sparkMaxLife * 0.62, sparkMaxLife],
      from: { shape: 'line', from: [0, H * 0.18], to: [0, H] },
      dir: UP,
      spread: Math.min(2.6, spread * 1.15),
      speed: [0.65, 1.55],
      // Real buoyant upward lift so the game's gravity & wind reach the sparks cleanly.
      gravity: -2.4,
      drag: 2.3,
      size: [0.065, 0.105],
      aspect: [2.2, 3.6],
      sizeOver: keys([0, 0.4], [0.18, 1], [0.75, 0.8], [1, 0]),
      color: [hot, 'accent', 'primary'],
      alphaOver: pix ? undefined : fade(0.08, 0.3),
      glow: 0.95,
    });
  }

  // ---- 6. Prism Dust Motes (`motes`): shimmering spectral motes drifting up off the spiral grooves into the prism fan.
  const moteCount = Math.round(fx.p.motes * fx.intensity);
  if (moteCount >= 1) {
    const moteEmit = Math.min(0.54, climbDur * 0.88);
    const moteMaxLife = Math.min(0.7, Math.max(0.44, commonEnd - 0.06 - moteEmit));
    fx.sprites({
      name: 'motes',
      at: 0.06,
      sprite: 'mote',
      count: moteCount,
      emit: moteEmit,
      life: [moteMaxLife * 0.65, moteMaxLife],
      from: { shape: 'line', from: [0, H * 0.12], to: [0, H * 0.95] },
      dir: UP,
      spread: Math.min(2.4, spread * 1.05),
      speed: [0.4, 1.05],
      gravity: -2.7,
      drag: 1.95,
      orbit: calm ? 0 : [-1.2, 1.2],
      wobble: calm ? undefined : { amp: 0.1, freq: 1.9 },
      size: [0.065, 0.115],
      sizeOver: keys([0, 0.35], [0.18, 1], [0.72, 0.82], [1, 0]),
      color: ['secondary', 'accent', hot],
      alphaOver: pix ? undefined : fade(0.1, 0.3),
      glow: 0.92,
    });
  }

  // Tactile bloom and crystalline summon audio
  fx.feel({ at: tipAt, zoom: 0.035, shake: 0.04 });
  fx.sound('rise', { at: 0.04, volume: 0.62 });
  fx.sound('sparkle', { at: tipAt, volume: 0.78 });
}

export default defineEffect({
  id: 'summon.unicorn-horn-prism-light',
  title: 'Unicorn Horn Prism Light',
  category: 'summon',
  kind: 'lightcast',
  objects: ['horn'],
  use: 'A spiral unicorn horn ignites ridge by ridge and splits into a radiant prism fan; play at the horn base on summon or blessing.',
  find: {
    en: [
      'unicorn horn',
      'prism light',
      'spiral horn glow',
      'rainbow prism fan',
      'mythic summon',
      'horn ignition',
      'holy prism',
      'crystal spire',
    ],
    zh: ['独角兽之角', '棱镜光芒', '螺旋角充能', '彩虹光扇', '神圣召唤', '独角圣光'],
  },
  events: ['spawn', 'spell.cast', 'charge.release'],
  timing: 'once',
  duration: DURATION,
  attack: 0.25,
  extent: 2.35,
  center: [0, 1.6],
  // At hornLength 2.8, fanSpread 2.4, sparks 34, motes 38: horn tip + prism fan + buoyant sparks stay inside 4.8 units.
  extentMax: 4.8,
  elemental: true,
  params: {
    ridgeCount: {
      default: 5,
      min: 3,
      max: 9,
      about: 'Number of helical spiral ridges carved up the unicorn horn; rounded to a whole number.',
    },
    ignitionSpeed: {
      default: 1.0,
      min: 0.55,
      max: 1.75,
      about: 'How briskly the pale light crawls from the horn base to ignite the tip.',
    },
    glowWarmth: {
      default: 0.65,
      min: 0.15,
      max: 1.0,
      about: 'Warmth and richness of the inner spiral ridge glow and spectral ray sheen.',
    },
    hornLength: {
      default: 2.1,
      min: 1.15,
      max: 2.8,
      about: 'Length of the spiral unicorn horn from base to tip, in units.',
    },
    fanSpread: {
      default: 1.45,
      min: 0.55,
      max: 2.4,
      about: 'Angular width of the prismatic light fan splitting from the horn tip, in radians.',
    },
    beamCount: {
      default: 5,
      min: 3,
      max: 9,
      about: 'Number of distinct prism rays fanning out from the ignited horn tip; rounded to a whole number.',
    },
    sparks: {
      default: 14,
      min: 0,
      max: 34,
      about: 'Prismatic sparks snapping off the lit spiral ridges and horn tip; 0 for none.',
    },
    motes: {
      default: 16,
      min: 0,
      max: 38,
      about: 'Shimmering prism dust motes rising off the glowing horn grooves; 0 for none.',
    },
  },
  variants: {
    dawnPrism: {
      about: 'A warm rose-gold sunrise ignition with seven wide prism rays, high warmth and abundant shimmering motes.',
      colors: ['#ff88c2', '#ffbe55', '#fff4c8'],
      params: { glowWarmth: 1.0, beamCount: 7, fanSpread: 2.1, motes: 32, ridgeCount: 6 },
    },
    frostSpire: {
      about: 'A brisk pale-cyan glacial horn with tight spiral ridges, a focused narrow beam and crisp sparks without motes.',
      colors: ['#63e6ff', '#2759b5', '#e8ffff'],
      params: { ridgeCount: 8, ignitionSpeed: 1.6, glowWarmth: 0.2, fanSpread: 0.7, beamCount: 3, motes: 0, sparks: 24 },
    },
    royalCrown: {
      about: 'A towering regal violet-and-gold unicorn horn casting a broad nine-ray prism halo at unhurried ceremonial pace.',
      colors: ['#b56bff', '#ffd54f', '#ff70c8'],
      speed: 0.8,
      params: { hornLength: 2.6, beamCount: 9, fanSpread: 2.25, ridgeCount: 7, sparks: 22 },
    },
    glint: {
      about: 'A quick, compact horn-tip flare suited to small sprites or rapid casts, with three bold ridges and light sparks.',
      speed: 1.35,
      params: { hornLength: 1.3, ridgeCount: 3, ignitionSpeed: 1.5, beamCount: 3, fanSpread: 0.9, sparks: 8, motes: 8 },
    },
  },
  source: 'unicorn-horn-prism-light/horn-spiral-ridge-ignition',
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
