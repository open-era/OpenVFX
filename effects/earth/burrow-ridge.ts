import { clamp01, defineEffect, keys, TAU } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { burrowMound, burrowTrack } from '../../shapes/earth-burrow-ridge.ts';

type Params =
  | 'reach'
  | 'width'
  | 'length'
  | 'hump'
  | 'ripples'
  | 'rippleDepth'
  | 'bend'
  | 'travel'
  | 'grains'
  | 'grainSize'
  | 'spray';

const DURATION = 1.6;
const INTRO = 0.05;
const BURSTS = 7;

function smooth(t: number): number {
  const c = clamp01(t);
  return c * c * (3 - 2 * c);
}

/** Builds the normal and reduced-motion (`calm`) plays from the same layers. */
function buildRidge(fx: Fx<Params>, calm: boolean): void {
  const { reach, width, length, hump, ripples, rippleDepth, bend, travel, grains, grainSize, spray } = fx.p;
  const n = fx.intensity;
  const k = Math.sqrt(n);
  const flat = fx.look.solid > 0;
  const soft = fx.look.edge > 0.2;

  const rippleN = Math.max(1, Math.round(ripples));
  const span = calm ? Math.min(0.98, travel * 1.25) : travel;
  const depth = calm ? rippleDepth * 0.78 : rippleDepth;
  const wave = fx.rand.range(0, TAU);
  const phase = fx.rand.range(0, TAU);

  // The ridge body slides from the left of the strip to the right, keeping its whole length inside the patch.
  const lead = width * 0.55;
  const halfX = reach + 0.16;
  const halfY = bend + width * 1.8 + 0.22;
  const xStart = -reach + length + 0.06;
  const xEnd = reach - lead - 0.10;
  const travelDist = xEnd - xStart;
  const tA = INTRO + span;
  const rest = Math.max(0.12, DURATION - tA - 0.10);
  const headAt = (t: number): number => xStart + travelDist * smooth((t - INTRO) / span);
  const pathY = (x: number): number => bend * Math.sin(x * 2.35 + wave);
  const freq = (TAU * rippleN) / (2 * reach * 0.93);
  const size: [number, number] = [halfX, halfY];

  const moundFade = (u: number): number => {
    const t = u * DURATION;
    const rise = smooth(t / 0.16);
    const after = Math.max(0, (t - tA) / rest);
    const sink = 1 - smooth((after - 0.08) / 0.62);
    return rise * sink;
  };
  const trailFade = (u: number): number => {
    const t = u * DURATION;
    const after = Math.max(0, (t - tA) / rest);
    return 1 - smooth((after - 0.14) / 0.68);
  };
  // Layer-level alpha is binary: the shaders end by flattening and shrinking the ridge/trail out of sight, so this
  // only drops the empty quads and strip once the settle is over (and avoids any flat-theme fade ghost).
  const alive = (fade: (u: number) => number) => (u: number) => (fade(u) > 0.01 ? 1 : 0);

  // 1. Trailing wake of settled, rippled sand left behind the ridge (`ripples`).
  fx.shape(burrowTrack, {
    name: 'ripples',
    space: 'ground',
    dur: DURATION,
    size,
    color: 'primary',
    color2: 'secondary',
    color3: 'accent',
    alpha: alive(trailFade),
    glow: 0,
    p: {
      head: (u) => headAt(u * DURATION),
      length,
      width,
      freq,
      depth,
      bend,
      fade: trailFade,
      phase,
      wave,
      decay: 1.0,
    },
  });

  // 2. Raised sand ridge pushed up over the hidden burrower (`ridge`).
  fx.shape(burrowMound, {
    name: 'ridge',
    space: 'ground',
    dur: DURATION,
    size,
    color: 'primary',
    color2: 'secondary',
    color3: 'accent',
    alpha: alive(moundFade),
    glow: soft ? 0.12 : 0,
    p: {
      head: (u) => headAt(u * DURATION),
      length,
      width,
      freq,
      depth,
      hump,
      bend,
      fade: moundFade,
      phase,
      wave,
    },
  });

  // 3. Bright leading lip of the ridge (`crest`), riding the front arc as it tunnels.
  fx.ribbon({
    name: 'crest',
    space: 'ground',
    dur: DURATION,
    segments: 18,
    path: (s, u) => {
      const hx = headAt(u * DURATION);
      const a = 2 * s - 1;
      const yy = pathY(hx) + width * 1.02 * a;
      const xx = hx + lead * (0.08 + 0.92 * (1 - a * a)) - 0.06;
      return [xx, yy];
    },
    width: (u) => width * 0.3 * moundFade(u),
    alpha: alive(moundFade),
    taper: (s) => Math.sin(Math.PI * s) ** 0.8,
    color: ['accent', 'core', 'accent'],
    glow: soft ? 0.35 : 0,
  });

  // 4. Loose sand grains kicked off the ridge (`grains`) and 5. a low haze of loose sand (`sandSpray`).
  const grainCount = (grains * n) / BURSTS;
  const gritCount = spray > 0 ? (6 * spray * n) : 0;
  const grainSizeK = grainSize * k;
  const grainLife: [number, number] = [0.28, 0.48];
  const gritLife: [number, number] = [0.3, 0.5];
  for (let i = 0; i < BURSTS; i += 1) {
    const f = (i + 0.5) / BURSTS;
    const t = INTRO + span * f;
    const hx = headAt(t);
    const gy = pathY(hx);
    const bx = hx - lead * 0.15 + fx.rand.range(-0.1, 0.1);
    const by = gy + fx.rand.range(-width * 0.25, width * 0.25);

    fx.sprites({
      name: 'grains',
      space: 'ground',
      sprite: 'shard',
      at: t,
      emit: 0.06,
      count: grainCount,
      life: grainLife,
      from: { shape: 'disc', r: width * 0.5, at: [bx, by] },
      speed: [0.9 * k * (calm ? 0.75 : 1), 2.9 * k * (calm ? 0.75 : 1)],
      gravity: 6,
      drag: 2.4,
      size: [grainSizeK * 0.6, grainSizeK],
      aspect: [1, 1.55],
      rot: [0, Math.PI],
      sizeOver: keys([0, 0.45], [0.12, 1], [0.65, 0.85], [1, 0]),
      color: ['core', 'accent', 'primary'],
      glow: soft ? 0.12 : 0,
    });

    if (gritCount > 0) {
      const gsize = (0.022 + 0.03 * Math.min(spray, 1.4)) * k;
      fx.sprites({
        name: 'grit',
        space: 'ground',
        sprite: 'mote',
        at: t + 0.01,
        emit: 0.07,
        count: gritCount,
        life: gritLife,
        from: { shape: 'disc', r: width * 0.6, at: [bx, by] },
        speed: [0.25 * k, 1.1 * k],
        gravity: 1.8,
        drag: 3,
        size: [gsize * 0.55, gsize],
        sizeOver: keys([0, 0.5], [0.15, 1], [0.7, 0.85], [1, 0]),
        color: ['accent', 'primary', 'secondary'],
        glow: soft ? 0.15 : 0,
      });
    }
  }

  fx.sound('whoosh', { pitch: 0.64, volume: 0.34 });
  fx.sound('hiss', { at: 0.28, pitch: 0.7, volume: 0.14 });
}

export default defineEffect({
  id: 'earth.burrow-ridge',
  title: 'Sand ripples over a burrower',
  category: 'earth',
  use: 'Place on loose sand where a hidden lizard or other burrower tunnels under the surface, so a raised ridge and its ripples travel along beneath the sand.',
  find: {
    en: ['sand ripples over burrowing lizard', 'burrowing lizard sand ripples', 'moving ridge under sand', 'hidden burrower pushing up sand', 'ridge of sand following a burrower', 'sand hill moving underground'],
    zh: ['沙下蜥蜴移动', '沙地鼓起的长脊', '沙波下的穴居生物', '沙子里的脊背'],
  },
  events: ['dash'],
  timing: 'once',
  duration: DURATION,
  extent: 2.35,
  extentMax: 3.0,
  kind: 'deform',
  objects: [],
  params: {
    reach: { default: 1.85, min: 1.7, max: 2.5, about: 'Half the length of the strip of sand the ridge tunnels across.' },
    width: { default: 0.38, min: 0.27, max: 0.55, about: 'Half width of the raised ridge.' },
    length: { default: 1.45, min: 1.0, max: 1.9, about: 'Length of the raised ridge behind the burrowing front.' },
    hump: { default: 1, min: 0.55, max: 1.45, about: 'How high and full the sand hump rises.' },
    ripples: { default: 7, min: 4, max: 10, about: 'Number of sand ripples across the track; rounded to a whole number.' },
    rippleDepth: { default: 0.7, min: 0.25, max: 0.9, about: 'Contrast of the ripple crests and troughs over the ridge and its wake.' },
    bend: { default: 0.2, min: 0, max: 0.34, about: 'Sideways weave of the burrow path in units; 0 for a straight ridge.' },
    travel: { default: 0.85, min: 0.5, max: 0.98, about: 'Seconds for the ridge to tunnel across the strip.' },
    grains: { default: 40, min: 12, max: 72, about: 'Number of sand grains kicked up along the ridge.' },
    grainSize: { default: 0.07, min: 0.04, max: 0.1, about: 'Half width of the largest kicked sand grains.' },
    spray: { default: 0.9, min: 0, max: 1.8, about: 'Amount and size of the fine sand spray lifting along the ridge; 0 for none.' },
  },
  variants: {
    desert: {
      about: 'Warm ochre sand piles into a heavy, slow ridge with deep ripples and coarse flying grit.',
      colors: ['#e0a154', '#6e3f25', '#ffe2a0', '#fff4d4'],
      params: { reach: 1.9, hump: 1.25, width: 0.48, length: 1.65, ripples: 7, rippleDepth: 0.8, grains: 60, grainSize: 0.08, bend: 0.24, travel: 0.92, spray: 1.3 },
    },
    quick: {
      about: 'A small, fast burrower leaves a narrow ridge with tight quick ripples and only a few grains.',
      params: { reach: 1.75, width: 0.3, length: 1.05, hump: 0.8, ripples: 10, rippleDepth: 0.55, travel: 0.5, bend: 0.28, grains: 18, grainSize: 0.045, spray: 0.35 },
    },
    giant: {
      about: 'A huge, slow burrower heaves up a broad ridge with deep ripples and a shower of coarse sand.',
      params: { reach: 2.3, width: 0.54, length: 1.85, hump: 1.42, ripples: 5, rippleDepth: 0.88, travel: 0.98, bend: 0.28, grains: 68, grainSize: 0.095, spray: 1.6 },
    },
    moonlit: {
      about: 'Cool pale sand lifts into a calm low ridge under blue moonlight with a faint dusty haze.',
      colors: ['#a9b8d8', '#3d4c73', '#eef6ff', '#ffffff'],
      params: { hump: 0.82, width: 0.36, rippleDepth: 0.7, grains: 24, grainSize: 0.052, bend: 0.14, spray: 1.2, travel: 0.75, length: 1.3 },
    },
    smooth: {
      about: 'A low, almost smooth ridge with only the faintest ripple and no loose haze.',
      params: { hump: 0.7, ripples: 7, rippleDepth: 0.27, spray: 0, grains: 16, bend: 0.06 },
    },
  },
  build(fx) {
    buildRidge(fx, false);
  },
  reduced(fx) {
    buildRidge(fx, true);
  },
});
