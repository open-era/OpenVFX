import { defineEffect } from '../../core/index.ts';
import { windingPearl } from '../../shapes/winding-pearl.ts';

type Builder = Parameters<Parameters<typeof defineEffect>[0]['build']>[0];
const duration = 1.85;
const unit = (n: number) => Math.max(0, Math.min(1, n));

function draw(fx: Builder, calm: boolean) {
  const p = fx.p;
  const count = Math.round(p.count!);
  const k = Math.sqrt(fx.intensity);
  const phase = fx.rand.range(-0.3, 0.3);
  const sweep = calm ? 0.09 : p.sweep!;
  const span = duration - 0.12 - sweep;
  const wave = (s: number) => p.bend! * (Math.sin(s * p.turns! * Math.PI * 2 + phase) + 0.26 * Math.sin(s * Math.PI * 2 - 0.9));
  const zWave = (s: number) => p.bend! * 0.95 * Math.cos(s * p.turns! * Math.PI * 2 + phase * 1.1);

  // Recover the curve parameter at equal distances, including on the steep flanks.
  const lengths = [0];
  for (let i = 1; i <= 96; i++) {
    lengths.push(lengths[i - 1]! + Math.hypot(p.length! / 96, wave(i / 96) - wave((i - 1) / 96)));
  }
  function param(distance: number) {
    const target = distance * lengths[96]!;
    let lo = 0, hi = 96;
    while (hi - lo > 1) {
      const mid = (lo + hi) >> 1;
      if (lengths[mid]! < target) lo = mid;
      else hi = mid;
    }
    return (lo + (target - lengths[lo]!) / (lengths[hi]! - lengths[lo]!)) / 96;
  }

  // The fine filament stays behind the bright front and unthreads from the tail.
  for (const lane of [0, -1, 1]) {
    const side = lane !== 0;
    const lag = side ? 0.06 : 0;
    fx.ribbon({
      name: side ? 'slipstream' : 'filament', dur: duration, segments: 32,
      path(s): [number, number, number] {
        const t = param(s);
        const drift = lane * p.gap! * (0.7 + 0.3 * Math.sin(Math.PI * t));
        return [(t - 0.5) * p.length!, wave(t) + drift, zWave(t) + lane * p.gap! * 0.45];
      },
      head: u => unit((u * duration - lag) / sweep),
      tail: u => unit((u * duration - span + 0.14 + lag) / sweep),
      width: u => p.width! * k * (side ? 0.72 : 1) * unit(u * 12) * unit((0.92 - u) * 4),
      taper: s => Math.sin(Math.PI * s) ** 0.44,
      color: side ? ['secondary', 'accent', 'primary'] : ['secondary', 'primary', 'accent'],
      alpha: fx.look.solid > 0 ? 1 : side ? 0.77 : 0.92, glow: 0.52,
    });
  }

  for (let i = 0; i < count; i++) {
    const distance = i / (count - 1);
    const t = param(distance);
    const major = i % 4 === 0;
    const radius = p.radius! * k * (major ? 1.25 : 0.92) * fx.rand.range(0.92, 1.08);
    const role = i % 3 === 0 ? 'accent' : i % 3 === 1 ? 'primary' : 'secondary';
    const rise = calm ? 0.25 : 0.1;
    const envelope = (u: number) => Math.sin(unit(u / rise) * Math.PI / 2) * (1 - unit((u - rise) / (1 - rise)) ** 1.55);
    fx.shape(windingPearl, {
      name: major ? 'beacons' : 'lights', at: distance * sweep, dur: span,
      pos: [(t - 0.5) * p.length!, wave(t), zWave(t)],
      facing: 'camera',
      size: u => radius * envelope(u) ** 0.62,
      color: role, color2: 'primary', color3: 'core', glow: 0.68,
      alpha: fx.look.solid > 0 ? 1 : envelope,
      p: { glint: u => (major ? 1 : 0.48) * (calm ? 0.4 : unit(1 - Math.abs(u - rise) * 3.5)) },
    });
  }
  fx.sound('chime' as Parameters<typeof fx.sound>[0], { volume: 0.32 });
}

export default defineEffect({
  id: 'light.winding-lights',
  title: 'Winding line of fading lights',
  category: 'light',
  use: 'Place the midpoint of a winding trail over a route to reveal it in lights that go out one after another.',
  find: {
    en: ['winding line of fading lights', 'wavy trail of lights', 'serpentine light chase', 'glowing dots fading in sequence'],
    zh: ['蜿蜒渐隐的光点', '波浪形光带', '依次熄灭的灯光'],
  },
  events: ['ui.select'],
  timing: 'once', duration, extent: 3.15, extentMax: 4.1,
  elemental: true, kind: 'lamprow', objects: [],
  params: {
    count: { default: 12, min: 8, max: 13, about: 'Number of individual lights along the winding path.' },
    length: { default: 5.4, min: 4, max: 7, about: 'Horizontal distance between the first and last light.' },
    bend: { default: 0.72, min: 0.25, max: 1.15, about: 'Height of the bends to either side of the centre.' },
    turns: { default: 1.65, min: 0.8, max: 2.3, about: 'Number of waves in the route.' },
    radius: { default: 0.36, min: 0.24, max: 0.43, about: 'Reach of the glow around each point of light.' },
    sweep: { default: 0.74, min: 0.44, max: 1.02, about: 'Seconds between the first and last light catching.' },
    width: { default: 0.067, min: 0.02, max: 0.23, about: 'Width of the light filament that connects the points.' },
    gap: { default: 0.13, min: 0.07, max: 0.5, about: 'Separation of the side currents from the central filament.' },
  },
  variants: {
    orangeWind: {
      about: 'Three orange streamlines trace a gust to signal the direction of the wind.',
      colors: ['#ff810e', '#e95107', '#ffad21'], speed: 1.35,
      params: { width: 0.21, gap: 0.46, bend: 0.42, turns: 1.2, sweep: 0.65 },
      parts: { lights: { off: true }, beacons: { off: true } },
    },
    fireflies: {
      about: 'Sparse golden lights linger in deep bends to mark a forest path.',
      colors: ['#ffbc26', '#ef6a12', '#dbf946'], speed: 0.72,
      params: { count: 13, radius: 0.35, bend: 1.06, width: 0.02 }, parts: { slipstream: { off: true } },
    },
    iceThread: {
      about: 'A close row of blue pinpoints follows a long shallow curve for a fast route hint.',
      colors: ['#118ed9', '#324aca', '#22c5de'], speed: 1.55,
      params: { length: 6.1, bend: 0.31, turns: 0.95, radius: 0.34, count: 13, sweep: 0.52, width: 0.12 },
      parts: { slipstream: { off: true } },
    },
    tearGlint: {
      about: 'A row of small warm glints lights up in turn along a straight tear line of paper perforations.',
      colors: ['#f0b02a', '#8a5410', '#e8820c'], speed: 0.9,
      params: { count: 13, length: 7, bend: 0.25, turns: 0.8, radius: 0.43, sweep: 1.02, width: 0.02, gap: 0.07 },
      parts: { filament: { off: true } },
      saturation: 1.3, brightness: 0.95, glow: 2, intensity: 1.2,
    },
    fireflyAfterimages: {
      about: 'A lime-green firefly leaves a tight zigzag of fading golden pearls as it darts across the dark.',
      colors: ['#8dff2b', '#0fa65c', '#ffd94a'], speed: 0.86,
      params: { count: 13, length: 4.4, bend: 1.15, turns: 2.3, radius: 0.42, sweep: 0.84, width: 0.02 },
      parts: { slipstream: { off: true } },
      glow: 1.9, intensity: 1.15, saturation: 1.15,
    },
  },
  build(fx) { draw(fx, false); },
  reduced(fx) { draw(fx, true); },
});
