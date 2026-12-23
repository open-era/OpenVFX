import { defineEffect, ease, fade, keys, ramp, TAU } from '../../core/index.ts';
import type { Fx, Particle } from '../../core/index.ts';
import { fogBank } from '../../shapes/fog.ts';

type Params = 'density' | 'height' | 'drift' | 'area' | 'parting' | 'billow' | 'far' | 'wisps';

// Six seconds per the brief: an exact whole number of drawings at both 15 fps (90) and 12 fps (72),
// so stepped themes never stutter across the loop seam.
const PERIOD = 6;
// Gentle dissipation window after stop(): the mist banks thin, part and drift away cleanly.
const RELEASE = 1.2;

/**
 * Shared builder for both normal and reduced-motion plays. `calm` holds the banks gently in place with no
 * horizontal parallax scrolling and no drifting wisps, keeping a serene visible ground veil and the ambient sound.
 */
function make(fx: Fx<Params>, calm: boolean): void {
  const halfW = fx.p.area / 2;
  const H = fx.p.height;
  const density = fx.p.density * Math.min(1.35, 0.65 + 0.35 * Math.sqrt(fx.intensity));
  const parting = fx.p.parting;
  const billow = fx.p.billow;
  const drift = calm ? 0 : Math.round(fx.p.drift);
  const flat = fx.look.solid > 0;
  const flatFlag = flat ? 1 : 0;
  const soft = fx.look.edge > 0.2;

  // Per-play random phases so repeated plays show different cloud formations and parting gaps.
  const pFar = fx.rand.next();
  const pMid = fx.rand.next();
  const pNear = fx.rand.next();

  // Integer cycle speeds per 6 s loop at three distinct parallax depths (slowest far/high, fastest near/low).
  const dir = drift === 0 ? 0 : Math.sign(drift);
  const mag = Math.abs(drift);
  const scrollFar = drift;
  const scrollMid = dir * (mag === 0 ? 0 : Math.min(4, mag + 1));
  const scrollNear = dir * (mag === 0 ? 0 : Math.min(5, mag + 2));

  // On stop(): banks part and thin out cleanly; in flat themes `size` collapses to 0 alongside `thin`
  // so no stray specks, grey ghosts or pixel checkerboards remain during or at the end of release.
  const bankClose = flat
    ? { size: keys([0, 1], [0.5, 0.62], [0.76, 0]), p: { thin: keys([0, 1], [0.68, 0]) } }
    : { alpha: keys([0, 1], [0.88, 0]), p: { thin: keys([0, 1], [0.88, 0]) } };

  // ---- 1. Far upper mist veil: tallest, slowest, cool secondary tint rising behind the lower banks.
  if (fx.p.far > 0.01) {
    const farH = H * (0.85 + 0.2 * fx.p.far);
    fx.shape(fogBank, {
      name: 'farBank',
      pos: [0, farH * 0.56],
      size: [halfW, farH * 0.52],
      color: 'secondary',
      color2: 'core',
      color3: 'secondary',
      glow: soft ? 0.14 : 0,
      alpha: flat ? 1 : Math.min(0.84, 0.52 * fx.p.far + 0.18),
      p: {
        scroll: scrollFar,
        scale: billow * 0.82,
        density: density * Math.min(1.4, 0.72 + 0.36 * fx.p.far),
        parting: Math.min(0.95, parting + 0.08),
        phase: pFar,
        seed: 0.17,
        thin: 1,
        pale: flat ? 0.4 : 0.5,
        flat: flatFlag,
      },
      close: bankClose,
    });
  }

  // ---- 2. Main rolling mid bank: hero layer of wide laminar mist with billowing tops and open gaps.
  const midH = H * 0.74;
  fx.shape(fogBank, {
    name: 'midBank',
    pos: [0, midH * 0.48],
    size: [halfW * 0.96, midH * 0.5],
    color: 'primary',
    color2: 'core',
    color3: 'secondary',
    glow: soft ? 0.2 : 0,
    alpha: flat ? 1 : 0.88,
    p: {
      scroll: scrollMid,
      scale: billow,
      density: density * 1.04,
      parting,
      phase: pMid,
      seed: 0.53,
      thin: 1,
      pale: flat ? 0.52 : 0.65,
      flat: flatFlag,
    },
    close: bankClose,
  });

  // ---- 3. Near floor-hugging creeping tendrils: lowest, slightly quicker, carrying crisp accent sheen.
  const nearH = H * 0.58;
  fx.shape(fogBank, {
    name: 'nearBank',
    pos: [0, nearH * 0.4],
    size: [halfW * 0.94, nearH * 0.48],
    color: 'accent',
    color2: 'core',
    color3: flat ? 'accent' : 'primary',
    glow: soft ? 0.22 : 0,
    alpha: flat ? 1 : 0.78,
    p: {
      scroll: scrollNear,
      scale: billow * 1.24,
      density: density * (flat ? 1.38 : 1.02),
      parting: Math.max(0.1, parting - (flat ? 0.08 : 0)),
      phase: pNear,
      seed: 0.89,
      thin: 1,
      pale: flat ? 0.3 : 0.44,
      flat: flatFlag,
    },
    close: bankClose,
  });

  // ---- 4. Slow drifting mist wisps: feathery horizontal mist ribbons tucked inside the rolling fog bed.
  // Uses themed 'mote' (a silky soft glow in neon — zero starburst lobes — and sleek stylized mist streaks in flat themes).
  // Life of 3 s divides the 6 s period cleanly, so a baked loop closes without a jump.
  // Gentle buoyant negative gravity lets a game's `gravity` and `wind` options reach the mist.
  if (!calm && fx.p.wisps > 0.01) {
    const wispRate = fx.p.wisps * fx.intensity * (fx.p.area / 10.5) * (flat ? 0.45 : 1);
    const driftSpeed = mag === 0 ? 0.2 : 0.28 * mag;
    const travel = driftSpeed * 3;
    const spawnW = Math.max(2.5, fx.p.area * 0.72 - travel * 0.4);
    const clipX = halfW * 0.88;
    const clipWisp = (p: Particle): void => {
      const edge = Math.max(0, 1 - Math.max(0, Math.abs(p.x) - clipX * 0.62) / Math.max(clipX * 0.38, 0.2));
      if (flat) {
        p.size *= edge;
      } else {
        p.alpha *= edge;
      }
    };

    fx.sprites({
      name: 'wisps',
      sprite: 'mote',
      rate: Math.min(36, wispRate),
      life: [2, 3],
      from: { shape: 'box', w: spawnW, h: H * 0.4, at: [dir === 0 ? 0 : -dir * Math.min(halfW * 0.18, travel * 0.32), H * 0.42] },
      dir: dir < 0 ? Math.PI : 0,
      spread: dir === 0 ? TAU : 0.14,
      speed: [driftSpeed * 0.7, driftSpeed * 1.25],
      gravity: -0.05,
      drag: 0.12,
      wobble: { amp: 0.05, freq: 0.3 },
      size: flat ? [0.075, 0.125] : [0.38, 0.68],
      aspect: flat ? [3.2, 4.8] : [2.8, 4.4],
      rot: 0,
      sizeOver: flat
        ? keys([0, 0.12], [0.22, 1], [0.72, 0.85], [1, 0])
        : keys([0, 0.6], [0.3, 1], [0.75, 1.06], [1, 0.72]),
      alpha: flat ? 1 : Math.min(0.32, 0.18 * density + 0.06),
      alphaOver: flat ? undefined : fade(0.28, 0.35),
      color: flat ? ['core', 'accent'] : ['core', 'primary', 'accent'],
      glow: soft ? 0.22 : 0,
      each: clipWisp,
      close: flat ? { size: keys([0, 1], [0.32, 0]) } : { alpha: keys([0, 1], [0.58, 0]) },
    });
  }

  // ---- 5. Soft low ambient ground mist light and calm looping wind bed.
  fx.light({
    name: 'light',
    pos: [0, H * 0.38],
    color: 'primary',
    intensity: (u) => (0.38 + 0.08 * Math.sin(u * TAU)) * Math.min(1.4, 0.65 + 0.35 * density),
    radius: halfW * 1.15,
    close: { alpha: ramp(1, 0, ease.out) },
  });

  fx.sound('whoosh', { loop: true, volume: Math.min(0.55, 0.2 + 0.14 * fx.p.density) });
}

export default defineEffect({
  id: 'weather.fog',
  title: 'Fog',
  category: 'weather',
  kind: 'fog',
  objects: [],
  use: 'Low pale mist drifts slowly in layered banks across the ground, thickest near the floor and parting into gaps. Play it along the ground and stop it when the fog clears.',
  find: {
    en: ['fog', 'mist', 'ground fog', 'low fog', 'haze', 'morning mist', 'swamp fog', 'graveyard mist', 'weather'],
    zh: ['雾', '迷雾', '低雾', '薄雾', '地面雾', '雾气', '天气'],
  },
  events: ['weather.fog'],
  timing: 'loop',
  duration: PERIOD,
  release: RELEASE,
  // Start already present so flat themes never open on a translucent fade-in ghost frame.
  attack: 0,
  extent: 5.5,
  center: [0, 1.9],
  // At area 22 (half-width 11) and height 5.2 with far 1.6, the widest bank reaches ~11.0 units from centre.
  extentMax: 11.4,
  params: {
    density: { default: 1, min: 0.35, max: 2, about: 'How thick the mist banks are: 0.35 is a faint veil, 1 steady low fog, 2 a heavy blanket.' },
    height: { default: 4.2, min: 1.8, max: 5.2, about: 'How high the fog rises above the floor in units; 4.2 layers tall misty banks over the ground.' },
    drift: {
      default: 1, min: -3, max: 3,
      about: 'Drift speed in tile cycles per 6 s loop; negative drifts left, 0 rolls gently in place. Rounded to a whole number so the loop has no seam.',
    },
    area: { default: 10.5, min: 7, max: 22, about: 'Width of the fog bed across the ground in units.' },
    parting: { default: 0.55, min: 0.1, max: 0.9, about: 'How widely the fog edges roll and part into clear gaps: 0.1 an unbroken bank, 0.9 broken ribbons.' },
    billow: { default: 1, min: 0.5, max: 2.2, about: 'Scale of the rolling cloud folds: 0.5 broad sweeping sheets, 2.2 fine curling tendrils.' },
    far: { default: 1, min: 0, max: 1.6, about: 'Strength and reach of the slower upper mist bank behind the main fog; 0 for none.' },
    wisps: { default: 7, min: 0, max: 22, about: 'Slow drifting horizontal mist wisps gliding through the fog per second; 0 for none.' },
  },
  variants: {
    graveyard: {
      about: 'Spooky midnight graveyard mist: cool pale blue-grey banks creeping low over the ground with wide parting gaps.',
      colors: ['#b8d4e8', '#4d6a88', '#e6f4ff'],
      params: { height: 2.8, density: 1.15, parting: 0.7, drift: 1, wisps: 9 },
    },
    swamp: {
      about: 'Thick marsh miasma: dense chartreuse-green fog hugging the bog with heavy rolling folds and slow wisps.',
      colors: ['#7ad957', '#2f6b29', '#d2ff8c'],
      params: { density: 1.65, height: 3.6, parting: 0.32, billow: 1.4, wisps: 14 },
    },
    coastal: {
      about: 'Brisk sea mist rolling off the water: tall, wide pale banks sweeping steadily inland across a broad stretch.',
      colors: ['#d6e6f2', '#7d9db8', '#ffffff'],
      params: { area: 16, height: 5.2, drift: 2, density: 1.25, far: 1.4 },
    },
    morning: {
      about: 'A quiet sunrise haze: warm golden-cream light mist thinning into wide gaps with no drifting puffs.',
      colors: ['#ffe2a8', '#c98e5b', '#fff6dc'],
      params: { density: 0.55, height: 3.2, parting: 0.74, drift: 1, wisps: 0, far: 0.6 },
    },
    sunBreaks: {
      about: 'Patches of golden sunlight show through as the cool fog parts in rolling folds.',
      colors: ['#ffc34f', '#738eac', '#b6d2e4'],
      speed: 0.48,
      glow: 1.4,
      params: { height: 5.2, density: 1.45, parting: 0.9, billow: 2.15, far: 1.12, wisps: 0 },
    },
    lowCloudHaze: {
      about: 'A dim slate haze hangs over low banks of slowly rolling grey clouds.',
      colors: ['#647080', '#333c49', '#9faab4'],
      glow: 0,
      speed: 0.32,
      params: { height: 4.5, density: 1.38, parting: 0.4, billow: 1.32, far: 1.6, wisps: 0 },
    },
    abyss: {
      about: 'A dark arcane fog bank: deep violet creeping mist drifting slowly backward with heavy billowing curls.',
      colors: ['#8f5cff', '#2d185c', '#d5b8ff'],
      params: { density: 1.5, drift: -2, billow: 1.8, height: 4.8, wisps: 12 },
    },
    blanketing: {
      about: 'Thick unbroken smoke-grey fog banks roll across on their own and swallow the scene, hiding cabin lights and windows.',
      colors: ['#c9d4dd', '#444f5b', '#edf2f6'],
      glow: 0.25,
      params: { density: 2, height: 5.2, drift: 2, area: 18, parting: 0.1, billow: 1.4, far: 1.2, wisps: 12 },
    },
    underwater: {
      about: 'Green underwater haze that thickens with depth, with tall dense unbroken banks and a dark deep-water veil behind.',
      colors: ['#22dd55', '#0a3a2b', '#54e88a', '#c6ffdc'],
      scale: 2,
      speed: 0.55,
      glow: 0.75,
      params: { density: 2, height: 5.2, area: 22, parting: 0.1, billow: 0.75, far: 1.6, wisps: 8, drift: 1 },
    },
    gale: {
      about: 'Thick overcast fog driven hard sideways by a howling gale: dense, wide unbroken banks race across the ground in long wind-combed sheets with fast streaking wisps.',
      colors: ['#c6d7e4', '#2f4356', '#eef6fc'],
      speed: 1.4,
      glow: 0.45,
      params: { density: 2, height: 4.6, drift: 3, area: 19, parting: 0.12, billow: 0.62, far: 1.6, wisps: 22 },
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
