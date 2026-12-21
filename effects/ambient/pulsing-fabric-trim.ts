import { defineEffect, fade, TAU } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { fabricTrim } from '../../shapes/ambient-pulsing-fabric-trim.ts';

type Param = 'span' | 'folds' | 'ripple' | 'sway' | 'trimWidth' | 'pulse' | 'glowReach' | 'beads' | 'glints' | 'drift';

// One heartbeat per loop, rising faster than it settles.
const beat = (u: number): number => (0.5 + 0.5 * Math.cos(TAU * (u - 0.42))) ** 3;

function panel(fx: Fx<Param>, calm: boolean) {
  const { span, folds, ripple, sway, trimWidth, pulse, glowReach, beads, glints, drift } = fx.p;
  const k = Math.sqrt(fx.intensity);
  const phase = fx.rand.angle();
  const surface = {
    folds: Math.round(folds), ripple, sway, trimWidth, glowReach, beads: Math.round(beads),
    phase, motion: calm ? 0.22 : 1,
  };
  const pulseCurve = (u: number) => Math.max(0, Math.min(1, pulse * beat(u)));
  const close = { size: (u: number) => Math.max(0, 1 - u * 1.05) ** 2 };
  const size = span * k;

  fx.shape(fabricTrim, {
    name: 'halo', size, dur: fx.duration, close, color: 'primary', color2: 'accent', color3: 'core', glow: 0.9,
    p: { ...surface, part: 2, pulse: pulseCurve },
  });
  fx.shape(fabricTrim, {
    name: 'cloth', size, dur: fx.duration, close, color: 'secondary', color2: 'primary', color3: 'accent', glow: 0,
    p: { ...surface, part: 0, pulse: pulseCurve },
  });
  fx.shape(fabricTrim, {
    name: 'trim', size, dur: fx.duration, close, color: 'primary', color2: 'core', color3: 'secondary', glow: 0.2,
    p: { ...surface, part: 1, pulse: pulseCurve },
  });
  fx.sprites({
    name: 'sparkles', sprite: 'spark', count: Math.max(1, Math.round(glints * fx.intensity)),
    at: 0.28, life: [0.26, 0.42],
    from: { shape: 'ring', r: 0.82 * size },
    speed: [0.10 * drift, 0.55 * drift],
    gravity: -0.4, drag: 0.5,
    size: [0.065 * k, 0.125 * k],
    sizeOver: fade(0.16, 0.45),
    color: ['core', 'primary', 'accent'], glow: 1,
    close: { size: (u: number) => Math.max(0, 1 - u * 1.4) ** 2 },
  });
  fx.sound('hum', { loop: true, volume: 0.14, pitch: 0.9 });
}

export default defineEffect({
  id: 'ambient.pulsing-fabric-trim',
  title: 'Pulsing fabric trim',
  category: 'ambient',
  use: 'Place over a cloth panel, banner or cloak so its glowing hem swells and pulses in a steady rhythm.',
  find: {
    en: ['pulsing orange trim on fabric', 'pulsing cloth trim', 'glowing fabric hem', 'pulsing banner border', 'illuminated cloth edge'],
    zh: ['布料上的橙色脉动边饰', '脉动布边', '发光布边', '布边灯光', '呼吸的衣边'],
  },
  events: ['ui.target', 'objective', 'charge.gather'],
  timing: 'loop',
  duration: 1,
  attack: 0,
  release: 0.5,
  extent: 2.05,
  extentMax: 2.65,
  kind: 'rim',
  objects: ['cloth'],
  params: {
    span: { default: 2.1, min: 1.5, max: 2.7, about: 'Half the size of the fabric panel in units.' },
    folds: { default: 5, min: 2, max: 9, about: 'Number of folds rippling down the cloth.' },
    ripple: { default: 0.62, min: 0.25, max: 1.05, about: 'Strength of the fold shading and ripple across the fabric.' },
    sway: { default: 0.03, min: 0.012, max: 0.045, about: 'How far the loose hem edges billow.' },
    trimWidth: { default: 0.115, min: 0.06, max: 0.15, about: 'Width of the trim band around the hem.' },
    pulse: { default: 0.8, min: 0.4, max: 1, about: 'How strongly the trim swells and heats at each pulse.' },
    glowReach: { default: 0.095, min: 0.05, max: 0.12, about: 'How far the glow spills beyond the cloth edge.' },
    beads: { default: 8, min: 4, max: 12, about: 'Number of studs spaced along the trim band.' },
    glints: { default: 22, min: 5, max: 44, about: 'Number of sparkles lifting off the trim at each pulse.' },
    drift: { default: 0.55, min: 0.18, max: 0.8, about: 'How fast the sparkles drift away from the trim.' },
  },
  variants: {
    ember: {
      about: 'A dark smouldering cloth with a fiery orange trim that pulses like embers.',
      colors: ['#ff7a1c', '#4c1d10', '#ffc46b'],
      params: { pulse: 1, trimWidth: 0.135, folds: 4, ripple: 0.72, beads: 7, glints: 26 },
    },
    royal: {
      about: 'A broad crimson velvet trim with a slow stately pulse and no sparkles.',
      colors: ['#e0384f', '#3c1028', '#ffb27a'],
      params: { trimWidth: 0.15, beads: 10, folds: 3, pulse: 0.9, glowReach: 0.115, glints: 5 },
      speed: 0.75,
      parts: { sparkles: { off: true } },
    },
    frostSilk: {
      about: 'A pale icy cloth with a narrow bright trim, quick ripples and a flurry of glints.',
      colors: ['#7ad9ff', '#22558f', '#d9f7ff'],
      params: { trimWidth: 0.075, folds: 8, ripple: 0.9, sway: 0.04, beads: 12, glints: 36, drift: 0.75, pulse: 0.65 },
      speed: 1.4,
    },
    steady: {
      about: 'A calm banner whose trim glow rests low and swells only faintly.',
      params: { pulse: 0.4, trimWidth: 0.09, glints: 8, folds: 6 },
      parts: { halo: { opacity: 0.6 } },
    },
  },
  build(fx) { panel(fx, false); },
  reduced(fx) { panel(fx, true); },
});
