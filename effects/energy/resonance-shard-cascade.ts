import { defineEffect, ease, fade, keys } from '../../core/index.ts';
import type { Fx, Vec2 } from '../../core/index.ts';
import {
  anvilStrikeStar,
  forgingHammerHead,
  tuningAnvilBlock,
  tuningWaveFan,
} from '../../shapes/energy-resonance-shard-cascade.ts';

type Params =
  | 'strikeForce'
  | 'emberCount'
  | 'fanSpread'
  | 'anvilScale'
  | 'hangDrag'
  | 'resonanceRings'
  | 'shardCount'
  | 'anvilGlow';

// Crisp percussive forge beat: hammer strike (0..0.16 s) -> shockwave & wide suspended ember fan (0.16..1.05 s) -> shimmer fade (1.05..1.36 s).
const DUR = 1.36;
const HIT = 0.16;

function make(fx: Fx<Params>, calm: boolean): void {
  const force = fx.p.strikeForce;
  const embers = Math.round(fx.p.emberCount * fx.intensity);
  const spread = fx.p.fanSpread;
  const aScale = fx.p.anvilScale;
  const hang = fx.p.hangDrag;
  const ringStr = fx.p.resonanceRings;
  const shards = Math.round(fx.p.shardCount * fx.intensity);
  const glowAmt = fx.p.anvilGlow;
  const phase = fx.rand.next();

  const soft = fx.look.edge > 0.2;
  const flat = fx.look.solid > 0;
  const pix = fx.look.theme.pixel > 0;
  const chunk = fx.look.chunk;
  const pixScale = pix ? 0.72 : 1;

  // Anvil anchored slightly below center so the wide upward fan of hanging embers & resonance waves fills the frame heroically.
  const anvilY = -0.62;
  const anvilQuad = aScale * 1.24;
  const crownX = 0.04 * aScale;
  const crownY = anvilY + 0.42 * aScale;

  // Subtle anvil recoil right on impact.
  const anvilPos = (u: number): Vec2 => {
    const t = u * 1.2;
    if (t < HIT || calm) return [0, anvilY];
    const dt = (t - HIT) / 0.18;
    const dip = dt < 1 ? Math.sin(dt * Math.PI) * 0.06 * Math.min(1.4, force) : 0;
    return [0, anvilY - dip];
  };

  // ---- 1. Horned bronze tuning anvil (`tuningAnvil`) ----
  fx.shape(tuningAnvilBlock, {
    name: 'tuningAnvil',
    at: 0,
    dur: 1.2,
    pos: anvilPos,
    size: anvilQuad,
    color: 'primary',
    color2: 'secondary',
    color3: 'accent',
    glow: soft ? 0.44 : 0,
    alpha: flat ? 1 : fade(0.05, 0.2),
    p: {
      heat: (u) => {
        const t = u * 1.2;
        if (t < HIT) return 0.18 * glowAmt;
        const cool = Math.max(0, 1 - (t - HIT) / 0.98);
        return glowAmt * (0.24 + 1.02 * ease.outCubic(cool));
      },
      open: keys([0, 0.8], [0.08, 1], [0.78, 1], [0.95, 0], [1, 0]),
      phase,
    },
  });

  // ---- 2. Descending & rebounding smith's forging hammer (`strikeHammer`) ----
  const hammerPos = (u: number): Vec2 => {
    const t = u * 0.6;
    if (t <= HIT) {
      const k = ease.in(t / HIT);
      return [
        crownX - 0.24 * aScale - 0.4 * (1 - k),
        crownY + 0.28 * aScale + 0.72 * (1 - k),
      ];
    }
    const reb = Math.min(1, (t - HIT) / 0.44);
    const lift = ease.outCubic(reb);
    return [
      crownX - 0.24 * aScale - 0.28 * lift,
      crownY + 0.28 * aScale + 0.48 * lift,
    ];
  };
  const hammerRot = (u: number): number => {
    const t = u * 0.6;
    if (t <= HIT) return 0.68 * (1 - ease.in(t / HIT)) - 0.08;
    const reb = Math.min(1, (t - HIT) / 0.44);
    return -0.08 + 0.42 * ease.outCubic(reb);
  };

  fx.shape(forgingHammerHead, {
    name: 'strikeHammer',
    at: 0,
    dur: 0.6,
    pos: hammerPos,
    rot: hammerRot,
    size: aScale * 1.04,
    color: 'primary',
    color2: 'secondary',
    color3: 'accent',
    glow: soft ? 0.36 : 0,
    alpha: flat ? 1 : fade(0.06, 0.24),
    p: {
      heat: (u) => (u * 0.6 < HIT ? 0.15 : 1.15 * glowAmt * Math.max(0, 1 - (u * 0.6 - HIT) / 0.4)),
      open: keys([0, 0.72], [0.1, 1], [0.72, 1], [0.94, 0], [1, 0]),
    },
  });

  // ---- 3. Swift downward hammer swing trail (`hammerArc`) ----
  const arcW = (0.09 + 0.045 * force) * (0.75 + 0.25 * aScale) * (flat ? 1.06 : 1);
  fx.ribbon({
    name: 'hammerArc',
    at: 0,
    dur: 0.36,
    path: (s, u): Vec2 => {
      const tip = Math.min(1, u / 0.45);
      const frac = s * tip;
      const ang = 2.22 - frac * 0.92;
      const r = (0.94 + 0.25 * force) * aScale;
      return [
        crownX - 0.14 * aScale + Math.cos(ang) * r,
        crownY - 0.1 * aScale + Math.sin(ang) * r,
      ];
    },
    width: (u) => arcW * keys([0, 0.25], [0.32, 1], [0.68, 0.72], [0.94, 0], [1, 0])(u),
    taper: (s) => Math.sin(s * Math.PI) ** 0.65,
    color: ['secondary', 'primary', 'accent', 'core'],
    alpha: keys([0, 1], [0.94, 1], [0.98, 0], [1, 0]),
    glow: soft ? 0.85 : 0.16,
    segments: 18,
  });

  // ---- 4. Anvil contact impact star flash & dynamic forge light (`impactFlash`) ----
  fx.shape(anvilStrikeStar, {
    name: 'impactFlash',
    at: HIT - 0.01,
    dur: 0.32,
    pos: [crownX, crownY],
    size: (0.76 + 0.44 * force) * (0.8 + 0.2 * aScale),
    color: 'primary',
    color2: 'secondary',
    color3: 'accent',
    glow: soft ? 0.94 : 0.18,
    alpha: flat ? 1 : fade(0.06, 0.32),
    p: {
      open: keys([0, 0.22], [0.18, 1.08], [0.64, 0.64], [0.92, 0], [1, 0]),
      phase,
    },
  });
  fx.light({
    name: 'impactFlash',
    at: HIT - 0.01,
    dur: 0.68,
    pos: [crownX, crownY + 0.1],
    color: 'accent',
    intensity: keys([0, 0.2], [0.08, 1.25 * glowAmt], [0.45, 0.55 * glowAmt], [1, 0]),
    radius: (2.0 + 0.9 * force) * aScale,
  });

  // ---- 5. Expanding acoustic tuning wave fan above the anvil (`resonanceWaves`) ----
  if (ringStr > 0) {
    fx.shape(tuningWaveFan, {
      name: 'resonanceWaves',
      at: HIT,
      dur: 0.84,
      pos: [crownX, crownY + 0.52],
      size: (1.28 + 0.56 * force) * (0.78 + 0.22 * ringStr),
      color: 'primary',
      color2: 'secondary',
      color3: 'accent',
      glow: soft ? 0.8 : 0.16,
      alpha: flat ? 1 : fade(0.08, 0.28),
      p: {
        strength: ringStr,
        open: keys([0, 0.12], [0.18, 1], [0.72, 0.88], [0.9, 0], [1, 0]),
        phase,
      },
    });
  }

  // ---- 6. Wide fan of sparks that blast outward and hang shimmering for a heartbeat (`sparkFan`) ----
  // High initial launch velocity + strong air drag (`hang`) throws a wide airy fan that brakes sharply mid-air and shimmers!
  const sparkSizeOver = pix
    ? keys([0, 0.52], [0.14, 1], [0.76, 0.86], [1, 0])
    : keys([0, 0.36], [0.14, 1], [0.76, 0.84], [1, 0]);
  const sparkAlphaOver = pix ? undefined : fade(0.05, 0.3);
  const sparkSpeedMin = 2.7 + 1.85 * force;
  const sparkSpeedMax = 4.6 + 2.85 * force;

  if (embers > 0) {
    // Fast streak-sparks fanning wide & high off the anvil face, braking to hang suspended before gently dropping.
    fx.sprites({
      name: 'sparkFan',
      at: HIT,
      sprite: 'spark',
      count: Math.max(5, Math.round(embers * 0.6)),
      emit: 0.05,
      life: [0.68, 1.06],
      from: { shape: 'line', from: [crownX - 0.18 * aScale, crownY], to: [crownX + 0.2 * aScale, crownY] },
      dir: Math.PI / 2,
      spread,
      speed: [sparkSpeedMin, sparkSpeedMax],
      gravity: 0.65,
      drag: hang,
      aspect: [1.5, 2.8],
      rot: 'velocity',
      wobble: { amp: calm ? 0.03 : 0.15, freq: 3.6 },
      size: [0.062 * Math.sqrt(chunk) * pixScale, 0.112 * Math.sqrt(chunk) * pixScale],
      sizeOver: sparkSizeOver,
      alphaOver: sparkAlphaOver,
      color: ['core', 'accent', 'primary', 'secondary'],
      glow: soft ? 0.94 : 0.18,
    });
    // Shimmering heartbeat ember flares hanging suspended in the outer arc before dissolving.
    fx.sprites({
      name: 'sparkFan',
      at: HIT + 0.03,
      sprite: 'flare',
      count: Math.max(4, Math.round(embers * 0.4)),
      emit: 0.07,
      life: [0.68, 1.04],
      from: { shape: 'arc', r: 0.2 * aScale, a0: 0.2, a1: Math.PI - 0.2, at: [crownX, crownY] },
      dir: Math.PI / 2,
      spread: spread * 0.98,
      speed: [sparkSpeedMin * 0.92, sparkSpeedMax * 1.02],
      gravity: -0.35,
      drag: hang * 1.18,
      wobble: { amp: calm ? 0.03 : 0.16, freq: 2.8 },
      size: [0.058 * Math.sqrt(chunk) * pixScale, 0.105 * Math.sqrt(chunk) * pixScale],
      sizeOver: pix
        ? keys([0, 0.45], [0.22, 1], [0.76, 0.86], [1, 0])
        : keys([0, 0.25], [0.24, 1], [0.7, 0.94], [1, 0]),
      alphaOver: sparkAlphaOver,
      color: ['core', 'accent', 'primary'],
      glow: 1,
    });
  }

  // ---- 7. Faceted resonant tuning shards leaping & cascading back down under gravity (`resonanceShards`) ----
  const shardSizeOver = pix
    ? keys([0, 0.52], [0.16, 1], [0.74, 0.84], [1, 0])
    : keys([0, 0.4], [0.16, 1], [0.76, 0.78], [1, 0]);
  const shardAlphaOver = pix ? undefined : fade(0.06, 0.28);

  if (shards > 0) {
    fx.sprites({
      name: 'resonanceShards',
      at: HIT,
      sprite: 'shard',
      count: shards,
      emit: 0.05,
      life: [0.56, 0.92],
      from: { shape: 'disc', r: 0.16 * aScale, at: [crownX, crownY + 0.06] },
      dir: Math.PI / 2,
      spread: Math.min(2.6, spread * 0.88),
      speed: [1.85 + 1.25 * force, 3.0 + 1.95 * force],
      gravity: 2.55,
      drag: Math.max(0.75, hang * 0.42),
      spin: [-7.5, 7.5],
      size: [0.066 * Math.sqrt(chunk) * pixScale, 0.125 * Math.sqrt(chunk) * pixScale],
      sizeOver: shardSizeOver,
      alphaOver: shardAlphaOver,
      color: ['accent', 'primary', 'secondary'],
      glow: soft ? 0.72 : 0.14,
    });
  }

  // ---- Sound & camera feel ----
  fx.feel({
    shake: calm ? 0.04 : 0.08 * force,
    zoom: calm ? 0.008 : 0.016 * force,
    hitstop: calm ? 0 : 0.025,
  });
  fx.sound('whoosh', { at: 0.02, pitch: 1.05, volume: 0.34 });
  fx.sound('heavy', { at: HIT, pitch: 1.28, volume: 0.54 });
  fx.sound('sparkle', { at: HIT + 0.04, pitch: 1.35, volume: 0.48 });
}

export default defineEffect({
  id: 'energy.resonance-shard-cascade',
  title: 'Resonance Shard Cascade',
  category: 'energy',
  kind: 'rings',
  objects: ['tuningAnvil', 'strikeHammer'],
  source: 'resonance-shard-cascade/tuning-anvil-first-strike',
  use: 'A forging hammer strikes a horned bronze tuning anvil, sending concentric harmonic rings and a wide fan of shimmering embers and resonant shards upward that hang suspended for a heartbeat before fading.',
  find: {
    en: [
      'resonance shard cascade',
      'tuning anvil strike',
      'forge anvil sparks',
      'hammer anvil blow',
      'blacksmith sparks',
      'hanging embers',
      'sound magic forge',
      'harmonic anvil',
    ],
    zh: ['共鸣碎片瀑', '调音砧首击', '锻造火花', '铁砧锤击', '悬停火星', '声魔铁砧', '共鸣波纹'],
  },
  events: ['hit.heavy', 'attack.heavy', 'spell.cast'],
  timing: 'once',
  duration: DUR,
  extent: 2.45,
  extentMax: 4.35,
  elemental: true,
  params: {
    strikeForce: {
      default: 1.15,
      min: 0.45,
      max: 2.0,
      about: 'Force of the hammer blow, driving spark fan reach, tuning ring expansion and strike impact.',
    },
    emberCount: {
      default: 34,
      min: 0,
      max: 68,
      about: 'Number of shimmering embers and sparks thrown outward in the hanging anvil fan; 0 for none.',
    },
    fanSpread: {
      default: 1.95,
      min: 0.7,
      max: 2.8,
      about: 'Angular width of the outward spark and shard fan leaping off the struck anvil face, in radians.',
    },
    anvilScale: {
      default: 1.0,
      min: 0.6,
      max: 1.45,
      about: 'Scale of the horned bronze tuning anvil and descending forging hammer head.',
    },
    hangDrag: {
      default: 3.2,
      min: 1.2,
      max: 5.2,
      about: 'Air drag braking the thrown embers mid-air so they hang shimmering for a heartbeat before falling.',
    },
    resonanceRings: {
      default: 1.0,
      min: 0,
      max: 1.8,
      about: 'Strength and prominence of the expanding concentric acoustic tuning arcs above the anvil; 0 for none.',
    },
    shardCount: {
      default: 16,
      min: 0,
      max: 34,
      about: 'Number of faceted resonant metal and crystal shards tumbling off the struck anvil; 0 for none.',
    },
    anvilGlow: {
      default: 1.0,
      min: 0.25,
      max: 1.8,
      about: 'Impact heat radiance and glowing acoustic groove intensity pulsing through the tuning anvil.',
    },
  },
  variants: {
    bronzeForge: {
      about: 'Mountain forge first strike: blazing amber-orange hanging sparks, glowing bronze anvil heat and steady acoustic waves.',
      colors: ['#ff9e3b', '#6b3322', '#fff099'],
      params: { strikeForce: 1.25, emberCount: 44, fanSpread: 2.15, anvilGlow: 1.45 },
    },
    bellGlade: {
      about: 'Crystal-bell harmonic strike: luminous ice-cyan and violet tuning waves with dense tumbling shards and wide shimmer.',
      colors: ['#70f0ff', '#3a2d8a', '#f0a6ff'],
      speed: 0.9,
      params: { strikeForce: 1.05, emberCount: 24, resonanceRings: 1.7, shardCount: 30, hangDrag: 4.4 },
    },
    masterBlow: {
      about: 'Colossal master-smith blow: oversized anvil, maximum strike force, blazing gold shockwave and dense ember storm.',
      colors: ['#ff5e3a', '#4a1c30', '#ffe966'],
      speed: 1.18,
      params: { strikeForce: 1.88, emberCount: 62, anvilScale: 1.32, fanSpread: 2.6, shardCount: 24 },
    },
    coldTemper: {
      about: 'Crisp cold-metal tempering tap: compact anvil, tight narrow spark spray, dim glow and no resonance rings or shards.',
      colors: ['#b5d4ff', '#2b3e5e', '#ffffff'],
      params: { strikeForce: 0.62, fanSpread: 0.85, anvilScale: 0.72, anvilGlow: 0.35, resonanceRings: 0, shardCount: 0 },
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
