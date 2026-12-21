import { defineEffect, ease } from '../../core/index.ts';
import { inkStreamer } from '../../shapes/ink-streamer.ts';

type Brush = Parameters<Parameters<typeof defineEffect>[0]['build']>[0];

function unfurl(fx: Brush, calm: boolean) {
  const { length, breadth, billow, lines, bleed, pressure, flutter } = fx.p as Record<'length' | 'breadth' | 'billow' | 'lines' | 'bleed' | 'pressure' | 'flutter', number>;
  const size = length * Math.sqrt(fx.intensity);
  const phase = fx.rand.range(0, Math.PI * 2);
  const rise = (v: number) => ease.outCubic(Math.max(0, Math.min(1, v)));
  const reveal = (u: number) => rise(u / 0.27) * rise((0.95 - u) / 0.28);
  const cloth = {
    breadth, lines: Math.round(lines), pressure,
    wave: billow * (calm ? 0.55 : 1),
    phase: (u: number) => phase + (calm ? 0.16 : flutter) * u,
    reach: (u: number) => 0.44 + 0.64 * reveal(u),
    bleed: (u: number) => bleed * (0.25 + 0.75 * rise((u - 0.13) / 0.55)),
  };
  const ink = {
    ...cloth,
    reach: (u: number) => Math.min(cloth.reach(u), 0.44 + 0.64 * rise((u - 0.055) / 0.37)),
  };
  // A continuous length of silk, folded at either end of the central span.
  // Pivot the wings at the seams so the tips recede without shearing the ink.
  const scale = (u: number) => size * rise((0.95 - u) / 0.17);
  const turn = 0.16 + cloth.wave * 0.85;
  const lift = 0.72 * size;
  const panels = [-0.32, 0, 0.32].map(hinge => ({
    hinge,
    common: {
      dur: 2.4, size: [(u: number) => scale(u) * (hinge === 0 ? 0.4 : 0.68), scale] as const, glow: 0,
      facing: [Math.sign(hinge) * turn, 0, 1] as const,
      pos: (u: number) => [hinge * scale(u), lift, scale(u) * cloth.wave * Math.cos(cloth.phase(u))] as const,
    },
  }));
  // Draw each pass across the whole span before laying pigment over the seams.
  for (const { common, hinge } of panels) fx.shape(inkStreamer, {
    ...common, name: 'streamer', color: 'primary', color2: 'accent', color3: 'core',
    p: { ...cloth, hinge, pass: 0 },
  });
  for (const { common, hinge } of panels) fx.shape(inkStreamer, {
    ...common, name: 'hem', color: 'secondary', color2: 'core', p: { ...cloth, hinge, pass: 3 },
  });
  for (const { common, hinge } of panels) fx.shape(inkStreamer, {
    ...common, name: 'bleedingEdges', color: 'secondary', color2: 'accent', p: { ...ink, hinge, pass: 1 },
  });
  for (const { common, hinge } of panels) fx.shape(inkStreamer, {
    ...common, name: 'brushLines', color: 'secondary', color2: 'primary', p: { ...ink, hinge, pass: 2 },
  });
  fx.sound('whoosh');
}

export default defineEffect({
  id: 'ambient.ink-streamer',
  title: 'Blurred ink lines on a streamer',
  category: 'ambient',
  use: 'Play above a heavy strike to unfurl a battle streamer as wet brush lines bleed into the waving fabric.',
  find: {
    en: ['blurred ink lines on streamer', 'bleeding brush strokes on silk', 'wet ink ribbon', 'painted swallowtail banner'],
    zh: ['飘带上晕开的墨线', '丝带墨迹', '水墨飘带', '燕尾旗墨染'],
  },
  events: ['hit.heavy'],
  timing: 'once',
  duration: 2.4,
  center: [0, 1.512],
  extent: 2.1,
  extentMax: 2.7,
  kind: 'sweep',
  objects: ['streamer', 'hem'],
  params: {
    length: { default: 2.1, min: 1.45, max: 2.7, about: 'Half the span of the unfurled ribbon in scene units.' },
    breadth: { default: 0.25, min: 0.18, max: 0.32, about: 'Width of the cloth relative to its span.' },
    billow: { default: 0.24, min: 0.09, max: 0.34, about: 'Height of the travelling fold in the silk.' },
    lines: { default: 3, min: 2, max: 4, about: 'Number of brush tracks running along the cloth.' },
    bleed: { default: 0.72, min: 0.22, max: 1, about: 'How far wet pigment spreads past the bristles.' },
    pressure: { default: 0.88, min: 0.5, max: 1.18, about: 'Width of the dark centre of each brush stroke.' },
    flutter: { default: 7, min: 2, max: 12, about: 'Distance the wave travels in radians during the unfurl.' },
  },
  variants: {
    parchment: { about: 'Two broad sepia strokes soak into a slowly lifting paper banner.', colors: ['#ffdb8c', '#512934', '#d28a48'], params: { lines: 2, pressure: 1.16, billow: 0.11, flutter: 3 } },
    festival: { about: 'A long scarlet streamer flutters quickly with four fine lines of dye.', colors: ['#fb445d', '#481b60', '#ffc458'], params: { length: 2.55, flutter: 11, lines: 4, pressure: 0.65 } },
    soaked: { about: 'A short blue pennant carries heavy ink plumes that run together.', colors: ['#78cdec', '#1c207b', '#5e83cc'], params: { length: 1.6, breadth: 0.32, bleed: 1, pressure: 1.15 } },
  },
  build(fx) { unfurl(fx, false); },
  reduced(fx) { unfurl(fx, true); },
});
