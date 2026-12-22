import { bump, defineEffect, ease, fade, fall, keys, ramp, TAU } from '../../core/index.ts';
import type { Fx, Particle } from '../../core/index.ts';
import { burst, disc, glow, ring } from '../../shapes/basic.ts';
import { solidRing } from '../../shapes/solid.ts';

type Param = 'orbs' | 'speed' | 'orbSize' | 'innerRatio' | 'pulse' | 'spin' | 'flashSize' | 'sparks';

const DURATION = 1.0;

/** Places particles evenly in a symmetric expanding ring that pulses in size and optionally curves into a pinwheel. */
function ringMotion(
  speed: number,
  startR: number,
  angleOffset: number,
  spinRate: number,
  pulseAmp: number,
  pulseFreq: number,
  pulsePhase: number,
): (p: Particle) => void {
  return (p) => {
    const n = Math.max(1, p.n);
    const baseAngle = (p.i / n) * TAU + angleOffset;
    const angle = baseAngle + spinRate * p.age;
    const dist = startR + speed * p.age;
    p.x += Math.cos(angle) * dist;
    p.y += Math.sin(angle) * dist;
    // Alternate pulse phase on odd/even orbs so each orb clearly pulses while total frame brightness stays smooth.
    const wave = Math.sin(p.u * pulseFreq * TAU + pulsePhase + (p.i % 2) * Math.PI);
    p.size *= Math.max(0.22, 1 + pulseAmp * wave);
  };
}

/** Shared builder for normal and reduced-motion versions so both stay in sync. */
function makeBurst(fx: Fx<Param>, calm: boolean): void {
  const k = Math.sqrt(fx.intensity);
  const count = Math.max(1, Math.round(fx.p.orbs));
  const speed = fx.p.speed * (calm ? 0.78 : 1);
  const innerSpeed = speed * fx.p.innerRatio;
  const orbR = fx.p.orbSize * k * (calm ? 1.15 : 1);
  const innerR = orbR * 0.74;
  const pulseAmp = calm ? fx.p.pulse * 0.25 : fx.p.pulse;
  const spinRate = calm ? 0 : fx.p.spin;
  const flashR = fx.p.flashSize * k;
  const halfStep = Math.PI / count;
  const seedPhase = fx.rand.next() * TAU;
  const burstRot = fx.rand.angle();

  const soft = fx.look.edge > 0.2;
  const flat = fx.look.solid > 0;
  const hasOutline = fx.look.outline > 0;
  // Flat themes enlarge small sprites via chunk; temper it slightly so orbs stay crisp and never clump.
  const orbChunk = 1 / Math.sqrt(fx.look.chunk);

  // ---- 1. Opening flash at the origin: a quick bright pop that clears cleanly before the rings separate.
  if (soft) {
    fx.shape(glow, {
      name: 'flash', dur: calm ? 0.24 : 0.17,
      size: ramp(flashR * 0.75, flashR * (calm ? 1.1 : 1.45), ease.outExpo),
      color: 'primary', color2: 'core', glow: 1,
      alpha: calm ? keys([0, 0], [0.25, 0.75], [1, 0]) : fall(0.15, ease.out),
      p: { power: 1.6 },
    });
  }
  if (!calm) {
    fx.shape(burst, {
      name: 'flash', dur: 0.15,
      size: flat
        ? keys([0, flashR * 0.85], [0.35, flashR * 1.16], [0.74, flashR * 0.52], [1, 0])
        : ramp(flashR * 0.55, flashR * 1.2, ease.outExpo),
      rot: burstRot, color: 'accent', color2: 'core', glow: 0.9,
      alpha: flat ? 1 : fall(0.3, ease.out),
      p: { spikes: Math.min(12, Math.max(6, count)), sharp: 1.5, inner: ramp(0.5, 0.24), jitter: 0.24 },
    });
  }
  fx.shape(disc, {
    name: 'flash', dur: calm ? 0.2 : 0.13,
    size: flat
      ? keys([0, flashR * 0.56], [0.35, flashR * 0.75], [0.76, flashR * 0.28], [1, 0])
      : ramp(flashR * 0.45, flashR * 0.72, ease.outExpo),
    color: 'primary', color2: 'core', glow: 0.9,
    alpha: flat ? 1 : fall(0.35, ease.out),
    p: { radius: 0.85, bloom: 0.7, hole: -1 },
  });

  // ---- 2. Expanding pop ring at the origin: horizontal in 3D for arcade punch as the character pops into orbs.
  if (flat) {
    fx.shape(solidRing, {
      name: 'ring', at: 0.01, dur: calm ? 0.32 : 0.25, facing: 'floor', size: flashR * 1.25,
      color: 'secondary', color2: 'core', glow: 0,
      p: { radius: ramp(0.2, 0.92, ease.outCubic), width: ramp(0.22, 0, ease.out) },
    });
  } else {
    fx.shape(ring, {
      name: 'ring', at: 0.01, dur: calm ? 0.34 : 0.27, facing: 'floor', size: flashR * 1.3,
      color: 'secondary', color2: 'core', glow: 0.85,
      alpha: calm ? keys([0, 0], [0.22, 0.7], [1, 0]) : fall(0.2, ease.out),
      p: { radius: ramp(0.18, 0.92, ease.outCubic), width: ramp(0.18, 0.02, ease.out) },
    });
  }

  // ---- 3. Outer ring of N pulsing orbs flying out evenly at steady speed to ~3 units.
  // Flat themes shrink cleanly to 0 at full alpha (no checkerboard dithering or stray last-frame specks).
  const orbLife = flat ? 0.88 : 0.92;
  const orbSizeOver = flat
    ? keys([0, 0.5], [0.08, 1], [0.64, 0.94], [0.82, 0.42], [0.87, 0], [1, 0])
    : keys([0, 0.45], [0.08, 1], [0.68, 0.92], [1, 0.2]);
  const orbAlphaOver = flat ? 1 : fade(0.04, 0.34);
  const coreSizeOver = flat
    ? keys([0, 0.45], [0.08, 1], [0.6, 0.88], [0.76, 0], [1, 0])
    : orbSizeOver;
  const outerMove = ringMotion(speed, 0.24, 0, spinRate, pulseAmp, 2.5, seedPhase);
  const outerDepth = (pt: Particle): number => (pt.i % 2 === 0 ? 1 : -1) * 0.56 * (0.24 + speed * pt.age);

  if (soft) {
    fx.sprites({
      name: 'outerOrbs', sprite: 'glow', at: 0.03, count, life: orbLife,
      depthOffset: outerDepth,
      speed: 0, size: orbR * 2.15, sizeOver: orbSizeOver,
      color: ['primary', 'secondary', 'secondary'], alpha: 0.65, alphaOver: orbAlphaOver, glow: 1,
      each: outerMove,
    });
  }
  fx.sprites({
    name: 'outerOrbs', sprite: 'disc', at: 0.03, count, life: orbLife,
    depthOffset: outerDepth,
    speed: 0, size: orbR * orbChunk, sizeOver: orbSizeOver,
    color: ['core', 'primary', 'secondary', 'secondary'], alphaOver: orbAlphaOver, glow: 0.65,
    each: outerMove,
  });
  // Unlined themes (neon, pixel) get a pulsing bright core heart inside each orb; outlined themes keep one clean inked disc.
  if (!hasOutline) {
    fx.sprites({
      name: 'outerOrbs', sprite: 'disc', at: 0.03, count, life: orbLife,
      depthOffset: outerDepth,
      speed: 0, size: orbR * 0.5 * orbChunk, sizeOver: coreSizeOver,
      color: ['core', 'core', 'primary'], alphaOver: orbAlphaOver, glow: 0.95,
      each: ringMotion(speed, 0.24, 0, spinRate, pulseAmp * 1.2, 2.5, seedPhase + 0.5),
    });
  }

  // ---- 4. Inner ring of N smaller orbs at half speed, turned half a step.
  // Painted in the accent role so the inner ring reads as a distinct layer and all three colour roles carry real weight.
  const innerLife = flat ? 0.84 : 0.88;
  const innerMove = ringMotion(innerSpeed, 0.14, halfStep, spinRate * 0.85, pulseAmp, 2.5, seedPhase + Math.PI * 0.5);
  const innerDepth = (pt: Particle): number => (pt.i % 2 === 0 ? -1 : 1) * 0.6 * (0.14 + innerSpeed * pt.age);

  if (soft) {
    fx.sprites({
      name: 'innerOrbs', sprite: 'glow', at: 0.05, count, life: innerLife,
      depthOffset: innerDepth,
      speed: 0, size: innerR * 2.05, sizeOver: orbSizeOver,
      color: ['core', 'accent', 'accent'], alpha: 0.58, alphaOver: orbAlphaOver, glow: 1,
      each: innerMove,
    });
  }
  fx.sprites({
    name: 'innerOrbs', sprite: 'disc', at: 0.05, count, life: innerLife,
    depthOffset: innerDepth,
    speed: 0, size: innerR * orbChunk, sizeOver: orbSizeOver,
    color: ['core', 'accent', 'accent'], alphaOver: orbAlphaOver, glow: 0.65,
    each: innerMove,
  });
  if (!hasOutline) {
    fx.sprites({
      name: 'innerOrbs', sprite: 'disc', at: 0.05, count, life: innerLife,
      depthOffset: innerDepth,
      speed: 0, size: innerR * 0.48 * orbChunk, sizeOver: coreSizeOver,
      color: ['core', 'core', 'accent'], alphaOver: orbAlphaOver, glow: 0.95,
      each: ringMotion(innerSpeed, 0.14, halfStep, spinRate * 0.85, pulseAmp * 1.2, 2.5, seedPhase + Math.PI * 0.5 + 0.5),
    });
  }

  // ---- 5. Crisp radial sparks shooting ahead of the pop, clearing early so the symmetric orb rings read cleanly.
  if (fx.p.sparks >= 1) {
    const sparkCount = fx.p.sparks * fx.intensity;
    fx.sprites({
      name: 'sparks', sprite: 'spark', at: 0.01, count: sparkCount, emit: 0.05,
      depthOffset: (pt) => (pt.r[3]! - 0.5) * speed * 1.15 * pt.age,
      life: flat ? [0.28, 0.48] : [0.32, 0.56], from: { shape: 'ring', r: 0.36 },
      speed: calm ? [speed * 0.85, speed * 1.35] : [speed * 1.2, speed * 2.1], drag: 3.2,
      size: [0.075, 0.11], aspect: [2.0, 3.2],
      sizeOver: flat ? keys([0, 0.6], [0.15, 1], [0.7, 0.45], [0.85, 0], [1, 0]) : bump(0.18),
      alphaOver: flat ? 1 : fade(0.05, 0.4),
      color: ['core', 'accent', 'accent'], glow: 0.95,
    });
  }

  // ---- 6. Light, camera feel, and classic arcade pop + falling tone.
  fx.light({
    name: 'light', dur: 0.45, color: 'primary',
    intensity: calm ? keys([0, 0], [0.2, 1.15], [1, 0]) : keys([0, 2.3], [0.18, 1.3], [1, 0]),
    radius: flashR * 3.5,
  });
  fx.feel(calm ? { hitstop: 40 } : { shake: 0.26, hitstop: 55, zoom: 0.04 });
  fx.sound('pop', { at: 0, pitch: 1.0, volume: 0.85 });
  fx.sound('shoot', { at: 0.03, pitch: 0.82, volume: 0.8 });
  fx.sound('heavy', { at: 0.06, pitch: 0.78, volume: 0.55 });
}

export default defineEffect({
  id: 'death.eight-way-burst',
  title: 'Defeat burst',
  category: 'death',
  kind: 'rings',
  objects: [],
  use: 'A player or enemy is defeated in classic arcade style and pops into symmetric pulsing rings of orbs. Play it at the character centre.',
  find: {
    en: ['defeat burst', 'eight way burst', 'death burst', 'arcade death', 'death orbs', 'enemy death', 'player death', 'orb ring'],
    zh: ['击败爆发', '八向光球', '死亡光环', '街机死亡', '敌人死亡', '角色阵亡'],
  },
  events: ['player.death', 'death.enemy'],
  timing: 'once',
  duration: DURATION,
  extent: 3.6,
  // At speed 5, orbSize 0.46, pulse 0.55, the outer orbs and their soft glow reach about 5.8 units.
  extentMax: 5.8,
  elemental: true,
  params: {
    orbs: { default: 8, min: 4, max: 16, about: 'Number of orbs in each ring; rounded to a whole number. Eight is the classic eight-way pattern.' },
    speed: { default: 3.2, min: 1.5, max: 5.0, about: 'Outward speed of the outer orbs in units per second; at 3.2 they reach about 3 units.' },
    orbSize: { default: 0.3, min: 0.15, max: 0.46, about: 'Radius of the outer orbs in units; the inner ring scales in proportion.' },
    innerRatio: { default: 0.5, min: 0.25, max: 0.85, about: 'Speed of the second orb ring as a share of the outer ring; 0.5 is half speed.' },
    pulse: { default: 0.28, min: 0, max: 0.55, about: 'How strongly each orb pulses in size as it flies out; 0 keeps the orbs steady.' },
    spin: { default: 0, min: -2.5, max: 2.5, about: 'Angular twist of the rings in radians per second; 0 flies straight out, non-zero curves into a pinwheel.' },
    flashSize: { default: 1.2, min: 0.4, max: 2.2, about: 'Size of the opening flash and pop ring at the origin, in units.' },
    sparks: { default: 16, min: 0, max: 40, about: 'How many small energy sparks shoot out from the pop ahead of the orbs; 0 for none.' },
  },
  variants: {
    boss: {
      about: 'A dramatic boss defeat: sixteen large, fast-pulsing crimson-gold orbs spiralling outward with heavy shake.',
      colors: ['#ff3b5c', '#ff9d2e', '#ffd84d'],
      params: { orbs: 16, speed: 4.4, orbSize: 0.38, pulse: 0.45, spin: 1.4, flashSize: 1.8, sparks: 32 },
      shake: 1.8, hitstop: 1.5, volume: 1.25,
    },
    retro: {
      about: 'A pure arcade burst: crisp eight-way orbs in chunky pixel art with no pop ring or extra sparks.',
      colors: ['#3cf0ff', '#1e6bff', '#6e45ff'], pixel: 3, fps: 12, edge: 0, solid: 0.85,
      params: { orbs: 8, speed: 3.0, orbSize: 0.32, pulse: 0.4, sparks: 0 },
      parts: { ring: { off: true } },
    },
    spiral: {
      about: 'A swirling violet pinwheel: twelve orbs curving tightly outward in slow motion.',
      colors: ['#c05cff', '#4f2dff', '#7dfcff'], speed: 0.8,
      params: { orbs: 12, speed: 3.6, innerRatio: 0.65, spin: 2.2, orbSize: 0.26 },
    },
    mini: {
      about: 'A compact defeat pop for small enemies: four crisp crimson-orange orbs with a tight reach and no inner ring.',
      colors: ['#ff4d2e', '#9e1946', '#ffaa00'],
      scale: 0.78,
      params: { orbs: 4, speed: 2.2, orbSize: 0.36, flashSize: 1.05, sparks: 10 },
      parts: { innerOrbs: { off: true } },
      shake: 0.4, volume: 0.65,
    },
    phantom: {
      about: 'A ghostly green dissipation: six slow orbs drifting apart with a dim flash and no pop ring.',
      colors: ['#6bffb8', '#1f7a68', '#38d9a9'], speed: 0.7,
      params: { orbs: 6, speed: 2.4, innerRatio: 0.35, orbSize: 0.34, pulse: 0.15, sparks: 22 },
      parts: { ring: { off: true }, flash: { opacity: 0.5 } },
    },
  },
  build(fx) {
    makeBurst(fx, false);
  },
  reduced(fx) {
    makeBurst(fx, true);
  },
});
