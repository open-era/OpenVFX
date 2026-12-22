import { defineEffect, ease, keys, ramp } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { lampHalos, lampPoints } from '../../shapes/ambient-sick-days.ts';

type Params =
  | 'lamps' | 'spacing' | 'stagger' | 'lampSize' | 'haloSize' | 'haloWidth' | 'swell' | 'wobble' | 'lobes' | 'blurRate'
  | 'ghost' | 'haze' | 'air';

/** One slow loop. 3 s is a whole number of drawings at 12 and 15 a second, so the stepped themes close it exactly. */
const PERIOD = 3;
/** Seconds the rings take to swell open from their lamps. The standing loop starts there. */
const OPEN = 0.5;
/** Seconds the cool air takes to draw the rings back to points after stop(). */
const RELEASE = 1.8;
/** The rings may overshoot their radius a little as they open. */
const OVERSHOOT = 1.1;

/** Half-size of the quad that holds the row of lamps and all their rings, at the parameters given. */
function reachOf(lamps: number, spacing: number, stagger: number, lampSize: number, haloSize: number, haloWidth: number,
  swell: number, wobble: number, ghost: number, chunk: number): readonly [number, number] {
  const ring = lampSize + haloSize * (1 + ghost) * (1 + swell) * (1 + wobble) * OVERSHOOT;
  const pad = haloWidth * chunk * 1.6 + 0.1;
  return [((Math.round(lamps) - 1) / 2) * spacing + ring + pad, stagger + ring + pad];
}

/** Both versions share one builder; `calm` is the reduced-motion one: the rings breathe, but their edges do not wobble. */
function make(fx: Fx<Params>, calm: boolean): void {
  const flat = fx.look.solid > 0;
  const chunk = fx.look.chunk;
  const k = Math.sqrt(fx.intensity);
  const cycles = Math.max(1, Math.round(fx.p.blurRate));
  const wobble = calm ? 0 : fx.p.wobble;
  const swell = calm ? fx.p.swell * 0.5 : fx.p.swell;
  const width = fx.p.haloWidth * chunk;
  // Hard-edged themes have no soft pool or bloom; there the rings and points are drawn solid.
  const haze = flat ? 0 : fx.p.haze;
  const [halfW, halfH] = reachOf(fx.p.lamps, fx.p.spacing, fx.p.stagger, fx.p.lampSize, fx.p.haloSize, fx.p.haloWidth,
    swell, wobble, fx.p.ghost, chunk);
  const size: [number, number] = [halfW, halfH];
  // The row of lamps and the ring's inputs, the same in every layer so the points sit in their rings.
  const row = { lamps: fx.p.lamps, spacing: fx.p.spacing, lift: fx.p.stagger, dot: fx.p.lampSize };
  const ringIn = {
    ...row, halo: fx.p.haloSize, width, swell, wobble, lobes: fx.p.lobes, ghost: fx.p.ghost, fill: haze,
  };
  // The animation clock: `cycles` whole turns over the period, so the loop closes. The opening holds at turn 0, where
  // the standing loop begins.
  const turn = (u: number): number => u * cycles;

  // How the rings draw back over the release (e is 0 at stop, 1 at its end): the wobble steadies first, then the
  // rings shrink slowly onto their lamps and thin away there, leaving small steady points that shrink out last.
  const draw = (e: number): number => 1 - ease.inOut(Math.min(1, e / 0.70));
  const closing = {
    alpha: flat ? keys([0, 1], [0.76, 1], [0.78, 0]) : keys([0, 1], [0.70, 1], [0.92, 0]),
    p: {
      reach: draw,
      wobble: keys([0, 1], [0.35, 0]),
      width: keys([0, 1], [0.50, 1], [0.76, 0]),
      fill: keys([0, 1], [0.50, 1], [0.85, 0]),
    },
  };

  // ---- Opening: the rings swell out of their lamps and settle on the loop's first drawing.
  const open = ramp(0, 1, ease.outBack);
  fx.shape(lampHalos, {
    name: 'halos', pos: [0, 0, -0.03], facing: 'upright', loop: false, dur: OPEN, size, color: 'primary', color2: 'secondary', color3: 'accent', glow: 0.9,
    p: { ...ringIn, mode: 0, reach: open, t: 0 },
  });
  fx.shape(lampHalos, {
    name: 'ghosts', pos: [0, 0, 0.06], facing: 'upright', loop: false, dur: OPEN, size, color: 'primary', color2: 'secondary', color3: 'accent', glow: 0.7,
    p: { ...ringIn, mode: 1, reach: (u) => open(Math.max(0, u * 1.15 - 0.15)), t: 0 },
  });

  // ---- Holding: the rings swell and wobble, the lamps shiver, and a thin stream of cool air drifts through.
  fx.shape(lampHalos, {
    name: 'halos', pos: [0, 0, -0.03], facing: 'upright', at: OPEN, dur: PERIOD, size, color: 'primary', color2: 'secondary', color3: 'accent', glow: 0.9,
    close: closing, p: { ...ringIn, mode: 0, reach: 1, t: turn },
  });
  fx.shape(lampHalos, {
    name: 'ghosts', pos: [0, 0, 0.06], facing: 'upright', at: OPEN, dur: PERIOD, size, color: 'primary', color2: 'secondary', color3: 'accent', glow: 0.7,
    close: closing, p: { ...ringIn, mode: 1, reach: 1, t: turn },
  });
  const pointIn = { ...row, bloom: flat ? 0 : 1, t: turn };
  fx.shape(lampPoints, {
    name: 'lamps', pos: [0, 0, 0], facing: 'upright', dur: PERIOD, size, color: 'core', color2: 'accent', color3: 'primary', glow: 1,
    close: {
      alpha: flat ? keys([0, 1], [0.86, 1], [0.88, 0]) : keys([0, 1], [0.65, 1], [0.92, 0]),
      p: {
        dot: keys([0, 1], [0.56, 1], [0.86, 0]),
        bloom: keys([0, 1], [0.56, 1], [0.86, 0]),
        flicker: keys([0, 1], [0.35, 0]),
      },
    },
    p: { ...pointIn, flicker: calm ? 0 : 1 },
  });

  // Cool air: pale wisps drifting in from the left, across the row. Lives divide the period, so the stream loops.
  const gust = Math.max(0, fx.p.air);
  const airSpeed: [number, number] = calm ? [halfW * 0.45, halfW * 0.75] : [halfW * 0.85, halfW * 1.35];
  const airSize: [number, number] = flat ? [0.11, 0.19] : [0.16, 0.28];
  const airAspect: [number, number] = flat ? [1.2, 1.6] : [1.4, 2.0];
  fx.sprites({
    name: 'air', at: OPEN, sprite: 'puff', rate: gust * 1.6 * fx.intensity, life: [1, 1.5], dir: 0, spread: 0.14,
    from: { shape: 'line', from: [-halfW * 0.88, -halfH * 0.65], to: [-halfW * 0.88, halfH * 0.65] },
    depthOffset: (p) => (p.r[3] - 0.5) * 0.55,
    speed: airSpeed, drag: 0.5, size: airSize, aspect: airAspect,
    ...(flat
      ? { sizeOver: keys([0, 0.35], [0.35, 1], [0.85, 0.5], [1, 0]) }
      : { sizeOver: keys([0, 0.3], [0.3, 1], [1, 0.5]), alphaOver: keys([0, 0], [0.25, 0.65], [0.8, 0.45], [1, 0]) }),
    color: ['accent', 'secondary', 'core'], glow: 0.65, close: { size: keys([0, 1], [0.3, 0]) },
  });
  // When the game stops it, a cooler breath sweeps through across the row and the rings give way to it.
  const stopSpeed: [number, number] = calm ? [halfW * 0.7, halfW * 1.1] : [halfW * 1.2, halfW * 2.0];
  const stopSize: [number, number] = flat ? [0.12, 0.21] : [0.18, 0.32];
  fx.sprites({
    name: 'air', when: 'stop', at: 0.05, emit: 0.35, sprite: 'puff', count: gust * 2.6 * k, life: [0.65, 1.0],
    dir: 0, spread: 0.2,
    from: { shape: 'line', from: [-halfW * 0.88, -halfH * 0.7], to: [-halfW * 0.88, halfH * 0.7] },
    depthOffset: (p) => (p.r[3] - 0.5) * 0.65,
    speed: stopSpeed, drag: 1.1, size: stopSize, aspect: airAspect,
    sizeOver: keys([0, 0.4], [0.25, 1], [0.8, 0.5], [1, 0]),
    ...(flat ? {} : { alphaOver: keys([0, 0], [0.18, 0.72], [0.75, 0.4], [1, 0]) }),
    color: ['accent', 'core', 'secondary'], glow: 0.7,
  });

  fx.sound('rise', { volume: 0.35 });
  fx.sound('whoosh', { when: 'stop', volume: 0.4 });
}

export default defineEffect({
  id: 'ambient.sick-days',
  title: 'Sick days',
  category: 'ambient',
  kind: 'rings',
  objects: ['lamps'],
  use: 'A character is feverish and the lamps swim: each grows a swelling, wobbling ring. Play it centred on the lamps and stop it on recovery.',
  find: {
    en: ['fever', 'sick', 'illness', 'blurry vision', 'lamp halo', 'double vision', 'feverish haze', 'recovery', 'bedside lamp', 'dizzy lights', 'out of focus'],
    zh: ['发烧', '生病', '病中', '视线模糊', '灯晕', '重影', '康复', '床头灯'],
  },
  events: ['debuff.blind', 'debuff.confuse'],
  timing: 'sustained',
  duration: PERIOD,
  release: RELEASE,
  attack: OPEN,
  // Default: three lamps 1.9 apart, rings of 0.5 at their widest swell and wobble, plus their pad.
  extent: 3.8,
  // Five lamps 2.2 apart with the largest, widest, most swollen and wobbliest rings, in a flat theme's thick lines.
  extentMax: 8.9,
  params: {
    lamps: { default: 3, min: 1, max: 5, about: 'Lamps in the row, each with its own ring. Rounded to a whole number.' },
    spacing: { default: 1.9, min: 1, max: 2.2, about: 'Units between neighbouring lamps; a smaller number crowds their rings together.' },
    stagger: { default: 0.3, min: 0, max: 0.8, about: 'How far the lamps stand above and below the row line; 0 puts them level.' },
    lampSize: { default: 0.16, min: 0.08, max: 0.35, about: 'Radius of each lamp\'s bright point; the rings start at its edge.' },
    haloSize: { default: 0.5, min: 0.3, max: 0.9, about: 'Radius of each ring beyond its lamp, before it swells.' },
    haloWidth: { default: 0.2, min: 0.06, max: 0.4, about: 'Thickness of the rings: thin lines are sharp, thick bands read as a smeared blur.' },
    swell: { default: 0.35, min: 0, max: 0.6, about: 'How far the rings breathe in and out, as a share of their radius; 0 holds them still.' },
    wobble: { default: 0.1, min: 0, max: 0.25, about: 'How far the ring edges wobble out of round, as a share of their radius; 0 leaves true circles.' },
    lobes: { default: 5, min: 2, max: 8, about: 'Lobes in the wobble round each ring. Rounded to a whole number.' },
    blurRate: { default: 2, min: 1, max: 4, about: 'Swells and wobbles every 3 seconds: 1 is a slow breath, 4 a restless swim. Rounded to a whole number.' },
    ghost: { default: 0.3, min: 0.1, max: 0.45, about: 'How far the second, fainter ring stands outside the first, like double vision.' },
    haze: { default: 0.5, min: 0, max: 1, about: 'Strength of the soft pool inside each ring and the bloom round it in soft styles; 0 for none.' },
    air: { default: 3, min: 0, max: 10, about: 'Wisps of cool air drifting through each second, and in the breath at the end; 0 for none.' },
  },
  variants: {
    fever: {
      about: 'A high fever: big, hot, restless rings in red and amber with wide wobbles and a strong double.',
      colors: ['#ff5a2b', '#ffb02e', '#fff0c4'],
      params: { haloSize: 0.85, swell: 0.55, wobble: 0.23, blurRate: 4, ghost: 0.42, haloWidth: 0.3 },
    },
    clearing: {
      about: 'The fever breaking: small, calm, cool blue rings that barely breathe, with plenty of cool air.',
      colors: ['#7fd4ff', '#3f8fe0', '#eaf8ff'],
      params: { haloSize: 0.35, swell: 0.1, wobble: 0.03, blurRate: 1, ghost: 0.12, air: 8, haloWidth: 0.1 },
    },
    ward: {
      about: 'One large lamp by the bed, with a big soft ring and a bold point of light, for a sickroom close-up.',
      params: { lamps: 1, haloSize: 0.9, lampSize: 0.3, haloWidth: 0.3, stagger: 0, haze: 0.9 },
    },
    migraine: {
      about: 'A tight crowd of five lamps with jagged, fast-wobbling rings and no air, for a splitting headache.',
      colors: ['#e8e2ff', '#9b7bff', '#ffd3f2'],
      params: { lamps: 5, spacing: 1.1, haloSize: 0.45, lobes: 8, wobble: 0.25, blurRate: 4, air: 0 },
    },
    sketch: {
      about: 'Just the rings: no double ring and no cool air, a plain, quiet version for a background mood.',
      params: { swell: 0.2, wobble: 0.08, blurRate: 1 },
      parts: { ghosts: { off: true }, air: { off: true } },
    },
    kilnBlur: {
      about: 'A soft, thick wobbling amber blur ring with no centre bulb or cool air, for heat shimmer around a kiln.',
      colors: ['#ffae00', '#e07000', '#ffcf55'],
      scale: 1.3,
      glow: 1.9,
      params: {
        lamps: 1, stagger: 0, lampSize: 0.32, haloSize: 0.55, haloWidth: 0.4,
        swell: 0.2, wobble: 0.11, lobes: 5, blurRate: 3, ghost: 0.12, haze: 1, air: 0,
      },
      parts: { halos: { brightness: 0.65 }, lamps: { off: true }, air: { off: true } },
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
