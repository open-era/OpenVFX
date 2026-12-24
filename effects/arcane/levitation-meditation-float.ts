import { defineEffect, ease, fade, keys, ramp, TAU } from '../../core/index.ts';
import type { Fx, Role } from '../../core/index.ts';
import { glow, ring } from '../../shapes/basic.ts';
import { solidRing } from '../../shapes/solid.ts';
import { hoverShadow, lotusSeal, zabutonCushion } from '../../shapes/arcane-levitation-meditation-float.ts';

type Params =
  | 'riseHeight'
  | 'dentDepth'
  | 'cushionSize'
  | 'ringCount'
  | 'pebbles'
  | 'orbitSpeed'
  | 'ringWidth'
  | 'motes';

const UP = Math.PI / 2;
const DURATION = 1.65;
// Margin so soft ring glow never clips against its quad edge.
const ROOM = 1.18;

/**
 * Shared builder for both normal and reduced-motion plays.
 * In `calm` (reduced-motion) mode: orbital spin holds still, vertical bobbing settles into a single smooth rise,
 * and pebbles lift steadily straight up without swirling.
 */
function make(fx: Fx<Params>, calm: boolean): void {
  const R = fx.p.cushionSize;
  const H = fx.p.riseHeight;
  const dent = fx.p.dentDepth;
  const ringCount = Math.round(fx.p.ringCount);
  const ringW = fx.p.ringWidth;
  const orbit = calm ? 0 : fx.p.orbitSpeed;
  const k = Math.sqrt(fx.intensity);

  const soft = fx.look.edge > 0.2;
  const flat = fx.look.solid > 0;
  const pix = fx.look.theme.pixel > 0;
  const chunk = fx.look.chunk;

  const hot: Role = 'core';
  const seedAngle = fx.rand.angle();

  // ---- 1. Ground shadow (`shadow`): starts compact inside the cushion dent, then separates and thins as the hover lifts.
  // Painted in `secondary` with `primary` / `accent` air-gap rim so every recolour reaches it cleanly on dark and light.
  const shadowDur = 1.42;
  fx.shape(hoverShadow, {
    name: 'shadow',
    at: 0.0,
    dur: shadowDur,
    space: 'ground',
    size: (u) => {
      const grow = u < 0.14 ? 0.35 + 0.65 * ease.outCubic(u / 0.14) : 1;
      const shrink = u > 0.72 ? 1 - ease.in((u - 0.72) / 0.28) : 1;
      return R * 0.9 * grow * (flat ? shrink : 0.76 + 0.24 * shrink);
    },
    color: 'secondary',
    color2: 'primary',
    color3: 'accent',
    glow: soft ? 0.25 : 0,
    alpha: flat ? 1 : keys([0, 0], [0.1, 0.9], [0.55, 0.82], [0.86, 0.32], [1, 0]),
    p: {
      radius: (u) => 0.56 + 0.14 * dent * Math.sin(Math.min(1, u * 1.4) * Math.PI),
      sep: (u) => {
        const lift = ease.inOut(Math.min(1, Math.max(0, (u - 0.15) / 0.54)));
        return Math.min(0.92, (0.35 + 0.55 * dent) * lift);
      },
      width: (u) => {
        const base = (0.14 + 0.06 * dent) * (flat ? Math.sqrt(chunk) : 1);
        const fadeW = u > 0.68 ? 1 - ease.in((u - 0.68) / 0.32) : 1;
        return base * fadeW;
      },
    },
  });

  // ---- 2. Psychic zabuton cushion (`cushion`): grounded rounded-square mat that sinks into a dent, pulses, and dissolves.
  const cushionDur = 1.48;
  fx.shape(zabutonCushion, {
    name: 'cushion',
    at: 0.0,
    dur: cushionDur,
    space: 'ground',
    size: (u) => {
      const open = u < 0.15 ? 0.3 + 0.7 * ease.outBack(u / 0.15) : 1;
      const pulseSwell = 1 + 0.08 * dent * Math.sin(Math.min(1, Math.max(0, (u - 0.18) / 0.35)) * Math.PI);
      const shut = u > 0.72 ? 1 - ease.in((u - 0.72) / 0.28) : 1;
      return R * 1.2 * open * pulseSwell * (flat ? shut : 0.84 + 0.16 * shut);
    },
    color: 'primary',
    color2: 'secondary',
    color3: 'accent',
    glow: soft ? 0.6 : 0,
    alpha: flat ? 1 : keys([0, 0], [0.1, 0.95], [0.68, 0.88], [1, 0]),
    p: {
      size: 0.76,
      round: 0.22,
      dent: (u) => {
        const press = u < 0.24 ? ease.outCubic(u / 0.24) : 1 - 0.55 * ease.inOut(Math.min(1, (u - 0.24) / 0.55));
        return Math.max(0.14, dent * (0.32 + 0.68 * press));
      },
      pulse: (u) => {
        const t = Math.min(1, Math.max(0, (u - 0.18) / 0.44));
        return dent * ease.outCubic(t) * (1 - 0.6 * t);
      },
      width: (u) => {
        const base = Math.max(0.095 * (flat ? Math.sqrt(chunk) : 1), pix ? 0.13 / Math.max(R, 0.6) : 0);
        const closeW = u > 0.72 ? 1 - ease.in((u - 0.72) / 0.28) : 1;
        return base * closeW;
      },
      spin: calm ? 0 : (u) => seedAngle * 0.25 + orbit * 0.35 * u,
    },
  });

  // ---- 3. Ascending psychic light rings (`rings`): lift sequentially from the cushion up to `riseHeight` and taper cleanly.
  // All rings finish together by ~1.44s so no lonely ring hangs at the end of the effect.
  for (let i = 0; i < ringCount; i += 1) {
    const frac = ringCount === 1 ? 0 : i / (ringCount - 1);
    const startAt = 0.09 + frac * 0.26;
    const endAt = 1.44 - (1 - frac) * 0.1;
    const ringDur = Math.max(0.7, endAt - startAt);
    const mainRole: Role = i % 2 === 0 ? 'primary' : 'accent';
    // Stepped pagoda progression: lower ring stays wider and lower, upper ring lifts highest and slimmer.
    const targetY = H * (0.42 + 0.52 * frac);
    const ringRad = R * (1.02 - 0.24 * frac);

    if (flat) {
      fx.shape(solidRing, {
        name: 'rings',
        at: startAt,
        dur: ringDur,
        space: 'ground',
        pos: (u) => {
          const climb = ease.outCubic(Math.min(1, u / 0.74));
          const hoverBob = calm ? 0 : 0.05 * Math.sin(u * TAU * 1.4 + i);
          return [0, targetY * climb + hoverBob];
        },
        // Keep quad snug to the ring so pixel art thickness stays cleanly above 1.5 art pixels.
        size: ringRad * 1.02,
        color: mainRole,
        color2: hot,
        color3: i % 2 === 0 ? 'accent' : 'secondary',
        glow: 0,
        p: {
          radius: (u) => 0.42 + 0.48 * ease.outCubic(Math.min(1, u * 1.1)),
          width: (u) => {
            // Ensure pixel themes have enough width (> 1.5 art pixels) during the peak and thin cleanly to 0 at the end.
            const minPixW = pix ? 0.18 / Math.max(ringRad, 0.55) : 0;
            const peak = Math.max(0.11 * ringW * Math.sqrt(chunk), minPixW);
            if (u < 0.12) return peak * ease.out(u / 0.12);
            if (u > 0.68) return peak * (1 - ease.in((u - 0.68) / 0.32));
            return peak * (1 - 0.18 * ((u - 0.12) / 0.56));
          },
        },
      });
    } else {
      fx.shape(ring, {
        name: 'rings',
        at: startAt,
        dur: ringDur,
        space: 'ground',
        pos: (u) => {
          const climb = ease.outCubic(Math.min(1, u / 0.74));
          const hoverBob = calm ? 0 : 0.05 * Math.sin(u * TAU * 1.4 + i);
          return [0, targetY * climb + hoverBob];
        },
        size: ringRad * ROOM,
        color: mainRole,
        color2: hot,
        color3: i % 2 === 0 ? 'accent' : 'secondary',
        glow: 0.85,
        alpha: keys([0, 0], [0.14, 0.92], [0.64, 0.78], [1, 0]),
        p: {
          radius: (u) => (0.4 + 0.5 * ease.outCubic(Math.min(1, u * 1.1))) / ROOM,
          width: (u) => (0.105 * ringW * (1 - 0.52 * ease.out(u))) / ROOM,
          bloom: 0.72,
        },
      });
    }
  }

  // ---- 4. Serene hover aura (`aura`): two graceful opposing breath ribbons + hovering lotus-diamond emblem + soft glow & light.
  const ribbonWidthBase = 0.125 * ringW * (flat ? Math.sqrt(chunk) : 1);
  for (let side = 0; side < 2; side += 1) {
    const dirSign = side === 0 ? 1 : -1;
    const baseAngle = side * Math.PI + (calm ? 0 : (seedAngle - Math.PI) * 0.35);
    const ribbonColors: readonly Role[] = side === 0 ? ['secondary', 'primary', hot] : ['accent', 'primary', hot];

    fx.ribbon({
      name: 'aura',
      at: 0.12 + side * 0.05,
      dur: 1.3,
      segments: 24,
      path: (s, u) => {
        const twist = calm ? 0 : 0.65 + 0.45 * orbit;
        const theta = baseAngle + dirSign * (s * twist + (calm ? 0 : u * orbit * 0.42));
        // Wide graceful cradle framing outside the ascending rings so the centre stays crisp even in pixel art
        const rad = R * (0.98 - 0.24 * Math.sin(s * Math.PI)) * (1 - 0.1 * u);
        const y = s * H * (0.92 + 0.14 * ease.outCubic(u));
        return [Math.cos(theta) * rad, y];
      },
      head: ramp(0.1, 1, ease.outCubic),
      tail: keys([0, 0], [0.36, 0.06], [1, 0.96]),
      // End cleanly by narrowing width to 0 (zero grey streaks in toon or pixel).
      width: (u) => ribbonWidthBase * keys([0, 0], [0.16, 1], [0.68, 0.85], [1, 0])(u),
      taper: (s) => Math.sin(Math.min(1, Math.max(0, s)) * Math.PI),
      color: ribbonColors,
      alpha: flat ? 1 : keys([0, 0], [0.14, 0.88], [0.7, 0.78], [1, 0]),
      glow: soft ? 0.82 : 0,
    });
  }

  // Sculpted four-petal lotus-diamond emblem hovering serenely at the apex (distinct from circular rings below)
  fx.shape(lotusSeal, {
    name: 'aura',
    at: 0.16,
    dur: 1.28,
    pos: (u) => {
      const climb = ease.outCubic(Math.min(1, u / 0.5));
      const bob = calm ? 0 : 0.065 * Math.sin((u - 0.28) * TAU * 1.2);
      return [0, H * (0.34 + 0.74 * climb) + bob];
    },
    size: (u) => {
      const open = u < 0.2 ? 0.25 + 0.75 * ease.outBack(u / 0.2) : 1;
      const close = u > 0.7 ? 1 - ease.in((u - 0.7) / 0.3) : 1;
      return R * 0.58 * open * (flat ? close : 0.75 + 0.25 * close);
    },
    color: 'accent',
    color2: hot,
    color3: 'primary',
    glow: soft ? 0.92 : 0,
    alpha: flat ? 1 : keys([0, 0], [0.16, 0.94], [0.68, 0.86], [1, 0]),
    p: {
      radius: 0.78,
      width: (u) => {
        const base = Math.max(0.12 * ringW * (flat ? Math.sqrt(chunk) : 1), pix ? 0.14 / Math.max(R * 0.58, 0.4) : 0);
        const closeW = u > 0.7 ? 1 - ease.in((u - 0.7) / 0.3) : 1;
        return base * closeW;
      },
      spin: calm ? 0 : (u) => u * orbit * 0.48,
      petals: 4,
    },
  });

  // Soft vertical psychic glow column illuminating the lifted hover while leaving the ground dent crisp
  if (soft) {
    fx.shape(glow, {
      name: 'aura',
      at: 0.12,
      dur: 1.32,
      pos: (u) => [0, H * (0.28 + 0.52 * ease.outCubic(Math.min(1, u * 1.35)))],
      size: [R * 0.86, H * 0.68 + 0.25],
      color: 'primary',
      color2: 'accent',
      glow: 0.88,
      alpha: keys([0, 0], [0.22, 0.32], [0.66, 0.24], [1, 0]),
      p: { power: 1.85 },
    });
  }

  fx.light({
    name: 'aura',
    at: 0.08,
    dur: 1.38,
    pos: [0, H * 0.6],
    color: 'primary',
    intensity: keys([0, 0], [0.22, 1.1], [0.68, 0.78], [1, 0]),
    radius: R * 3.2 + 1,
  });

  // ---- 5. Floating river pebbles (`pebbles`): chunky stones orbiting outside the rings, lifted by real negative gravity.
  const pebbleCount = Math.round(fx.p.pebbles * k);
  if (pebbleCount >= 1) {
    const pebbleSizeOver = keys([0, 0.4], [0.16, 1], [0.74, 0.9], [1, 0]);
    fx.sprites({
      name: 'pebbles',
      at: 0.1,
      sprite: 'shard',
      count: pebbleCount,
      emit: 0.22,
      life: [0.78, 1.02],
      from: { shape: 'ring', r: R * 1.04, at: [0, 0] },
      dir: UP,
      spread: 0.38,
      speed: [0.28 * H, 0.52 * H],
      // Real negative gravity lifts the pebbles upward; scales cleanly with the game's `gravity` option.
      gravity: -2.5 * H,
      drag: 1.85,
      orbit: calm ? 0 : [orbit * 0.7, orbit * 1.3],
      wobble: calm ? undefined : { amp: 0.08, freq: 1.4 },
      size: [0.085, 0.135],
      aspect: [1.15, 1.5],
      sizeOver: pebbleSizeOver,
      rot: [0, TAU],
      spin: calm ? 0 : [-2.0, 2.0],
      color: ['accent', 'secondary', 'primary'],
      alphaOver: pix ? undefined : fade(0.1, 0.26),
      glow: soft ? 0.55 : 0,
    });
  }

  // ---- 6. Shimmering cushion weave motes (`motes`): fine buoyant psychic particles drifting up from the cushion.
  const moteCount = Math.round(fx.p.motes * fx.intensity);
  if (moteCount >= 1) {
    const moteSizeOver = keys([0, 0.35], [0.18, 1], [0.72, 0.8], [1, 0]);
    fx.sprites({
      name: 'motes',
      at: 0.08,
      sprite: 'mote',
      count: moteCount,
      emit: 0.28,
      life: [0.74, 0.98],
      from: { shape: 'disc', r: R * 0.88, at: [0, 0] },
      dir: UP,
      spread: 0.45,
      speed: [0.22 * H, 0.46 * H],
      gravity: -2.75 * H,
      drag: 1.75,
      orbit: calm ? 0 : [orbit * 0.35, orbit * 0.85],
      wobble: calm ? undefined : { amp: 0.1, freq: 1.8 },
      size: [0.06, 0.1],
      sizeOver: moteSizeOver,
      color: [hot, 'accent', 'primary'],
      alphaOver: pix ? undefined : fade(0.12, 0.3),
      glow: 0.95,
    });
  }

  // Gentle tactile cushion pulse and serene psychic lift audio
  fx.feel({ at: 0.16, zoom: 0.035 * (0.6 + 0.4 * dent), shake: 0.035 });
  fx.sound('rise', { at: 0.08, volume: 0.72 });
  fx.sound('sparkle', { at: 0.36, volume: 0.45 });
}

export default defineEffect({
  id: 'arcane.levitation-meditation-float',
  title: 'Levitation Meditation Float',
  category: 'arcane',
  kind: 'orbit',
  objects: ['cushion'],
  use: 'A character lifts into a serene psychic hover off the floor; play at their feet or cushion as levitation begins.',
  find: {
    en: [
      'levitation',
      'meditation float',
      'psychic hover',
      'zabuton cushion',
      'floating pebbles',
      'arcane lift',
      'telekinesis float',
      'zen levitate',
    ],
    zh: ['悬浮冥想', '念力浮空', '打坐悬浮', '坐垫浮起', '超能力悬浮', '冥想光环'],
  },
  events: ['jump', 'spell.cast', 'debuff.clear'],
  timing: 'once',
  duration: DURATION,
  attack: 0.32,
  extent: 2.85,
  center: [0, 0.95],
  // At cushionSize 1.85, riseHeight 2.8, ringWidth 1.85, pebbles 26, motes 36: lifted rings, lotus apex and pebbles stay inside 4.7 units.
  extentMax: 4.7,
  elemental: true,
  params: {
    riseHeight: {
      default: 1.6,
      min: 0.8,
      max: 2.8,
      about: 'How high the light rings, lotus emblem and pebbles lift above the cushion, in units.',
    },
    dentDepth: {
      default: 0.65,
      min: 0.2,
      max: 1.0,
      about: 'How deeply the psychic cushion compresses and how sharply the ground shadow separates beneath the lift.',
    },
    cushionSize: {
      default: 1.15,
      min: 0.65,
      max: 1.85,
      about: 'Half-width of the psychic zabuton cushion and ground ring area, in units.',
    },
    ringCount: {
      default: 3,
      min: 1,
      max: 5,
      about: 'Number of ascending psychic light rings that lift off the cushion; rounded to a whole number.',
    },
    pebbles: {
      default: 10,
      min: 0,
      max: 26,
      about: 'Number of floating river pebbles lifted around the cushion; 0 for none.',
    },
    orbitSpeed: {
      default: 1.8,
      min: 0.4,
      max: 4.5,
      about: 'How briskly the lifted pebbles, breath ribbons and lotus emblem turn around the levitation axis.',
    },
    ringWidth: {
      default: 1.0,
      min: 0.55,
      max: 1.85,
      about: 'Thickness of the ascending light rings, lotus emblem and breath ribbons, as a share of the default width.',
    },
    motes: {
      default: 14,
      min: 0,
      max: 36,
      about: 'Number of shimmering psychic dust motes drifting up from the cushion; 0 for none.',
    },
  },
  variants: {
    serene: {
      about: 'A quiet jade-cyan meditation hover with a wide cushion, gentle slow drift and no floating pebbles.',
      colors: ['#47f0d8', '#1c7c8c', '#c8fff5'],
      speed: 0.78,
      params: { riseHeight: 1.3, dentDepth: 0.45, cushionSize: 1.35, orbitSpeed: 0.75, pebbles: 0, ringCount: 2 },
    },
    telekinetic: {
      about: 'A forceful violet psychic surge with a deep cushion dent, brisk orbital spin and a dense cloud of floating pebbles.',
      colors: ['#c05cff', '#4b1a8a', '#ff8af5'],
      params: { riseHeight: 2.3, dentDepth: 1.0, pebbles: 24, orbitSpeed: 4.0, ringCount: 4, ringWidth: 1.35 },
    },
    goldenLotus: {
      about: 'A warm amber-gold ascension with five broad harmonic light rings, high lift and shimmering motes.',
      colors: ['#ffcb47', '#b85c00', '#fff0a8'],
      params: { riseHeight: 2.4, ringCount: 5, ringWidth: 1.6, motes: 30, dentDepth: 0.85 },
    },
    compact: {
      about: 'A tight, brisk hover suited to small sprites with a narrow cushion, low lift and lighter particle count.',
      speed: 1.35,
      params: { cushionSize: 0.75, riseHeight: 0.95, ringCount: 2, pebbles: 6, motes: 8 },
    },
    astralShadow: {
      about: 'A deep indigo astral float with an enlarged separating shadow, sharp dent and crisp slim rings without motes.',
      colors: ['#6e4aff', '#221259', '#99c4ff'],
      params: { dentDepth: 1.0, ringWidth: 0.7, motes: 0, pebbles: 14, orbitSpeed: 2.8 },
      parts: { shadow: { size: 1.25 } },
    },
  },
  source: 'levitation-meditation-float/zabuton-dent-lift',
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
