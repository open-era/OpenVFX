import { clamp01, defineEffect, ease, keys, TAU } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { bloodHalo, bloodMoon } from '../../shapes/crimson-moon-halo.ts';

type Params = 'haloRadius' | 'moonSize' | 'ringWidth' | 'haze' | 'fog' | 'stars' | 'dimming' | 'twinkle' | 'pulse' | 'drift';

/** Seconds the play lasts: the moon emerges, the halo blooms across the vault, the stars go dark, the sky clears. */
const DURATION = 4.6;
/** How far the star vault reaches, in halo radii, so the field fills the frame around the halo. */
const VAULT = 1.5;

/**
 * A crimson moon with a broad red halo that blooms outward across the night sky. As the glowing front sweeps the
 * vault, the stars it passes flare once, dim and go out; then the moon and halo fade. `calm` is the reduced-motion
 * build: no twinkle, no pulse and no drifting cloud, with the bloom and the dimming kept so the idea still reads.
 */
function make(fx: Fx<Params>, calm: boolean): void {
  const p = fx.p;
  const k = Math.sqrt(fx.intensity);
  const haloR = p.haloRadius * k;
  const moonR = haloR * p.moonSize;
  const vaultR = haloR * VAULT;
  const phase0 = fx.rand.next() * TAU;
  const spin0 = fx.rand.next() * TAU;
  /** Slow breathing of the halo's ring and veils; 1 when calm or steady. */
  const breath = (u: number, shift = 0): number =>
    calm ? 1 : 1 + p.pulse * 0.14 * Math.sin(TAU * 1.3 * u + phase0 + shift);
  /**
   * How far the crimson front has swept, as a fraction of the star vault: it races out with the blooming halo to the
   * inner ring's reach, then eases outward over the rest of the sky so the stars dim from the moon outward.
   */
  const front = (u: number): number =>
    0.5 * ease.outCubic(clamp01((u - 0.02) / 0.4)) + 0.74 * ease.smooth(clamp01((u - 0.42) / 0.4));

  // ---- stars: a vault of small points with 3D depth around the moon. Each one twinkles, flares as the crimson
  // front reaches its distance, then dims and goes out. Their light stays in the star layer so the game's gravity,
  // wind and element never drift the vault.
  const count = Math.max(1, Math.round(p.stars * fx.intensity));
  fx.sprites({
    name: 'stars',
    sprite: 'mote',
    count,
    life: DURATION,
    from: { shape: 'disc', r: vaultR },
    world: true,
    flight: { from3d: { shape: 'sphere', at: [0, 0, 0], r: vaultR } },
    size: [0.035 * k, 0.095 * k],
    aspect: 1,
    color: ['core', 'secondary'],
    alphaOver: keys([0, 0.65], [0.06, 1], [0.82, 1], [0.93, 0], [1, 0]),
    glow: 0.9,
    each: (part) => {
      const d = Math.hypot(part.x, part.y) / vaultR;
      const wave0 = clamp01((front(part.u) - d) / 0.24);
      const wave = wave0 * wave0 * (3 - 2 * wave0);
      const tw = 1 - p.twinkle * (calm ? 0.26 : 0.62) * (0.5 + 0.5 * Math.sin(part.r[0] * TAU + part.age * (1.4 + 2.6 * part.r[1])));
      const flare = 0.26 * 4 * wave * (1 - wave);
      const a = (1 - p.dimming * wave) * tw + flare;
      part.alpha = Math.max(0, part.alpha) * clamp01(a);
    },
  });

  // ---- halo: the broad crimson aureole with its bright inner ring. It blooms outward from the moon's edge to its
  // full reach over the first third of the play, its veils drifting around the moon as it breathes.
  fx.shape(bloodHalo, {
    name: 'halo',
    size: (u) => (haloR / 0.94) * (0.32 + 0.68 * ease.outCubic(clamp01((u - 0.02) / 0.4))),
    color: 'accent',
    color2: 'bad',
    color3: 'secondary',
    alpha: keys([0, 0], [0.08, 0.55], [0.22, 1], [0.78, 0.95], [0.94, 0], [1, 0]),
    glow: 0.42,
    p: {
      breadth: (u) => p.ringWidth * (calm ? 1 : 0.85 + p.pulse * 0.3 * Math.sin(TAU * 1.3 * u + phase0)),
      ring: (u) => 0.9 * breath(u),
      phase: (u) => phase0 + (calm ? 0 : p.drift * 1.9 * u),
      fog: p.fog,
      body: (u) => p.haze * breath(u, 1.2),
    },
  });

  // ---- moon: the crimson disc, swelling into view in front of the halo, its hot rim breathing with the halo.
  fx.shape(bloodMoon, {
    name: 'moon',
    size: (u) => (moonR / 0.86) * (0.74 + 0.26 * ease.outCubic(clamp01(u / 0.22))),
    color: 'bad',
    color2: 'secondary',
    color3: 'core',
    alpha: keys([0, 0], [0.16, 1], [0.8, 1], [0.96, 0], [1, 0]),
    glow: 0.1,
    p: {
      phase: spin0,
      relief: 0.62,
      rim: (u) => 0.62 * (0.55 + 0.45 * ease.outCubic(clamp01(u / 0.2))) * breath(u),
    },
  });

  // ---- the moon's own crimson light on the scene, shared by the moon part.
  fx.light({
    name: 'moon',
    color: 'bad',
    radius: haloR * 2.4,
    intensity: keys([0, 0], [0.2, 0.9], [0.7, 0.85], [0.95, 0], [1, 0]),
  });

  fx.sound('portal', { pitch: 0.62, volume: 0.28 + 0.12 * p.haze });
  fx.sound('shimmer', { at: 0.9, pitch: 0.5, volume: 0.16 });
}

export default defineEffect({
  id: 'ambient.crimson-moon-halo',
  title: 'Crimson moon halo',
  category: 'ambient',
  use: 'Place at the centre of the night sky during a blood-moon event: a crimson moon blooms a broad red halo that sweeps the sky and dims the stars.',
  find: {
    en: ['crimson moon halo dimming stars', 'blood moon halo', 'red moon halo', 'dimming stars', 'crimson lunar halo', 'blood moon dims the stars'],
    zh: ['血月月晕', '血月光环使星星变暗', '猩红月亮月晕', '红月晕遮挡星空', '月晕使星光暗淡'],
  },
  events: ['level.start'],
  timing: 'once',
  duration: DURATION,
  extent: 2.65,
  extentMax: 3.35,
  kind: 'sky',
  objects: ['moon'],
  params: {
    haloRadius: { default: 1.65, min: 1.25, max: 2.1, about: 'Outer radius of the crimson halo in world units.' },
    moonSize: { default: 0.35, min: 0.18, max: 0.5, about: 'Radius of the moon disc as a share of the halo radius.' },
    ringWidth: { default: 0.045, min: 0.025, max: 0.085, about: 'Breadth of the bright inner ring around the moon, in halo units.' },
    haze: { default: 0.62, min: 0.2, max: 1, about: 'Density of the broad crimson body of the halo.' },
    fog: { default: 0.55, min: 0, max: 1, about: 'Density of the drifting cloud veils that break up the halo; 0 for clear air.' },
    stars: { default: 80, min: 24, max: 140, about: 'How many stars fill the vault around the moon.' },
    dimming: { default: 0.9, min: 0.25, max: 1, about: 'How fully the sweeping halo puts the stars out, from a faint 0.25 to total at 1.' },
    twinkle: { default: 0.55, min: 0, max: 1, about: 'How much the stars twinkle before the halo reaches them; 0 for steady stars.' },
    pulse: { default: 0.45, min: 0, max: 0.8, about: 'Strength of the halo’s slow breathing pulse; 0 for a steady glow.' },
    drift: { default: 0.4, min: 0, max: 1, about: 'How far the cloud veils drift around the halo; 0 holds them still.' },
  },
  variants: {
    eclipse: {
      about: 'A dark eclipse: a nearly black moon sits in a blazing thin ring while the stars go out completely.',
      colors: ['#4a0a18', '#1f0610', '#ff6a3d', '#ffe2c0'],
      params: { haloRadius: 1.55, moonSize: 0.44, ringWidth: 0.03, haze: 0.36, fog: 0.4, stars: 84, dimming: 1, pulse: 0.2, twinkle: 0.35, drift: 0.3 },
      parts: { moon: { colors: ['#14040a', '#0a0206', '#ff7a4d'] } },
    },
    emberSky: {
      about: 'A warm ember-coloured halo drifts slowly around a small moon above a sparse field of twinkling stars.',
      colors: ['#ff8a2b', '#8f2a12', '#ffd06a', '#fff3d2'],
      params: { haloRadius: 1.9, moonSize: 0.3, ringWidth: 0.056, haze: 0.82, fog: 0.48, stars: 40, dimming: 0.72, twinkle: 0.8, pulse: 0.5, drift: 0.75 },
      speed: 0.8,
    },
    paleMoon: {
      about: 'A pale silver moon whose faint halo barely dims a dense field of bright stars.',
      colors: ['#9fc4ff', '#3d4f9e', '#d5e6ff', '#ffffff'],
      params: { moonSize: 0.26, ringWidth: 0.036, haze: 0.44, stars: 110, dimming: 0.35, twinkle: 0.9, pulse: 0.55 },
    },
    mini: {
      about: 'A small quick crimson moon for a distant sky cue, with only a few stars around it.',
      scale: 0.6,
      speed: 1.35,
      params: { haloRadius: 1.35, moonSize: 0.42, ringWidth: 0.05, haze: 0.7, stars: 28, dimming: 0.95, twinkle: 0.5 },
    },
  },
  build(fx) { make(fx, false); },
  reduced(fx) { make(fx, true); },
});
