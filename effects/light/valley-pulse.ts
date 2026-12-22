import { clamp01, defineEffect, ease, keys } from '../../core/index.ts';
import type { Fx } from '../../core/types.ts';
import { valleyPulse } from '../../shapes/valley-pulse.ts';

function landscape(calm: boolean) {
  return function build(fx: Fx) {
    const { span, relief, breadth, travel, beats, count, grain } = fx.p as
      Record<'span' | 'relief' | 'breadth' | 'travel' | 'beats' | 'count' | 'grain', number>;
    const radius = span * Math.sqrt(fx.intensity);
    const phase = fx.rand.range(0.4, 6.2);
    const size = keys([0, 0], [0.08, radius * 0.91], [0.15, radius], [0.79, radius], [0.91, radius * 0.54], [0.97, 0]);
    const opening = keys([0, 0], [0.06, 0.1], [0.16, 1], [0.76, 1], [0.9, 0]);
    const beat = (u: number) => calm ? 0.67 + 0.12 * Math.sin(Math.PI * u) :
      0.5 - 0.5 * Math.cos(2 * Math.PI * beats * clamp01((u - 0.05) / 0.8));
    const front = (u: number) => -0.07 + travel * (calm ? 0.12 : 1) * (0.5 - ease.inOut(clamp01((u - 0.09) / 0.71)));
    const p = { relief, front, beat, breadth: (u: number) => breadth * opening(u), count: Math.round(count), phase, grain };
    // Two angled canyon walls open forward toward the viewer around the distant pass at z = -0.45.
    for (const side of [-1, 1] as const) {
      fx.shape(valleyPulse, {
        name: 'valley', size, facing: [-side * 0.42, 0.16, 1], pos: [0, 0, -0.45],
        color: 'secondary', color2: 'primary', color3: 'accent', glow: 0, p: { ...p, layer: 0, side },
      });
    }
    const waveZ = (off: number) => (u: number): [number, number, number] => [0, 0, (-0.07 - front(u)) * 1.8 + off];
    fx.shape(valleyPulse, {
      name: 'spill', size, facing: [0, 1.15, 1], pos: waveZ(-0.22),
      color: 'secondary', color2: 'primary', glow: 0.46, p: { ...p, layer: 1 },
    });
    const highlight = fx.look.backdrop === 'light' && !fx.recoloured('band') ? 'primary' : 'core';
    fx.shape(valleyPulse, {
      name: 'band', size, facing: [0, 1.05, 1], pos: waveZ(-0.08),
      color: 'primary', color2: 'accent', color3: highlight, glow: 0.33, p: { ...p, layer: 2 },
    });
    fx.shape(valleyPulse, {
      name: 'glints', size, facing: 'upright', pos: waveZ(0.08),
      color: 'accent', color2: 'core', glow: 0.68, p: { ...p, layer: 3 },
    });
    fx.sound('sweep', { at: 0.12, volume: 0.31, pitch: 0.78 });
    fx.sound('sparkle', { at: fx.duration * (0.05 + 0.4 / beats), volume: 0.2 });
  };
}

export default defineEffect({
  id: 'light.valley-pulse', category: 'light', title: 'Pulsing band across a valley',
  use: 'Place at the centre of a mountain pass when a wave of light rolls across the valley floor.',
  find: {
    en: ['pulsing bright band across valley', 'valley floor light pulse', 'glowing strip between mountains', 'light front crossing a pass'],
    zh: ['山谷间脉动的光带', '谷底光波', '山间横贯的亮带', '光浪扫过山谷'],
  },
  events: ['checkpoint', 'level.start'], timing: 'once', duration: 3.2, extent: 3, extentMax: 4.2,
  kind: 'sweep', objects: ['valley'], elemental: true,
  params: {
    span: { default: 3, min: 1.8, max: 4.2, about: 'Half the width of the valley view in units.' },
    relief: { default: 1, min: 0.56, max: 1.32, about: 'Height of the ridges above the pass.' },
    breadth: { default: 0.094, min: 0.047, max: 0.135, about: 'Half the band thickness as a fraction of the view radius.' },
    travel: { default: 0.17, min: 0.04, max: 0.44, about: 'Distance the front sweeps toward the viewer in view radii.' },
    beats: { default: 3, min: 1, max: 4, about: 'Number of light pulses during the crossing.' },
    count: { default: 12, min: 5, max: 19, about: 'Number of glints along the far edge, rounded to whole points.' },
    grain: { default: 0.016, min: 0.004, max: 0.052, about: 'Unevenness of the wave as it passes over rough ground.' },
  },
  variants: {
    frostSweep: { about: 'A broad white frost front sweeps from the far pass to the near bank.',
      colors: ['#b5edff', '#284568', '#ebfaff', '#ffffff'], params: { travel: 0.44, breadth: 0.13, beats: 1, count: 18, grain: 0.04 } },
    sundown: { about: 'Two golden pulses cross low foothills at dusk.',
      colors: ['#fa843d', '#48233f', '#ffc454', '#fff7c6'], params: { relief: 0.6, beats: 2, count: 6, breadth: 0.116 } },
    highPass: { about: 'A thin violet signal beats rapidly between steep peaks.',
      colors: ['#9953f4', '#241c56', '#f97cde', '#fff4ff'], params: { relief: 1.28, beats: 4, breadth: 0.052, travel: 0.05 } },
  },
  build: landscape(false), reduced: landscape(true),
});
