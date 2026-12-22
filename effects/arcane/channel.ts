import { clamp01, defineEffect, ease, fade, keys, pulse, TAU } from '../../core/index.ts';
import type { Fx, Role } from '../../core/index.ts';
import { glow, ring } from '../../shapes/basic.ts';
import { runeRing } from '../../shapes/rune-ring.ts';

type Params =
  | 'ringCount'
  | 'ringSize'
  | 'moteRate'
  | 'glyphRate'
  | 'spin'
  | 'tilt'
  | 'runeDensity'
  | 'pulse'
  | 'bandWidth';

const UP = Math.PI / 2;
/** 2 s period: 30 drawings at 15 fps (toon) and 24 at 12 fps (pixel), and 3 beats = one pulse every 0.667 s. */
const PERIOD = 2;
/** Seconds the rings take to unfold at the start within their continuous loop. */
const OPEN = 0.28;
/** Seconds the spin-out and glyph break take after stop(). */
const RELEASE = 0.65;
/** Major radius of each rune ring inside its quad, leaving margin for band width and bloom. */
const RING_R = 0.78;

interface RingLayout {
  rMul: number;
  tiltMul: number;
  roll: number;
  dir: 1 | -1;
  runeMul: number;
  color: Role;
  color2: Role;
  color3: Role;
  facing: readonly [number, number, number];
  zOff: number;
}

const RING_LAYOUTS: readonly RingLayout[] = [
  // Inner near-equatorial ring wrapping the caster's hands
  { rMul: 0.62, tiltMul: 0.86, roll: 0.14, dir: 1, runeMul: 0.75, color: 'primary', color2: 'core', color3: 'secondary', facing: [0.12, 0.44, 0.89], zOff: 0.06 },
  // Middle ascending diagonal ring
  { rMul: 0.94, tiltMul: 0.96, roll: 0.78, dir: -1, runeMul: 1.0, color: 'secondary', color2: 'core', color3: 'primary', facing: [-0.58, 0.36, 0.73], zOff: -0.09 },
  // Outer descending diagonal ring crossing the middle ring
  { rMul: 1.24, tiltMul: 1.02, roll: -0.76, dir: 1, runeMul: 1.25, color: 'primary', color2: 'accent', color3: 'secondary', facing: [0.58, -0.34, 0.74], zOff: 0.12 },
  // Optional fourth meridian ring for high-power rituals
  { rMul: 1.46, tiltMul: 0.82, roll: 1.46, dir: -1, runeMul: 1.45, color: 'accent', color2: 'core', color3: 'secondary', facing: [0.08, -0.62, 0.78], zOff: -0.14 },
];

/** Close size for a standing ring: flares outward as it spins out, then collapses cleanly to zero. */
function ringCloseSize(e: number): number {
  if (e < 0.30) return 1 + 0.12 * ease.out(e / 0.30);
  if (e < 0.56) return 1.12 * (1 - ease.in((e - 0.30) / 0.26));
  return 0;
}

/** Shared builder; `calm` is the reduced-motion version: rings hold steady, motes drift smoothly inward, no shake. */
function make(fx: Fx<Params>, calm: boolean): void {
  const R = fx.p.ringSize;
  const k = Math.sqrt(fx.intensity);
  const count = Math.round(fx.p.ringCount);
  const baseSpin = calm ? 0 : Math.round(fx.p.spin);
  const streamDir = baseSpin < 0 ? -1 : 1;
  const tiltBase = fx.p.tilt;
  const runeBase = fx.p.runeDensity;
  const bandScale = fx.p.bandWidth;
  const pulseAmt = fx.p.pulse;
  const moteRate = fx.p.moteRate * fx.intensity;
  const glyphRate = fx.p.glyphRate * fx.intensity;

  const soft = fx.look.edge > 0.2;
  const flat = fx.look.solid > 0;
  const chunk = fx.look.chunk;
  // Soft light pulses every 0.667 s (3 beats per 2 s period).
  const beat = pulse(3);
  const basePhase = fx.rand.next();

  // Standing particles shrink cleanly on stop so flat/pixel themes never show stray faded specks or checkers.
  const shrinkOut = { size: keys([0, 1], [0.28, 0]) };
  const rimClose = keys([0, 1], [0.18, 0.9], [0.36, 0]);
  const glyphClose = keys([0, 1], [0.16, 1.15], [0.44, 0]);

  // ---- 1. Soft focal pulse at the caster's hands (every 0.667 s) ----
  if (soft) {
    fx.shape(glow, {
      name: 'pulse',
      facing: 'camera',
      pos: [0, 0, -0.14 * R],
      size: (u) => R * (0.48 + 0.5 * pulseAmt * beat(u)),
      color: 'primary',
      color2: 'core',
      glow: 1,
      alpha: (u) => clamp01(0.24 + 0.42 * clamp01(pulseAmt * 0.65) * beat(u)),
      p: { power: 1.55 },
      close: { size: keys([0, 1], [0.44, 0]), alpha: keys([0, 1], [0.44, 0]) },
    });
  }
  // Crisp focal halo ring between the hands so the 0.66 s pulse reads clearly in toon, pixel and on light backgrounds.
  fx.shape(ring, {
    name: 'pulse',
    facing: 'upright',
    pos: [0, 0, 0],
    size: (u) => R * (0.24 + 0.2 * pulseAmt * beat(u)),
    color: 'primary',
    color2: 'core',
    glow: soft ? 1 : 0.2,
    alpha: flat ? 1 : (u) => clamp01(0.45 + 0.55 * clamp01(0.2 + 0.8 * clamp01(pulseAmt * 0.6) * beat(u))),
    p: {
      radius: 0.62,
      width: (u) => (0.10 + 0.09 * pulseAmt * beat(u)) * Math.min(1.5, chunk),
      bloom: soft ? 1 : 0,
    },
    close: { size: keys([0, 1], [0.36, 0]) },
  });
  fx.light({
    name: 'pulse',
    color: 'primary',
    intensity: (u) => 0.5 + 0.6 * pulseAmt * beat(u),
    radius: R * 3.0,
    close: { alpha: keys([0, 1], [0.44, 0]) },
  });

  // ---- 2. Tilted, crossing rune rings around the caster's hands ----
  for (let i = 0; i < count; i += 1) {
    const spec = RING_LAYOUTS[i];
    if (spec) {
      const radius = R * spec.rMul;
      const quad = radius / RING_R;
      const ringTilt = Math.min(0.95, Math.max(0.28, tiltBase * spec.tiltMul));
      const runes = Math.max(5, Math.round(runeBase * spec.runeMul));
      const ringSpin = baseSpin * spec.dir;
      const phase = (basePhase + i * 0.29) % 1;
      const bandW = (0.155 + (i === 0 ? 0.025 : 0)) * bandScale;
      const lineW = (soft ? 1.0 : 1.05 * chunk) * (0.85 + 0.15 * bandScale);
      const ringParams = {
        radius: RING_R,
        opening: OPEN,
        winding: ringSpin === 0 ? 0 : 0.2 * spec.dir,
        width: bandW,
        tilt: ringTilt,
        runes,
        phase,
        rim: 1,
        glyph: 1,
        band: soft ? 0.18 : 0,
        line: lineW,
        bloom: soft ? 1 : 0,
      };

      // Subtle periodic axis rocking so the armillary rings feel alive and suspended; exact match at u = 0 and u = 1.
      const rockAmp = calm ? 0 : 0.065 * spec.dir;
      const standRot = (u: number): number => spec.roll + rockAmp * Math.sin(u * TAU);

      // A single band carries the opening and the full loop so a custom picture stays on it at every speed.
      // Standing ring: turns continuously; on stop, accelerates outward and fractures as its rim and runes dissolve.
      const spinOut = (e: number): number =>
        1 + (calm ? 0 : (ringSpin !== 0 ? ringSpin : spec.dir) * (RELEASE / PERIOD) * (e + 2.4 * e * e));
      fx.shape(runeRing, {
        name: 'rings',
        facing: spec.facing,
        pos: [0, 0, spec.zOff * R],
        size: quad,
        rot: standRot,
        color: spec.color,
        color2: spec.color2,
        color3: spec.color3,
        glow: soft ? 0.8 : 0.15,
        p: { ...ringParams, spin: ringSpin, turn: 1 },
        close: {
          size: ringCloseSize,
          p: { turn: spinOut, rim: rimClose, glyph: glyphClose },
        },
      });
    }
  }

  // ---- 3. Curved inward spiral streams feeding the hands ----
  if (fx.p.moteRate > 0) {
    const ribbonW = (0.068 + 0.028 * Math.min(1, fx.p.moteRate / 24)) * Math.sqrt(R) * Math.min(1.4, chunk);
    const spiralTurn = streamDir * 2.6;
    for (let arm = 0; arm < 3; arm += 1) {
      const armAngle = basePhase * TAU + (arm * TAU) / 3;
      // Keep each arm on its own clock. Its half-turn may reset only when both ends meet at zero width.
      const offset = arm / 3;
      const localU = (u: number): number => (u + offset) % 1;
      const ribbonHead = (u: number): number => Math.min(1, localU(u) * 1.45);
      const ribbonTail = (u: number): number => Math.min(1, Math.max(0, localU(u) * 1.45 - 0.45));
      fx.ribbon({
        name: 'streams',
        dur: 1,
        segments: 22,
        path: (s, u) => {
          const rad = R * (1.46 * (1 - s) + 0.10 * s);
          const ang = armAngle + spiralTurn * s + (calm ? 0 : streamDir * localU(u) * TAU * 0.5);
          const z = Math.sin(ang + arm * 2.094) * rad * 0.56 * (1 - 0.82 * s);
          return [Math.cos(ang) * rad, Math.sin(ang) * rad * (0.74 + 0.26 * tiltBase), z];
        },
        head: calm ? 0.86 : ribbonHead,
        tail: calm ? 0.12 : ribbonTail,
        width: calm
          ? (u) => ribbonW * (0.65 + 0.35 * pulse(1)(u))
          : (u) => ribbonW * Math.sin(localU(u) * Math.PI),
        taper: (s) => Math.sin(s * Math.PI),
        color: ['secondary', 'primary', 'core'],
        alpha: flat ? 0.96 : 0.88,
        glow: soft ? 0.95 : 0.2,
        // Width pinches to zero while opaque so flat themes see no grey fade, then alpha drops cleanly to zero.
        close: { size: keys([0, 1], [0.26, 0]), alpha: keys([0, 1], [0.26, 1], [0.28, 0]) },
      });
    }

    // Spiralling mote stream: born outside the rings, orbiting smoothly inward along curved paths to the hands.
    fx.sprites({
      name: 'streams',
      sprite: 'mote',
      rate: moteRate,
      life: [0.65, 1.0],
      from: { shape: 'ring', r: R * 1.44 },
      depthOffset: (p) => (p.r[3] - 0.5) * 1.8 * R * (1 - p.u ** 1.28),
      speed: 0,
      orbit: calm ? 0 : [streamDir * 2.2, streamDir * 3.4],
      pull: { to: [0, 0], over: (u) => u ** 1.28 },
      size: [0.068, 0.115],
      sizeOver: keys([0, 0.18], [0.16, 1], [0.84, 0.72], [1, 0.2]),
      alphaOver: fade(0.08, 0.22),
      color: ['accent', 'primary', 'core'],
      glow: 1,
      close: shrinkOut,
    });
  }

  // ---- 4. Drifting arcane glyphs rising off the rings (real buoyancy via negative gravity) ----
  if (fx.p.glyphRate > 0) {
    const rise = 0.92 + 0.2 * R;
    fx.sprites({
      name: 'glyphs',
      sprite: 'diamond',
      rate: glyphRate * 0.65,
      life: [0.8, 1.0],
      from: { shape: 'box', w: R * 1.9, h: R * 0.65, at: [0, R * 0.44] },
      depthOffset: (p) => (p.r[3] - 0.5) * 1.6 * R,
      dir: UP,
      spread: 0.3,
      speed: [0.48 * rise, 0.82 * rise],
      gravity: -1.25 * rise,
      drag: 0.35,
      wobble: calm ? undefined : { amp: 0.08, freq: 1.1 },
      size: [0.085, 0.135],
      aspect: [1.15, 1.55],
      rot: [-0.22, 0.22],
      spin: calm ? 0 : [-1.2, 1.2],
      sizeOver: keys([0, 0.25], [0.15, 1], [0.78, 0.88], [1, 0.12]),
      alphaOver: fade(0.1, 0.28),
      color: ['core', 'primary', 'secondary'],
      glow: 0.95,
      close: shrinkOut,
    });
    fx.sprites({
      name: 'glyphs',
      sprite: 'star',
      rate: glyphRate * 0.35,
      life: [0.75, 1.0],
      from: { shape: 'box', w: R * 1.6, h: R * 0.6, at: [0, R * 0.48] },
      depthOffset: (p) => (p.r[3] - 0.5) * 1.6 * R,
      dir: UP,
      spread: 0.26,
      speed: [0.52 * rise, 0.88 * rise],
      gravity: -1.15 * rise,
      drag: 0.3,
      wobble: calm ? undefined : { amp: 0.06, freq: 0.95 },
      size: [0.078, 0.125],
      rot: [0, TAU],
      spin: calm ? 0 : [-1.8, 1.8],
      sizeOver: keys([0, 0.25], [0.15, 1], [0.76, 0.85], [1, 0.12]),
      alphaOver: fade(0.1, 0.28),
      color: ['core', 'accent', 'primary'],
      glow: 1,
      close: shrinkOut,
    });
  }

  // ---- 5. Stop ending: rings spin out (via close above) and break into scattering glyphs ----
  const breakShrink = keys([0, 0.85], [0.18, 1.15], [0.76, 0.9], [1, 0]);
  const breakDiamonds = (12 + fx.p.glyphRate * 0.7) * k;
  const breakStars = (7 + fx.p.glyphRate * 0.4) * k;
  fx.sprites({
    name: 'glyphs',
    when: 'stop',
    sprite: 'diamond',
    count: breakDiamonds,
    emit: 0.05,
    life: [0.22, 0.31],
    from: { shape: 'ring', r: R * 0.92 },
    depthOffset: (p) => (p.r[3] - 0.5) * 1.8 * R * p.u,
    speed: calm ? [0.45, 0.95] : [1.15, 2.2],
    orbit: calm ? 0 : [streamDir * 2.4, streamDir * 3.8],
    drag: 3.0,
    gravity: -0.75,
    size: [0.085, 0.135],
    aspect: [1.15, 1.55],
    rot: [0, TAU],
    spin: calm ? 0 : [-4, 4],
    sizeOver: breakShrink,
    alphaOver: fade(0.04, 0.12),
    color: ['core', 'primary', 'accent'],
    glow: 1,
  });
  fx.sprites({
    name: 'glyphs',
    when: 'stop',
    sprite: 'star',
    count: breakStars,
    emit: 0.05,
    life: [0.20, 0.29],
    from: { shape: 'ring', r: R * 0.62 },
    depthOffset: (p) => (p.r[3] - 0.5) * 1.6 * R * p.u,
    speed: calm ? [0.35, 0.8] : [0.85, 1.75],
    orbit: calm ? 0 : [-streamDir * 1.8, -streamDir * 3.0],
    drag: 3.2,
    gravity: -0.6,
    size: [0.075, 0.12],
    rot: [0, TAU],
    spin: calm ? 0 : [-5, 5],
    sizeOver: breakShrink,
    alphaOver: fade(0.04, 0.12),
    color: ['core', 'accent', 'secondary'],
    glow: 1,
  });

  if (soft) {
    fx.shape(glow, {
      name: 'pulse',
      when: 'stop',
      dur: 0.22,
      size: R * 0.75,
      color: 'accent',
      color2: 'core',
      glow: 1,
      alpha: keys([0, 0.55], [0.25, 0.72], [1, 0]),
      p: { power: 1.4 },
    });
  }

  // ---- Sound & gentle camera feel ----
  fx.sound('charge', { loop: true, volume: 0.55, pitch: 1.05 });
  fx.sound('sparkle', { volume: 0.42, pitch: 1.15 });
  fx.sound('sparkle', { when: 'stop', volume: 0.58, pitch: 1.32 });
  fx.sound('whoosh', { when: 'stop', volume: 0.38, pitch: 1.2 });
  if (!calm) {
    fx.feel({ zoom: 0.012 });
    fx.feel({ when: 'stop', shake: 0.04 });
  }
}

export default defineEffect({
  id: 'arcane.channel',
  kind: 'rings',
  title: 'Channeling',
  category: 'arcane',
  use: 'A caster holds and concentrates a spell: play at the caster\'s hands while channelling and stop it when the spell finishes or breaks.',
  find: {
    en: ['channel', 'channeling', 'arcane channeling', 'spell focus', 'rune rings', 'casting loop', 'mana focus', 'ritual', 'concentrate'],
    zh: ['引导施法', '奥术引导', '符文环', '蓄力施法', '持续吟唱', '法术专注'],
  },
  events: ['charge.gather'],
  timing: 'sustained',
  duration: PERIOD,
  release: RELEASE,
  attack: 0.25,
  extent: 2.35,
  // At ringCount 4 and ringSize 2.0, the fourth ring quad reaches 2.92 / 0.78 = 3.74 and flares to ~4.7 on stop.
  extentMax: 4.8,
  elemental: true,
  params: {
    ringCount: { default: 3, min: 1, max: 4, about: 'Number of tilted crossing rune rings turning around the hands; rounded to a whole number.' },
    ringSize: { default: 1.15, min: 0.6, max: 2.0, about: 'Base radius of the rune rings in units; 1.15 frames a character\'s hands.' },
    moteRate: { default: 18, min: 0, max: 48, about: 'Motes spiralling inward along curved streams per second; 0 removes the streams.' },
    glyphRate: { default: 8, min: 0, max: 24, about: 'Arcane glyphs drifting upward off the rings per second, and how many break off on stop.' },
    spin: {
      default: 1,
      min: -2,
      max: 2,
      about: 'Full turns each ring makes every 2 s; 0 holds them still, negative turns them the other way. Rounded to a whole number.',
    },
    tilt: { default: 0.54, min: 0.3, max: 0.9, about: 'Perspective tilt of the rings: 0.3 is steeply angled edge-on, 0.9 nearly face-on.' },
    runeDensity: { default: 12, min: 6, max: 20, about: 'Runes inscribed around the middle ring; inner and outer rings scale in proportion.' },
    pulse: { default: 1, min: 0, max: 2, about: 'Strength of the soft focal light pulsing every 0.66 s at the hands; 0 holds it calm.' },
    bandWidth: { default: 1, min: 0.5, max: 1.8, about: 'Width of the rune bands and size of their inscribed runes.' },
  },
  variants: {
    eldritch: {
      about: 'Forbidden emerald-and-violet channeling: four steeply tilted, tightly inscribed rings turning backward with dense spiral streams.',
      colors: ['#2ef2a4', '#6d2bff', '#c8ffe8'],
      params: { ringCount: 4, tilt: 0.36, spin: -2, runeDensity: 18, moteRate: 34, bandWidth: 1.25 },
    },
    holy: {
      about: 'A serene golden invocation: two broad, face-on rings turning slowly with abundant rising glyphs and a warm rhythmic pulse.',
      colors: ['#ffd447', '#ff9b26', '#fff7d6'],
      speed: 0.75,
      shapes: { mote: 'star' },
      params: { ringCount: 2, tilt: 0.82, runeDensity: 8, bandWidth: 1.45, glyphRate: 18, pulse: 1.7 },
    },
    compact: {
      about: 'A tight cantrip focus between the hands: two small, fine-lined rings with light motes and no upward glyph drift.',
      params: { ringCount: 2, ringSize: 0.68, bandWidth: 0.7, moteRate: 10, pulse: 0.6 },
      parts: { glyphs: { off: true } },
      volume: 0.65,
    },
    grand: {
      about: 'A massive ritual summoning: four wide crimson-gold rune rings, dense spiralling streams and a bold focal pulse.',
      colors: ['#ff4a7a', '#8c1bff', '#ffe066'],
      params: { ringCount: 4, ringSize: 1.85, moteRate: 40, glyphRate: 20, bandWidth: 1.5, pulse: 1.8 },
      pitch: 0.8,
    },
    still: {
      about: 'A calm scholar meditation: frozen, face-on rune rings holding steady around the hands with gentle rising glyphs and no inward streams.',
      colors: ['#6be0ff', '#3266d6', '#e0f8ff'],
      params: { spin: 0, tilt: 0.76, pulse: 0.3, glyphRate: 14, moteRate: 0 },
      parts: { streams: { off: true } },
      volume: 0.5,
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
