import { defineEffect, ease, fade, fall, keys, ramp } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { glow, ring } from '../../shapes/basic.ts';
import { mirrorFogBloom, scryingMirror, scryingShimmer } from '../../shapes/arcane-clairvoyant-scrying-mirror.ts';
import { solidRing } from '../../shapes/solid.ts';

type Params =
  | 'bloomRadius'
  | 'fogDensity'
  | 'clearRate'
  | 'shimmer'
  | 'ripples'
  | 'frame'
  | 'motes'
  | 'breathPuffs';

const UP = Math.PI / 2;
const DURATION = 1.8;
// Glass half-height inside its quad: leaves room for the finials, ink outline and soft halo without clipping.
const GLASS = 0.76;
// Upright oval ratio (width / height) for a handheld/standing clairvoyant scrying mirror.
const OVAL = 0.86;
// Margin multiplier for soft ripple rings so their halo never clips at the quad edge.
const ROOM = 1.18;

/** Shared builder for full and reduced-motion versions (`calm` stills drift, swirl and shake). */
function make(fx: Fx<Params>, calm: boolean): void {
  const R = fx.p.bloomRadius;
  const density = fx.p.fogDensity;
  const clearRate = fx.p.clearRate;
  const shimStrength = fx.p.shimmer;
  const frameScale = fx.p.frame;
  const k = Math.sqrt(fx.intensity);

  const soft = fx.look.edge > 0.2;
  const flat = fx.look.solid > 0;
  const pix = fx.look.theme.pixel > 0;
  const chunk = fx.look.chunk;
  const solidFlag = flat ? 1 : 0;
  const driftFlag = calm ? 0 : 1;
  const phase = fx.rand.next();

  // Quad half-size so the oval mirror glass reaches R units vertically and R * OVAL horizontally.
  const quad = R / GLASS;

  // Clearing timing driven by clearRate: slow lingers across the glass, fast clears right after peak shimmer.
  const clearStart = Math.max(0.32, Math.min(0.72, 0.48 + (1 / clearRate - 1) * 0.16));
  const fogEnd = Math.min(1.6, clearStart + 0.82 / clearRate);
  const fogDur = Math.max(0.45, fogEnd - 0.04);
  const clearU = Math.max(0.24, Math.min(0.68, (clearStart - 0.04) / fogDur));

  // Mirror bezel thickness, kept wide enough in pixel themes to stay unbroken.
  const rimBase = 0.072 * frameScale * (pix ? Math.max(1, chunk * 0.72) : 1);
  const rimWidth = Math.min(0.145, Math.max(0.028, rimBase));

  // ---- 1. Scrying mirror glass & ornate beveled frame
  // Opens crisply with a subtle pop, holds steady while the breath blooms and shimmer plays, then shrinks shut cleanly
  // before DURATION so flat and pixel themes leave no ghost or checkerboard.
  const mirrorDur = 1.58;
  const mirrorSize = (u: number): number => {
    if (u < 0.14) return quad * (0.18 + 0.82 * ease.outBack(u / 0.14));
    if (u < 0.84) return quad;
    const t = Math.min(1, (u - 0.84) / 0.16);
    const s = 1 - ease.inCubic(t);
    return flat && s < 0.25 ? 0 : quad * s;
  };
  const mirrorSheen = (u: number): number => {
    if (calm) return 0.42;
    if (u < 0.45) return ease.outCubic(u / 0.45);
    return 0.15 + 0.85 * ease.inOut((u - 0.45) / 0.55);
  };
  fx.shape(scryingMirror, {
    name: 'mirror',
    at: 0,
    dur: mirrorDur,
    size: mirrorSize,
    color: 'secondary',
    color2: 'primary',
    color3: 'accent',
    glow: soft ? 0.35 : 0,
    alpha: flat ? 1 : keys([0, 0], [0.07, 1], [0.84, 1], [1, 0]),
    p: {
      radius: GLASS,
      oval: OVAL,
      rim: rimWidth,
      sheen: mirrorSheen,
      solid: solidFlag,
      phase,
    },
  });

  // ---- 2. Cold breath condensation fog bloom
  // Blooms rapidly outward from where the breath strikes, thickens across the glass, then evaporates away at clearRate.
  const fogSize = (u: number): number => {
    const worldAge = 0.04 + u * fogDur;
    const mirrorU = Math.min(1, worldAge / mirrorDur);
    return mirrorSize(mirrorU);
  };
  fx.shape(mirrorFogBloom, {
    name: 'fog',
    at: 0.04,
    dur: fogDur,
    size: fogSize,
    color: 'primary',
    color2: 'core',
    color3: 'accent',
    glow: soft ? 0.52 : 0,
    alpha: 1,
    p: {
      radius: GLASS,
      oval: OVAL,
      spread: (u) => ease.outCubic(Math.min(1, u / 0.32)),
      clear: (u) => (u <= clearU ? 0 : ease.inOut(Math.min(1, (u - clearU) / Math.max(0.12, 1 - clearU)))),
      density,
      drift: driftFlag,
      solid: solidFlag,
    },
  });

  // ---- 3. Psychic shimmer revealed inside the condensation
  if (shimStrength > 0) {
    const shimStart = 0.16;
    const shimEnd = Math.min(1.58, Math.max(0.72, fogEnd - 0.02));
    const shimDur = Math.max(0.45, shimEnd - shimStart);
    const revealCurve = keys([0, 0], [0.22, 1], [0.64, 1], [0.95, 0], [1, 0]);
    const shimSize = (u: number): number => {
      const worldAge = shimStart + u * shimDur;
      return mirrorSize(Math.min(1, worldAge / mirrorDur));
    };
    fx.shape(scryingShimmer, {
      name: 'shimmer',
      at: shimStart,
      dur: shimDur,
      size: shimSize,
      color: 'accent',
      color2: 'core',
      color3: 'primary',
      glow: soft ? 0.95 : 0,
      alpha: flat ? 1 : keys([0, 0], [0.14, 1], [0.76, 1], [1, 0]),
      p: {
        radius: GLASS,
        oval: OVAL,
        reveal: revealCurve,
        strength: shimStrength,
        drift: driftFlag,
        solid: solidFlag,
      },
    });
    if (soft) {
      fx.shape(glow, {
        name: 'shimmer',
        at: shimStart + 0.04,
        dur: shimDur * 0.82,
        size: [R * 0.9 * OVAL, R * 0.9],
        color: 'accent',
        color2: 'core',
        glow: 1,
        alpha: (u) => Math.min(0.65, 0.36 * shimStrength) * keys([0, 0], [0.28, 1], [0.7, 0.7], [1, 0])(u),
        p: { power: 1.9 },
      });
    }
  }

  // ---- 4. Condensation ripples racing across and past the oval glass
  if (fx.p.ripples > 0) {
    const rippleCount = Math.max(1, Math.round(fx.p.ripples));
    const rippleStep = calm ? 0.18 : 0.14;
    const rippleDur = calm ? 0.5 : 0.44;
    const reachScale = 1.38;
    for (let i = 0; i < rippleCount; i += 1) {
      const at = 0.05 + i * rippleStep;
      const wScale = 1 - i * 0.09;
      if (flat) {
        fx.shape(solidRing, {
          name: 'ripples',
          at,
          dur: rippleDur,
          size: [R * reachScale * OVAL, R * reachScale],
          color: i % 2 === 0 ? 'primary' : 'accent',
          color2: 'core',
          color3: 'accent',
          glow: 0,
          p: {
            radius: ramp(0.18, 0.94, ease.outCubic),
            width: ramp(0.115 * wScale * Math.min(1.4, chunk * 0.85), 0),
          },
        });
      } else {
        fx.shape(ring, {
          name: 'ripples',
          at,
          dur: rippleDur,
          size: [R * reachScale * ROOM * OVAL, R * reachScale * ROOM],
          color: i % 2 === 0 ? 'primary' : 'accent',
          color2: 'core',
          color3: 'accent',
          glow: 0.9,
          alpha: fall(0.22, ease.out),
          p: {
            radius: ramp(0.18 / ROOM, 0.94 / ROOM, ease.outCubic),
            width: ramp((0.12 * wScale) / ROOM, 0.025 / ROOM, ease.out),
            bloom: 0.9,
          },
        });
      }
    }
  }

  // ---- 5. Cold breath vapor puffs rolling across and settling gently off the chilled glass
  // Uses positive downward gravity (cold mist is denser than air), so a game's gravity: 0 and wind options shape it.
  if (fx.p.breathPuffs > 0) {
    const puffCount = Math.max(1, Math.round(fx.p.breathPuffs * fx.intensity));
    const puffScale = 0.78 + 0.34 * density;
    const lifeScale = Math.max(0.65, Math.min(1.18, 1 / Math.sqrt(clearRate)));
    const puffSizeOver = pix
      ? keys([0, 0.35], [0.2, 1], [0.75, 0.65], [1, 0])
      : keys([0, 0.35], [0.22, 1], [0.85, 0.85], [1, 0.25]);
    fx.sprites({
      name: 'breath',
      sprite: 'puff',
      at: 0.03,
      emit: 0.24,
      count: puffCount,
      life: [0.46 * lifeScale, 0.72 * lifeScale],
      from: { shape: 'box', w: R * 1.15, h: R * 0.45, at: [0, -0.22 * R] },
      speed: [0.9 * R, 1.75 * R],
      drag: 2.2,
      gravity: 2.0,
      size: [0.15 * puffScale, 0.26 * puffScale],
      sizeOver: puffSizeOver,
      alpha: soft ? 0.68 : 0.95,
      alphaOver: pix ? undefined : fade(0.14, 0.44),
      color: ['primary', 'secondary'],
      glow: soft ? 0.5 : 0,
    });
  }

  // ---- 6. Rising psychic motes lifting off the shimmering mirror
  // Uses negative buoyant gravity so motes drift upward cleanly while responding to gravity: 0 and wind.
  if (fx.p.motes > 0) {
    const moteCount = Math.max(1, Math.round(fx.p.motes * fx.intensity));
    const moteSizeOver = pix
      ? keys([0, 0.3], [0.18, 1], [0.76, 0.7], [1, 0])
      : keys([0, 0.25], [0.2, 1], [0.82, 0.72], [1, 0.18]);
    fx.sprites({
      name: 'motes',
      sprite: 'mote',
      at: 0.18,
      emit: 0.52,
      count: moteCount,
      life: [0.45, 0.75],
      from: { shape: 'ring', r: R * 0.8 },
      dir: UP,
      spread: 1.05,
      speed: calm ? [0.25 * R, 0.55 * R] : [0.52 * R, 1.12 * R],
      gravity: -2.4,
      drag: 1.5,
      wobble: calm ? undefined : { amp: 0.1, freq: 1.7 },
      size: [0.07, 0.12],
      sizeOver: moteSizeOver,
      alphaOver: pix ? undefined : fade(0.1, 0.36),
      color: ['core', 'accent', 'primary'],
      glow: 1,
    });
  }

  // ---- 7. Ambient mirror light, subtle feel and timed sounds
  fx.light({
    name: 'light',
    at: 0,
    dur: 1.55,
    color: 'primary',
    intensity: keys([0, 0], [0.18, 1.2 * k], [0.52, 0.95 * k], [1, 0]),
    radius: R * 3.2,
  });

  if (!calm) {
    fx.feel({ at: 0.04, shake: 0.06, zoom: 0.025 });
  }

  fx.sound('whoosh', { at: 0, volume: 0.55, pitch: 1.28 });
  fx.sound('sparkle', { at: 0.24, volume: 0.65, pitch: 0.96 });
  fx.sound('sweep', { at: Math.min(1.25, clearStart + 0.15), volume: 0.42, pitch: 1.12 });
}

export default defineEffect({
  id: 'arcane.clairvoyant-scrying-mirror',
  title: 'Clairvoyant Scrying Mirror',
  category: 'arcane',
  kind: 'creep',
  objects: ['mirror'],
  source: 'clairvoyant-scrying-mirror/mirror-breath-fog-bloom',
  use: 'A cold breath clouds a clairvoyant scrying mirror with luminous condensation and reveals a brief psychic shimmer before clearing away. Play it on a seer, shrine or reveal point.',
  find: {
    en: [
      'scrying mirror',
      'clairvoyant',
      'psychic vision',
      'breath fog',
      'condensation bloom',
      'divination',
      'oracle glass',
      'mystic mirror',
    ],
    zh: ['占卜镜', '千里眼', '灵视', '雾气凝结', '水镜预言', '通灵'],
  },
  events: ['spell.cast', 'ui.ready'],
  timing: 'once',
  duration: DURATION,
  extent: 2.2,
  // At bloomRadius 1.85 with fogDensity 1.4, ripples reach ~3.0 units and rising/sinking particles stay inside 3.6.
  extentMax: 3.6,
  elemental: true,
  params: {
    bloomRadius: {
      default: 1.15,
      min: 0.6,
      max: 1.85,
      about: 'Radius of the scrying mirror and condensation bloom in units.',
    },
    fogDensity: {
      default: 0.85,
      min: 0.3,
      max: 1.4,
      about: 'Density and thickness of the cold-breath condensation veil across the glass.',
    },
    clearRate: {
      default: 1,
      min: 0.45,
      max: 1.8,
      about: 'How quickly the condensation clears away after peaking: 0.45 lingers, 1.8 clears rapidly.',
    },
    shimmer: {
      default: 1,
      min: 0,
      max: 1.8,
      about: 'Strength and brightness of the psychic eye shimmer revealed inside the mist; 0 for none.',
    },
    ripples: {
      default: 2,
      min: 0,
      max: 4,
      about: 'Number of condensation ripples racing across the mirror glass; 0 for none. Rounded to a whole number.',
    },
    frame: {
      default: 1,
      min: 0.35,
      max: 1.8,
      about: 'Thickness of the scrying mirror bezel and filigree finials: 0.35 a slender rim, 1.8 an ornate heavy frame.',
    },
    motes: {
      default: 14,
      min: 0,
      max: 36,
      about: 'Luminous psychic motes lifting off the shimmering mirror; 0 for none.',
    },
    breathPuffs: {
      default: 10,
      min: 0,
      max: 24,
      about: 'Cold vapor puffs rolling across the chilled glass from the breath; 0 for none.',
    },
  },
  variants: {
    oracle: {
      about: 'A gilded solar oracle: warm gold and rose shimmer inside a heavy ornate frame with four bright ripples.',
      colors: ['#ffd24c', '#9e4c14', '#ff78b8', '#fff7d6'],
      params: { frame: 1.65, ripples: 4, shimmer: 1.6, motes: 26 },
    },
    frostglass: {
      about: 'A deep winter chill: thick icy condensation lingering across a wide mirror with heavy cold vapor and no psychic shimmer.',
      colors: ['#74e0ff', '#1b5380', '#b8f4ff', '#ffffff'],
      params: { bloomRadius: 1.5, fogDensity: 1.35, clearRate: 0.5, shimmer: 0, breathPuffs: 22 },
    },
    phantom: {
      about: 'A fleeting spectral glance: violet and crimson mist on a delicate rim that clears rapidly with sparse rising glints.',
      colors: ['#c75cff', '#4b1678', '#ff4d8d', '#f5d9ff'],
      speed: 1.2,
      params: { bloomRadius: 0.88, frame: 0.45, fogDensity: 0.55, clearRate: 1.65, ripples: 1, motes: 8, breathPuffs: 4 },
    },
    pocket: {
      about: 'A compact handheld mirror: half the usual reach with a crisp thin rim, quick clearing and no vapor puffs.',
      speed: 1.25,
      params: { bloomRadius: 0.65, frame: 0.5, clearRate: 1.6, ripples: 1, breathPuffs: 0, motes: 6 },
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
