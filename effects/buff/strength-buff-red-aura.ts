import { defineEffect, ease, fade, keys, ramp, TAU } from '../../core/index.ts';
import type { Fx, Role } from '../../core/index.ts';
import { glow, ring } from '../../shapes/basic.ts';
import { solidRing } from '../../shapes/solid.ts';
import { hearthBreath, powerChevron, strengthRing } from '../../shapes/buff-strength-buff-red-aura.ts';

type Params =
  | 'breathDepth'
  | 'edgeSoftness'
  | 'pulseBeats'
  | 'radius'
  | 'auraHeight'
  | 'ringWidth'
  | 'chevronSize'
  | 'embers';

const UP = Math.PI / 2;
/** Two seconds: exact whole frames in 15 fps (toon: 30) and 12 fps (pixel: 24), so loops never stutter. */
const PERIOD = 2;
/** Clean closing release time after stop(). */
const RELEASE = 0.55;
/** Opening grow-in duration; looping layers start here at exact matching state. */
const OPEN = 0.28;
/** Margin so soft ring glow never clips against its quad edge. */
const ROOM = 1.18;

/**
 * Clean shrink-to-zero curve for standing layers over the release (0 at stop, 1 at end).
 * Swells briefly with a final exhale surge, then closes smoothly to 0 well before the release finishes.
 */
function closeShut(e: number): number {
  if (e < 0.14) return 1 + 0.07 * ease.out(e / 0.14);
  return 1.07 * (1 - ease.in(Math.min(1, (e - 0.14) / 0.68)));
}

/**
 * Shared builder for both normal and reduced-motion plays.
 * In `calm` (reduced-motion) mode: breathing excursion is gentle, orbital swirl and ring spin hold still,
 * and sounds remain intact.
 */
function make(fx: Fx<Params>, calm: boolean): void {
  const R = fx.p.radius;
  const H = fx.p.auraHeight;
  const depth = calm ? fx.p.breathDepth * 0.35 : fx.p.breathDepth;
  const softness = fx.p.edgeSoftness;
  const beats = Math.round(fx.p.pulseBeats);
  const ringW = fx.p.ringWidth;
  const chevScale = fx.p.chevronSize;
  const k = Math.sqrt(fx.intensity);

  const soft = fx.look.edge > 0.2;
  const flat = fx.look.solid > 0;
  const pix = fx.look.theme.pixel > 0;
  const chunk = fx.look.chunk;

  // Semantic cinnabar red ('bad') by default in every theme. When recoloured by the game (whole play or part),
  // secondary and accent take real visual shares via `own()` and `c2mix` so 1-colour and 3-colour lists show everywhere.
  const hot: Role = fx.look.backdrop === 'light' ? 'bad' : 'core';
  const own = (part: string, role: Role): Role => (fx.recoloured(part) ? role : 'bad');

  const hearthRecol = fx.recoloured('hearthAura') ? 1 : 0;
  const ringRecol = fx.recoloured('flexRing') ? 1 : 0;
  const chevRecol = fx.recoloured('chevrons') ? 1 : 0;

  const hearthGlowCol: Role = own('hearthAura', 'secondary');
  const pulsePaint: Role = own('powerPulse', 'secondary');
  const chevPaint: Role = own('chevrons', 'accent');
  const arcPaint1: readonly Role[] = fx.recoloured('sinewArcs') ? ['secondary', 'bad', hot] : ['bad', 'bad', hot];
  const arcPaint2: readonly Role[] = fx.recoloured('sinewArcs') ? ['accent', 'bad', hot] : ['bad', 'bad', hot];
  const emberPaint: readonly Role[] = fx.recoloured('embers')
    ? (hot === 'bad' ? ['secondary', 'accent', 'bad'] : [hot, 'accent', 'secondary'])
    : (hot === 'bad' ? ['bad', 'bad'] : [hot, 'bad', 'bad']);

  // Seamless breath wave: 0 at both ends (exhale low at hips), 1 at each inhale crest (bright at shoulders).
  const breath = (u: number): number => 0.5 - 0.5 * Math.cos(u * TAU * beats);
  // Flat themes snap to 0 below 0.24 on close so no 1-pixel scrap lingers at the end of release.
  const closeFlat = (e: number): number => {
    const s = closeShut(e);
    return s < 0.24 ? 0 : s;
  };
  const closeChev = (e: number): number => {
    const s = closeShut(Math.min(1, e * 1.25));
    return flat && s < 0.28 ? 0 : s;
  };
  const closeSize = flat ? closeFlat : closeShut;
  const shrinkOut = { size: keys([0, 1], [0.35, 0]) };

  // ---- 1. Cinnabar Hearth Breath Aura (`hearthAura`): rising flame-mantle lifting to shoulders on inhale, sinking to hips on exhale.
  const hearthBaseY = H * 0.62;
  const hearthW = R * 1.15;
  const hearthH = H * 0.78;
  const hearthDepthScale = Math.min(1, 0.22 + 0.56 * depth);

  // Opening intro copy: grows smoothly into the exact u = 0 exhale state where the loop begins.
  fx.shape(hearthBreath, {
    name: 'hearthAura',
    loop: false,
    dur: OPEN,
    pos: [0, hearthBaseY - 0.1 * depth * H],
    size: [
      (u) => hearthW * (0.28 + 0.72 * ease.outBack(u)),
      (u) => hearthH * (0.28 + 0.72 * ease.outBack(u)),
    ],
    color: 'bad',
    color2: hot,
    color3: 'secondary',
    glow: soft ? 0.75 : 0,
    alpha: flat ? (u) => (u < 1 ? 1 : 0) : (u) => (u < 1 ? 0.86 * ease.out(u) : 0),
    p: {
      breath: 0,
      softness,
      phase: 0,
      width: 0.78,
      height: 0.84,
      c2mix: hearthRecol,
    },
  });

  // Looping breathing hearth mantle
  fx.shape(hearthBreath, {
    name: 'hearthAura',
    at: OPEN,
    pos: (u) => [0, hearthBaseY + 0.28 * depth * H * (breath(u) - 0.35)],
    size: [hearthW, hearthH],
    color: 'bad',
    color2: hot,
    color3: 'secondary',
    glow: soft ? 0.78 : 0,
    alpha: flat ? 1 : (u) => 0.72 + 0.24 * breath(u) * hearthDepthScale,
    p: {
      breath: (u) => Math.min(1, breath(u) * (0.45 + 0.45 * depth)),
      softness,
      phase: calm ? 0 : (u) => u,
      width: 0.78,
      height: 0.84,
      c2mix: hearthRecol,
    },
    close: { size: closeSize },
  });

  if (soft) {
    fx.shape(glow, {
      name: 'hearthAura',
      at: OPEN,
      pos: (u) => [0, hearthBaseY + 0.22 * depth * H * (breath(u) - 0.3)],
      size: [R * 1.1, H * 0.9],
      color: hearthGlowCol,
      color2: hot,
      glow: 0.9,
      alpha: (u) => (0.2 + 0.24 * breath(u) * hearthDepthScale) * (0.65 + 0.35 * softness),
      p: { power: 1.7 - 0.45 * softness },
      close: { alpha: closeShut },
    });
  }

  fx.light({
    name: 'hearthAura',
    at: OPEN,
    pos: [0, hearthBaseY],
    color: 'bad',
    intensity: (u) => 0.75 + 0.55 * breath(u) * hearthDepthScale,
    radius: R * 3.1 + 1.2,
    close: { alpha: closeShut },
  });

  // ---- 2. Flexing Ground Stance Ring (`flexRing`): forged crimson ring expanding & tightening cleanly on the floor.
  const ringBaseW = Math.max(0.105 * ringW * (flat ? Math.sqrt(chunk) : 1), pix ? 0.16 / Math.max(R * 1.15, 0.55) : 0);
  fx.shape(strengthRing, {
    name: 'flexRing',
    loop: false,
    dur: OPEN,
    space: 'ground',
    size: (u) => R * 1.15 * (0.28 + 0.72 * ease.outBack(u)),
    color: 'bad',
    color2: hot,
    color3: 'accent',
    glow: soft ? 0.68 : 0,
    alpha: flat ? (u) => (u < 1 ? 1 : 0) : (u) => (u < 1 ? ease.out(u) : 0),
    p: { radius: 0.76, width: ringBaseW, breath: 0, spin: 0, c2mix: ringRecol },
  });

  fx.shape(strengthRing, {
    name: 'flexRing',
    at: OPEN,
    space: 'ground',
    size: R * 1.15,
    color: 'bad',
    color2: hot,
    color3: 'accent',
    glow: soft ? 0.7 : 0,
    alpha: flat ? 1 : (u) => 0.84 + 0.14 * breath(u),
    p: {
      radius: 0.76,
      width: ringBaseW,
      breath: (u) => Math.min(1, breath(u) * (0.5 + 0.4 * depth)),
      // Whole quarter-turn per period (4-fold symmetry) so the loop closes seamlessly.
      spin: calm ? 0 : (u) => u * (TAU / 4),
      c2mix: ringRecol,
    },
    close: flat
      ? { size: closeFlat, p: { width: (e) => 1 / Math.max(closeShut(e), 0.3) } }
      : { size: closeShut },
  });

  // ---- 3. Inhale Shock Pulse (`powerPulse`): expanding crimson ring on the ground synced to each inhale crest.
  const pulseLocal = (u: number): number => (u * beats) % 1;
  if (flat) {
    fx.shape(solidRing, {
      name: 'powerPulse',
      at: OPEN,
      space: 'ground',
      size: R * 1.4,
      color: pulsePaint,
      color2: hot,
      color3: 'secondary',
      glow: 0,
      p: {
        radius: (u) => {
          const p = pulseLocal(u);
          return 0.28 + 0.66 * ease.outCubic(Math.min(1, Math.max(0, (p - 0.22) / 0.72)));
        },
        width: (u) => {
          const p = pulseLocal(u);
          if (p < 0.22 || p > 0.94) return 0;
          const x = (p - 0.22) / 0.72;
          const minPixW = pix ? 0.19 / Math.max(R * 1.4, 0.55) : 0;
          const peak = Math.max(0.1 * ringW * Math.sqrt(chunk), minPixW);
          return peak * keys([0, 0], [0.14, 1], [1, 0])(x);
        },
      },
      close: { size: closeFlat },
    });
  } else {
    fx.shape(ring, {
      name: 'powerPulse',
      at: OPEN,
      space: 'ground',
      size: R * 1.4 * ROOM,
      color: pulsePaint,
      color2: hot,
      color3: 'secondary',
      glow: 0.85,
      alpha: (u) => {
        const p = pulseLocal(u);
        if (p < 0.2 || p > 0.96) return 0;
        const x = (p - 0.2) / 0.76;
        return (0.55 + 0.35 * Math.min(1, depth)) * keys([0, 0], [0.16, 1], [1, 0])(x);
      },
      p: {
        radius: (u) => {
          const p = pulseLocal(u);
          const x = Math.min(1, Math.max(0, (p - 0.2) / 0.76));
          return (0.28 + 0.66 * ease.outCubic(x)) / ROOM;
        },
        width: (u) => {
          const p = pulseLocal(u);
          const x = Math.min(1, Math.max(0, (p - 0.2) / 0.76));
          return (0.115 * ringW * (1 - 0.65 * ease.out(x))) / ROOM;
        },
        bloom: 0.55 + 0.45 * softness,
      },
      close: { size: closeShut },
    });
  }

  // ---- 4. Flanking Upward Strength Chevrons (`chevrons`): bold buff-up arrows clearly flanking the upper shoulders.
  if (chevScale > 0) {
    const chevQuad = Math.max(0.46, 0.54 * chevScale) * (flat ? Math.sqrt(chunk) : 1);
    const chevYBase = H * 0.96;
    for (let side = -1; side <= 1; side += 2) {
      const sideX = side * R * 1.06;
      fx.shape(powerChevron, {
        name: 'chevrons',
        at: OPEN,
        pos: (u) => [
          sideX * (1 + 0.06 * breath(u)),
          chevYBase + 0.26 * depth * H * (breath(u) - 0.35),
        ],
        size: chevQuad,
        color: chevPaint,
        color2: hot,
        color3: 'accent',
        glow: soft ? 0.9 : 0,
        alpha: flat ? 1 : (u) => 0.74 + 0.24 * breath(u),
        p: {
          scale: (u) => 0.84 + 0.22 * breath(u) * hearthDepthScale,
          width: Math.max(0.22, pix ? 0.2 / Math.max(chevQuad, 0.35) : 0.22),
          breath: (u) => breath(u),
          c2mix: chevRecol,
        },
        close: { size: closeChev },
      });
    }
  }

  // ---- 5. Rising Cinnabar Sinew Arcs (`sinewArcs`): two opposing power ribbons cradling hips to shoulders.
  const arcBaseW = 0.1 * ringW * (flat ? Math.sqrt(chunk) : 1);
  for (let side = 0; side < 2; side += 1) {
    const sign = side === 0 ? 1 : -1;
    const baseAngle = side * Math.PI;
    fx.ribbon({
      name: 'sinewArcs',
      at: OPEN,
      segments: 20,
      path: (s, u) => {
        const b = breath(u);
        const swell = 0.86 + 0.24 * b * hearthDepthScale;
        const twist = calm ? 0.25 : 0.55;
        const theta = baseAngle + sign * (s * twist + 0.22 * Math.sin(u * TAU * beats));
        const rad = R * (0.98 - 0.26 * Math.sin(s * Math.PI)) * swell;
        const y = 0.08 + s * H * (0.86 + 0.22 * depth * b);
        return [Math.cos(theta) * rad, y];
      },
      head: 1,
      tail: 0,
      width: (u) => arcBaseW * (0.68 + 0.52 * breath(u) * hearthDepthScale),
      taper: (s) => Math.sin(Math.min(1, Math.max(0, s)) * Math.PI),
      color: side === 0 ? arcPaint1 : arcPaint2,
      alpha: flat ? 1 : (u) => 0.65 + 0.3 * breath(u),
      glow: soft ? 0.85 : 0,
      close: { size: closeSize, alpha: flat ? keys([0, 1], [0.68, 1], [0.8, 0]) : closeShut },
    });
  }

  // ---- 6. Buoyant Ruby Hearth Embers (`embers`): continuous rising ember stream whose max life (1 s) divides PERIOD (2 s).
  const emberRate = fx.p.embers * fx.intensity;
  if (emberRate > 0) {
    const riseScale = H / 1.55;
    fx.sprites({
      name: 'embers',
      sprite: 'mote',
      rate: emberRate,
      life: [0.65, 1.0],
      from: { shape: 'ring', r: R * 0.92, at: [0, 0.05] },
      dir: UP,
      spread: 0.36,
      speed: [0.35 * riseScale, 0.72 * riseScale],
      // Real negative gravity lifts the embers upward around the shoulders; gravity: 0 noticeably lowers them.
      gravity: -2.1 * riseScale,
      drag: 1.4,
      orbit: calm ? 0 : [-1.1, 1.1],
      wobble: calm ? undefined : { amp: 0.09, freq: 1.6 },
      size: [0.06, 0.11],
      sizeOver: pix ? keys([0, 0.4], [0.16, 1], [0.76, 0.85], [1, 0]) : keys([0, 0.3], [0.16, 1], [0.76, 0.8], [1, 0.15]),
      alphaOver: pix ? undefined : fade(0.1, 0.3),
      color: emberPaint,
      glow: 0.95,
      close: shrinkOut,
    });

    // Brief closing exhale scatter when the buff stops, ending well before RELEASE completes.
    fx.sprites({
      name: 'embers',
      when: 'stop',
      sprite: 'mote',
      count: Math.max(4, Math.round(fx.p.embers * 0.45 * k)),
      emit: 0.1,
      life: [0.2, 0.28],
      from: { shape: 'ring', r: R * 0.82, at: [0, H * 0.35] },
      dir: UP,
      spread: 0.65,
      speed: [1.4 * riseScale, 2.4 * riseScale],
      gravity: -1.5 * riseScale,
      drag: 1.6,
      size: [0.06, 0.1],
      sizeOver: keys([0, 1], [0.65, 0.85], [1, 0]),
      alphaOver: pix ? undefined : fade(0.05, 0),
      color: emberPaint,
      glow: 0.95,
    });
  }

  // Opening hearth surge ring (once on start, loop: false)
  if (flat) {
    fx.shape(solidRing, {
      name: 'powerPulse',
      loop: false,
      dur: 0.42,
      space: 'ground',
      size: R * 1.42,
      color: pulsePaint,
      color2: hot,
      color3: 'secondary',
      glow: 0,
      p: {
        radius: ramp(0.22, 0.9, ease.outCubic),
        width: ramp(Math.max(0.11 * ringW * Math.sqrt(chunk), pix ? 0.19 / Math.max(R * 1.42, 0.55) : 0), 0),
      },
    });
  } else {
    fx.shape(ring, {
      name: 'powerPulse',
      loop: false,
      dur: 0.45,
      space: 'ground',
      size: R * 1.42 * ROOM,
      color: pulsePaint,
      color2: hot,
      color3: 'secondary',
      glow: 0.85,
      alpha: keys([0, 0], [0.16, 0.85], [1, 0]),
      p: {
        radius: ramp(0.22 / ROOM, 0.9 / ROOM, ease.outCubic),
        width: ramp((0.14 * ringW) / ROOM, (0.03 * ringW) / ROOM, ease.out),
        bloom: 0.75,
      },
    });
  }

  // Tactile opening flex and looping hearth hum that stops cleanly on stop()
  fx.feel({ at: 0.05, zoom: 0.03, shake: 0.04 });
  fx.sound('charge', { loop: true, volume: 0.55 });
  fx.sound('whoosh', { when: 'stop', volume: 0.45 });
}

export default defineEffect({
  id: 'buff.strength-buff-red-aura',
  title: 'Strength Buff Red Aura',
  category: 'buff',
  kind: 'glow',
  objects: [],
  use: 'A character has raised strength or attack power; play at their feet while the buff lasts and stop it when it expires.',
  find: {
    en: [
      'strength buff',
      'red aura',
      'attack up',
      'power buff',
      'cinnabar hearth breath',
      'crimson aura',
      'berserk glow',
      'muscle power',
    ],
    zh: ['力量增益', '红色光环', '攻击强化', '力量提升', '红光气场', '狂暴光环'],
  },
  events: ['buff.attack', 'charge.gather'],
  timing: 'loop',
  duration: PERIOD,
  release: RELEASE,
  attack: OPEN,
  extent: 2.65,
  center: [0, 0.95],
  // At radius 1.9, auraHeight 2.4, breathDepth 1.4, chevronSize 1.8, embers 40: lifted chevrons and buoyant embers stay inside 5.0 units.
  extentMax: 5.0,
  params: {
    breathDepth: {
      default: 0.75,
      min: 0.2,
      max: 1.4,
      about: 'How far the cinnabar hearth aura lifts toward the shoulders on inhale and sinks toward the hips on exhale.',
    },
    edgeSoftness: {
      default: 0.65,
      min: 0.15,
      max: 1.0,
      about: 'Softness and flame-ripple breadth along the outer edge of the breathing red haze.',
    },
    pulseBeats: {
      default: 1,
      min: 1,
      max: 3,
      about: 'Number of breathing inhales per 2 s loop; rounded to a whole number so the loop never jumps.',
    },
    radius: {
      default: 1.1,
      min: 0.6,
      max: 1.9,
      about: 'Radius of the flexing ground ring and shoulder aura wrap, in units.',
    },
    auraHeight: {
      default: 1.55,
      min: 0.9,
      max: 2.4,
      about: 'Height of the rising cinnabar hearth mantle and flanking strength chevrons, in units.',
    },
    ringWidth: {
      default: 1.0,
      min: 0.55,
      max: 1.85,
      about: 'Thickness of the flexing ground ring, inhale pulse and sinew arcs, as a share of the default width.',
    },
    chevronSize: {
      default: 1.0,
      min: 0,
      max: 1.8,
      about: 'Scale of the flanking upward strength chevron glyphs; 0 for none.',
    },
    embers: {
      default: 16,
      min: 0,
      max: 40,
      about: 'Buoyant ruby embers rising around the shoulders per second; 0 for none.',
    },
  },
  variants: {
    berserk: {
      about: 'A furious crimson-orange battle frenzy with rapid triple-beat breaths, thick rings and dense rising embers.',
      colors: ['#ff2e2e', '#ff8c1a', '#fff0a6'],
      params: { pulseBeats: 3, breathDepth: 1.35, ringWidth: 1.55, embers: 36, chevronSize: 1.45 },
    },
    hearthWarmth: {
      about: 'A calm cinnabar-amber hearth glow with wide feathered edges, slow single breath and no chevron glyphs.',
      colors: ['#e84a3c', '#ff9b52', '#ffe0b5'],
      speed: 0.75,
      params: { breathDepth: 0.55, edgeSoftness: 1.0, chevronSize: 0, embers: 12, radius: 1.3 },
    },
    ironclad: {
      about: 'A crisp gilded-bronze titan buff with sharp-edged rings, tall stance chevrons and steady double-beat flex.',
      colors: ['#ffb833', '#b84214', '#fff2b0'],
      params: { pulseBeats: 2, edgeSoftness: 0.2, ringWidth: 1.65, auraHeight: 2.0, chevronSize: 1.6, embers: 10 },
    },
    compact: {
      about: 'A tight, quick power-up aura for small fighters: narrow ring, low height and light ember count.',
      speed: 1.25,
      params: { radius: 0.7, auraHeight: 1.0, chevronSize: 0.75, embers: 8, breathDepth: 0.5 },
    },
  },
  source: 'strength-buff-red-aura/cinnabar-hearth-breath',
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
