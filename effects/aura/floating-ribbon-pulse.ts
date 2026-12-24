import { defineEffect, ease, fade, keys, ramp, TAU } from '../../core/index.ts';
import type { Fx, Role } from '../../core/index.ts';
import { disc, glow, ring } from '../../shapes/basic.ts';
import { floatingAura, floatingBody } from '../../shapes/floating-ribbon-pulse.ts';
import { solidRing } from '../../shapes/solid.ts';

type Params = 'ribbons' | 'turns' | 'wrap' | 'bandWidth' | 'hover' | 'bodySize' | 'beats' | 'pulse' | 'motes';

const PERIOD = 2;
const EXTENT = 2.35;
const EXTENT_MAX = 3.4;
// The aura quad is this many bodySize half-sizes wide, leaving room for its expanding pulse ring.
const AURA_ROOM = 1.05;

const clamp01 = (x: number): number => (x < 0 ? 0 : x > 1 ? 1 : x);

/** Both normal and reduced-motion versions share one builder so they cannot drift apart. */
function make(fx: Fx<Params>, calm: boolean): void {
  const { turns, wrap, bandWidth, hover, bodySize, pulse, motes } = fx.p;
  const ribbonCount = Math.max(1, Math.round(fx.p.ribbons));
  const beats = Math.max(1, Math.round(fx.p.beats));
  const flat = fx.look.solid > 0;
  const k = Math.sqrt(fx.intensity);
  const phase = fx.rand.next();
  const waveSeed = fx.rand.next();
  const CY = hover;
  const Qb = bodySize;
  const Qa = bodySize * AURA_ROOM;
  // Body units to effect units (the silhouette spans 1.45 body units inside its quad).
  const BS = bodySize / 1.45;
  // The ribbons wind around the torso, leaving the head, arms and pointed feet clear.
  const yStart = CY - 0.2 * BS;
  const H = 0.56 * BS;

  // Pulse: a sharp beat `beats` times per cycle, and a wave phase that sweeps 0..1 once per beat.
  const beatAt = (u: number): number => {
    if (calm) return 0.38 + 0.14 * Math.sin(TAU * (u + phase));
    const w = 0.5 - 0.5 * Math.cos(TAU * (u * beats + phase));
    return w * w * w;
  };
  const waveAt = (u: number): number => (calm ? 0.46 + 0.12 * Math.sin(TAU * (u + phase)) : (u * beats + phase) % 1);
  const ringAt = (u: number): number => (calm ? 0.32 + 0.14 * Math.sin(TAU * (u + phase)) : (u * beats + phase) % 1);
  const beatGlow = (u: number): number => clamp01(beatAt(u) * (0.45 + 0.55 * pulse));
  // Every standing layer closes by shrinking to nothing before the release ends, clean in flat themes.
  const closeAll = { size: keys([0, 1], [0.34, 1], [0.8, 0], [1, 0]) };
  const closeAllRibbon = { size: keys([0, 1], [0.34, 1], [0.8, 0], [1, 0]), alpha: keys([0, 1], [0.34, 1], [0.8, 0], [1, 0]) };

  // ---- 1. Ground contact marks: a light pool, the hovering shadow, and the pulse ring racing across the floor.
  const floorQuad = wrap * 2.2 + 0.6;
  const poolQuad = wrap * 1.1 + 0.3;
  const ringMax = 0.52 + 0.18 * pulse;
  const ringRadius = (u: number): number => 0.14 + (ringMax - 0.14) * ease.outCubic(clamp01(ringAt(u)));
  const ringWidth = (u: number): number => (0.11 / floorQuad) * (1 - clamp01(ringAt(u))) ** 1.5 * (0.7 + 0.3 * pulse);

  // Opening lift-off ring: one quick ripple out from under the rising body.
  if (flat) {
    fx.shape(solidRing, {
      name: 'pulseRing', loop: false, dur: 0.55, space: 'ground', size: floorQuad,
      color: 'accent', color2: 'core', glow: 0,
      p: { radius: ramp(0.12, 0.66, ease.outCubic), width: ramp(0.08, 0, ease.out) },
    });
  } else {
    fx.shape(ring, {
      name: 'pulseRing', loop: false, dur: 0.55, space: 'ground', size: floorQuad,
      color: 'accent', color2: 'core', glow: 0.85,
      alpha: keys([0, 0.85], [0.25, 0.8], [0.8, 0.3], [1, 0]),
      p: { radius: ramp(0.12, 0.66, ease.outCubic), width: ramp(0.08, 0, ease.out), bloom: 0.9 },
    });
  }

  if (flat) {
    fx.shape(disc, {
      name: 'groundGlow', space: 'ground', size: poolQuad * 0.62,
      color: 'secondary', color2: 'accent', glow: 0, close: closeAll,
      p: { radius: (u) => 0.68 + 0.12 * beatAt(u), hole: -0.1, bloom: 0.4 },
    });
    fx.shape(disc, {
      name: 'shadow', space: 'ground', size: (u) => poolQuad * 0.4 * (1 - 0.08 * beatAt(u)),
      color: 'dark', color2: 'dark', glow: 0, close: closeAll,
      p: { radius: 0.78, hole: -0.1, bloom: 0 },
    });
    fx.shape(solidRing, {
      name: 'pulseRing', space: 'ground', size: floorQuad, color: 'accent', color2: 'core', glow: 0, close: closeAll,
      p: { radius: ringRadius, width: ringWidth },
    });
  } else {
    fx.shape(glow, {
      name: 'groundGlow', space: 'ground', size: poolQuad,
      color: 'secondary', color2: 'accent', glow: 0.7, close: closeAll,
      alpha: (u) => 0.36 + 0.32 * beatAt(u) * (0.6 + 0.4 * Math.min(pulse, 1.6)),
      p: { radius: (u) => 0.8 + 0.12 * beatAt(u), power: 1.9 },
    });
    fx.shape(glow, {
      name: 'shadow', space: 'ground', size: (u) => poolQuad * 0.52 * (1 - 0.06 * beatAt(u)),
      color: 'dark', color2: 'dark', glow: 0, alpha: 0.5, close: closeAll,
      p: { radius: 0.88, power: 1.8 },
    });
    fx.shape(ring, {
      name: 'pulseRing', space: 'ground', size: floorQuad, color: 'accent', color2: 'core', glow: 0.8, close: closeAll,
      alpha: (u) => 0.2 + 0.75 * (1 - clamp01(ringAt(u))),
      p: { radius: ringRadius, width: ringWidth, bloom: 0.9 },
    });
  }

  // ---- 2. The breathing aura behind the floating body, with a pulse ring opening out of it on every beat.
  fx.shape(floatingAura, {
    name: 'halo', pos: [0, CY, -0.12], facing: 'upright', size: Qa,
    color: 'accent', color2: 'secondary', color3: 'core', glow: 0.8, close: closeAll,
    p: { beat: beatGlow, ring: waveAt, spread: 0.65 + 0.35 * pulse },
  });

  // ---- 3. The levitating luminous body, upright in space, swelling slightly on each pulse.
  fx.shape(floatingBody, {
    name: 'body', pos: [0, CY, 0], facing: 'upright',
    size: (u) => Qb * (1 + 0.035 * pulse * (beatAt(u) - 0.3)),
    color: 'core', color2: 'primary', color3: 'secondary', glow: 0.75, close: closeAll,
    p: { beat: beatGlow, sweep: waveAt, girth: 1, spread: 0.34 },
  });

  // ---- 4. Ribbons coiling around the body in space: each one turns a full circle per period and breathes
  //        outward with the pulse, a wave of swell running up it. z puts them in front of and behind the body.
  const ribbonPaints: readonly (readonly Role[])[] = [
    ['secondary', 'accent', 'core'],
    ['primary', 'accent', 'core'],
    ['secondary', 'primary', 'accent'],
    ['accent', 'primary', 'core'],
    ['primary', 'secondary', 'accent'],
  ];
  const segments = Math.min(48, Math.max(26, Math.round(28 + turns * 9)));
  for (let i = 0; i < ribbonCount; i += 1) {
    const base = phase + (i / ribbonCount) * TAU;
    const wavePhase = waveSeed + i * 0.37;
    const paint = ribbonPaints[i % ribbonPaints.length] ?? ribbonPaints[0]!;
    fx.ribbon({
      name: 'ribbons',
      dur: PERIOD,
      path: (s, u) => {
        const env = Math.sin(Math.PI * s);
        const ang = base + TAU * turns * s + (calm ? 0 : TAU * u);
        const wave = Math.sin(TAU * (2 * s - u + wavePhase)) * env;
        const rad = wrap * (0.72 + 0.28 * env) * (1 + 0.26 * pulse * beatAt(u) + 0.16 * wave);
        const y = yStart + s * H + rad * 0.08 * Math.sin(ang);
        return [rad * Math.cos(ang), y, rad * Math.sin(ang)];
      },
      width: (u) => bandWidth * (0.78 + 0.55 * pulse * beatAt(u)),
      taper: (q) => Math.sin(Math.PI * q) ** 0.55,
      color: paint,
      alpha: 1,
      glow: 0.85,
      segments,
      close: closeAllRibbon,
    });
  }

  // ---- 5. Glowing motes drifting up around the body on buoyant gravity, born through its whole volume in 3D.
  if (motes > 0) {
    fx.field({
      name: 'motes',
      sprite: 'mote',
      rate: motes * fx.intensity * (calm ? 0.6 : 1),
      life: [0.5, 1],
      from3d: { shape: 'box', w: wrap * 2.2, h: bodySize * 1.25, d: wrap * 2.2, at: [0, CY, 0] },
      dir: Math.PI / 2,
      spread: 1.1,
      speed: [0.08, 0.3],
      gravity: -0.15,
      drag: 1,
      flow: { strength: 0.22, z: 0.18, scale: 0.85, scroll: 0.9 },
      size: [0.035 * k, 0.075 * k],
      sizeOver: keys([0, 0.22], [0.22, 1], [0.75, 0.78], [1, 0]),
      alphaOver: fade(0.14, 0.38),
      color: ['core', 'accent', 'primary'],
      glow: 0.95,
      close: { size: keys([0, 1], [0.3, 1], [0.78, 0], [1, 0]) },
    });
  }

  // ---- 6. Closing ring: when the game stops the hover, a ring sinks back under the body.
  if (flat) {
    fx.shape(solidRing, {
      name: 'pulseRing', when: 'stop', dur: 0.6, space: 'ground', size: floorQuad,
      color: 'core', color2: 'accent', glow: 0,
      p: { radius: ramp(0.66, 0.1, ease.inCubic), width: keys([0, 0.06], [0.7, 0.05], [1, 0]) },
    });
  } else {
    fx.shape(ring, {
      name: 'pulseRing', when: 'stop', dur: 0.6, space: 'ground', size: floorQuad,
      color: 'core', color2: 'accent', glow: 0.9,
      alpha: keys([0, 0.9], [0.3, 0.7], [1, 0]),
      p: { radius: ramp(0.66, 0.1, ease.inCubic), width: ramp(0.05, 0.01, ease.out), bloom: 0.9 },
    });
  }

  // ---- 7. Light the hovering body throws on the scene, pulsing with the beat.
  fx.light({
    name: 'body',
    pos: [0, CY, 0],
    color: 'primary',
    intensity: (u) => 0.55 + 0.65 * pulse * beatAt(u),
    radius: wrap * 3.2 + 1,
    close: { alpha: keys([0, 1], [0.35, 1], [0.82, 0], [1, 0]) },
  });

  // ---- 8. Sound: a soft pulse hum while held and a small pop as the body settles.
  fx.sound('hum', { loop: true, volume: 0.32 });
  fx.sound('shimmer', { volume: 0.45 });
  fx.sound('pop', { when: 'stop', volume: 0.55 });
}

export default defineEffect({
  id: 'aura.floating-ribbon-pulse',
  title: 'Floating ribbon pulse',
  category: 'aura',
  use: 'Play at a character’s feet while they float or levitate: a luminous body hovers above the ground, ribbons coil around it in space and a pulse breathes through the body and the floor until you stop it.',
  find: {
    en: ['floating body ribbon pulse', 'floating body ribbons', 'levitating ribbon aura', 'hovering body pulse', 'pulsing ribbons around body', 'ascension float aura', 'float status ribbons'],
    zh: ['漂浮身体丝带脉冲', '悬浮丝带光环', '浮空脉冲丝带', '漂浮身体光带', '盘旋丝带脉冲', '腾空光环'],
  },
  events: ['buff.speed', 'buff.attack', 'buff.defense'],
  timing: 'sustained',
  duration: PERIOD,
  attack: 0.2,
  release: 0.7,
  extent: EXTENT,
  center: [0, 0.45],
  extentMax: EXTENT_MAX,
  kind: 'trail',
  objects: ['body'],
  elemental: true,
  params: {
    ribbons: { default: 3, min: 2, max: 5, about: 'Number of ribbons coiling around the floating body; rounded to a whole number.' },
    turns: { default: 0.8, min: 0.4, max: 1.5, about: 'Full turns each ribbon winds around the torso from hips to shoulders.' },
    wrap: { default: 0.68, min: 0.5, max: 0.9, about: 'How wide the ribbons wrap around the body and how far the floor marks spread, in units.' },
    bandWidth: { default: 0.15, min: 0.09, max: 0.26, about: 'Thickness of each ribbon in units.' },
    hover: { default: 1.3, min: 1.1, max: 1.65, about: 'Height of the body’s centre above the ground, in units.' },
    bodySize: { default: 1.5, min: 1.1, max: 1.8, about: 'Size of the floating body around the default, which draws a figure about 1.7 units tall.' },
    beats: { default: 2, min: 1, max: 4, about: 'Pulses of the body, aura and floor ring in each two second cycle; rounded to a whole number.' },
    pulse: { default: 1, min: 0.4, max: 1.8, about: 'How strongly each pulse swells the body, aura, ribbons and floor ring.' },
    motes: { default: 120, min: 0, max: 240, about: 'Glowing motes drifting up around the body per second; 0 for none.' },
  },
  variants: {
    arcane: {
      about: 'A violet and cyan spell-float: four slender ribbons wound tighter around the body for a sustained levitation enchantment.',
      colors: ['#7c5cff', '#2b1b99', '#4df7ff'],
      speed: 1.1,
      params: { ribbons: 4, turns: 1.3, bandWidth: 0.12 },
    },
    serene: {
      about: 'A golden ascension: one slow pulse per cycle, the body lifted higher with thinner ribbons and few motes.',
      colors: ['#ffd95c', '#b06a12', '#fff6b8'],
      speed: 0.8,
      params: { beats: 1, hover: 1.55, pulse: 0.6, motes: 60 },
    },
    storm: {
      about: 'A fierce crimson lift: five wide ribbons whipping around a raised body with four fast pulses and a storm of motes.',
      colors: ['#ff3b47', '#8f0d24', '#ffd27a'],
      speed: 1.25,
      params: { ribbons: 5, beats: 4, wrap: 0.6, bandWidth: 0.22, pulse: 1.45, motes: 220 },
    },
    bodiless: {
      about: 'Only the pulsing ribbons, aura and floor marks, for a character the game already draws floating.',
      params: { ribbons: 4, turns: 1.2 },
      parts: { body: { off: true } },
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
