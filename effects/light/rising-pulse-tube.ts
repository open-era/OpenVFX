import { clamp01, defineEffect, ease, TAU } from '../../core/index.ts';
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

    if (fx.look.edge > 0.2) {
      fx.shape(glow, {
        name: 'radiance', pos: u => [0, y(u)], size: [u => width(u) * (3.4 + 1.8 * heat(u)), u => 1.32 * height(u)],
        color: 'secondary', color2: 'primary', glow: 1, alpha: u => 0.36 + 0.51 * heat(u), p: { power: 1.45 },
      });
    }
    for (let i = 0; i < Math.round(trails * k); i++) {
      const side = i % 2 === 0 ? 1 : -1;
      const x = side * r * fx.rand.range(1.52, 3.75);
      const delay = fx.rand.range(0.02, 0.47);
      const life = fx.rand.range(0.29, 0.49);
      const span = h * fx.rand.range(0.22, 0.64);
      const foot = fx.rand.range(-0.79, -0.41) * h;
      const thick = r * fx.rand.range(0.26, 0.43);
      fx.ribbon({
        name: 'streaks', at: delay * fx.duration, dur: life * fx.duration, segments: 6,
        path: (s, u) => [x, y(delay + u * life) + foot + 1.12 * h * u + span * s],
        width: u => thick * Math.sin(Math.PI * u), taper: s => 0.24 + 0.76 * s,
        color: ['secondary', 'accent', 'core'], glow: 0.68,
      });
    }
    fx.shape(tubeSleeve, {
      name: 'sleeve', pos: u => [0, y(u)], size: [u => 1.1 * width(u), height],
      color: 'secondary', color2: 'primary', color3: 'accent', glow: 0.08,
      p: { bevel: Math.min(0.105, 0.34 * radius / h), glint },
    });
    fx.shape(tubeDischarge, {
      name: 'filament', pos: u => [0, y(u)], size: [u => 0.88 * width(u), u => 0.8 * height(u)],
      color: 'primary', color2: 'core', color3: 'accent', glow: 0.48, p: { crest, heat, spread },
    });
    fx.shape(ring, {
      name: 'pulse', pos: u => [0, waveY(u)], size: [u => reach * wave(u) * 1.94, u => 0.72 * reach * wave(u)],
      color: 'accent', color2: 'core', glow: 0.66, p: { radius: 0.5, width: u => 0.07 + 0.077 * heat(u), bloom: 0.65 },
    });
    fx.sound('rise', { pitch: 0.92, volume: 0.38 });
    for (let i = 0; i + 0.5 < pulses; i++) {
      fx.sound('sparkle', { at: (i + 0.5) * fx.duration / pulses, volume: 0.16, pitch: 0.94 + i * 0.12 });
    }
  },
  reduced(fx) {
    const { length, radius, rise, pulses, spread, reach } = fx.p as Record<'length' | 'radius' | 'rise' | 'pulses' | 'spread' | 'reach', number>;
    const w = (u: number) => radius * Math.sqrt(fx.intensity * envelope(u));
    const h = (u: number) => length * envelope(u) / 1.84;
    const y = (u: number) => rise * (0.41 + 0.18 * ease.smooth(u));
    const heat = (u: number) => 0.48 + 0.27 * Math.sin(u * Math.PI);
    fx.shape(tubeSleeve, {
      name: 'sleeve', pos: u => [0, y(u)], size: [u => 1.1 * w(u), h], color: 'secondary', color2: 'primary', color3: 'accent',
      p: { glint: fx.rand.range(-0.77, -0.52) },
    });
    fx.shape(tubeDischarge, {
      name: 'filament', pos: u => [0, y(u)], size: [u => 0.88 * w(u), u => 0.8 * h(u)],
      color: 'primary', color2: 'core', color3: 'accent', glow: 0.38, p: { heat, spread, crest: u => 0.6 * u - 0.3 },
    });
    fx.shape(ring, {
      name: 'pulse', pos: u => [0, y(u) + 0.8 * h(u) * (0.6 * u - 0.3)], size: [u => 1.56 * reach * w(u), u => 0.59 * reach * w(u)],
      color: 'accent', color2: 'core', glow: 0.44, p: { radius: 0.5, width: 0.096, bloom: 0.65 },
    });
    fx.sound('rise', { pitch: 0.92, volume: 0.38 });
    for (let i = 0; i + 0.5 < pulses; i++) {
      fx.sound('sparkle', { at: (i + 0.5) * fx.duration / pulses, volume: 0.16, pitch: 0.94 + i * 0.12 });
    }
  },
});
