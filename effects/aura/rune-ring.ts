import { defineEffect, ease, fade, keys, pulse, ramp } from '../../core/index.ts';
import type { Closing, Fx, Role } from '../../core/index.ts';
import { glow } from '../../shapes/basic.ts';
import { runeCircles, runeGlyphs, runeSweep } from '../../shapes/aura-rune-ring.ts';

type Params = 'radius' | 'glyphs' | 'speed' | 'band' | 'thickness' | 'sweep' | 'motes' | 'rise';

const UP = Math.PI / 2;
// Six seconds: one calm turn per loop, and a whole number of drawings in every stepped theme (90 at 15 fps, 72 at 12).
const PERIOD = 6;
// Brief grow-in so the circle settles onto the floor cleanly without alpha-dithered fade-in on flat themes.
const OPEN = 0.35;
// Seconds after stop() while the concentric circles and runes spin up in opposite directions and vanish.
const RELEASE = 0.7;
// Outer circle radius inside its quad, leaving margin for compass ticks and soft glow without clipping the quad edge.
const DISC = 0.84;

function make(fx: Fx<Params>, calm: boolean): void {
  const R = fx.p.radius;
  const quad = R / DISC;
  const band = fx.p.band;
  const glyphs = Math.round(fx.p.glyphs);
  const thick = fx.p.thickness;
  const rise = fx.p.rise;
  const spin = calm ? 0 : Math.round(fx.p.speed);
  const sweep = calm ? 0 : Math.round(fx.p.sweep);
  const phase = fx.rand.next();

  const soft = fx.look.edge > 0.2;
  const flat = fx.look.solid > 0;
  const chunk = fx.look.chunk;
  const solid = flat ? 1 : 0;

  // Hard-edged themes use slightly heavier strokes so runes and concentric circles stay crisp in toon and pixel art.
  const ringWidth = 0.022 * thick * (flat ? Math.min(chunk, 1.45) : 1);
  const glyphStroke = 0.0135 * thick * (flat ? Math.min(chunk, 1.4) : 1);

  // Spin-up curves on stop(): outer circle accelerates in its own direction, glyph band in the opposite direction.
  // Because standing layers keep `turn: 1`, scaling `turn` by `1 + dir * k * e^2` starts with zero velocity jump.
  const dir = spin >= 0 ? 1 : -1;
  const spinOuter = calm ? 1 : (e: number): number => 1 + dir * 0.9 * e * e;
  const spinGlyphs = calm ? 1 : (e: number): number => 1 - dir * 1.2 * e * e;
  const spinSweep = calm ? 1 : (e: number): number => 1 + dir * 1.5 * e * e;

  const baseCircles = { outer: DISC, band, width: ringWidth, phase, solid };
  const baseGlyphs = { outer: DISC, band, glyphs, stroke: glyphStroke, phase, scale: 1, solid };
  const baseSweep = { outer: DISC, band, phase, strength: 1, solid };

  // Closing: soft themes spin up and fade smoothly; flat themes spin up and thin/shrink cleanly with zero ghosts.
  const closeRings: Closing = flat
    ? {
      size: keys([0, 1], [0.15, 1.03], [0.8, 0.94], [0.85, 0]),
      p: { turn: spinOuter, sweepTurn: spinSweep, width: keys([0, 1], [0.15, 1.1], [0.78, 0]) },
    }
    : {
      size: ramp(1, 1.06, ease.out),
      alpha: keys([0, 1], [0.15, 1], [0.85, 0]),
      p: { turn: spinOuter, sweepTurn: spinSweep },
    };

  const closeRunes: Closing = flat
    ? {
      size: keys([0, 1], [0.15, 1.02], [0.78, 0.94], [0.84, 0]),
      p: { turn: spinGlyphs, sweepTurn: spinSweep, scale: keys([0, 1], [0.15, 1.05], [0.76, 0]), stroke: keys([0, 1], [0.76, 0]) },
    }
    : {
      size: ramp(1, 1.04, ease.out),
      alpha: keys([0, 1], [0.15, 1], [0.85, 0]),
      p: { turn: spinGlyphs, sweepTurn: spinSweep },
    };

  const closeSweep: Closing = flat
    ? {
      size: keys([0, 1], [0.68, 1], [0.74, 0]),
      p: { sweepTurn: spinSweep, strength: keys([0, 1], [0.66, 0]) },
    }
    : {
      alpha: keys([0, 1], [0.18, 1.15], [0.78, 0]),
      p: { sweepTurn: spinSweep },
    };

  // ---- Opening: gentle settle onto the floor, handing off seamlessly to the standing loop at OPEN.
  const introSize = (u: number): number => quad * (0.68 + 0.32 * ease.outCubic(u));
  const introTurnOuter = (u: number): number => spin * (u - 1) * (OPEN / PERIOD);
  const introTurnGlyphs = (u: number): number => -spin * (u - 1) * (OPEN / PERIOD);
  const introTurnSweep = (u: number): number => sweep * (u - 1) * (OPEN / PERIOD);
  const introAlpha = flat ? 1 : fade(0.55, 0);

  fx.shape(runeCircles, {
    name: 'rings', loop: false, space: 'ground', dur: OPEN, size: introSize,
    color: 'primary', color2: 'core', color3: 'secondary', glow: 0.55, alpha: introAlpha,
    p: { ...baseCircles, spin: 0, turn: introTurnOuter, sweep: 0, sweepTurn: introTurnSweep },
    close: closeRings,
  });
  fx.shape(runeGlyphs, {
    name: 'runes', loop: false, space: 'ground', dur: OPEN, size: introSize,
    color: 'primary', color2: 'core', color3: 'secondary', glow: 0.7, alpha: introAlpha,
    p: { ...baseGlyphs, spin: 0, turn: introTurnGlyphs, sweep: 0, sweepTurn: introTurnSweep },
    close: closeRunes,
  });
  if (sweep !== 0) {
    fx.shape(runeSweep, {
      name: 'highlight', loop: false, space: 'ground', dur: OPEN, size: introSize,
      color: 'primary', color2: 'core', glow: 0.85, alpha: flat ? 1 : fade(0.8, 0),
      p: { ...baseSweep, sweep: 0, sweepTurn: introTurnSweep, strength: flat ? ramp(0.2, 1, ease.out) : 1 },
      close: closeSweep,
    });
  }

  // ---- Standing loop: counter-turning concentric circles and runes, travelling highlight, and very faint rising light.
  fx.shape(runeCircles, {
    name: 'rings', at: OPEN, space: 'ground', size: quad,
    color: 'primary', color2: 'core', color3: 'secondary', glow: 0.55,
    p: { ...baseCircles, spin, turn: 1, sweep, sweepTurn: 1 },
    close: closeRings,
  });
  fx.shape(runeGlyphs, {
    name: 'runes', at: OPEN, space: 'ground', size: quad,
    color: 'primary', color2: 'core', color3: 'secondary', glow: 0.75,
    p: { ...baseGlyphs, spin: -spin, turn: 1, sweep, sweepTurn: 1 },
    close: closeRunes,
  });
  if (sweep !== 0) {
    fx.shape(runeSweep, {
      name: 'highlight', at: OPEN, space: 'ground', size: quad,
      color: 'primary', color2: 'core', glow: 0.9,
      p: { ...baseSweep, sweep, sweepTurn: 1 },
      close: closeSweep,
    });
  }

  // Very faint low sheen rising off the floor ring (soft themes only, so flat themes stay crisp and unsmudged).
  if (soft) {
    const breathe = pulse(2);
    fx.shape(glow, {
      name: 'veil', pos: [0, 0.22 * rise], size: [R * 1.08, 0.34 * rise + 0.14],
      color: 'primary', color2: 'secondary', glow: 0.75,
      alpha: (u) => (calm ? 0.09 : 0.08 + 0.04 * breathe(u)),
      p: { radius: 0.9, power: 2.0 },
      close: { size: ramp(1, 1.08, ease.out), alpha: keys([0, 1], [0.8, 0]) },
    });
  }

  // Faint, calm motes lifting gently off the ring circumference. Max life (1 s) divides PERIOD (6 s) cleanly
  // and keeps buoyant elemental lift (such as fire) close to the floor ring.
  // Upward buoyancy uses negative gravity so a game's `gravity: 0` (top-down) reaches it.
  const moteColors: readonly Role[] = ['core', 'primary', 'secondary'];
  fx.sprites({
    name: 'wisp', sprite: 'mote', rate: fx.p.motes * fx.intensity, life: [0.6, 1],
    from: { shape: 'ring', r: R * (1 - band * 0.45) },
    dir: UP, spread: 0.24, speed: [0.22 * rise, 0.44 * rise], gravity: -0.75 * rise, drag: 1.15,
    size: [0.05, 0.08], sizeOver: keys([0, 0.2], [0.2, 1], [0.75, 0.75], [1, 0]),
    alpha: soft ? 0.55 : 0.9, alphaOver: fade(0.18, 0.4),
    wobble: calm ? undefined : { amp: 0.03, freq: 1.1 },
    color: moteColors, glow: 0.9,
    close: { size: keys([0, 1], [0.35, 0]) },
  });

  fx.light({
    name: 'light', pos: [0, 0.25], color: 'primary',
    intensity: calm ? 0.45 : (u) => 0.42 + 0.12 * pulse(2)(u),
    radius: R * 2.6,
    close: { alpha: keys([0, 1], [0.85, 0]) },
  });

  fx.sound('portal', { loop: true, volume: 0.32, pitch: 1.35 });
  fx.sound('sweep', { when: 'stop', volume: 0.45, pitch: 1.25 });
}

export default defineEffect({
  id: 'aura.rune-ring',
  title: 'Rune circle',
  category: 'aura',
  kind: 'glyph',
  objects: [],
  use: 'A character projects a steady aura to nearby allies: a calm counter-turning rune circle lies flat on the floor until stopped.',
  find: {
    en: ['rune circle', 'rune ring', 'aura ring', 'buff aura', 'magic aura', 'floor runes', 'ally aura', 'paladin aura', 'ward ring', 'glyph circle'],
    zh: ['符文光环', '符文阵', '光环', '增益光环', '脚底光环', '队友光环', '符文圈'],
  },
  events: ['buff.attack', 'buff.luck'],
  timing: 'loop',
  duration: PERIOD,
  release: RELEASE,
  attack: 0.3,
  extent: 1.9,
  // At radius 3 and rise 1.4, the swelling floor ring and rising motes reach about 3.8 units.
  extentMax: 4.0,
  elemental: true,
  params: {
    radius: { default: 1.3, min: 0.6, max: 3, about: 'Outer radius of the rune circle on the floor, in units; 1.3 frames a character cleanly.' },
    glyphs: { default: 12, min: 4, max: 20, about: 'Number of rune glyphs around the band between the two circles; rounded to a whole number.' },
    speed: {
      default: 1, min: -3, max: 3,
      about: 'Turns the outer circle and glyph band make in opposite directions per 6 s loop; 0 holds them still, negative reverses both. Rounded to a whole number.',
    },
    band: { default: 0.32, min: 0.18, max: 0.48, about: 'Width of the rune band between the outer and inner circles, as a share of the radius.' },
    thickness: { default: 1, min: 0.5, max: 2, about: 'Line weight of the circles and glyph strokes: 0.5 is delicate filigree, 2 is bold carved runes.' },
    sweep: {
      default: 2, min: 0, max: 4,
      about: 'Times the soft highlight travels round the ring each 6 s loop, lighting the glyphs in turn; 0 leaves them evenly lit. Rounded to a whole number.',
    },
    motes: { default: 6, min: 0, max: 24, about: 'Faint motes of light rising gently off the ring per second; 0 keeps the aura flat on the floor.' },
    rise: { default: 0.55, min: 0.2, max: 1.4, about: 'How high the faint light and motes rise off the ring, in units.' },
  },
  variants: {
    blessing: {
      about: 'A warm golden aura with sixteen delicate runes, a slow highlight and gentle rising motes, for a paladin or hymn.',
      colors: ['#ffd94a', '#e88b1a', '#fff6cf'],
      params: { glyphs: 16, thickness: 0.75, sweep: 1, motes: 12, rise: 0.9 },
    },
    curse: {
      about: 'A crimson hex ring with six bold reverse-turning runes, a wide band and no rising light, for a debuff or dark ward.',
      colors: ['#ff3b5c', '#7a0d2e', '#ffb3c1'],
      params: { glyphs: 6, speed: -2, band: 0.44, thickness: 1.75, motes: 0 },
      parts: { wisp: { off: true }, veil: { off: true } },
    },
    arcane: {
      about: 'A wide violet-and-cyan grand seal with twenty tight runes and a brisk highlight, for a boss or wide team aura.',
      colors: ['#8c52ff', '#311b92', '#4ef2ff'],
      params: { radius: 2.3, glyphs: 20, band: 0.24, sweep: 4, motes: 16 },
    },
    still: {
      about: 'A quiet, unmoving inscribed ring on the floor with no sweeping highlight or rising motes, for a subtle passive zone.',
      params: { speed: 0, sweep: 0, motes: 0, thickness: 0.7 },
      parts: { highlight: { off: true }, wisp: { off: true }, veil: { off: true } },
      volume: 0.4,
    },
    pastelGlitter: {
      about: 'A soft highlight turns slowly around a circle of pink, lilac and mint glitter.',
      colors: ['#ff91ca', '#b295ff', '#91ffdf'],
      speed: 0.48, density: 3, intensity: 2, glow: 1.15,
      params: { band: 0.18, thickness: 0.5, sweep: 1, motes: 24, rise: 0.32 },
      parts: { runes: { off: true }, rings: { brightness: 0.4 }, veil: { off: true }, wisp: { size: 1.9 } },
    },
    compact: {
      about: 'A small, brisk ring of eight bold runes that fits tightly under a minion or summoned unit.',
      params: { radius: 0.75, glyphs: 8, speed: 2, thickness: 1.4, band: 0.36, motes: 4 },
    },
    hitCounter: {
      about: 'A steady, bright cyan floor ring whose bold runes hold still while a fast highlight sweeps round them like a hit tally.',
      colors: ['#35f4ff', '#0a4c8c', '#f5ffff'],
      glow: 1.25, intensity: 1.4,
      params: { radius: 1.1, glyphs: 12, speed: 0, band: 0.38, thickness: 2, sweep: 4, motes: 0 },
      parts: { veil: { off: true }, wisp: { off: true }, runes: { glow: 1.25 }, highlight: { glow: 1.25 } },
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
