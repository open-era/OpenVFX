import { clamp01, defineEffect, ease, keys, ramp, TAU } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { flipBody, flipStamp } from '../../shapes/backflip-body.ts';

type Param =
  | 'copies'
  | 'run'
  | 'arcHeight'
  | 'copySize'
  | 'flipTime'
  | 'linger'
  | 'tuck'
  | 'dust'
  | 'arcWidth'
  | 'glints';

const DURATION = 1.5;
const END_AT = 0.64;
const GONE_AT = 0.8;

/** Shared builder for the normal flip and the calm reduced-motion version. */
function buildFlip(fx: Fx<Param>, calm: boolean): void {
  const { copies, run, arcHeight, copySize, flipTime, linger, tuck, dust, arcWidth, glints } = fx.p as Record<Param, number>;
  const k = Math.sqrt(fx.intensity);
  const soft = fx.look.edge > 0.2;
  const flat = fx.look.solid > 0;
  const px = fx.look.theme.pixel;
  const n = Math.max(1, Math.round(copies));
  const seed = fx.rand.range(-0.06, 0.06);
  const size = copySize * (0.86 + 0.14 * k);
  const height = arcHeight * (1 + seed * 0.5);
  const depth = run * 0.34;
  const y0 = size * 0.7;

  // Backflip trajectory in space: forward along +x, a parabolic rise and fall, and a bulge toward the viewer
  // mid-arc so the poses spread through depth. Both contact points sit at depth 0 on the floor.
  const at = (t: number): [number, number, number] => {
    const s = clamp01(t);
    return [run * s, y0 + height * 4 * s * (1 - s), depth * Math.sin(Math.PI * s)];
  };
  const tuckAt = (t: number): number => tuck * Math.pow(Math.max(0, Math.sin(Math.PI * clamp01(t))), 0.72);
  const yawOf = (t: number): [number, number, number] => {
    const yaw = 0.42 * (t - 0.5);
    return [Math.sin(yaw), 0, Math.cos(yaw)];
  };

  const fin = (u: number, a: number, b: number): number => ease.in(clamp01((u - a) / (b - a)));
  const echoFade = keys([0, 0], [0.1, 1], [0.55, 0.88], [1, 0]);

  // 1. Ground contact scuff stamps under the takeoff and landing spots, lying flat on the floor.
  const stampP = (strength: number) => ({
    radius: ramp(0.18, 0.82 * strength, ease.outCubic),
    width: (u: number) => {
      const w = 0.11 * (flat ? Math.min(1.5, fx.look.chunk) : 1) * (1 - ease.in(clamp01(u / 0.86)));
      return flat && w < 0.022 ? 0 : Math.max(0, w);
    },
    shrink: (u: number) => 1 - ease.in(clamp01((u - 0.32) / 0.56)),
    px,
  });
  fx.shape(flipStamp, {
    name: 'ground',
    space: 'ground',
    at: 0,
    dur: 0.5,
    pos: [0, 0, 0],
    size: copySize * 0.86,
    color: 'primary',
    color2: 'secondary',
    color3: 'accent',
    glow: soft ? 0.45 : 0.08,
    p: stampP(1),
  });
  fx.shape(flipStamp, {
    name: 'ground',
    space: 'ground',
    at: calm ? 0.12 : Math.max(0, flipTime - 0.02),
    dur: 0.54,
    pos: [run, 0, 0],
    size: copySize * 1.15,
    color: 'primary',
    color2: 'secondary',
    color3: 'accent',
    glow: soft ? 0.45 : 0.08,
    p: stampP(1.02),
  });

  // 2. A glowing streak tracing the arc behind the flipper; it sweeps in, then its tail closes up to the head.
  const arcW = arcWidth * (0.9 + 0.1 * k);
  const arcDur = calm ? DURATION * 0.9 : Math.min(DURATION - 0.05, flipTime * 1.42);
  fx.ribbon({
    name: 'arc',
    dur: arcDur,
    path: (s) => {
      const [x, y, z] = at(s);
      return [x, y - size * 0.16, z];
    },
    head: calm ? 1 : (u) => clamp01((u * arcDur) / flipTime),
    tail: calm ? 0 : (u) => clamp01((u * arcDur) / flipTime - 0.42),
    width: calm ? (u) => arcW * Math.max(0, 1 - ease.in(clamp01((u - 0.7) / 0.28))) : arcW,
    taper: (s) => Math.pow(Math.sin(Math.PI * clamp01(s)), 0.55),
    color: ['secondary', 'primary', 'accent'],
    glow: soft ? 0.7 : 0.12,
    segments: 30,
  });

  // 3. Fading afterimage poses left at the spots the flipper has passed through, each at its own depth.
  for (let i = 0; i < n; i += 1) {
    const t = n > 1 ? i / n : 0.25;
    const spot = at(t);
    const pose = tuckAt(t);
    const facing = yawOf(t);
    if (calm) {
      const born = 0.02 + 0.12 * (i / Math.max(1, n));
      fx.shape(flipBody, {
        name: 'echoes',
        at: born,
        dur: Math.max(0.25, DURATION - born),
        pos: spot,
        facing,
        rot: TAU * t,
        size,
        color: 'secondary',
        color2: 'accent',
        color3: 'primary',
        glow: soft ? 0.5 : 0.08,
        alpha: flat ? 1 : keys([0, 0], [0.08, 1], [0.72, 0.85], [1, 0]),
        p: {
          tuck: pose,
          shrink: (u) => (flat ? 1 - ease.in(clamp01((u - 0.72) / 0.26)) : 1),
          px,
        },
      });
    } else {
      const born = t * flipTime;
      const dur = Math.min(linger, Math.max(0.12, DURATION - born - 0.02));
      fx.shape(flipBody, {
        name: 'echoes',
        at: born,
        dur,
        pos: spot,
        facing,
        rot: TAU * t,
        size,
        color: 'secondary',
        color2: 'accent',
        color3: 'primary',
        glow: soft ? 0.5 : 0.08,
        alpha: flat ? 1 : echoFade,
        p: {
          tuck: pose,
          shrink: (u) => (flat ? 1 - ease.in(clamp01((u - 0.42) / 0.54)) : 1),
          px,
        },
      });
    }
  }

  // 4. The flipper itself, turning through the full 360 degree rotation along the arc and settling after landing.
  const bodyProgress = (u: number): number => (calm ? 1 : clamp01((u * DURATION) / flipTime));
  fx.shape(flipBody, {
    name: 'body',
    dur: DURATION,
    pos: (u) => at(bodyProgress(u)),
    facing: 'upright',
    rot: (u) => TAU * bodyProgress(u),
    size,
    color: 'primary',
    color2: 'accent',
    color3: 'core',
    glow: soft ? 0.72 : 0.1,
    alpha: (u) => (flat ? 1 : 1 - fin(u, END_AT, GONE_AT)),
    p: {
      tuck: (u) => tuckAt(bodyProgress(u)),
      shrink: (u) => (flat ? 1 - fin(u, END_AT, GONE_AT) : 1),
      px,
    },
  });

  // 5. Dust puffs: a backward kick at takeoff and a fan of dust bursting up from the landing spot.
  const kickCount = Math.round(dust * 0.58 * fx.intensity);
  if (kickCount >= 1) {
    fx.sprites({
      name: 'dust',
      sprite: 'puff',
      at: 0.02,
      count: kickCount,
      emit: 0.05,
      life: [0.24, 0.44],
      from: { shape: 'disc', r: 0.14, at: [0, 0.08] },
      dir: 2.62,
      spread: 1.05,
      speed: [1.5 * k, 3.6 * k],
      drag: 2.9,
      gravity: 5.2,
      size: [0.1, 0.19],
      sizeOver: px
        ? keys([0, 0.5], [0.22, 1], [0.72, 0.78], [1, 0])
        : keys([0, 0.42], [0.25, 1], [0.76, 0.72], [1, 0.12]),
      alphaOver: px ? undefined : keys([0, 1], [0.42, 1], [1, 0]),
      color: ['secondary', 'primary'],
      glow: soft ? 0.34 : 0,
      depthOffset: (p) => (p.r[3] - 0.5) * 0.55 * p.u,
    });
  }
  const landCount = Math.round(dust * 0.42 * fx.intensity);
  if (landCount >= 1) {
    fx.sprites({
      name: 'dust',
      sprite: 'puff',
      at: calm ? 0.14 : flipTime,
      count: landCount,
      emit: 0.06,
      life: [0.26, 0.48],
      from: { shape: 'disc', r: 0.18, at: [run, 0.07] },
      dir: Math.PI / 2,
      spread: 2.1,
      speed: [1.2 * k, 3.0 * k],
      drag: 3,
      gravity: 4.4,
      size: [0.11, 0.21],
      sizeOver: px
        ? keys([0, 0.5], [0.22, 1], [0.72, 0.78], [1, 0])
        : keys([0, 0.42], [0.25, 1], [0.76, 0.72], [1, 0.12]),
      alphaOver: px ? undefined : keys([0, 1], [0.42, 1], [1, 0]),
      color: ['secondary', 'primary'],
      glow: soft ? 0.34 : 0,
      depthOffset: (p) => (p.r[3] - 0.5) * 0.7 * p.u,
    });
  }

  // 6. Shutter glints sparkling around the inverted tuck at the apex.
  const glintCount = Math.round(glints * fx.intensity);
  if (glintCount >= 1) {
    fx.sprites({
      name: 'glints',
      sprite: 'flare',
      at: calm ? 0.16 : flipTime * 0.5,
      count: glintCount,
      emit: 0.05,
      life: [0.2, 0.36],
      from: { shape: 'disc', r: 0.34, at: [run * 0.5, y0 + height] },
      dir: Math.PI / 2,
      spread: 2.4,
      speed: [0.5 * k, 1.9 * k],
      drag: 2.2,
      gravity: 0.6,
      size: [0.055, 0.105],
      sizeOver: px
        ? keys([0, 0.5], [0.2, 1], [0.7, 0.8], [1, 0])
        : keys([0, 0.2], [0.2, 1], [0.7, 0.78], [1, 0]),
      alphaOver: px ? undefined : keys([0, 1], [0.5, 1], [1, 0]),
      color: ['core', 'accent', 'primary'],
      glow: soft ? 0.95 : 0.15,
      depthOffset: (p) => (p.r[3] - 0.5) * 0.9 * p.u,
    });
  }

  fx.sound('whoosh', { at: 0.02, pitch: 1.12, volume: 0.65 });
  fx.sound('step', { at: calm ? 0.2 : flipTime, pitch: 0.92, volume: 0.55 });
  if (!calm) fx.feel({ at: flipTime, shake: 0.08, zoom: 0.012 });
}

export default defineEffect({
  id: 'jump.backflip-afterimages',
  title: 'Backflip afterimages',
  category: 'jump',
  use: 'Play at the takeoff spot when a character throws a backflip, leaving a chain of fading poses rotating through an inverted tuck along the arc.',
  find: {
    en: ['backflip afterimages', 'fading body echoes during backflip', 'somersault ghost chain', 'inverted tuck afterimage', 'acrobatic flip trail', 'flipper motion echo'],
    zh: ['后空翻残影', '后空翻渐隐身影', '翻腾残像', '倒立抱膝残影', '空翻拖影', '体操后空翻轨迹'],
  },
  events: ['jump', 'dash'],
  elemental: true,
  timing: 'once',
  duration: DURATION,
  extent: 2.3,
  extentMax: 3.5,
  center: [1.26, 1.3],
  kind: 'echo',
  objects: ['body'],
  params: {
    copies: { default: 6, min: 3, max: 8, about: 'Number of fading afterimage poses left behind along the flip; rounded to a whole number.' },
    run: { default: 2.5, min: 1.7, max: 3.2, about: 'Horizontal distance the backflip travels, in units.' },
    arcHeight: { default: 1.35, min: 0.95, max: 1.85, about: 'Peak height of the flip arc above the takeoff point, in units.' },
    copySize: { default: 0.88, min: 0.68, max: 1.05, about: 'Half-height of each flipper silhouette quad, in units.' },
    flipTime: { default: 0.46, min: 0.34, max: 0.62, about: 'Seconds from takeoff to landing.' },
    linger: { default: 0.42, min: 0.24, max: 0.66, about: 'Seconds each afterimage lingers before vanishing.' },
    tuck: { default: 0.9, min: 0.4, max: 1.2, about: 'How tightly the body folds into a tuck through the inverted apex.' },
    dust: { default: 14, min: 0, max: 28, about: 'Dust puffs kicked up at takeoff and landing; 0 for none.' },
    arcWidth: { default: 0.2, min: 0.08, max: 0.34, about: 'Width of the glowing flip-arc ribbon in units.' },
    glints: { default: 10, min: 0, max: 20, about: 'Shutter glints sparkling around the inverted apex; 0 for none.' },
  },
  variants: {
    strobeReel: {
      about: 'A slow stroboscopic study: a high long arc leaves a dense chain of lingering cyan echoes with no dust or glints.',
      colors: ['#5ce9ff', '#2a5cff', '#fff4c4'],
      params: { copies: 8, arcHeight: 1.75, run: 2.9, flipTime: 0.58, linger: 0.62, dust: 0, glints: 0 },
    },
    compactHop: {
      about: 'A small quick backflip: a short low hop with few tight echoes and a faint thin arc, no dust.',
      colors: ['#ffb347', '#c04e16', '#fff0c2'],
      params: { copies: 3, run: 1.85, arcHeight: 1.0, copySize: 0.72, flipTime: 0.36, linger: 0.26, tuck: 1.15, dust: 0, arcWidth: 0.1, glints: 4 },
    },
    showoff: {
      about: 'A big showy backflip: a tall broad arc with a thick bright trail, large echoes and a heavy landing dust kick.',
      colors: ['#ff5ccf', '#7a2bff', '#fff2b0'],
      params: { copies: 7, run: 3.15, arcHeight: 1.8, copySize: 1.02, flipTime: 0.6, linger: 0.52, tuck: 0.8, dust: 28, arcWidth: 0.33, glints: 18 },
    },
    ghostTuck: {
      about: 'A tight spectral tuck: smaller figures folding hard at the apex with long afterimages and a slim trail.',
      colors: ['#a8f0e0', '#2d7f86', '#ffffff'],
      params: { copies: 6, tuck: 1.2, flipTime: 0.5, linger: 0.6, copySize: 0.76, arcWidth: 0.09, dust: 6, glints: 0 },
    },
  },
  build(fx) {
    buildFlip(fx, false);
  },
  reduced(fx) {
    buildFlip(fx, true);
  },
});
