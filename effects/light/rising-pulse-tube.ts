import { clamp01, defineEffect, ease, keys, TAU } from '../../core/index.ts';
import type { Vec3 } from '../../core/index.ts';
import { glow, ring } from '../../shapes/basic.ts';
import { tubeDischarge, tubeSleeve } from '../../shapes/rising-pulse-tube.ts';

function envelope(u: number): number {
  return ease.smooth(clamp01(u / 0.14)) * ease.smooth(clamp01((0.96 - u) / 0.19));
}

function phase(u: number, beats: number): number {
  const t = u * beats;
  return t - Math.floor(t);
}

export default defineEffect({
  id: 'light.rising-pulse-tube',
  title: 'Rising pulsing tube light',
  category: 'light',
  use: 'Place at the starting centre of a power cell to lift a glowing tube with repeated waves of light climbing its length.',
  find: {
    en: ['rising pulsing tube light', 'ascending neon tube', 'floating fluorescent lamp', 'power cell lifting', 'pulse travelling up a light rod'],
    zh: ['上升脉冲灯管', '悬浮霓虹灯管', '向上流动的光柱', '发光能量棒升起'],
  },
  events: ['pickup.powerup'],
  timing: 'once',
  duration: 1.8,
  extent: 1.95,
  extentMax: 2.75,
  center: [0, 0.67],
  elemental: true,
  kind: 'pathpulse',
  objects: ['sleeve'],
  params: {
    length: { default: 2.05, min: 1.45, max: 2.6, about: 'Length of the lamp from one collar to the other.' },
    radius: { default: 0.23, min: 0.14, max: 0.32, about: 'Outside radius of the glass cylinder.' },
    rise: { default: 1.36, min: 0.6, max: 1.95, about: 'Vertical travel from ignition to shutoff.' },
    pulses: { default: 3, min: 2, max: 4, about: 'Number of discharge waves during the ascent.' },
    spread: { default: 0.36, min: 0.15, max: 0.65, about: 'Length of the bright crest inside the tube.' },
    reach: { default: 2.45, min: 1.5, max: 3.4, about: 'Radius of the traveling light ring relative to the glass.' },
    trails: { default: 6, min: 2, max: 10, about: 'Number of fine vertical light streaks alongside the rising lamp.' },
  },
  variants: {
    pilot: { about: 'A short green indicator lifts gently with a pair of broad pulses.', colors: ['#54ffc0', '#087e7a', '#c5ff56'], params: { length: 1.48, rise: 0.72, pulses: 2, spread: 0.62, trails: 2 } },
    overdrive: { about: 'A thick amber power cell throws wide rings on a fast four-beat climb.', colors: ['#ffae32', '#bd3428', '#ffed77'], params: { radius: 0.31, reach: 3.3, pulses: 4, rise: 1.82, trails: 10 }, speed: 1.18 },
    bareFilament: { about: 'A slender violet discharge rises slowly without the glass housing.', colors: ['#cc8aff', '#6042dd', '#ff70ce'], params: { length: 2.5, radius: 0.16, spread: 0.2, reach: 1.7 }, parts: { sleeve: { off: true }, streaks: { off: true } }, speed: 0.8 },
    lantern: { about: 'A warm amber lantern pulses softly with a modest halo as it climbs a pole.', colors: ['#ffb347', '#c23b22', '#fff0b0'], params: { length: 1.48, radius: 0.31, rise: 1.65, pulses: 3, spread: 0.65, reach: 1.85, trails: 2 }, parts: { streaks: { off: true } }, speed: 0.88, glow: 1.35 },
    signalBaton: { about: 'A steady red-orange signal baton pulses slowly and drifts barely upward, with no flying rings or streaks.', colors: ['#ff5a1f', '#ff1e2d', '#fff4c2'], params: { length: 2, radius: 0.28, rise: 0.6, pulses: 2, spread: 0.65, reach: 1.5, trails: 2 }, parts: { pulse: { off: true }, streaks: { off: true } }, speed: 0.45, glow: 1.45 },
    steelViolet: { about: 'A steel-gray bar holds a violet pulse confined inside, with no exterior rings or streaks.', colors: ['#9b3dff', '#3f1a82', '#d59aff', '#f3dcff'], params: { length: 1.95, radius: 0.29, rise: 1.2, pulses: 3, spread: 0.34, reach: 1.5, trails: 2 }, parts: { sleeve: { colors: { primary: '#5d6775', secondary: '#232932', accent: '#c3cfdd' } }, radiance: { opacity: 0.55, size: 0.8 }, pulse: { off: true }, streaks: { off: true } }, speed: 0.92 },
  },
  build(fx) {
    const { length, radius, rise, pulses, spread, reach, trails } = fx.p as Record<'length' | 'radius' | 'rise' | 'pulses' | 'spread' | 'reach' | 'trails', number>;
    const k = Math.sqrt(fx.intensity);
    const r = radius * k;
    const h = length / 1.84;
    const y = (u: number) => rise * ease.smooth(clamp01((u - 0.025) / 0.91));
    const beat = (u: number) => phase(u, pulses);
    const heat = (u: number) => 0.5 - 0.5 * Math.cos(TAU * beat(u));
    const crest = (u: number) => 2.6 * beat(u) - 1.3;
    const width = (u: number) => r * Math.sqrt(envelope(u));
    const height = (u: number) => h * envelope(u);
    const waveY = (u: number) => y(u) + 0.8 * height(u) * crest(u);
    const wave = (u: number) => width(u) * ease.smooth(clamp01((1 - Math.abs(crest(u))) / 0.37));
    const glint = fx.rand.range(-0.77, -0.52);
    const flat = fx.look.solid > 0;
    const pulseSpin = fx.rand.range(0, TAU);
    const planes: readonly Vec3[] = [[0, 0, 1], [1, 0, 0]];

    if (fx.look.edge > 0.2) {
      fx.shape(glow, {
        name: 'radiance', pos: u => [0, y(u), 0], size: [u => width(u) * (3.4 + 1.8 * heat(u)), u => 1.32 * height(u)],
        color: 'secondary', color2: 'primary', glow: 1, alpha: u => 0.36 + 0.51 * heat(u), p: { power: 1.45 },
      });
    }
    const perSide = Math.max(1, Math.round(trails * 0.5 * k));
    for (const side of [-1, 1] as const) {
      fx.sprites({
        name: 'streaks', at: 0.03 * fx.duration, sprite: 'spark', count: perSide,
        emit: 0.44 * fx.duration, life: [0.29 * fx.duration, 0.49 * fx.duration],
        from: { shape: 'box', w: r * 1.9, h: 0.45 * h, at: [side * r * 2.6, -0.35 * h] },
        depthOffset: p => (p.r[3]! - 0.5) * r * 5.2,
        dir: Math.PI / 2, spread: 0.04, speed: [1.35 * h, 1.95 * h], drag: 0.25, gravity: -0.35 * h,
        size: [r * 0.16, r * 0.26], aspect: [5.5, 9],
        sizeOver: keys([0, 0], [0.25, 1], [0.75, 1], [1, 0]),
        alphaOver: flat ? undefined : keys([0, 0], [0.25, 1], [0.75, 0.9], [1, 0]),
        color: ['secondary', 'accent', 'core'], glow: flat ? 0.2 : 0.72,
      });
    }
    for (const facing of planes) {
      fx.shape(tubeSleeve, {
        name: 'sleeve', pos: u => [0, y(u), 0], facing, size: [u => 1.1 * width(u), height],
        color: 'secondary', color2: 'primary', color3: 'accent', glow: 0.08,
        p: { bevel: Math.min(0.105, 0.34 * radius / h), glint },
      });
    }
    for (const end of [-1, 1] as const) {
      fx.ribbon({
        name: 'sleeve', segments: 20, taper: () => 1,
        path: (s, u) => {
          const a = s * TAU + pulseSpin;
          const rad = 1.0 * width(u);
          return [rad * Math.cos(a), y(u) + end * 0.85 * height(u), rad * Math.sin(a)];
        },
        width: u => Math.min(0.15, 0.16 * height(u)),
        alpha: u => (flat ? (envelope(u) > 0.02 ? 1 : 0) : Math.min(1, envelope(u) * 2)),
        color: ['secondary', 'primary', 'accent', 'primary', 'secondary'],
        glow: flat ? 0.12 : 0.45,
      });
    }
    for (let i = 0; i < planes.length; i++) {
      fx.shape(tubeDischarge, {
        name: 'filament', pos: u => [0, y(u), 0], facing: planes[i]!, size: [u => 0.88 * width(u), u => 0.8 * height(u)],
        color: 'primary', color2: 'core', color3: 'accent', alpha: i === 0 || flat ? 1 : 0.85, glow: 0.48, p: { crest, heat, spread },
      });
    }
    fx.shape(ring, {
      name: 'pulse', pos: u => [0, waveY(u), 0], facing: 'floor', size: [u => reach * wave(u) * 1.94, u => 0.72 * reach * wave(u)],
      color: 'accent', color2: 'core', glow: 0.66, p: { radius: 0.5, width: u => 0.07 + 0.077 * heat(u), bloom: 0.65 },
    });
    fx.sound('rise', { pitch: 0.92, volume: 0.38 });
    for (let i = 0; i + 0.5 < pulses; i++) {
      fx.sound('sparkle', { at: (i + 0.5) * fx.duration / pulses, volume: 0.16, pitch: 0.94 + i * 0.12 });
    }
  },
  reduced(fx) {
    const { length, radius, rise, pulses, spread, reach } = fx.p as Record<'length' | 'radius' | 'rise' | 'pulses' | 'spread' | 'reach', number>;
    const flat = fx.look.solid > 0;
    const w = (u: number) => radius * Math.sqrt(fx.intensity * envelope(u));
    const h = (u: number) => length * envelope(u) / 1.84;
    const y = (u: number) => rise * (0.41 + 0.18 * ease.smooth(u));
    const heat = (u: number) => 0.48 + 0.27 * Math.sin(u * Math.PI);
    const glint = fx.rand.range(-0.77, -0.52);
    const pulseSpin = fx.rand.range(0, TAU);
    const planes: readonly Vec3[] = [[0, 0, 1], [1, 0, 0]];
    for (const facing of planes) {
      fx.shape(tubeSleeve, {
        name: 'sleeve', pos: u => [0, y(u), 0], facing, size: [u => 1.1 * w(u), h], color: 'secondary', color2: 'primary', color3: 'accent',
        p: { glint },
      });
    }
    for (const end of [-1, 1] as const) {
      fx.ribbon({
        name: 'sleeve', segments: 20, taper: () => 1,
        path: (s, u) => {
          const a = s * TAU + pulseSpin;
          const rad = 1.0 * w(u);
          return [rad * Math.cos(a), y(u) + end * 0.85 * h(u), rad * Math.sin(a)];
        },
        width: u => Math.min(0.15, 0.16 * h(u)),
        alpha: u => (flat ? (envelope(u) > 0.02 ? 1 : 0) : Math.min(1, envelope(u) * 2)),
        color: ['secondary', 'primary', 'accent', 'primary', 'secondary'],
        glow: flat ? 0.12 : 0.45,
      });
    }
    for (let i = 0; i < planes.length; i++) {
      fx.shape(tubeDischarge, {
        name: 'filament', pos: u => [0, y(u), 0], facing: planes[i]!, size: [u => 0.88 * w(u), u => 0.8 * h(u)],
        color: 'primary', color2: 'core', color3: 'accent', alpha: i === 0 || flat ? 1 : 0.85, glow: 0.38, p: { heat, spread, crest: u => 0.6 * u - 0.3 },
      });
    }
    fx.shape(ring, {
      name: 'pulse', pos: u => [0, y(u) + 0.8 * h(u) * (0.6 * u - 0.3), 0], facing: 'floor', size: [u => 1.56 * reach * w(u), u => 0.59 * reach * w(u)],
      color: 'accent', color2: 'core', glow: 0.44, p: { radius: 0.5, width: 0.096, bloom: 0.65 },
    });
    fx.sound('rise', { pitch: 0.92, volume: 0.38 });
    for (let i = 0; i + 0.5 < pulses; i++) {
      fx.sound('sparkle', { at: (i + 0.5) * fx.duration / pulses, volume: 0.16, pitch: 0.94 + i * 0.12 });
    }
  },
});
