import { defineEffect, ease, fade, keys, ramp, TAU } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { whirlpoolBasin, whirlpoolFoam, whirlpoolRim } from '../../shapes/whirlpool.ts';

type Params = 'radius' | 'spin' | 'arms' | 'twist' | 'eye' | 'foam' | 'chop' | 'debris' | 'spray';

// Two seconds: a whole number of drawings in toon (30 at 15 fps) and pixel (24 at 12 fps), so the loop never stutters.
const PERIOD = 2;
// Opening swell into the standing whirlpool.
const OPEN = 0.34;
// Release time on stop(): the spin decelerates, foam streaks smooth out, and the basin calms shut.
const RELEASE = 0.78;
// Fraction of the basin quad occupied by the water disc, leaving room for edge waves and soft sheen.
const DISC = 0.84;
const UP = Math.PI / 2;

/** Basin/vortex close curve over release e in 0..1: holds briefly as streaks smooth out, then shrinks shut cleanly by 0.82. */
function closeBasin(e: number): number {
  if (e < 0.18) return 1 - 0.04 * ease.out(e / 0.18);
  const x = Math.min(1, (e - 0.18) / 0.64);
  return 0.96 * (1 - ease.inCubic(x));
}

/**
 * Shared builder for normal and reduced-motion (`calm`) plays.
 * On the floor (`space: 'ground'`), a deep liquid basin dips darker into a central funnel eye while broken
 * curved foam streaks spiral inward (inner bands turning twice as fast as the outer rim), a choppy wave ring
 * laps the perimeter, floating debris circles into the drain, and spray droplets leap off the rim under real gravity.
 * On stop(), the spin decelerates smoothly and the streaks flatten out while locked to the subsiding basin.
 */
function make(fx: Fx<Params>, calm: boolean): void {
  const R = fx.p.radius;
  const k = Math.sqrt(fx.intensity);
  const quad = R / DISC;
  const arms = Math.round(fx.p.arms);
  // Whole turns per 2 s period so the loop closes seamlessly; 0 in reduced motion keeps currents calm.
  const spin = calm ? 0 : Math.round(fx.p.spin);
  const twist = -fx.p.twist * (spin < 0 ? -1 : 1);
  const omega = (TAU * spin) / PERIOD;
  const phase = fx.rand.next();

  const solid = fx.look.solid;
  const flat = solid > 0;
  const pix = fx.look.theme.pixel > 0;
  const px = fx.look.theme.pixel;
  const glowAmt = flat ? 0 : 1;

  // Opening turn matches the standing loop's angle and angular velocity at OPEN with zero kink.
  const introTurn = (u: number): number => spin * (u - 1) * (OPEN / PERIOD) - (calm ? 0 : 0.16 * (1 - u) ** 2);
  const introSize = (u: number): number => quad * (0.14 + 0.86 * ease.outBack(u));
  const introAlpha = flat ? 1 : fade(0.14, 0);

  // On stop(): `turn` stays at 1 during the loop (identical to 0 turns) and `close.p.turn` smoothly counter-rotates
  // against the loop's ongoing `spin * U` so angular speed decelerates cleanly to 0 over the release.
  const slowTurn = (e: number): number => 1 - spin * (RELEASE / PERIOD) * 0.56 * e * e;
  // Foam streaks and choppy waves smooth out cleanly while locked to the shrinking basin size (never floating outside it).
  const smoothOut = keys([0, 1], [0.56, 0.04], [0.68, 0]);

  const shared = {
    radius: DISC, eye: fx.p.eye, arms, twist, phase, solid, px,
  };

  // ---- 1. Swirling liquid basin (opening + standing loop) ----
  fx.shape(whirlpoolBasin, {
    name: 'basin', space: 'ground', loop: false, dur: OPEN, size: introSize,
    color: 'primary', color2: 'secondary', color3: 'accent', glow: flat ? 0 : 0.10, alpha: introAlpha,
    p: { ...shared, spin: 0, turn: introTurn, chop: fx.p.chop },
  });
  fx.shape(whirlpoolBasin, {
    name: 'basin', space: 'ground', at: OPEN, size: quad,
    color: 'primary', color2: 'secondary', color3: 'accent', glow: flat ? 0 : 0.10,
    p: { ...shared, spin, turn: 1, chop: fx.p.chop },
    close: { size: closeBasin, p: { turn: slowTurn, chop: smoothOut } },
  });

  // ---- 2. Broken curved two-speed foam streaks spiralling inward (opening + standing loop) ----
  if (fx.p.foam > 0) {
    fx.shape(whirlpoolFoam, {
      name: 'foam', space: 'ground', loop: false, dur: OPEN, size: introSize,
      color: 'core', color2: 'accent', color3: 'primary', glow: flat ? 0 : 0.55, alpha: introAlpha,
      p: { ...shared, spin: 0, turn: introTurn, chop: (u) => fx.p.foam * ease.outCubic(u), glowAmt },
    });
    fx.shape(whirlpoolFoam, {
      name: 'foam', space: 'ground', at: OPEN, size: quad,
      color: 'core', color2: 'accent', color3: 'primary', glow: flat ? 0 : 0.55,
      p: { ...shared, spin, turn: 1, chop: fx.p.foam, glowAmt },
      close: { size: closeBasin, p: { turn: slowTurn, chop: smoothOut } },
    });
  }

  // ---- 3. Choppy outer water wave rim (opening + standing loop) ----
  if (fx.p.chop > 0) {
    const rimQuad = R * 1.22;
    const rimWaves = Math.max(6, arms * 2 + 1);
    const rimShared = { radius: 0.80, waves: rimWaves, phase, solid, px, glowAmt };
    fx.shape(whirlpoolRim, {
      name: 'rim', space: 'ground', loop: false, dur: OPEN,
      size: (u) => rimQuad * (0.20 + 0.80 * ease.outBack(u)),
      color: 'accent', color2: 'primary', color3: 'core', glow: flat ? 0 : 0.48, alpha: introAlpha,
      p: { ...rimShared, spin: 0, turn: introTurn, chop: (u) => fx.p.chop * ease.outCubic(u) },
    });
    fx.shape(whirlpoolRim, {
      name: 'rim', space: 'ground', at: OPEN, size: rimQuad,
      color: 'accent', color2: 'primary', color3: 'core', glow: flat ? 0 : 0.48,
      p: { ...rimShared, spin, turn: 1, chop: fx.p.chop },
      close: { size: closeBasin, p: { turn: slowTurn, chop: smoothOut } },
    });
  }

  // ---- 4. Floating debris motes circling inward into the dark funnel eye ----
  // Longest life (1.0 s) divides PERIOD (2.0 s) so the particle stream loops seamlessly.
  const shrinkOut = { size: keys([0, 1], [0.35, 0]) };
  const flatSizeOver = keys([0, 0.35], [0.14, 1], [0.76, 0.8], [1, 0]);
  const softSizeOver = keys([0, 0.25], [0.14, 1], [0.75, 0.65], [1, 0.15]);

  if (fx.p.debris > 0) {
    const drain = (u: number): number => u ** 1.55;
    fx.sprites({
      name: 'debris', space: 'ground', sprite: 'shard',
      rate: fx.p.debris * fx.intensity, life: [0.65, 1.0],
      from: { shape: 'ring', r: R * 0.94 }, speed: 0,
      orbit: calm ? 0 : [omega * 0.95, omega * 1.45],
      pull: { to: [0, 0], over: drain },
      rot: calm ? [0, TAU] : 'velocity',
      size: [0.055, 0.095], aspect: [1.3, 2.2],
      sizeOver: flat ? flatSizeOver : softSizeOver,
      alphaOver: flat ? undefined : fade(0.08, 0.24),
      color: ['accent', 'primary', 'secondary'],
      glow: flat ? 0 : 0.45,
      close: shrinkOut,
    });
  }

  // ---- 5. Water spray droplets arcing off the choppy surface under real gravity ----
  // Spawned from a low surface band hugging the water plane so side-view (--squash 0.45) droplets leap
  // cleanly UP from the water and splash back down without spawning below the ellipse.
  if (fx.p.spray > 0) {
    const sprayRate = fx.p.spray * fx.intensity;
    fx.sprites({
      name: 'spray', sprite: 'mote',
      rate: sprayRate, life: [0.34, 0.5],
      from: { shape: 'box', w: 1.75 * R, h: 0.22 * R, at: [0, 0.14 * R] },
      dir: UP, spread: 0.72, speed: [1.65, 2.65], gravity: 5.2, drag: 0.45,
      size: [0.065, 0.105], aspect: [1.05, 1.5],
      sizeOver: flat ? flatSizeOver : ramp(1, 0.3),
      alphaOver: flat ? undefined : fade(0.08, 0.28),
      color: ['core', 'accent', 'primary'],
      glow: flat ? 0 : 0.75,
      close: { size: keys([0, 1], [0.3, 0]) },
    });
    // Opening splash burst as the whirlpool forms.
    fx.sprites({
      name: 'spray', loop: false, sprite: 'mote',
      count: Math.max(4, Math.round(fx.p.spray * 0.55 * k)), emit: 0.14, life: [0.3, 0.46],
      from: { shape: 'box', w: 1.3 * R, h: 0.22 * R, at: [0, 0.10 * R] },
      dir: UP, spread: 0.9, speed: [1.7, 2.7], gravity: 5.2, drag: 0.65,
      size: [0.065, 0.105],
      sizeOver: flat ? flatSizeOver : ramp(1, 0.25),
      alphaOver: flat ? undefined : fade(0.06, 0.3),
      color: ['core', 'accent', 'primary'],
      glow: flat ? 0 : 0.8,
    });
    // Final gentle settling droplets on stop(), finishing well before release ends.
    fx.sprites({
      name: 'spray', when: 'stop', sprite: 'mote',
      count: Math.max(3, Math.round(fx.p.spray * 0.4 * k)), emit: 0.12, life: [0.22, 0.32],
      from: { shape: 'box', w: 1.1 * R, h: 0.2 * R, at: [0, 0.08 * R] },
      dir: UP, spread: 0.8, speed: [1.1, 1.75], gravity: 4.2, drag: 0.85,
      size: [0.055, 0.09],
      sizeOver: pix ? keys([0, 1], [0.65, 0.8], [1, 0]) : flat ? flatSizeOver : ramp(1, 0.2),
      alphaOver: flat ? undefined : fade(0.06, 0.35),
      color: ['core', 'accent', 'primary'],
      glow: flat ? 0 : 0.65,
    });
  }

  // ---- 6. Aquatic surface light ----
  fx.light({
    name: 'light', space: 'ground', color: 'primary',
    intensity: (u) => (0.65 + 0.15 * Math.cos(u * TAU)) * k,
    radius: R * 2.8,
    close: { alpha: keys([0, 1], [0.72, 0]) },
  });

  // Subtle opening camera rumble and looping water audio.
  fx.feel({ at: 0.05, shake: 0.06 * k });
  fx.sound('rain', { loop: true, pitch: 0.78, volume: 0.65 });
  fx.sound('whoosh', { pitch: 0.85, volume: 0.5 });
  fx.sound('sweep', { when: 'stop', pitch: 0.72, volume: 0.45 });
}

export default defineEffect({
  id: 'water.whirlpool',
  title: 'Whirlpool',
  category: 'water',
  kind: 'vortex',
  objects: ['basin'],
  use: 'A spinning water vortex pulls debris inward on a liquid surface; place on the water floor and stop when it subsides.',
  find: {
    en: ['whirlpool', 'maelstrom', 'water vortex', 'eddy', 'drain', 'swirling water', 'water hazard', 'ocean vortex'],
    zh: ['漩涡', '水漩涡', '大漩涡', '涡流', '水面漩涡', '水流陷阱'],
  },
  events: [],
  timing: 'loop',
  duration: PERIOD,
  release: RELEASE,
  attack: 0.25,
  extent: 2.0,
  // At radius 2.6, rim quad reaches 3.17 and spray droplets reach ~3.3 units.
  extentMax: 3.6,
  elemental: true,
  params: {
    radius: { default: 1.35, min: 0.65, max: 2.6, about: 'Radius of the whirlpool basin on the water floor, in units.' },
    spin: {
      default: 1, min: -3, max: 3,
      about: 'Whole turns the outer water makes per 2 s loop; negative turns the other way, 0 holds the currents steady.',
    },
    arms: { default: 4, min: 2, max: 7, about: 'Number of foaming spiral current arms converging into the funnel; rounded to a whole number.' },
    twist: { default: 5.5, min: 2, max: 11, about: 'How tightly the foam streaks wind inward: 2 is wide open, 11 is a tight coil.' },
    eye: { default: 0.26, min: 0.12, max: 0.42, about: 'Width of the dark sinking funnel eye, as a share of the basin radius.' },
    foam: { default: 1, min: 0, max: 1.8, about: 'Thickness and prominence of the curved inward foam streaks; 0 for none.' },
    chop: { default: 1, min: 0, max: 1.8, about: 'Weight of the choppy lapping wave crests marking the outer rim; 0 for none.' },
    debris: { default: 14, min: 0, max: 36, about: 'Floating debris flecks circling inward per second; 0 for none.' },
    spray: { default: 12, min: 0, max: 32, about: 'Water spray droplets arcing up off the choppy rim per second; 0 for none.' },
  },
  variants: {
    maelstrom: {
      about: 'A furious ocean maelstrom: wide deep-sea basin, six tightly wound arms, fast spin and heavy rim spray.',
      colors: ['#168aad', '#062c43', '#90f1ef'],
      params: { radius: 2.2, spin: 2, arms: 6, twist: 9.5, foam: 1.5, chop: 1.5, debris: 26, spray: 26 },
    },
    eddy: {
      about: 'A gentle river eddy: small clear turquoise swirl with three soft foam arms and no rim spray.',
      colors: ['#38c6d9', '#145873', '#d0fbff'],
      params: { radius: 0.85, arms: 3, twist: 3.5, eye: 0.18, foam: 0.75, chop: 0.7, debris: 8, spray: 0 },
    },
    acid: {
      about: 'A corrosive toxic drain: vivid lime-emerald whirlpool turning backward with thick frothy foam and dense debris.',
      colors: ['#7ae538', '#1f5c1a', '#e9ff70'],
      params: { spin: -2, arms: 5, twist: 7.5, eye: 0.34, foam: 1.45, debris: 30, spray: 18 },
    },
    lava: {
      about: 'A molten magma vortex: glowing crimson-orange drain with tight incandescent streaks and sparks of molten spray.',
      colors: ['#ff5714', '#4d0a00', '#ffd23f'],
      params: { radius: 1.65, arms: 4, twist: 8.5, eye: 0.32, foam: 1.35, chop: 1.3, spray: 22 },
    },
    foamRing: {
      about: 'A pale ring of sea foam sheds flecks toward the center and fades inward when stopped.',
      colors: ['#b0edf3', '#73c7d8', '#edffff'],
      parts: { basin: { off: true }, light: { off: true }, debris: { size: 0.72 } },
      speed: 0.8,
      glow: 0.25,
      density: 2,
      params: { spin: 1, arms: 7, foam: 0, chop: 1.25, debris: 36, spray: 0 },
    },
    rustyRing: {
      about: 'A swirling ring of rusty water draws flecks of iron sediment inward from its rippling edge.',
      colors: ['#78321e', '#47251c', '#b35a30'],
      parts: {
        basin: { off: true }, light: { off: true },
        debris: { colors: ['#c86b33', '#85371e', '#e8a569'], size: 1.15 },
        foam: { colors: ['#6e4130', '#ad5931', '#a7c9c7'] },
      },
      speed: 0.78,
      glow: 0.08,
      density: 3,
      params: { arms: 3, twist: 10, eye: 0.42, foam: 0.85, chop: 0.85, debris: 36, spray: 0 },
    },
    sandyCurrent: {
      about: 'A shallow turquoise current sweeps golden sand grains into a tight spiral.',
      colors: ['#238b97', '#134963', '#8ad6dc'],
      parts: {
        debris: { colors: ['#ffcb73', '#da903b', '#ffe6a8'], size: 1.05 },
        foam: { colors: ['#b67938', '#d6a55e', '#f6ce86'] },
      },
      speed: 0.8,
      density: 3,
      glow: 0.12,
      params: { radius: 1.25, arms: 3, twist: 6, eye: 0.15, foam: 0.5, chop: 0.65, debris: 36, spray: 0 },
    },
    calm: {
      about: 'A quiet sinkhole drain: smooth deep indigo current with fine streaks and no choppy outer wave rim.',
      colors: ['#2b6cb0', '#0c1f3f', '#a3d5ff'],
      speed: 0.7,
      params: { arms: 3, twist: 4, foam: 0.7, chop: 0, debris: 10, spray: 4 },
    },
    murkyBucket: {
      about: 'Murky brown-green water swirling cloudy silt in a small shallow bucket.',
      colors: ['#474c36', '#1c1f17', '#7d8268'],
      saturation: 0.72,
      brightness: 0.86,
      parts: {
        debris: { colors: ['#c7c2a8', '#969279', '#e6e1cb'], size: 1.4 },
        foam: { colors: ['#737867', '#4e5347', '#9ea391'], size: 1.15, brightness: 0.78 },
      },
      speed: 0.85,
      density: 3,
      glow: 0.02,
      params: { radius: 0.9, spin: 1, arms: 5, twist: 3.5, eye: 0.14, foam: 1.0, chop: 0.7, debris: 36, spray: 0 },
    },
    greenSparks: {
      about: 'Glowing green sparks spiral inward down a dark drain with an emerald light pool.',
      colors: ['#22dd55', '#062b12', '#a6ff6b'],
      parts: {
        basin: { colors: ['#0a3d1c', '#03140a', '#1e7a3b'], opacity: 0.9 },
        foam: { off: true },
        rim: { off: true },
        spray: { off: true },
        debris: { colors: ['#4dff88', '#22dd55', '#d6ffb0'], size: 2.0 },
      },
      speed: 1.15,
      density: 3,
      glow: 1.15,
      params: { spin: 2, arms: 3, twist: 8.5, eye: 0.36, foam: 0, chop: 0, debris: 36, spray: 0 },
    },
    driftShadow: {
      about: 'A dark spiral shadow of deep water drifting slowly beneath the surface, with bright foam, spray and wave rim smoothed away and a few dark flecks circling inward.',
      colors: ['#1e3559', '#03070f', '#5885b3'],
      parts: {
        basin: { opacity: 0.9 },
        debris: { colors: ['#4a6a90', '#2a405f', '#6b8db5'], size: 0.85, opacity: 0.85 },
        rim: { off: true },
        light: { off: true },
      },
      saturation: 0.9,
      brightness: 0.95,
      speed: 0.45,
      glow: 0.05,
      params: { radius: 1.6, spin: 1, arms: 5, twist: 8.5, eye: 0.28, foam: 0, chop: 0.35, debris: 8, spray: 0 },
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
