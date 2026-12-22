import { clamp01, defineEffect, ease, fade, TAU } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { disc } from '../../shapes/basic.ts';
import { snowflake } from '../../shapes/snowflake.ts';

type Controls = 'span' | 'sag' | 'gauge' | 'sway' | 'ripple' | 'count' | 'flakeSize' | 'slide' | 'twist' | 'drift';

/** A swaying sagging cord with snowflakes sliding down both halves to its lowest middle. */
function snowCord(fx: Fx<Controls>, calm: boolean): void {
  const { span, sag, gauge, sway, ripple, count, flakeSize, slide, twist, drift } = fx.p as Record<Controls, number>;
  const k = Math.pow(fx.intensity, 0.45);
  const width = gauge * k;
  const anchorY = sag * 0.52;
  const pSway = fx.rand.range(0, TAU);
  const pRipple = fx.rand.range(0, TAU);
  const pTwist = fx.rand.range(0, TAU);
  const swingAmp = sway * (calm ? 0.18 : 1);
  const waveAmp = ripple * (calm ? 0.15 : 1);
  const shut = (u: number): number => 1 - ease.smooth(clamp01(u / 0.7));
  const close = { size: shut };
  const ribbonClose = { size: shut, alpha: shut };
  const cycles = 2;
  const rippleCycles = 3;

  // Position along the cord: s runs from the left anchor (0) to the right anchor (1).
  const cordPoint = (s: number, u: number): [number, number] => {
    const bell = Math.sin(Math.PI * s);
    const t = TAU * cycles * u + pSway;
    const swing = Math.sin(t) + 0.24 * Math.sin(TAU * u + s * 2.3 + pSway);
    const wave = Math.sin(TAU * rippleCycles * u + pRipple + s * 4.6);
    const bob = 0.15 * Math.sin(2 * t + pRipple);
    const x = -span + 2 * span * s + swingAmp * bell * swing;
    const y = anchorY - sag * bell + bell * (waveAmp * wave + swingAmp * bob);
    return [x, y];
  };

  const normalAt = (s: number, u: number): [number, number] => {
    const ds = 0.002;
    const a = cordPoint(Math.max(0, s - ds), u);
    const b = cordPoint(Math.min(1, s + ds), u);
    const tx = b[0] - a[0];
    const ty = b[1] - a[1];
    const len = Math.hypot(tx, ty) || 1;
    return [-ty / len, tx / len];
  };

  // A bright strand wraps around the cord body, moving across it as it twists.
  const twistPhase = (s: number): number => TAU * twist * s + pTwist;
  const twistStrand = (s: number, u: number): [number, number] => {
    const [x, y] = cordPoint(s, u);
    const [nx, ny] = normalAt(s, u);
    const off = width * 0.34 * Math.sin(twistPhase(s));
    return [x + nx * off, y + ny * off];
  };

  // The cord body, its twisted highlight and the two anchor knots share the part `cord`.
  fx.ribbon({
    name: 'cord', path: cordPoint, width, segments: 48, close: ribbonClose,
    taper: (s: number) => 0.88 + 0.12 * Math.sin(Math.PI * s),
    color: ['secondary', 'primary', 'secondary'], glow: 0.14,
  });
  fx.ribbon({
    name: 'cord', path: twistStrand, width: width * 0.36, segments: 64, close: ribbonClose,
    taper: (s: number) => 0.26 + 0.74 * Math.abs(Math.cos(twistPhase(s))),
    color: ['accent', 'core', 'accent'], glow: 0.34,
  });
  const knot = width * 1.55;
  for (const side of [-1, 1]) {
    fx.shape(disc, {
      name: 'cord', pos: [side * span, anchorY], size: knot, close,
      color: 'primary', color2: 'core', glow: 0.16,
      p: { radius: 0.68, hole: -0.1, bloom: 0.6 },
    });
  }

  // Snowflakes slide from both upper ends down to the lowest middle, spinning as they go.
  const n = Math.max(2, Math.round(count * (0.65 + 0.35 * fx.intensity)));
  const half = flakeSize * k;
  for (let i = 0; i < n; i += 1) {
    const side = i % 2;
    const phase = ((i / n + fx.rand.range(-0.035, 0.035)) % 1 + 1) % 1;
    const spinPhase = fx.rand.range(0, 1);
    const sizeJitter = fx.rand.range(0.86, 1.1);
    const spin = calm ? 0 : i % 3 === 0 ? 1 : -1;
    const progress = (u: number): number => {
      const p = (u + phase) % 1;
      return p >= slide ? -1 : p / slide;
    };
    fx.shape(snowflake, {
      name: 'flakes',
      pos: (u: number): [number, number] => {
        const q = progress(u);
        const eased = q < 0 ? 0 : Math.pow(q, 1.35);
        const s = side === 0 ? 0.05 + 0.45 * eased : 0.95 - 0.45 * eased;
        return cordPoint(s, u);
      },
      size: (u: number): number => {
        const q = progress(u);
        if (q < 0) return 0;
        const env = ease.smooth(clamp01(q / 0.14)) * ease.smooth(clamp01((1 - q) / 0.16));
        return half * sizeJitter * env;
      },
      color: i % 2 === 0 ? 'accent' : 'primary', color2: 'core', color3: 'secondary',
      glow: 0.48, close,
      p: {
        radius: 0.74, turns: spin, phase: spinPhase, thickness: 1.65, branches: 0.95,
        glint: 0.85, glintCycles: 1, layer: 0, split: 0.001, bloom: 0.85,
      },
    });
  }

  // Loose powder drifting slowly through the air around the cord.
  fx.sprites({
    name: 'drift', sprite: 'mote',
    rate: drift * fx.intensity * (calm ? 0.55 : 1), life: [1.05, 1.5],
    from: { shape: 'box', w: span * 1.9, h: sag * 0.95, at: [0, sag * 0.02] },
    dir: -Math.PI / 2, spread: 0.85, speed: [0.05, 0.22],
    gravity: 0.42, drag: 0.35, wobble: { amp: 0.07, freq: 1.1 },
    size: [0.036 * k, 0.068 * k],
    rot: [0, TAU], spin: calm ? [-0.4, 0.4] : [-1.2, 1.2],
    color: ['core', 'accent', 'primary', 'secondary'],
    alphaOver: fade(0.18, 0.32), glow: 0.45, close,
  });

  fx.sound('wind', { loop: true, volume: 0.24 });
}

export default defineEffect({
  id: 'weather.snow-cord-slide',
  title: 'Snowflakes on a swaying cord',
  category: 'weather',
  use: 'Hang over a winter lane, pole or stage span where snow gathers and slides down a swaying cord.',
  find: {
    en: ['snowflakes sliding down swaying cord', 'snowflakes sliding down a rope', 'snow sliding on a hanging cord', 'snowflakes on a swaying line', 'winter garland snow slide'],
    zh: ['雪花顺着摇晃的绳索滑落', '雪沿着摇摆的绳子下滑', '雪绳滑落', '雪花在吊绳上滑下', '冬日挂绳积雪滑落'],
  },
  events: ['weather.snow'],
  timing: 'loop',
  duration: 3,
  release: 0.8,
  attack: 0.35,
  extent: 3.0,
  extentMax: 3.8,
  kind: 'cord',
  objects: [],
  params: {
    span: { default: 2.55, min: 1.8, max: 3.25, about: 'Half the distance between the two fixed ends of the cord.' },
    sag: { default: 1.85, min: 1.05, max: 2.55, about: 'How far the middle of the cord hangs below its ends.' },
    gauge: { default: 0.16, min: 0.1, max: 0.23, about: 'Thickness of the cord in units.' },
    sway: { default: 0.45, min: 0.12, max: 0.78, about: 'How far the middle of the cord swings sideways.' },
    ripple: { default: 0.16, min: 0.04, max: 0.32, about: 'Height of the small waves running along the cord.' },
    count: { default: 6, min: 3, max: 10, about: 'Number of snowflakes sliding down the cord.' },
    flakeSize: { default: 0.44, min: 0.24, max: 0.52, about: 'Half-size of each sliding snowflake in units.' },
    slide: { default: 0.66, min: 0.34, max: 0.86, about: 'Share of the sway cycle one snowflake takes to slide from an end to the middle.' },
    twist: { default: 9, min: 4, max: 16, about: 'Number of turns the bright strand wraps around the cord.' },
    drift: { default: 8, min: 2, max: 18, about: 'Loose snow motes drifting around the cord per second.' },
  },
  variants: {
    blizzard: {
      about: 'A fast storm of big flakes and thick drifting snow whips a swaying cord.',
      colors: ['#8ec8ef', '#2f5f8f', '#ffffff', '#dff4ff'],
      speed: 1.25,
      params: { count: 9, flakeSize: 0.5, slide: 0.42, sway: 0.72, ripple: 0.28, drift: 16, gauge: 0.18, twist: 12 },
    },
    gentle: {
      about: 'A few large snowflakes drift slowly down a gently rocking thick cord.',
      colors: ['#ffe8b8', '#b07a3a', '#fff6de', '#ffffff'],
      speed: 0.72,
      params: { count: 4, flakeSize: 0.5, slide: 0.86, sway: 0.16, ripple: 0.05, sag: 1.3, gauge: 0.21, twist: 5, drift: 4 },
    },
    garland: {
      about: 'A short, tightly twisted festive cord carries a busy string of tiny bright flakes.',
      colors: ['#ff4d5a', '#ffcf5c', '#fff3d1', '#ffffff'],
      speed: 1.12,
      params: { span: 1.85, sag: 1.05, gauge: 0.21, twist: 15, count: 10, flakeSize: 0.27, slide: 0.45, sway: 0.2, ripple: 0.07, drift: 14 },
    },
    bareCord: {
      about: 'Only the swaying cord and the snowflakes sliding along it, with the loose drifting snow turned off.',
      params: { sway: 0.62, ripple: 0.24, count: 8, flakeSize: 0.44, slide: 0.55 },
      parts: { drift: { off: true } },
    },
    pingCord: {
      about: 'A bare swaying cord hung between two bright ping markers, with all the snow turned off.',
      colors: ['#22d3ff', '#2456e6', '#ffcf4a', '#ffffff'],
      glow: 1.5,
      intensity: 1.15,
      speed: 0.95,
      params: { span: 3.05, sag: 1.75, gauge: 0.2, sway: 0.68, ripple: 0.1, twist: 6 },
      parts: { flakes: { off: true }, drift: { off: true } },
    },
  },
  build(fx) { snowCord(fx, false); },
  reduced(fx) { snowCord(fx, true); },
});
