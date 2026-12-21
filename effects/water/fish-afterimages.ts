import { clamp01, defineEffect, ease, keys, TAU } from '../../core/index.ts';
import { echoFish } from '../../shapes/fish-echo.ts';

type Controls = 'copies' | 'spacing' | 'fade' | 'reach' | 'wave' | 'size' | 'beat' | 'wake' | 'bubbles';
type FishFx = Parameters<NonNullable<Parameters<typeof defineEffect>[0]['build']>>[0];

/** Share of the pass over which the fish appears at the left and leaves at the right. */
const EDGE = 0.06;
/** Zero at both ends of the pass, so the fish emerges and vanishes cleanly and the loop has no seam. */
const emerge = (t: number) => ease.smooth(clamp01(t / EDGE)) * ease.smooth(clamp01((1 - t) / EDGE));
/** Height of the fish quad over its half-length. */
const RATIO = 0.66;

function swim(fx: FishFx, calm: boolean): void {
  const { copies, spacing, fade, reach, wave, size, beat, wake, bubbles } = fx.p as Record<Controls, number>;
  const k = Math.sqrt(fx.intensity);
  const phase = fx.rand.range(0, TAU);
  const wobble = fx.rand.range(0, TAU);
  const drift = fx.rand.range(-0.14, 0.14);
  const grow = fx.rand.range(0.94, 1.06);
  const n = Math.min(4, Math.max(1, Math.round(copies * (0.7 + 0.3 * k))));
  const half = size * grow;
  const body = half * RATIO;
  const echoStrength = (i: number) => Math.pow(fade, i);
  const echoScale = (i: number) => 0.93 - 0.27 * (i - 1) / Math.max(1, n - 1);

  // The swim: a steady crossing along +x with a gentle S-curve in y.
  const pathPoint = (t: number): [number, number] => [reach * (2 * t - 1), wave * Math.sin(TAU * t + phase) + drift];
  const heading = (t: number) => Math.atan2(wave * TAU * Math.cos(TAU * t + phase), 2 * reach);
  const tailBeat = (t: number) => Math.sin(TAU * beat * t + wobble) * 0.9;

  if (calm) {
    // Reduced motion: the fish holds still with its afterimages fanned out behind it, only its tail stirring.
    const fishX = reach * 0.42;
    const fishY = drift + wave * 0.35;
    const span = reach * 1.35;
    const calmBeat = (shift: number) => (u: number) => Math.sin(TAU * u + wobble + shift) * 0.3;

    fx.ribbon({
      name: 'wake', segments: 20,
      path: (s) => [fishX - span * 1.05 * (1 - s), fishY + wave * 0.3 * Math.sin((1 - s) * 3 + wobble) * (1 - s)],
      width: wake, taper: (s) => Math.pow(s, 1.25),
      color: ['secondary', 'accent', 'primary'], alpha: 0.62, glow: 0.32,
    });
    for (let i = n; i >= 1; i--) {
      const x = fishX - (span * i) / n;
      const y = fishY + wave * 0.45 * Math.sin(i * 1.1 + wobble) * (i / n);
      const es = half * echoScale(i);
      fx.shape(echoFish, {
        name: 'echoes',
        pos: [x, y],
        rot: 0.14 * Math.sin(i * 0.8 + wobble),
        size: [es, es * RATIO],
        color: 'accent', color2: 'secondary', color3: 'primary', glow: 0.14,
        alpha: 0.85 * echoStrength(i),
        p: { sway: calmBeat(i * 0.9), ghost: 1 },
      });
    }
    fx.shape(echoFish, {
      name: 'fish',
      pos: [fishX, fishY],
      rot: 0.1 * Math.sin(wobble),
      size: [half, body],
      color: 'primary', color2: 'secondary', color3: 'accent', glow: 0.16,
      p: { sway: calmBeat(0), ghost: 0 },
    });
    fx.sprites({
      name: 'bubbles', sprite: 'ring', count: Math.max(1, Math.round(bubbles * fx.intensity * 0.7)),
      at: 0.4, emit: 1.4, life: [0.45, 0.85],
      from: { shape: 'box', w: span * 0.85, h: wave * 1.1, at: [fishX - span * 0.45, fishY] },
      dir: Math.PI / 2, spread: 2.4, speed: [0.04, 0.26], gravity: -0.45, drag: 1.6,
      size: [0.075, 0.15], sizeOver: keys([0, 0], [0.18, 1], [0.72, 1], [1, 0]),
      color: ['primary', 'accent', 'core'], glow: 0.5,
    });
    fx.sound('whoosh', { at: 0.14, volume: 0.32, pitch: 0.9 });
    fx.sound('bubble', { at: 0.5, volume: 0.2, pitch: 1.05 });
    return;
  }

  // Translucent afterimage copies, farthest behind first so the nearer ones lie over them.
  // They spawn behind the fish as it moves and vanish with it at both ends of the pass.
  for (let i = n; i >= 1; i--) {
    const lag = spacing * i;
    const es = half * echoScale(i);
    const strength = echoStrength(i);
    fx.shape(echoFish, {
      name: 'echoes',
      pos: (u) => pathPoint(clamp01(u - lag)),
      rot: (u) => heading(clamp01(u - lag)),
      size: [es, es * RATIO],
      color: 'accent', color2: 'secondary', color3: 'primary', glow: 0.06,
      alpha: (u) => strength * emerge(clamp01(u - lag)) * emerge(u),
      p: { sway: (u) => tailBeat(clamp01(u - lag)), ghost: 1 },
    });
  }

  // Wake ribbon threading through the afterimages: wide at the fish, pinching away behind it.
  const wakeSpan = Math.min(0.42, spacing * Math.max(1, n));
  fx.ribbon({
    name: 'wake', segments: 20,
    tail: (u) => Math.max(0, 1 - u / wakeSpan),
    path: (s, u) => pathPoint(u - wakeSpan * (1 - s)),
    width: (u) => wake * emerge(u), taper: (s) => Math.pow(s, 1.25),
    color: ['secondary', 'accent', 'primary'],
    alpha: (u) => 0.45 * emerge(u), glow: 0.45,
  });

  // The solid lead fish.
  fx.shape(echoFish, {
    name: 'fish',
    pos: (u) => pathPoint(u),
    rot: (u) => heading(u),
    size: [half, body],
    color: 'primary', color2: 'secondary', color3: 'accent', glow: 0.08,
    alpha: (u) => emerge(u),
    p: { sway: (u) => tailBeat(u), ghost: 0 },
  });

  // Bubbles shed along the swim.
  fx.sprites({
    name: 'bubbles', sprite: 'ring', count: Math.max(1, Math.round(bubbles * fx.intensity)),
    at: 0.45, emit: 1.3, life: [0.45, 0.9],
    from: { shape: 'box', w: reach * 1.35, h: wave * 2.2, at: [0, drift] },
    dir: Math.PI / 2, spread: 2.8, speed: [0.08, 0.45], gravity: -1.25, drag: 1.6,
    size: [0.08, 0.16], sizeOver: keys([0, 0], [0.18, 1], [0.72, 1], [1, 0]),
    color: ['primary', 'accent', 'core'], glow: 0.5,
  });

  fx.sound('whoosh', { at: 0.14, volume: 0.34, pitch: 0.82 });
  fx.sound('bubble', { at: 0.55, volume: 0.2, pitch: 1.05 });
}

export default defineEffect({
  id: 'water.fish-afterimages',
  title: 'Fish afterimage trail',
  category: 'water',
  use: 'Play in open water as a fish swims past, dragging a train of fading translucent copies of itself.',
  find: {
    en: ['fish dragging translucent afterimages', 'fish afterimage trail', 'swimming fish ghost copies', 'fading fish echoes', 'ghost fish trail'],
    zh: ['鱼拖动半透明残影', '游鱼残影拖尾', '鱼群虚影', '鱼的幻影拖影', '半透明鱼影'],
  },
  events: ['buff.speed'],
  timing: 'loop', duration: 3, release: 0.5,
  extent: 3.5, extentMax: 4.1,
  kind: 'echo', objects: ['fish'], elemental: true,
  params: {
    copies: { default: 4, min: 1, max: 4, about: 'Number of translucent afterimages dragged behind the fish.' },
    spacing: { default: 0.17, min: 0.08, max: 0.18, about: 'Gap in swim phase between successive afterimages, as a share of one pass.' },
    fade: { default: 0.78, min: 0.56, max: 0.94, about: 'How strong each afterimage is compared with the one in front of it.' },
    reach: { default: 2.4, min: 1.6, max: 2.9, about: 'Half the horizontal distance the fish swims across.' },
    wave: { default: 0.5, min: 0.15, max: 0.85, about: 'Height of the swim undulation above and below the path.' },
    size: { default: 0.9, min: 0.6, max: 1.02, about: 'Half length of the fish.' },
    beat: { default: 3, min: 1.5, max: 6, about: 'Tail beats made during one pass.' },
    wake: { default: 0.36, min: 0.12, max: 0.5, about: 'Width of the light wake ribbon streaming behind the fish.' },
    bubbles: { default: 12, min: 1, max: 18, about: 'Bubbles shed along the swim.' },
  },
  variants: {
    goldfish: { about: 'A broad slow golden fish with a few warm, lingering afterimages.', colors: ['#ffb347', '#d94f2b', '#fff1b8'], speed: 0.8, params: { copies: 3, spacing: 0.15, fade: 0.88, size: 0.96, wave: 0.36, beat: 2.2, wake: 0.44 } },
    dart: { about: 'A small quick fish cutting a sharp zigzag with a long bright wake of echoes.', colors: ['#22d8ff', '#1437a8', '#f2fbff'], speed: 1.35, params: { copies: 4, spacing: 0.165, fade: 0.88, size: 0.78, wave: 0.78, beat: 5.5, reach: 2.75, wake: 0.42 } },
    fadedInk: { about: 'A pale inked fish whose far afterimages have almost dissolved into the water.', colors: ['#7d8aa8', '#2f2a52', '#e6ecff'], speed: 0.9, params: { copies: 4, spacing: 0.11, fade: 0.64, size: 0.94, wake: 0.24 } },
    bare: { about: 'Just the fish and its fading afterimages, with no ribbon and no bubbles.', parts: { wake: { off: true }, bubbles: { off: true } }, params: { copies: 4, spacing: 0.18, fade: 0.84, wave: 0.3 } },
  },
  build(fx) { swim(fx, false); },
  reduced(fx) { swim(fx, true); },
});
