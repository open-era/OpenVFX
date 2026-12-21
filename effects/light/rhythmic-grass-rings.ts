import { defineEffect, ease, fade, keys, pulse, TAU } from '../../core/index.ts';
import type { Fx, Role } from '../../core/index.ts';
import { disc, glow, ring } from '../../shapes/basic.ts';
import { solidRing } from '../../shapes/solid.ts';

type Params = 'waves' | 'reach' | 'ringWidth' | 'blades' | 'bladeHeight' | 'sway' | 'lean' | 'echo' | 'motes' | 'glow';

/** One rhythm cycle: a whole number of drawings at 12 fps (pixel) and 15 fps (toon). */
const PERIOD = 2;
const RELEASE = 0.5;

/** Grass rings around the patch: radial fraction of the patch, share of the blades, height scale and sub-rings. */
const RINGS: readonly { f: number; share: number; h: number; subs: number }[] = [
  { f: 0.30, share: 0.16, h: 1.05, subs: 2 },
  { f: 0.52, share: 0.24, h: 1.00, subs: 3 },
  { f: 0.74, share: 0.29, h: 0.90, subs: 3 },
  { f: 0.90, share: 0.31, h: 0.82, subs: 2 },
];

/** Shrinks standing layers cleanly to nothing inside the release, so flat themes leave no ghost. */
function closeShut(e: number): number {
  return e >= 0.72 ? 0 : 1 - ease.in(e / 0.72);
}

const ringProfile = keys([0, 0], [0.05, 1], [0.45, 0.8], [0.82, 0]);
const echoProfile = keys([0, 0], [0.08, 1], [0.45, 0.7], [0.85, 0]);
const ringAlpha = keys([0, 0], [0.04, 1], [0.45, 0.7], [0.82, 0]);
const echoAlpha = keys([0, 0], [0.06, 0.8], [0.45, 0.55], [0.85, 0]);
const glowPulse = keys([0, 0.55], [0.1, 1], [0.5, 0.72], [1, 0.42]);

/** Shared by the normal and reduced-motion builds so parts, colours and sounds never drift apart. */
function make(fx: Fx<Params>, calm: boolean): void {
  const { waves, reach, ringWidth, blades, bladeHeight, sway, lean, echo, motes, glow: pool } = fx.p;
  const k = Math.sqrt(fx.intensity);
  const soft = fx.look.edge > 0.2;
  const flat = fx.look.solid > 0;
  const nWaves = Math.max(1, Math.round(waves));
  const cycle = PERIOD / nWaves;
  // The ground quad is slightly larger than the reach so the soft halo of the widest ring stays inside it.
  const Q = reach * 1.06 * k;
  // Radius of the grass patch: the light rings travel across all of it and fade a little beyond.
  const RG = reach * 0.82 * k;
  const R0 = 0.07;
  const R1 = 0.84;
  const wFrac = (ringWidth * k) / Q;
  const shut = { size: closeShut };

  // ---- 1. The pool of light on the ground under the grass, beating with each wave.
  if (soft) {
    fx.shape(glow, {
      name: 'glow',
      space: 'ground',
      dur: calm ? PERIOD : cycle,
      size: Q * 0.94,
      color: 'secondary',
      color2: 'primary',
      alpha: (u: number) => Math.min(1, pool * (calm ? 0.58 + 0.1 * Math.sin(TAU * u) : glowPulse(u))), // rim secondary, centre primary
      glow: 0.45,
      p: { radius: 1, power: 1.7 },
      close: shut,
    });
  } else {
    fx.shape(disc, {
      name: 'glow',
      space: 'ground',
      dur: calm ? PERIOD : cycle,
      size: (u: number) => Q * (0.24 + 0.08 * Math.max(0.25, Math.min(1.2, pool))) * (calm ? 1 : 0.92 + 0.08 * glowPulse(u)),
      color: 'secondary',
      color2: 'primary',
      alpha: 1,
      glow: 0.08,
      p: { radius: 0.92, hole: -0.1, bloom: 0.12 },
      close: shut,
    });
  }

  // ---- 2. The grass: standing 3D blades in four rings around the patch, swaying in rhythm with the waves.
  // Unrecoloured the blades are green with the theme's brightest role at their lit tips; when the part is given its
  // own colours they take its primary, secondary and accent, so every colour of a list shows.
  const own = fx.recoloured('grass');
  // Recoloured, whole sub-rings take the main, second and third colours in turn, so a list of colours shows on the
  // blades themselves; unrecoloured they are green with the theme's brightest role at their lit tips.
  const bladeRoles: readonly { body: Role; shade: Role; tip: Role }[] = own
    ? [
      { body: 'primary', shade: 'secondary', tip: 'core' },
      { body: 'secondary', shade: 'primary', tip: 'core' },
      { body: 'accent', shade: 'primary', tip: 'core' },
    ]
    : [{ body: 'good', shade: 'good', tip: 'core' }];
  let batch = 0;
  for (let i = 0; i < RINGS.length; i += 1) {
    const r = RINGS[i]!;
    for (let j = 0; j < r.subs; j += 1) {
      const mid = (r.subs - 1) * 0.5;
      const off = j - mid;
      const subShare = r.subs === 2 ? (j === 0 ? 0.58 : 0.42) : j === 0 ? 0.38 : j === 1 ? 0.34 : 0.28;
      const phase = fx.rand.range(0, TAU);
      const turn = fx.rand.range(0, TAU);
      const f = r.f + off * 0.05 + fx.rand.range(-0.022, 0.022);
      const leanBase = lean * (0.72 + 0.5 * f) + off * 0.045 + fx.rand.range(-0.06, 0.06);
      const count = Math.max(2, Math.round(blades * r.share * subShare * fx.intensity));
      const h = bladeHeight * k * r.h * (1 + off * 0.16 + fx.rand.range(-0.13, 0.13));
      const roles = bladeRoles[batch % bladeRoles.length]!;
      batch += 1;
      // variation stays 0: the blades keep their places every loop period instead of re-rolling at the boundary.
      fx.mesh({
        name: 'grass',
        geometry: 'spikes',
        count,
        size: Math.max(0.05, h),
        radius: Math.max(0.04, f) * RG,
        rot: turn,
        tilt: calm ? leanBase : (u: number) => leanBase + sway * Math.sin(TAU * nWaves * u + phase),
        variation: 0,
        color: roles.body,
        color2: roles.shade,
        color3: roles.tip,
        rim: 0.62,
        emissive: 0.07,
        alpha: 1,
        fallback: 'none',
        close: shut,
      });
    }
  }

  // ---- 3. The light rings lying flat on the ground, travelling outward through the blades. Each wave has a bright
  // leading ring and a thinner echo a beat behind it. Flat themes draw solid rings that thin to nothing instead of
  // fading.
  if (calm) {
    // Reduced motion: the rings stay in place round the patch and breathe softly, one pulse per rhythm cycle.
    for (let j = 0; j < nWaves; j += 1) {
      const radius = 0.28 + 0.6 * ((j + 1) / nWaves);
      const shift = j / nWaves;
      const breathe = (u: number): number => 0.5 + 0.5 * Math.cos(TAU * (u - shift));
      if (flat) {
        fx.shape(solidRing, {
          name: 'rings',
          space: 'ground',
          dur: PERIOD,
          size: Q,
          color: 'primary',
          color2: 'core',
          alpha: 1,
          glow: 0,
          p: { radius, width: wFrac },
          close: shut,
        });
      } else {
        fx.shape(ring, {
          name: 'rings',
          space: 'ground',
          dur: PERIOD,
          size: Q,
          color: 'primary',
          color2: 'core',
          alpha: (u: number) => 0.35 + 0.65 * breathe(u),
          glow: 0.85,
          p: { radius, width: wFrac, bloom: 0.85 },
          close: shut,
        });
      }
    }
  } else {
    const layer = (delay: number, colors: { color: Role; color2: Role }, profile: (u: number) => number,
      alpha: (u: number) => number, widthScale: number, glowAmt: number, dur: number): void => {
      const t = (u: number): number => Math.max(0, (u - delay) / Math.max(1e-4, 1 - delay));
      const radius = (u: number): number => R0 + (R1 - R0) * ease.out(t(u));
      const width = (u: number): number => wFrac * widthScale * profile(t(u));
      if (flat) {
        fx.shape(solidRing, {
          name: 'rings',
          space: 'ground',
          dur,
          size: Q,
          color: colors.color,
          color2: colors.color2,
          alpha: 1,
          glow: 0,
          p: { radius, width },
          close: shut,
        });
      } else {
        fx.shape(ring, {
          name: 'rings',
          space: 'ground',
          dur,
          size: Q,
          color: colors.color,
          color2: colors.color2,
          alpha: (u: number) => alpha(t(u)),
          glow: glowAmt,
          p: { radius, width, bloom: 1 },
          close: shut,
        });
      }
    };
    // Leading ring: one per wave cycle.
    layer(0, { color: 'primary', color2: 'core' }, ringProfile, ringAlpha, 1, 1, cycle);
    // Trailing echo: a thinner ring a beat behind the leading one.
    const d = Math.min(0.78, echo / cycle);
    layer(d, { color: 'accent', color2: 'secondary' }, echoProfile, echoAlpha, 0.72, 0.75, cycle);
  }

  // ---- 4. Motes of light lifted off the grass by the passing waves, rising in 3D from a thin volume above the patch.
  if (!calm) {
    fx.field({
      name: 'motes',
      sprite: 'mote',
      rate: motes * fx.intensity * 1.25,
      life: [0.6, 1.0],
      from3d: { shape: 'box', at: [0, 0.1 * k, 0], w: 2 * RG, h: 0.16 * k, d: 2 * RG },
      dir: Math.PI / 2,
      spread: 0.9,
      speed: [0.06, 0.24],
      drag: 1.1,
      gravity: -0.34,
      size: [0.045, 0.08],
      sizeOver: keys([0, 0.35], [0.25, 1], [1, 0.55]),
      alphaOver: fade(0.18, 0.42),
      color: ['core', 'accent', 'primary'],
      glow: 0.95,
      flow: { strength: 0.14, scale: 0.55, scroll: 0.8, z: 0.06 },
      close: { size: keys([0, 0.35], [1, 0]) },
    });
  }

  // ---- 5. A short-lived point light for hosts that have lighting, pulsing with each wave.
  fx.light({
    name: 'glow',
    pos: [0, 0.35 * k],
    color: 'primary',
    intensity: (u: number) => 0.3 * Math.max(0.25, Math.min(1, pool)) * (calm ? 0.7 + 0.3 * pulse(1)(u) : glowPulse(u)),
    radius: Q * 1.5,
  });

  fx.sound('chime', { loop: true, volume: 0.28, pitch: 0.9 });
}

export default defineEffect({
  id: 'light.rhythmic-grass-rings',
  title: 'Rhythmic grass rings',
  category: 'light',
  use: 'Place on the ground around a spot in a meadow to pulse repeating rings of light outward through the grass until stopped.',
  find: {
    en: ['rhythmic light rings through grass', 'light rings pulsing across grass', 'pulsing waves of light in grass blades', 'meadow aura with rings of light', 'glowing rings through grass'],
    zh: ['草丛中律动的光环', '草地脉冲光圈', '草叶间穿过的光波', '草地律动光圈'],
  },
  events: ['buff.luck', 'ambient.fireflies'],
  timing: 'loop',
  duration: PERIOD,
  release: RELEASE,
  extent: 1.7,
  extentMax: 2.6,
  kind: 'rings',
  objects: ['grass'],
  params: {
    waves: { default: 2, min: 1, max: 4, about: 'Light waves that pulse outward through the grass in each rhythm cycle.' },
    reach: { default: 1.55, min: 1.0, max: 2.1, about: 'How far each light ring travels out across the grass.' },
    ringWidth: { default: 0.11, min: 0.06, max: 0.22, about: 'Thickness of the bright ring edge.' },
    blades: { default: 56, min: 24, max: 96, about: 'Number of grass blades standing in the patch.' },
    bladeHeight: { default: 0.64, min: 0.38, max: 0.96, about: 'Height of the grass blades.' },
    sway: { default: 0.09, min: 0.02, max: 0.22, about: 'How far the blade tips rock sideways with each wave.' },
    lean: { default: 0.16, min: 0.04, max: 0.32, about: 'How far the grass blades lean outward.' },
    echo: { default: 0.2, min: 0.08, max: 0.36, about: 'Seconds between a bright ring and its trailing echo.' },
    motes: { default: 44, min: 8, max: 110, about: 'Number of glowing motes lifting off the grass.' },
    glow: { default: 0.72, min: 0.25, max: 1.2, about: 'Brightness of the soft light pool under the grass.' },
  },
  variants: {
    heartbeat: {
      about: 'A slow, deep crimson pulse with a close warm echo and tall grass.',
      colors: ['#ff4d6d', '#7c2a5a', '#ffd0c4'],
      speed: 0.72,
      params: { waves: 2, echo: 0.26, ringWidth: 0.15, bladeHeight: 0.82, motes: 26, glow: 0.85 },
    },
    moonMist: {
      about: 'A pale blue-green night pulse with wide soft rings and drifting motes.',
      colors: ['#8fe8ff', '#3b5bd6', '#f0fbff'],
      speed: 0.85,
      params: { reach: 1.95, ringWidth: 0.085, blades: 76, bladeHeight: 0.48, motes: 92, sway: 0.05, glow: 1.0 },
    },
    amberWind: {
      about: 'A brisk golden rhythm with thick bright rings and tall swaying grass.',
      colors: ['#ffd15c', '#ff6a2b', '#fff4c2'],
      speed: 1.3,
      params: { waves: 3, echo: 0.14, ringWidth: 0.18, blades: 64, bladeHeight: 0.86, sway: 0.19, motes: 58, glow: 1.1 },
    },
    dewStill: {
      about: 'A quiet single wave per cycle in cool mint light for calm scenes.',
      colors: ['#a8ffd4', '#2f7f86', '#f2fff6'],
      speed: 0.7,
      params: { waves: 1, echo: 0.12, ringWidth: 0.10, blades: 40, bladeHeight: 0.55, motes: 18, sway: 0.05, glow: 0.55 },
    },
  },
  build: (fx) => make(fx, false),
  reduced: (fx) => make(fx, true),
});
