import { defineEffect, ease, fall, keys, TAU } from '../../core/index.ts';
import { burst, disc, glow } from '../../shapes/basic.ts';

// The outside end pulls in faster than the centre turns. The last fraction of
// the winding disappears into the knot rather than crossing through it.
function coil(s: number, u: number, radius: number, turns: number, phase: number): [number, number] {
  const r = radius * (0.035 + 0.965 * s) * (1 - 0.94 * u ** 2);
  const a = phase + TAU * ((s - 1) * (turns + 0.34 * u) + 0.25 * u + 0.8 * u ** 3);
  return [r * Math.cos(a), r * Math.sin(a)];
}

export default defineEffect({
  id: 'light.spiral-snap',
  title: 'Light spiral snap',
  category: 'light',
  use: 'Place at the impact point of a charged strike to wind a thread of light tight before it snaps free.',
  find: {
    en: ['tightening light spiral snap release', 'coil of light', 'winding energy spiral', 'spiral implosion', 'charged strike release', 'coiled light burst'],
    zh: ['光螺旋收紧后弹开', '螺旋光带', '旋光蓄力', '能量漩涡收缩', '光丝迸发'],
  },
  events: ['hit.crit'],
  timing: 'once', duration: 1.12, extent: 2.15, extentMax: 2.85,
  kind: 'cord', objects: [], elemental: true,
  params: {
    radius: { default: 1.78, min: 1.15, max: 2.45, about: 'Outside radius of the loose spiral in units.' },
    turns: { default: 2.15, min: 1.35, max: 3.1, about: 'Number of turns in the thread before it tightens.' },
    width: { default: 0.19, min: 0.11, max: 0.29, about: 'Full width of the bright strand in units.' },
    windup: { default: 0.62, min: 0.43, max: 0.72, about: 'Seconds spent winding before the snap.' },
    reach: { default: 1.85, min: 1.05, max: 2.55, about: 'How far the freed ends lash out in units.' },
    rays: { default: 5, min: 3, max: 9, about: 'How many curved streaks the coil breaks into.' },
    sparks: { default: 15, min: 5, max: 30, about: 'Number of loose sparks thrown off by the break.' },
    flare: { default: 0.88, min: 0.5, max: 1.4, about: 'Size of the pointed light at the moment of release.' },
  },
  variants: {
    quickFlick: {
      about: 'A short loose curl breaks into three strokes for a fast counterattack.',
      params: { turns: 1.4, radius: 1.3, windup: 0.44, rays: 3, sparks: 7, reach: 1.35 }, speed: 1.3,
    },
    sunSpindle: {
      about: 'A dense amber coil unwinds into a broad crown of gold at full charge.',
      colors: ['#ffac26', '#e14616', '#ffeb69', '#fffad8'],
      params: { turns: 2.85, width: 0.24, windup: 0.71, radius: 2.28, flare: 1.28, rays: 9, sparks: 26 },
    },
    frostThread: {
      about: 'A thin blue-white thread whips out into long ice splinters for a frost strike.',
      colors: ['#55c9ff', '#4554dd', '#b2fff5'],
      params: { width: 0.12, turns: 1.8, reach: 2.48, rays: 6, flare: 0.55, sparks: 10 }, speed: 0.86,
    },
    outwardBlue: {
      about: 'A blue coil runs in reverse, widening from the centre as it traces an outward spiral.',
      colors: ['#0080ff', '#1b3bd0', '#5cc8ff', '#eaf9ff'],
      params: { turns: 2.5, radius: 2.3, width: 0.22, windup: 0.7, reach: 1.7, rays: 6, sparks: 12, flare: 0.68 }, speed: 0.84, reverse: true,
    },
  },
  build(fx) {
    const { radius, turns, width, windup, reach, rays, sparks, flare } = fx.p as Record<
      'radius' | 'turns' | 'width' | 'windup' | 'reach' | 'rays' | 'sparks' | 'flare', number>;
    const k = Math.sqrt(fx.intensity);
    const phase = fx.rand.angle();
    const soft = fx.look.edge > 0.2;
    const path = (s: number, u: number) => coil(s, u, radius * k, turns, phase);
    const tension = keys([0, 0], [0.12, 1], [0.6, 0.93], [0.86, 0.62], [1, 0]);
    const strand = (u: number) => {
      const pitch = radius * (1 - 0.94 * u ** 2) / (turns + 0.34 * u);
      return k * Math.min(width * tension(u), pitch * 0.47);
    };
    const taper = (s: number) => (0.45 + 0.65 * s) * Math.min(1, s * 12, (1 - s) * 22);
    const thread = { dur: windup, path, segments: 128, taper, head: 1 };
    fx.ribbon({ ...thread, name: 'coil', width: u => strand(u) * 1.42,
      color: ['accent', 'secondary', 'secondary', 'primary'], glow: 0.32 });
    fx.ribbon({ ...thread, name: 'filament', width: u => strand(u) * 0.72,
      color: ['core', 'accent', 'primary', 'accent', 'core'], glow: 0.88 });
    fx.shape(burst, {
      name: 'tip', dur: windup, pos: u => path(0.985, u), size: u => strand(u) * 1.55,
      rot: u => phase + 2.1 * u, color: 'accent', color2: 'core', glow: 0.85,
      p: { spikes: 4, inner: 0.21, sharp: 1.6, jitter: 0 },
    });
    if (soft) fx.shape(glow, {
      name: 'knot', dur: windup + 0.17, color: 'primary', glow: 0.85,
      size: u => k * flare * (0.42 + u * u), alpha: keys([0, 0], [0.55, 0.32], [0.8, 0.85], [1, 0]),
    });
    fx.shape(disc, {
      name: 'knot', dur: windup, size: u => k * flare * (0.05 + 0.23 * u * u),
      color: 'core', color2: 'primary', glow: 0.76, p: { hole: -0.1, radius: 0.76 },
    });

    // Broken pieces keep the coil's handedness as their trailing tips catch up.
    const n = Math.round(rays);
    for (let i = 0; i < n; i++) {
      const a = phase + TAU * (i / n + 0.05) + fx.rand.range(-0.13, 0.13);
      const length = reach * k * fx.rand.range(0.76, 1);
      const curl = fx.rand.range(0.8, 1.55);
      const lashWidth = Math.min(width * k * 1.48, length * 1.15 / n);
      fx.ribbon({
        name: 'lashes', at: windup, dur: fx.rand.range(0.31, 0.38), segments: 28,
        path: (s, u) => {
          const r = length * (0.03 + 0.97 * s);
          const angle = a + curl * (s - 1) + 0.44 * u;
          return [r * Math.cos(angle), r * Math.sin(angle)];
        },
        head: u => ease.outCubic(Math.min(1, u * 1.65)), tail: u => ease.outCubic(u ** 2.65),
        width: u => lashWidth * (1 - u * u), taper: s => Math.max(0, Math.sin(Math.PI * s)) ** 0.65,
        color: ['core', 'accent', 'primary', 'secondary'], glow: 0.78,
      });
    }
    const snapSize = keys([0, 0.18], [0.23, 1.25], [0.46, 0.58], [1, 0]);
    fx.shape(burst, {
      name: 'snap', at: windup - 0.025, dur: 0.18,
      size: u => k * flare * snapSize(u),
      rot: phase, color: 'accent', color2: 'core', glow: 0.9,
      p: { spikes: 6, inner: 0.22, sharp: 2.4, jitter: 0.32 },
    });
    fx.sprites({
      name: 'sparks', at: windup + 0.018, count: sparks * fx.intensity, life: [0.21, 0.37],
      sprite: 'spark', speed: [3.3 * reach * k, 5.6 * reach * k], drag: 5.2, size: [0.068 * k, 0.112 * k],
      aspect: [1.5, 3.6], sizeOver: fall(0.3), color: ['core', 'accent', 'primary'], glow: 0.9,
    });
    fx.signal('snap', windup);
    fx.feel({ at: windup, shake: 0.11, hitstop: 24 });
    fx.sound('hit', { at: windup, pitch: 1.35, volume: 0.68 });
  },
  reduced(fx) {
    const { radius, turns, width, windup, flare } = fx.p as Record<'radius' | 'turns' | 'width' | 'windup' | 'flare', number>;
    const k = Math.sqrt(fx.intensity);
    const phase = fx.rand.angle();
    const hold = keys([0, 0], [0.28, 1], [0.76, 1], [1, 0]);
    fx.ribbon({
      name: 'coil', dur: windup + 0.16, segments: 128, head: 1,
      path: s => coil(s, 0, radius * k * 0.74, turns, phase),
      width: u => width * k * hold(u), taper: s => Math.min(1, s * 12, (1 - s) * 14),
      color: ['core', 'accent', 'primary', 'secondary'], glow: 0.55,
    });
    fx.shape(burst, {
      name: 'snap', at: windup - 0.1, dur: 0.37, size: u => k * flare * 0.62 * hold(u),
      rot: phase, color: 'accent', color2: 'core', p: { spikes: 4, inner: 0.32, jitter: 0 },
    });
    fx.signal('snap', windup);
    fx.sound('hit', { at: windup, pitch: 1.35, volume: 0.68 });
  },
});
