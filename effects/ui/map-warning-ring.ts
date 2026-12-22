import { clamp01, defineEffect, ease, lerp, TAU } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { warningBand } from '../../shapes/map-warning-ring.ts';

const duration = 1.5;

function warn(fx: Fx, calm: boolean) {
  const {
    radius = 2, width = 0.1, start = 0.19, spread = 2.4, pulse = 0.05, beats = 2, echoWidth = 0.66,
  } = fx.p;
  const flat = fx.look.solid > 0;
  const reach = radius * Math.sqrt(fx.intensity);
  const beat = (u: number) => calm ? 0.5 : 0.5 - 0.5 * Math.cos(TAU * Math.round(beats) * clamp01(u / 0.88));
  const phase = fx.rand.range(0.95, 1.05);
  const bands = [
    { name: 'rim', inset: 0, weight: 1, role: 'primary', z: 0.03 },
    { name: 'lining', inset: 0.78, weight: 0.5, role: 'secondary', z: 0.09 },
    { name: 'echo', inset: 1.6, weight: echoWidth, role: 'accent', z: 0.16 },
  ] as const;

  for (const { name, inset, weight, role, z } of bands) {
    const at = calm ? 0 : inset * 0.07 * phase * (1 - start);
    const color = fx.recoloured(name) ? role : 'bad';
    const envelope = (u: number) => ease.out(clamp01(u * 14)) * ease.smooth(clamp01((0.96 - u) / 0.26));
    const size = (u: number) => {
      const travel = calm ? 0.8 : lerp(start, 1, 1 - (1 - u) ** spread);
      const release = ease.smooth(clamp01((0.94 - u) / 0.08));
      return reach * travel * (1 - pulse * (1 - beat(u))) * 1.3 * release;
    };
    const distance = (1 - inset * width) / 1.3;
    const thickness = (u: number) => width * weight * (0.78 + 0.55 * beat(u)) * envelope(u) / 1.3;
    const timing = { name, at, dur: duration - at, size, color, color2: color } as const;
    fx.shape(warningBand, {
      ...timing, space: 'ground', facing: 'floor', pos: (u) => [0, 0, z * envelope(u)],
      glow: 0.28, alpha: (u) => envelope(u) * (!flat && name === 'echo' ? 0.68 : 1),
      p: { radius: distance, width: thickness, wake: name === 'rim' ? 1.3 : 0.5 },
    });
  }
  fx.sound('pop', { pitch: 1.35, volume: 0.54 });
  fx.sound('pop', { at: 0.16, pitch: 1.04, volume: 0.4 });
}

export default defineEffect({
  id: 'ui.map-warning-ring',
  title: 'Map warning ring',
  category: 'ui',
  use: 'Center an expanding red circle on a threatened map position to warn teammates while keeping the terrain visible.',
  find: {
    en: ['expanding red warning map ring', 'danger circle', 'minimap alert', 'enemy position ping'],
    zh: ['地图红色预警圈', '危险区域', '小地图警报'],
  },
  events: ['attack.warning'],
  timing: 'once',
  duration,
  extent: 2.4,
  extentMax: 3.8,
  kind: 'rings',
  objects: [],
  params: {
    radius: { default: 2, min: 1, max: 3, about: 'Outer ring radius in map units at full expansion.' },
    width: { default: 0.1, min: 0.06, max: 0.16, about: 'Rim thickness relative to the radius.' },
    start: { default: 0.19, min: 0.1, max: 0.98, about: 'Fraction of the radius at the first beat.' },
    spread: { default: 2.4, min: 1.2, max: 4.5, about: 'Higher values push the rim outward sooner.' },
    pulse: { default: 0.05, min: 0, max: 0.32, about: 'Radial contraction between beats, 0 for smooth expansion.' },
    beats: { default: 2, min: 1, max: 4, about: 'Number of pulses during the warning, rounded to a whole number.' },
    echoWidth: { default: 0.66, min: 0.4, max: 1, about: 'Trailing circle thickness relative to the rim.' },
  },
  variants: {
    pulsing: {
      about: 'A red warning circle pulses three times around an immediate threat.',
      params: { start: 0.97, pulse: 0.28, beats: 3, width: 0.14 },
      parts: { echo: { off: true } },
    },
    rally: {
      about: 'A slow cyan ripple marks a safe rendezvous point.',
      colors: ['#20c7ff', '#96fff4', '#0784fe'], speed: 0.75,
      params: { width: 0.075, beats: 1, pulse: 0, spread: 1.45 },
    },
    caution: {
      about: 'A compact amber double ring flags a nearby hazard.',
      colors: ['#ff9200', '#ffd134', '#ff6725'],
      params: { radius: 1.4, width: 0.16, start: 0.48, echoWidth: 1 },
      parts: { lining: { off: true } },
    },
    greenAmber: {
      about: 'Green and amber rings pulse over a threatened map position.',
      colors: ['#22dd55', '#ffbf00', '#ff8a1f'],
      params: { radius: 2.15, width: 0.12, start: 0.88, spread: 2.2, pulse: 0.26, beats: 2, echoWidth: 0.7 },
    },
  },
  build(fx) { warn(fx, false); },
  reduced(fx) { warn(fx, true); },
});
