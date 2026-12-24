import { defineEffect, ease, fade, keys, ramp, TAU } from '../../core/index.ts';
import type { Fx, Role } from '../../core/index.ts';
import { fountainBasin, fountainRipples } from '../../shapes/fountain.ts';

type Params = 'jets' | 'height' | 'spread' | 'jetWidth' | 'basin' | 'drops' | 'sparkles' | 'splashes';

const UP = Math.PI / 2;
// Two seconds: 30 drawings at 15 fps (toon) and 24 at 12 fps (pixel), so every stepped theme loops without stutter.
const PERIOD = 2;
// Seconds the fountain takes to rise open from the basin before handing off seamlessly to the loop.
const OPEN = 0.25;
// Seconds the fountain takes to settle and shut off after stop().
const RELEASE = 0.6;
// Quad margin outside the basin rim so soft halos and landing ripples never clip the quad border.
const QUAD_PAD = 1.28;
// Perspective vertical squash for jet landing points so arcs match ground-space ripples cleanly in side view while
// remaining an ornamental crown inside the circular basin from top-down.
const ARC_SQUASH = 0.45;

/** Both versions share one builder; `calm` is the reduced-motion one: steady arcs, soft shimmer, no flashing sparkles. */
function make(fx: Fx<Params>, calm: boolean): void {
  const N = Math.round(fx.p.jets);
  const H = fx.p.height;
  const S = fx.p.spread;
  const B = fx.p.basin;
  const n = fx.intensity;
  const flat = fx.look.solid > 0;
  const pix = fx.look.theme.pixel > 0;
  const chunk = fx.look.chunk;
  // Small seeded angular offset so different seeds orient the ornamental crown subtly differently.
  const rotPhase = fx.rand.range(-0.14, 0.14);
  const basinQuad = S * B * QUAD_PAD;
  const basinRadiusUv = 1 / QUAD_PAD;
  const landingUv = S / basinQuad;
  const rippleSpreadUv = Math.min(0.22, Math.max(0.11, (basinRadiusUv - landingUv) * 0.85 + 0.11));
  const rimUv = Math.min(0.075, 0.052 * Math.max(1, chunk * 0.78));
  const rippleWidthUv = Math.min(0.06, 0.046 * Math.max(1, chunk * 0.85));
  const basinClose = keys([0, 1], [0.14, 1.03], [0.68, 0]);
  const rippleClose = keys([0, 1], [0.46, 0]);
  // Jets collapse cleanly before the basin closes; alpha holds at 1 until width reaches 0 so flat themes stay solid
  // while zero-width ribbons stop emitting vertices well before the end of release.
  const jetClose = flat
    ? { size: keys([0, 1], [0.16, 0.65], [0.22, 0]), alpha: keys([0, 1], [0.21, 1], [0.22, 0]) }
    : { size: keys([0, 1], [0.22, 0.45], [0.36, 0]), alpha: keys([0, 1], [0.34, 1], [0.36, 0]) };
  const particleClose = { size: keys([0, 1], [0.32, 0]) };

  // ---- basin: serene reflective ground-space water pool, growing solid open during OPEN and shrinking shut on stop.
  const basinParams = { radius: basinRadiusUv, rim: rimUv, waves: 2, calm: calm ? 1 : 0 };
  fx.shape(fountainBasin, {
    name: 'basin', loop: false, dur: OPEN, space: 'ground',
    size: (u) => basinQuad * (0.2 + 0.8 * ease.outCubic(u)), rot: rotPhase,
    color: 'primary', color2: 'secondary', color3: 'accent', glow: flat || calm ? 0 : 0.35,
    p: basinParams,
  });
  fx.shape(fountainBasin, {
    name: 'basin', at: OPEN, space: 'ground', size: basinQuad, rot: rotPhase,
    color: 'primary', color2: 'secondary', color3: 'accent', glow: flat || calm ? 0 : 0.35,
    p: basinParams, close: { size: basinClose },
  });

  // ---- ripples: symmetric expanding splash rings on the basin surface right where each jet lands.
  const rippleParams = {
    ring: landingUv, jets: N, spread: rippleSpreadUv, width: rippleWidthUv, calm: calm ? 1 : 0,
  };
  fx.shape(fountainRipples, {
    name: 'ripples', loop: false, dur: OPEN, space: 'ground',
    size: (u) => basinQuad * (0.35 + 0.65 * ease.outCubic(u)), rot: rotPhase,
    color: 'accent', color2: 'primary', color3: 'core', glow: flat || calm ? 0 : 0.75,
    p: rippleParams,
  });
  fx.shape(fountainRipples, {
    name: 'ripples', at: OPEN, space: 'ground', size: basinQuad, rot: rotPhase,
    color: 'accent', color2: 'primary', color3: 'core', glow: flat || calm ? 0 : 0.75,
    p: rippleParams, close: { size: rippleClose },
  });

  // ---- jets: symmetric crown of graceful arcing water streams rising from the central nozzle and falling cleanly
  // into each landing ripple. Angles at (i / N) * TAU keep even counts wide and open without vertical overlap.
  const baseWidth = 0.115 * fx.p.jetWidth * Math.max(1, chunk * 0.78);
  const nozzleR = 0.13;
  const jetTaper = (s: number): number => {
    const start = 0.72 + 0.28 * ease.out(Math.min(1, s / 0.16));
    const end = s > 0.7 ? 1 - 0.58 * ((s - 0.7) / 0.3) : 1;
    return start * end;
  };
  for (let i = 0; i < N; i += 1) {
    const theta = (i / N) * TAU + rotPhase;
    const cx = Math.cos(theta);
    const cy = Math.sin(theta);
    const sx = cx * nozzleR;
    const sy = cy * nozzleR * ARC_SQUASH + 0.08;
    const lx = cx * S;
    const ly = cy * S * ARC_SQUASH;
    // Gentle crown tiering keeps the silhouette ornamental and readable across both side and top-down views.
    const peak = H * (0.86 + 0.14 * Math.abs(cx));
    const phase = (i / N) * TAU;
    const jetColors: readonly Role[] = i % 2 === 0 ? ['core', 'primary', 'secondary'] : ['core', 'accent', 'accent'];
    const shimmerAmp = calm ? 0 : 0.032 * Math.min(1.3, H / 1.8);
    const arcPath = (s: number, u: number, moving: boolean): readonly [number, number] => {
      const ripple = moving ? Math.sin((s * 2.5 - u * 4) * TAU + phase) * shimmerAmp * s * (1 - s) : 0;
      const x = sx + (lx - sx) * s + cx * ripple;
      const y = sy * (1 - s) + ly * s + 4 * peak * s * (1 - s) + ripple;
      return [x, y];
    };
    const introW = (u: number): number => baseWidth * (0.55 + 0.45 * ease.out(u));
    const loopW = (u: number): number => baseWidth * (1 + (calm ? 0 : 0.08 * Math.sin(u * 2 * TAU + phase)));
    fx.ribbon({
      name: 'jets', loop: false, dur: OPEN,
      path: (s, u) => arcPath(s, u, false), head: ramp(0.08, 1, ease.outCubic), tail: 0,
      width: introW, taper: jetTaper, color: jetColors, alpha: 1, glow: flat || calm ? 0 : 0.85, segments: 20,
    });
    fx.ribbon({
      name: 'jets', at: OPEN,
      path: (s, u) => arcPath(s, u, true), head: 1, tail: 0,
      width: loopW, taper: jetTaper, color: jetColors, alpha: 1, glow: flat || calm ? 0 : 0.85, segments: 20,
      close: jetClose,
    });
  }

  // ---- drops: ballistic water droplets arcing up along the jets and falling back under real gravity, so the game's
  // gravity, wind and floor options naturally shape the spray. Longest life (1.0 s) divides PERIOD (2 s).
  const dropG = 11.5;
  const vPeak = Math.sqrt(2 * dropG * H);
  const dropSpread = Math.min(2.1, 0.62 + 0.44 * (S / Math.max(0.8, H)));
  const dropSizeOver = pix ? keys([0, 0.4], [0.15, 1], [0.78, 0.8], [1, 0]) : keys([0, 0.35], [0.18, 1], [0.8, 0.78], [1, 0]);
  fx.sprites({
    name: 'drops', at: OPEN, sprite: 'drop', rate: fx.p.drops * (calm ? 0.5 : 1) * n, life: [0.55, 1],
    from: { shape: 'ring', r: 0.14, at: [0, 0.12] }, dir: UP, spread: dropSpread,
    speed: [vPeak * 0.74, vPeak * 1.02], gravity: dropG, drag: 0.35, rot: 'velocity',
    size: [0.065, 0.105], aspect: [1.35, 2.0], sizeOver: dropSizeOver,
    alphaOver: flat ? undefined : fade(0.08, 0.25),
    color: ['core', 'primary', 'secondary'], glow: flat || calm ? 0 : 0.8, close: particleClose,
  });

  // ---- sparkles: bright glints twinkling where the arcing jets break up at their outer ends. Longest life (0.5 s)
  // divides PERIOD (2 s). Omitted in reduced motion to keep the calm version completely flash-free.
  if (!calm && fx.p.sparkles > 0) {
    fx.sprites({
      name: 'sparkles', at: OPEN, sprite: 'flare', rate: fx.p.sparkles * n, life: [0.25, 0.5],
      from: { shape: 'ring', r: S * 0.84, at: [0, H * 0.45] }, dir: UP, spread: 2.4, speed: [0.35, 0.95],
      gravity: 3.5, drag: 1.2, size: [0.08, 0.135],
      sizeOver: keys([0, 0.25], [0.35, 1], [0.75, 0.65], [1, 0]),
      alphaOver: flat ? undefined : fade(0.12, 0.3),
      color: ['core', 'accent', 'primary'], glow: flat ? 0 : 1, close: particleClose,
    });
  }

  // ---- splashes: crisp splash droplets hopping up off the basin surface around where the jets land. Longest life
  // (0.5 s) divides PERIOD (2 s).
  if (fx.p.splashes > 0) {
    fx.sprites({
      name: 'splashes', at: OPEN, sprite: 'mote', rate: fx.p.splashes * (calm ? 0.45 : 1) * n, life: [0.25, 0.5],
      from: { shape: 'box', w: S * 2.0, h: S * 0.55, at: [0, 0] }, dir: UP, spread: 1.15,
      speed: [1.5, 2.8], gravity: 10.5, drag: 0.6,
      size: [0.055, 0.09], sizeOver: keys([0, 0.45], [0.2, 1], [0.75, 0.7], [1, 0]),
      alphaOver: flat ? undefined : fade(0.08, 0.3),
      color: ['core', 'accent', 'primary'], glow: flat || calm ? 0 : 0.85, close: particleClose,
    });
  }

  // ---- light & sound: gentle basin glow and steady splashing fountain water loop.
  fx.light({
    name: 'basin', at: OPEN, pos: [0, H * 0.25], color: 'primary',
    intensity: (u) => (calm ? 0.55 : 0.85 + 0.12 * Math.cos(u * 2 * TAU)), radius: S * 2.5 + 1,
    close: { alpha: keys([0, 1], [0.65, 0]) },
  });
  fx.sound('rain', { loop: true, volume: 0.45, pitch: 1.35 });
  fx.sound('whoosh', { when: 'stop', volume: 0.3, pitch: 0.85 });
}

export default defineEffect({
  id: 'water.fountain',
  title: 'Fountain',
  category: 'water',
  kind: 'spray',
  objects: ['basin'],
  use: 'A decorative water fountain running steadily in a courtyard or plaza: a symmetric crown of thin jets arcs up and splashes into a rippling basin. Place it at the centre of the basin surface.',
  find: {
    en: ['fountain', 'water fountain', 'courtyard fountain', 'plaza fountain', 'water jets', 'ornamental water', 'basin', 'water feature'],
    zh: ['喷泉', '水景', '广场喷泉', '庭院喷泉', '水柱', '水池'],
  },
  events: [],
  timing: 'loop',
  duration: PERIOD,
  release: RELEASE,
  attack: OPEN,
  // Basin quad is 1.45 * 1.14 * 1.28 = 2.12 units; jets peak near 2.05 units above origin.
  extent: 2.35,
  center: [0, 0.12],
  // At spread 2.2, basin 1.4 and height 3.0, basinQuad reaches 3.94 units and arcs peak near 3.4 units.
  extentMax: 4.2,
  elemental: true,
  params: {
    jets: { default: 6, min: 3, max: 10, about: 'Number of thin water jets rising in a symmetric crown; rounded to a whole number.' },
    height: { default: 1.9, min: 1, max: 3, about: 'Peak height of the arcing fountain jets, in units.' },
    spread: { default: 1.45, min: 0.8, max: 2.2, about: 'Horizontal radius in units where the arcing jets land in the basin.' },
    jetWidth: { default: 1, min: 0.45, max: 1.8, about: 'Thickness of the arcing water streams: 0.45 delicate threads, 1.8 bold cascades.' },
    basin: { default: 1.14, min: 1.04, max: 1.4, about: 'Width of the reflective water basin as a multiple of the jet spread.' },
    drops: { default: 24, min: 0, max: 52, about: 'Water droplets arcing along the jets and falling under gravity per second; 0 for none.' },
    sparkles: { default: 20, min: 0, max: 42, about: 'Twinkling glints sparkling where the outer jets break up per second; 0 for none.' },
    splashes: { default: 24, min: 0, max: 48, about: 'Small splash droplets hopping up from the basin surface per second; 0 for none.' },
  },
  variants: {
    grand: {
      about: 'A royal plaza fountain: eight tall, wide cascades arcing over a broad basin with rich spray and sparkles.',
      params: { jets: 8, height: 2.8, spread: 2.1, jetWidth: 1.35, basin: 1.32, drops: 42, sparkles: 34, splashes: 38 },
    },
    courtyard: {
      about: 'A quiet garden fountain: four slender, low arcs with gentle ripples and sparse droplets.',
      speed: 0.8, params: { jets: 4, height: 1.15, spread: 0.95, jetWidth: 0.65, drops: 10, sparkles: 8, splashes: 10 },
    },
    golden: {
      about: 'A lit festival fountain: warm gold-and-amber water arcs glittering with abundant golden sparkles.',
      colors: ['#ffd15c', '#c76f12', '#fff4b8'], params: { jets: 7, height: 2.2, sparkles: 36 },
    },
    crystal: {
      about: 'A glacial spring fountain: crisp turquoise-and-cobalt streams with dense glassy droplets and lively basin splashes.',
      colors: ['#3ef2ff', '#1b58d9', '#a6fff8'], params: { jets: 6, jetWidth: 0.78, drops: 44, splashes: 36 },
    },
    sculpted: {
      about: 'Pure ornamental water arcs: bold symmetric streams and basin ripples with all loose spray switched off.',
      params: { jets: 8, jetWidth: 1.5, drops: 0, sparkles: 0, splashes: 0 },
    },
  },
  source: 'elemental-magic/fountain-spine',
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
