import { bump, clamp01, defineEffect, ease, keys, TAU } from '../../core/index.ts';
import type { Fx, Vec2 } from '../../core/index.ts';
import { ring } from '../../shapes/basic.ts';
import { galaxySpiral, ignitionBurst } from '../../shapes/receding-galaxy.ts';

type Param = 'galaxies' | 'spread' | 'size' | 'rush' | 'redshift' | 'spin' | 'arms' | 'wake' | 'stars' | 'sparks';

/** Seconds the whole play lasts: a burst of ignition, then the cluster racing apart and redshifting. */
const DURATION = 4.5;
/** Half-size of the square that holds the default look. */
const EXTENT = 3.9;
/** Half-size with spread, size and the rest at their largest together. */
const EXTENT_MAX = 4.9;
/** Physical offset of a galaxy disc from its quad centre along local +x (outward), leaving room for the wake. */
const DX = 0.5;
/** Halo reach in disc radii: the soft halo fades to zero there and the quad is sized to match. */
const HALO_R = 1.9;

interface GalaxySeed {
  theta: number;
  r0: number;
  rEnd: number;
  R: number;
  turns: number;
  phase: number;
  pitch: number;
  seed: number;
}

/**
 * Shared builder for the normal and reduced-motion builds. `calm` stills the spin and shortens the wakes, while the
 * expansion itself stays, since the recession is the idea the effect tells.
 *
 * Colours: the spiral arms and body of half the galaxies take `primary`, the other half `accent`, with `secondary`
 * as the deep shade every galaxy reddens toward and `core` as the hot nucleus and the bright ridge of each arm.
 * The expansion front and ignition flash take `accent` and `core`, the wakes run from the galaxy's arm colour into
 * `secondary`, and the background starfield and flung sparks use `core`, `primary` and `accent`.
 */
function make(fx: Fx<Param>, calm: boolean): void {
  const { galaxies, spread, size, rush, redshift, spin, arms, wake, stars, sparks } = fx.p;
  const n = fx.intensity;
  const k = Math.sqrt(n);
  const soft = fx.look.edge > 0.2;
  const N = Math.max(3, Math.min(9, Math.round(galaxies)));
  const armCount = Math.max(2, Math.min(5, Math.round(arms)));

  // Seeded galaxies, drawn in one fixed order whatever the style, so a restyle rebuilds the same cluster.
  const seeds: GalaxySeed[] = [];
  for (let i = 0; i < N; i += 1) {
    seeds.push({
      theta: ((i + fx.rand.range(0.15, 0.85)) / N) * TAU + fx.rand.range(-0.18, 0.18),
      r0: fx.rand.range(0.42, 0.85),
      rEnd: fx.rand.range(2.0, 2.85) * spread,
      R: fx.rand.range(0.52, 0.78) * size * k,
      turns: fx.rand.range(0.5, 1.15) * spin * (fx.rand.next() < 0.5 ? -1 : 1) * (calm ? 0.12 : 1),
      phase: fx.rand.range(0, TAU),
      pitch: fx.rand.range(0.42, 0.60),
      seed: fx.rand.next(),
    });
  }
  const ignitionSeed = fx.rand.next();

  // ---- 1. background starfield: steady distant points that twinkle while the galaxies pull away from them.
  const starCount = Math.max(4, Math.round(stars * n));
  fx.sprites({
    name: 'stars', sprite: 'mote', count: starCount, life: [DURATION * 0.78, DURATION],
    from: { shape: 'disc', r: EXTENT * 0.92 }, speed: 0,
    size: [0.05, 0.11], sizeOver: keys([0, 0.6], [0.2, 1], [1, 0.6]),
    alphaOver: bump(0.5), rot: [0, Math.PI], color: ['core', 'primary', 'core'], glow: soft ? 0.95 : 0.35,
    each(p) { p.alpha *= 0.58 + 0.42 * Math.sin(TAU * (p.u * 2.2 + p.r[0])); },
  });
  fx.sprites({
    name: 'stars', sprite: 'flare', count: Math.max(1, Math.round(starCount * 0.28)), life: [DURATION * 0.85, DURATION],
    from: { shape: 'disc', r: EXTENT * 0.85 }, speed: 0,
    size: [0.11, 0.23], sizeOver: keys([0, 0.7], [0.2, 1], [1, 0.7]),
    alphaOver: bump(0.5), rot: [0, 0.9], color: ['accent', 'core', 'accent'], glow: soft ? 1 : 0.4,
    each(p) { p.alpha *= 0.58 + 0.42 * Math.sin(TAU * (p.u * 1.7 + p.r[1])); },
  });

  // ---- 2. expansion front: a thin ring riding ahead of the cluster, accelerating outward with it.
  const ringQ = (u: number): number => (0.5 + 2.95 * spread * Math.pow(clamp01(u), rush)) / 0.7;
  const ringW = (u: number): number => Math.min(0.13, ((soft ? 0.085 : 0.18) * (1 - 0.42 * u) * k) / ringQ(u));
  fx.shape(ring, {
    name: 'expansion',
    size: ringQ,
    color: 'accent', color2: 'secondary',
    glow: soft ? 0.65 : 0.18,
    alpha: keys([0, 0], [0.10, 1], [0.62, 1], [0.95, 0], [1, 0]),
    p: { radius: 0.7, width: ringW, bloom: 1.2 },
  });

  // ---- 3. galaxies: each one accelerates outward with the others and reddens as it goes.
  for (let i = 0; i < seeds.length; i += 1) {
    const g = seeds[i]!;
    const cs = Math.cos(g.theta);
    const sn = Math.sin(g.theta);
    const rAt = (u: number): number => g.r0 + (g.rEnd - g.r0) * Math.pow(clamp01(u), rush);
    const RAt = (u: number): number =>
      g.R * (1 - 0.20 * Math.pow(clamp01(u), rush)) * (1 - ease.inCubic(clamp01((u - 0.86) / 0.14)));
    const tailAt = (u: number): number => {
      const target = RAt(u) * 4.2 * wake * (calm ? 0.45 : 1) * Math.pow(clamp01(u), rush);
      return Math.max(0, Math.min(target, rAt(u) - 0.18));
    };
    const hhAt = (u: number): number => DX + HALO_R * RAt(u);
    const hwAt = (u: number): number => Math.max(hhAt(u), RAt(u) + tailAt(u) - DX + 0.08);
    // The quad sits behind the disc along the radial line so the wake trails toward the middle.
    const posAt = (u: number): Vec2 => [cs * (rAt(u) - DX), sn * (rAt(u) - DX)];
    const redAt = (u: number): number => Math.min(1, redshift * Math.pow(clamp01(u), rush) * 1.15);
    fx.shape(galaxySpiral, {
      name: 'galaxies',
      pos: posAt,
      size: [hwAt, hhAt],
      rot: g.theta,
      color: i % 2 === 0 ? 'primary' : 'accent',
      color2: 'core',
      color3: 'secondary',
      glow: soft ? 0.55 : 0.18,
      alpha: 1,
      p: {
        arms: armCount, pitch: g.pitch, radius: RAt, dx: DX, tail: tailAt, wakeW: calm ? 0.55 : 0.68,
        turn: (u: number): number => g.phase + g.turns * TAU * u, armW: 1, red: redAt, halo: 1, stars: 0.36, seed: g.seed,
      },
    });
  }

  // ---- 4. ignition: the bright point at the middle that releases the cluster, gone before the galaxies spread.
  fx.shape(ignitionBurst, {
    name: 'ignition', dur: 1.1,
    size: (u: number): number => 1.0 * k * (calm ? 0.8 : 1) * (0.26 + 0.88 * ease.outCubic(clamp01(u / 0.6))),
    color: 'accent', color2: 'core', color3: 'primary',
    glow: soft ? 1 : 0.25,
    alpha: keys([0, 1], [0.2, 0.85], [0.6, 0.45], [1, 0]),
    p: { rays: 9, reach: 0.8, seed: ignitionSeed, power: calm ? 0.8 : 1 },
  });

  // ---- 5. dust sparks flung outward from the middle, streaking as they fly.
  const sparkCount = Math.max(3, Math.round(sparks * n));
  fx.sprites({
    name: 'sparks', sprite: 'spark', count: sparkCount, life: [DURATION * 0.45, DURATION * 0.95],
    from: { shape: 'disc', r: 0.20 * Math.min(k, 1.4) },
    speed: [1.2, 2.8], drag: 0.9,
    size: [0.04, 0.085], aspect: [2.0, 3.6], rot: 'velocity',
    sizeOver: keys([0, 0.5], [0.15, 1], [1, 0.25]),
    alphaOver: keys([0, 0], [0.07, 1], [0.55, 0.85], [1, 0]),
    color: ['core', 'primary', 'accent'], glow: soft ? 0.95 : 0.35,
  });

  fx.sound('boom', { volume: 0.38, pitch: 0.62 });
  fx.sound('sweep', { at: 0.12, volume: 0.2, pitch: 0.55 });
}

export default defineEffect({
  id: 'cosmic.receding-galaxies',
  title: 'Galaxies race apart',
  category: 'cosmic',
  kind: 'sky',
  objects: [],
  use: 'Play it centred where a cluster of galaxies starts when space stretches: the galaxies burst outward from a bright point, recede from one another faster and faster and redden as they go.',
  find: {
    en: [
      'galaxies moving apart faster', 'galaxies receding', 'accelerating expansion', 'expanding universe',
      'galaxies racing apart', 'galaxies flying apart', 'cosmic expansion', 'redshift galaxies', 'deep space scatter',
    ],
    zh: ['星系加速远离', '星系相互远离', '宇宙加速膨胀', '星系红移', '星系飞散', '星系分开'],
  },
  events: ['level.start', 'checkpoint'],
  timing: 'once',
  duration: DURATION,
  extent: EXTENT,
  extentMax: EXTENT_MAX,
  params: {
    galaxies: { default: 6, min: 5, max: 8, about: 'How many galaxies race apart.' },
    spread: { default: 1, min: 0.6, max: 1.3, about: 'How far from the middle the galaxies end up, as a share of the usual distance.' },
    size: { default: 1, min: 0.65, max: 1.3, about: 'Size of each galaxy disc and its halo, as a share of the usual size.' },
    rush: { default: 1.75, min: 1.3, max: 2.8, about: 'How sharply the galaxies speed up as they go: high leaves most of the travel for the end.' },
    redshift: { default: 1, min: 0, max: 1.5, about: 'How strongly the receding galaxies darken and shift into the deep shade; 0 keeps them bright to the end.' },
    spin: { default: 0.9, min: 0, max: 2.4, about: 'Whole turns each galaxy spins over the play; 0 holds them still.' },
    arms: { default: 3, min: 2, max: 4, about: 'How many spiral arms each galaxy has.' },
    wake: { default: 1, min: 0.4, max: 1.6, about: 'Length of the glowing wake trailing behind each galaxy, as a share of the usual.' },
    stars: { default: 70, min: 24, max: 140, about: 'How many background stars twinkle behind the galaxies.' },
    sparks: { default: 16, min: 6, max: 48, about: 'How many dust sparks are flung out from the middle.' },
  },
  variants: {
    coldBlue: {
      about: 'Cold blue-white galaxies that race out fast and stay bright, with almost no reddening.',
      colors: { primary: '#4aa8ff', secondary: '#3b2c9e', accent: '#9d7bff', core: '#eaf6ff' },
      params: { redshift: 0.25, rush: 2.5, spin: 1.3 },
    },
    deepField: {
      about: 'A crowded field of many small galaxies on a wide scatter, with a dense starfield and plenty of sparks.',
      params: { galaxies: 8, size: 0.72, spread: 1.25, stars: 130, sparks: 36, wake: 1.35 },
    },
    emberTide: {
      about: 'A hot ember-red expansion where the galaxies flare orange and fall into deep red as they flee.',
      colors: { primary: '#ff8a3c', secondary: '#a41c2a', accent: '#ff4d6d', core: '#fff0d0' },
      params: { redshift: 1.35, rush: 2.7, spread: 1.15, size: 1.15, wake: 1.25 },
    },
    quietExpansion: {
      about: 'A slow calm expansion with no sparks, no front and no ignition flash: only the galaxies and the stars.',
      parts: { sparks: { off: true }, expansion: { off: true }, ignition: { off: true } },
      params: { rush: 1.5, spin: 0.35, redshift: 0.7, wake: 0.7 },
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
