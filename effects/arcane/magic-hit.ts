import { defineEffect, ease, fade, fall, keys, ramp, TAU } from '../../core/index.ts';
import type { Fx, Particle } from '../../core/index.ts';
import { glow, ring } from '../../shapes/basic.ts';
import { runeRing } from '../../shapes/arcane-magic-hit.ts';
import { solidRing } from '../../shapes/solid.ts';

type Params = 'size' | 'motes' | 'glyphs' | 'runes' | 'ringWidth' | 'drift' | 'glyphSize' | 'spin';

/** Gentle per-particle twinkle modulation: pure function of particle life and seed. */
function twinkleMod(soft: boolean, phaseIndex: 0 | 1): (p: Particle) => void {
  return (p) => {
    const wave = 0.5 + 0.5 * Math.sin((p.u * 2.5 + p.r[phaseIndex]) * TAU);
    p.size *= 0.68 + 0.64 * wave;
    if (soft) p.alpha *= 0.68 + 0.32 * wave;
  };
}

/** Shared builder for normal and reduced-motion (`calm`) playback so both stay aligned. */
function make(fx: Fx<Params>, calm: boolean): void {
  const S = fx.p.size;
  const k = Math.sqrt(fx.intensity);
  const rw = fx.p.ringWidth;
  const drift = fx.p.drift * (calm ? 0.65 : 1);
  const gs = fx.p.glyphSize;
  const runes = Math.round(fx.p.runes);
  const soft = fx.look.edge > 0.2;
  const flat = fx.look.solid > 0;
  const pix = fx.look.theme.pixel > 0 ? 1.35 : 1;
  const chunk = fx.look.chunk;
  const baseRot = fx.rand.angle();
  const ringTurn = calm ? 0 : fx.p.spin * 0.58;
  const swirl = calm ? 0 : fx.p.spin * 1.35;

  // 1. Contact flash: soft magical star bloom at the hit point, gone quickly.
  if (soft) {
    fx.shape(glow, {
      name: 'flash', dur: 0.15, size: ramp(0.4 * S * k, 0.95 * S * k, ease.outCubic),
      color: 'primary', color2: 'core', glow: 1, alpha: ramp(calm ? 0.55 : 0.85, 0, ease.out),
      p: { power: 1.75 },
    });
  }
  fx.sprites({
    name: 'flash', sprite: 'flare', count: 1, life: 0.13,
    size: 0.34 * S * k * (flat ? 1.05 : 1), rot: baseRot, spin: calm ? 0 : fx.p.spin * 1.6,
    sizeOver: keys([0, 0.5], [0.22, 1], [0.82, 0.22], [1, 0]),
    alphaOver: flat ? 1 : fall(0.25, ease.out),
    color: ['core', 'accent', 'primary'], glow: 1,
  });

  // 2. Hero arcane rune ring: compact ring that flashes hot at contact and snaps outward.
  const ringScale = 1.05 * S * k;
  const bandBase = 0.088 * rw * pix * (flat ? Math.sqrt(chunk) : 1);
  const runeBase = 0.095 * Math.sqrt(rw) * (fx.look.theme.pixel > 0 ? 1.2 : 1) * (flat ? Math.sqrt(chunk) : 1);
  fx.shape(runeRing, {
    name: 'runeRing', space: 'ground', pos: [0, 0, 0.04], dur: 0.32, size: ringScale,
    color: 'primary', color2: 'core', color3: 'accent', glow: flat ? 0.2 : 0.92,
    alpha: flat ? 1 : fall(0.32, ease.out),
    p: {
      radius: calm ? ramp(0.28, 0.72, ease.outCubic) : ramp(0.18, 0.78, ease.outExpo),
      width: flat
        ? keys([0, bandBase * 1.3], [0.28, bandBase], [0.76, bandBase * 0.45], [0.9, 0])
        : ramp(bandBase * 1.35, bandBase * 0.3, ease.out),
      runes,
      runeSize: flat
        ? keys([0, runeBase * 0.85], [0.24, runeBase * 1.15], [0.74, runeBase * 0.6], [0.88, 0])
        : keys([0, runeBase * 0.75], [0.22, runeBase * 1.15], [1, runeBase * 0.48]),
      inner: flat
        ? keys([0, 0.92], [0.26, 0.84], [0.68, 0.65], [0.78, 0])
        : keys([0, 0.92], [0.25, 0.74], [0.85, 0]),
      spin: (u) => baseRot + ringTurn * ease.outCubic(u),
      bloom: soft ? 1.15 : 0,
      solid: flat ? 1 : 0,
      tone: ramp(calm ? 0.55 : 0.22, 1, ease.outCubic),
    },
  });

  // 3. Short outer ring of light echoing just beyond the rune snap.
  const rippleSize = 1.34 * S * k;
  if (flat) {
    fx.shape(solidRing, {
      name: 'ripple', space: 'ground', pos: [0, 0, 0.01], at: 0.02, dur: 0.26, size: rippleSize,
      color: 'secondary', color2: 'core', glow: 0,
      p: {
        radius: ramp(0.26, 0.86, ease.outCubic),
        width: keys([0, 0.1 * rw * pix], [0.74, 0.035 * rw * pix], [0.9, 0]),
      },
    });
  } else {
    fx.shape(ring, {
      name: 'ripple', space: 'ground', pos: [0, 0, 0.01], at: 0.02, dur: 0.25, size: rippleSize,
      color: 'secondary', color2: 'core', glow: 0.95,
      alpha: keys([0, 0], [0.14, 0.8], [0.74, 0.32], [1, 0]),
      p: {
        radius: ramp(0.26, 0.86, ease.outCubic),
        width: ramp(0.085 * rw, 0.018, ease.out),
        bloom: 1.15,
      },
    });
  }

  // 4. Soft twinkling motes: spray out from the hit past the rune ring, slow into a buoyant drift, gone before 0.46 s.
  fx.sprites({
    name: 'motes', at: 0.01, sprite: 'mote', count: fx.p.motes * fx.intensity, emit: 0.04,
    life: [0.28, 0.4], from: { shape: 'disc', r: 0.24 * S },
    speed: [1.3 * drift, 5.4 * drift], drag: 4.4, gravity: -1.6,
    orbit: swirl,
    wobble: calm ? undefined : { amp: 0.08 * drift, freq: 3.4 },
    size: [0.08 * gs, 0.145 * gs],
    sizeOver: keys([0, 0.35], [0.16, 1], [0.74, 0.8], [0.92, 0.3], [1, 0]),
    alphaOver: fade(0.06, 0.28),
    color: ['core', 'secondary', 'secondary', 'primary'], glow: 1,
    each: calm ? undefined : twinkleMod(soft, 0),
    depthOffset: (p) => (p.r[3] - 0.5) * 1.4 * S * drift,
  });

  // 5. Tiny glyph shapes (diamonds and stars) spraying past the ring, tumbling and twinkling softly.
  if (fx.p.glyphs > 0) {
    const half = Math.max(1, Math.round(fx.p.glyphs * fx.intensity)) * 0.5;
    const glyphCommon = {
      name: 'glyphs', at: 0.02, emit: 0.04, life: [0.27, 0.39] as const,
      from: { shape: 'disc' as const, r: 0.24 * S },
      speed: [1.6 * drift, 5.6 * drift] as const, drag: 4.4, gravity: -1.4,
      orbit: swirl * 0.85,
      wobble: calm ? undefined : { amp: 0.06 * drift, freq: 2.8 },
      rot: [0, TAU] as const, spin: calm ? 0 : ([-3.4, 3.4] as const),
      sizeOver: keys([0, 0.3], [0.16, 1], [0.74, 0.84], [0.92, 0.32], [1, 0]),
      alphaOver: fade(0.06, 0.26),
      color: ['core', 'accent', 'accent', 'accent'] as const, glow: 0.95,
      each: calm ? undefined : twinkleMod(soft, 1),
      depthOffset: (p: Readonly<Particle>) => (p.r[3] - 0.5) * 1.6 * S * drift,
    };
    fx.sprites({ ...glyphCommon, sprite: 'diamond', count: Math.ceil(half), size: [0.095 * gs, 0.155 * gs] });
    if (half >= 1) {
      fx.sprites({ ...glyphCommon, sprite: 'star', count: Math.floor(half), size: [0.105 * gs, 0.17 * gs] });
    }
  }

  // 6. Short magical light, gentle feel and soft chime.
  fx.light({ name: 'light', dur: 0.26, color: 'primary', intensity: ramp(1.4, 0, ease.outCubic), radius: 2.8 * S });
  fx.feel({ shake: 0.06, hitstop: 20, zoom: 0.015 });
  fx.sound('pop', { volume: 0.35, pitch: 1.3 });
  fx.sound('sparkle', { at: 0.02, volume: 0.82, pitch: 1.12 });
}

export default defineEffect({
  id: 'arcane.magic-hit',
  title: 'Magic hit',
  category: 'arcane',
  use: 'A spell or magical attack lands on a target. Play it at the point of contact for a soft rune snap and twinkling burst.',
  find: {
    en: ['magic hit', 'arcane hit', 'spell impact', 'rune hit', 'magic spark', 'enchanted hit', 'fairy hit', 'spell land'],
    zh: ['魔法命中', '奥术打击', '法术击中', '符文命中', '魔法受击', '星光命中'],
  },
  events: ['hit.light', 'spell.cast'],
  timing: 'once',
  duration: 0.5,
  extent: 1.75,
  // At size 1.8 the outer ripple reaches 2.41 units; with drift 1.8 and glyphSize 1.8 as well, 2.7 holds everything.
  extentMax: 2.7,
  elemental: true,
  params: {
    size: { default: 1, min: 0.5, max: 1.8, about: 'Overall scale of the arcane rune ring, flash and outer light ring.' },
    motes: { default: 14, min: 4, max: 32, about: 'How many soft twinkling motes spray out from the hit.' },
    glyphs: { default: 8, min: 0, max: 20, about: 'How many tiny diamond and star glyph shapes drift out and twinkle; 0 for none.' },
    runes: { default: 6, min: 3, max: 12, about: 'Number of rune sigils and polygon sides around the magic ring; rounded to a whole number.' },
    ringWidth: { default: 1, min: 0.5, max: 2, about: 'Thickness of the arcane rune ring, its sigils and the outer light ring.' },
    drift: { default: 1, min: 0.4, max: 1.8, about: 'How far the motes and glyphs drift outward from the contact point.' },
    glyphSize: { default: 1, min: 0.5, max: 1.8, about: 'Size of the drifting motes and glyph shapes.' },
    spin: { default: 1, min: -2.5, max: 2.5, about: 'How far the rune ring turns and swirls the burst; negative turns the other way.' },
  },
  variants: {
    celestial: {
      about: 'A golden astral strike with an eight-rune seal, large shimmering star motes and a slow dreamy drift.',
      colors: ['#ffd966', '#ff9b3d', '#fff8d6'],
      shapes: { mote: 'star' },
      speed: 0.75,
      params: { runes: 8, glyphs: 12, glyphSize: 1.35, drift: 1.15 },
    },
    void: {
      about: 'A dark eldritch hex: a thick three-rune violet triangle turning backward with sinking motes and no outer ripple.',
      colors: ['#9c4dff', '#3b0b6e', '#f0a6ff'],
      gravity: -1.2,
      parts: { ripple: { off: true } },
      params: { runes: 3, ringWidth: 1.65, drift: 0.65, spin: -2, motes: 18 },
    },
    faerie: {
      about: 'A delicate woodland sparkle: a small thin rune ring bursting into a wide cloud of fine twinkling motes and glyphs.',
      colors: ['#5bffb0', '#27b886', '#ff94dc'],
      params: { size: 0.75, ringWidth: 0.6, motes: 28, glyphs: 16, drift: 1.45, glyphSize: 0.8 },
    },
    arcaneSeal: {
      about: 'A heavy spell impact: a large, thick ten-rune azure seal with fewer particles and a stronger camera jolt.',
      colors: ['#45c4ff', '#1c56d9', '#c7f5ff'],
      shake: 2,
      hitstop: 1.5,
      params: { size: 1.5, runes: 10, ringWidth: 1.8, motes: 8, glyphs: 4, drift: 0.85 },
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
