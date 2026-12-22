import { defineEffect, ease, fade, keys, ramp, TAU } from '../../core/index.ts';
import type { Fx, Particle } from '../../core/index.ts';

type Params =
  | 'density' | 'drift' | 'height' | 'span' | 'petalSize' | 'flutter' | 'sway' | 'settle' | 'blossom' | 'tumble';

// Three seconds: a whole number of drawings in the stepped themes (45 at 15 a second, 36 at 12), so the loop never stutters.
const PERIOD = 3;
// Seconds the branch and grass take to draw in.
const OPEN = 0.8;
// Seconds the ending takes after stop(): the branch and grass draw back, the last petals shrink away.
const RELEASE = 0.9;
// Drag on the falling petals: they sink at a steady, slow speed, as a light petal does.
const DRAG = 1.2;

/** Both versions share one builder; `calm` is the reduced-motion one: the petals fall straight, without turning. */
function make(fx: Fx<Params>, calm: boolean): void {
  const k = fx.intensity;
  const soft = fx.look.edge > 0.2;
  const flat = fx.look.solid > 0;
  const pix = fx.look.theme.pixel > 0;
  const chunk = fx.look.chunk;
  const W = fx.p.span;
  const H = fx.p.height;
  const top = H / 2;
  const floor = -H / 2;
  const breeze = calm ? 0 : fx.p.drift;
  // Gravity that lets a petal sink the whole height in one period at its steady speed; the breeze is a sideways pull
  // that settles to `drift` units a second. Both go through the game's gravity and wind, as the core applies them.
  const fall = ((H - 0.1) * DRAG) / (PERIOD - (1 - Math.exp(-DRAG * PERIOD)) / DRAG);
  const gravity = [breeze * DRAG, -fall] as const;
  const landing = breeze * (PERIOD - 1 / DRAG) * 0.9;
  const flutter = calm ? 0 : fx.p.flutter;
  const sway = calm ? 0 : fx.p.sway;

  // The branch weaves forward and back in depth as it rises on the left and dips on the right; blossoms cluster along it.
  const branchAt = (s: number): readonly [number, number, number] => [
    (s - 0.5) * 2 * W * 1.1,
    top + 0.3 - 0.6 * s + 0.07 * Math.sin(s * TAU * 2),
    0.85 * Math.sin(s * TAU - 0.6),
  ];
  const grassAt = (s: number): readonly [number, number, number] => [
    (s - 0.5) * 2 * W * 1.15,
    floor + 0.04 * Math.sin(s * 60),
    0.58 * Math.sin(s * TAU + 0.4),
  ];
  const blossomSide = (sign: number) => (s: number): readonly [number, number, number] => {
    const [x, y, z] = branchAt(s);
    return [x, y, z + sign * 0.38 * Math.sin(s * Math.PI)];
  };
  const line = Math.max(1, chunk * 0.8);
  const drawn = keys([0, 0], [1, 1]);
  const gone = (e: number): number => Math.max(0, Math.min(1, 1 - (e - 0.5) / 0.35));
  const draw = (e: number): number => 1 - ease.in(Math.min(1, e / 0.7));
  const ribbon = {
    segments: 28,
  };

  // ---- the row: a branch heavy with blossom, and grass below, drawing in from the left
  fx.ribbon({
    name: 'branch', loop: false, dur: OPEN, ...ribbon, path: branchAt, head: ease.out, tail: 0, width: 0.13 * line, color: 'secondary', alpha: 1,
  });
  fx.ribbon({
    name: 'blossoms', loop: false, dur: OPEN, ...ribbon, segments: 48, path: branchAt, head: ease.out, tail: 0, width: 0.42 * fx.p.blossom * line, taper: (s) => 0.25 + 0.75 * Math.abs(Math.sin(s * 11)),
    color: ['primary', 'secondary', 'accent'], alpha: 1,
  });
  for (const sign of [-1, 1]) {
    fx.ribbon({
      name: 'blossoms', loop: false, dur: OPEN, ...ribbon, segments: 48, path: blossomSide(sign), head: ease.out, tail: 0, width: 0.34 * fx.p.blossom * line, taper: (s) => 0.25 + 0.75 * Math.abs(Math.sin(s * 11)),
      color: ['primary', 'secondary', 'accent'], alpha: 1,
    });
  }
  fx.ribbon({
    name: 'grass', loop: false, dur: OPEN, ...ribbon, segments: 40, path: grassAt, head: ease.out, tail: 0, width: 0.16 * line, color: 'accent', alpha: 1,
  });
  fx.ribbon({
    name: 'branch', at: OPEN, ...ribbon, path: branchAt, head: drawn, tail: 0, width: 0.13 * line, color: 'secondary', alpha: 1, close: { size: draw, alpha: gone },
  });
  fx.ribbon({
    name: 'blossoms', at: OPEN, ...ribbon, segments: 48, path: branchAt, head: 1, tail: 0, width: 0.42 * fx.p.blossom * line,
    taper: (s) => 0.25 + 0.75 * Math.abs(Math.sin(s * 11)), color: ['primary', 'secondary', 'accent'], alpha: 1, close: { size: draw, alpha: gone },
  });
  for (const sign of [-1, 1]) {
    fx.ribbon({
      name: 'blossoms', at: OPEN, ...ribbon, segments: 48, path: blossomSide(sign), head: 1, tail: 0, width: 0.34 * fx.p.blossom * line,
      taper: (s) => 0.25 + 0.75 * Math.abs(Math.sin(s * 11)), color: ['primary', 'secondary', 'accent'], alpha: 1, close: { size: draw, alpha: gone },
    });
  }
  fx.ribbon({
    name: 'grass', at: OPEN, ...ribbon, segments: 40, path: grassAt, head: 1, tail: 0, width: 0.16 * line, color: 'accent', alpha: 1, close: { size: draw, alpha: gone },
  });

  // ---- falling petals. Each turns edge-on and back as it sinks: its width narrows and its length is kept, and it catches
  // the light (a little brighter on soft themes) as it comes edge-on.
  const turn = (p: Particle): void => {
    const phase = TAU * (p.age * (0.45 + p.r[1] * 0.5) * fx.p.tumble + p.r[2]);
    const face = Math.max(1 - flutter, Math.abs(Math.cos(phase)), 0.14);
    p.size *= face;
    p.aspect /= face;
    p.rot += sway * 0.7 * Math.sin(phase * 0.5 + p.r[3] * TAU);
    p.glow = Math.min(1, p.glow * (0.75 + 0.7 * (1 - face)));
  };
  const petalSize = pix ? keys([0, 0.4], [0.1, 1], [0.85, 1], [1, 0]) : keys([0, 0.3], [0.1, 1], [0.85, 1], [1, 0.25]);
  const lean = -landing * 0.5;
  const startLine = { shape: 'line', from: [-W + lean, top + 0.27 - 0.1], to: [W + lean, top - 0.27 - 0.1] } as const;
  fx.sprites({
    name: 'petals', sprite: 'petal', rate: fx.p.density * k, life: PERIOD, from: startLine, dir: -Math.PI / 2, spread: 0.6, speed: [0.05, 0.3],
    depthOffset: (p) => (p.r[2] * 2 - 1) * 0.92 + 0.32 * sway * Math.sin(p.age * 1.3 + p.r[3] * TAU),
    gravity, drag: DRAG, size: [0.13 * fx.p.petalSize, 0.2 * fx.p.petalSize], aspect: [1.2, 1.6], rot: [-0.8, 0.8], sizeOver: petalSize,
    alphaOver: pix ? undefined : fade(0.08, 0.2), wobble: { amp: 0.12 * sway, freq: 0.9 }, color: ['primary', 'secondary', 'accent', 'core'], glow: 0.9, each: turn,
    close: { size: keys([0, 1], [0.4, 0]) },
  });
  // Petals that have settled into the grass: they appear where the others land, lie a while, then shrink away.
  fx.sprites({
    name: 'settled', sprite: 'petal', rate: fx.p.density * 0.7 * fx.p.settle * k, life: [1.5, PERIOD],
    from: { shape: 'line', from: [-W + landing + lean, floor + 0.06], to: [W + landing + lean, floor + 0.06] }, speed: 0,
    depthOffset: (p) => (p.r[2] * 2 - 1) * 0.78,
    size: [0.1 * fx.p.petalSize, 0.15 * fx.p.petalSize], aspect: [1.2, 1.5], rot: [-3, 3],
    sizeOver: keys([0, 0.8], [0.04, 1], [0.7, 1], [1, 0]), color: ['primary', 'secondary', 'accent'], glow: 0.3, close: { size: keys([0, 1], [0.3, 0]) },
  });
  if (soft) {
    fx.light({ name: 'light', at: OPEN, pos: [0, top * 0.5], color: 'primary', intensity: (u) => 0.35 + 0.08 * Math.sin(u * TAU), radius: W + 1, close: { alpha: ramp(1, 0, ease.in) } });
  }

  fx.sound('sweep', { loop: true, volume: 0.12 });
  fx.sound('sparkle', { volume: 0.25 });
}

export default defineEffect({
  id: 'ambient.orchards',
  title: 'Petal fall',
  category: 'ambient',
  kind: 'motes',
  objects: ['branch', 'blossoms', 'grass'],
  use: 'A breeze lifts blossom petals off a flowering branch and they turn edge-on as they sink into the grass. Play it along an orchard row, a garden path or a shrine, and stop it when the season ends.',
  find: {
    en: ['petals falling', 'cherry blossom', 'blossom', 'orchard', 'spring breeze', 'falling petals', 'sakura', 'flower petals'],
    zh: ['落花', '樱花', '花瓣', '果园', '春风', '飘落的花瓣'],
  },
  events: ['ambient.fireflies'],
  timing: 'sustained',
  duration: PERIOD,
  release: RELEASE,
  attack: OPEN,
  extent: 3.8,
  extentMax: 5.8,
  params: {
    density: { default: 10, min: 2, max: 30, about: 'Petals leaving the branch per second.' },
    drift: { default: 0.7, min: -2, max: 2, about: 'Sideways speed of the breeze in units a second; negative blows the other way, 0 lets them fall straight.' },
    height: { default: 3.6, min: 2, max: 5, about: 'How far the petals fall from the branch to the grass, in units.' },
    span: { default: 2.8, min: 1.5, max: 3.2, about: 'Half the width of the flowering row, in units.' },
    petalSize: { default: 1, min: 0.6, max: 2, about: 'Size of each petal.' },
    flutter: { default: 0.85, min: 0, max: 1, about: 'How far each petal turns edge-on as it falls; 0 keeps them flat on to you.' },
    sway: { default: 0.6, min: 0, max: 1, about: 'How much the petals rock and wander sideways; 0 drops them straight.' },
    settle: { default: 0.8, min: 0, max: 1.5, about: 'Petals lying in the grass, as a share of those falling; 0 for none.' },
    blossom: { default: 1, min: 0.5, max: 1.8, about: 'How full the blossom on the branch is: 0.5 sparse, 1.8 heavy with flower.' },
    tumble: { default: 1, min: 0.5, max: 2.5, about: 'How fast the petals turn as they fall.' },
  },
  variants: {
    apple: {
      about: 'White apple blossom: pale petals with a blush, falling slowly from a heavy branch.',
      colors: ['#fff4f6', '#ffb7c9', '#ffffff', '#ffdbe4'], params: { blossom: 1.6, density: 7, tumble: 0.7 },
    },
    autumn: {
      about: 'Leaf fall: orange and gold leaves tumbling hard in a steady wind.',
      colors: ['#e8802a', '#9a3d0a', '#ffd25a', '#c9541a'], params: { drift: 1.6, flutter: 1, tumble: 1.8, density: 16, petalSize: 1.5, blossom: 0.6 },
    },
    gale: {
      about: 'A gale: a thick storm of petals blown hard sideways, with nothing settling.',
      params: { drift: 2, density: 28, sway: 1, tumble: 2.2, settle: 0 },
    },
    still: {
      about: 'A still afternoon: a few petals sinking straight down onto a bed already thick with them.',
      params: { drift: 0, density: 3, sway: 0.2, tumble: 0.6, settle: 1.5 },
    },
    shrine: {
      about: 'A low shrine row: a short, narrow stretch of blossom with big petals.',
      params: { span: 1.6, height: 2.2, petalSize: 1.6, density: 6 },
    },
    goldenDusk: {
      about: 'Golden sunlight fading off drifting petals, warm gold at the top softening into muted dusk tones as they fall.',
      colors: ['#ffd700', '#f5a830', '#c86e58', '#6c4755'],
      glow: 1.6,
      intensity: 1.25,
      speed: 0.85,
      params: { density: 20, drift: 0.4, height: 3.4, span: 2.6, petalSize: 1.9, flutter: 0.35, sway: 0.7, tumble: 0.75, settle: 0 },
      parts: {
        branch: { off: true },
        blossoms: { off: true },
        grass: { off: true },
        settled: { off: true },
        petals: { brightness: 1.2, saturation: 1.15 },
        light: { colors: ['#ffd700'], brightness: 2.2, size: 1.4 },
      },
    },
    snowSlide: {
      about: 'Heavy snow clumps and flakes sliding off a dark winter branch onto a snowy floor.',
      colors: ['#ffffff', '#e4f2fc', '#c2ddf2', '#f4faff'],
      speed: 1.35,
      glow: 1.1,
      params: { blossom: 1.7, density: 26, drift: 0.35, flutter: 0, sway: 0.15, tumble: 0.5, petalSize: 1.5, settle: 1.2 },
      parts: {
        branch: { colors: ['#6e5240'], size: 1.2 },
        petals: { brightness: 1.3 },
        grass: { colors: ['#d8ecf8'] },
      },
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
