import { defineEffect } from '../../core/index.ts';
import { drumShell, drumSkin, drumLines } from '../../shapes/drumhead-lines.ts';

type DrumBuilder = Parameters<typeof defineEffect>[0]['build'];

function drum(fx: Parameters<DrumBuilder>[0], calm: boolean) {
  const { radius, tilt, depth, count, width, bend, angle, beats } = fx.p as Record<'radius' | 'tilt' | 'depth' | 'count' | 'width' | 'bend' | 'angle' | 'beats', number>;
  const size = radius * Math.sqrt(fx.intensity);
  const close = { size: (u: number) => Math.pow(Math.max(0, 1 - u * 1.18), 2) };
  const frame = { size, dur: 3, close, glow: 0 };
  const rear = [-0.55, -0.44, -0.33, -0.22, -0.11];
  for (const z of rear) {
    fx.shape(drumShell, {
      ...frame, name: 'shell', pos: [0, 0, size * depth * z], facing: 'upright',
      color: 'dark', color2: 'secondary', color3: 'dark', p: { tilt, depth },
    });
  }
  for (const z of rear) {
    fx.shape(drumSkin, {
      ...frame, name: 'drumhead', pos: [0, 0, size * depth * z], facing: 'upright',
      color: 'dark', color2: 'secondary', color3: 'dark', p: { tilt, depth },
    });
  }
  fx.shape(drumShell, {
    ...frame, name: 'shell', pos: [0, 0, 0], facing: 'upright', color: 'accent', color2: 'secondary', color3: 'core', p: { tilt, depth },
  });
  fx.shape(drumSkin, {
    ...frame, name: 'drumhead', pos: [0, 0, 0], facing: 'upright', color: 'primary', color2: 'secondary', color3: 'accent', p: { tilt, depth },
  });
  fx.shape(drumLines, {
    ...frame, name: 'lines', pos: [0, 0, size * depth * 0.06], facing: 'upright', color: 'accent', color2: 'primary', color3: 'core',
    p: {
      tilt, depth, count: fx.look.theme.pixel > 0 ? 3 + (count - 3) * 0.58 : count,
      width, angle, bend: bend * (calm ? 0.48 : 1),
      phase: (u) => calm ? 0.4 * Math.sin(2 * Math.PI * u) : 2 * Math.PI * Math.round(beats) * u,
    },
  });
  fx.sound('hit');
}

export default defineEffect({
  id: 'ambient.drumhead-lines',
  title: 'Shifting drumhead lines',
  category: 'ambient',
  use: 'Place at the centre of a drum to show a sustained rhythm as coloured lines rippling across the skin.',
  find: {
    en: ['colored lines shifting on drumhead', 'vibrating drum skin', 'percussion waves', 'musical stripes', 'drum resonance'],
    zh: ['鼓面彩色线条移动', '鼓皮振动', '节奏波纹', '鼓面共振'],
  },
  events: ['hit.heavy'],
  timing: 'loop', duration: 3, release: 0.48,
  extent: 1.65, extentMax: 2.12,
  kind: 'wave', objects: ['shell', 'drumhead'],
  params: {
    radius: { default: 1.55, min: 1, max: 2, about: 'Half the width of the drum and its hardware.' },
    tilt: { default: 0.62, min: 0.44, max: 0.76, about: 'How much of the top is seen from above.' },
    depth: { default: 0.39, min: 0.25, max: 0.55, about: 'Depth of the shell between the two hoops.' },
    count: { default: 7, min: 4, max: 9, about: 'Number of coloured stripes across the skin.' },
    width: { default: 0.44, min: 0.34, max: 0.56, about: 'Fraction of each stripe spacing occupied by paint.' },
    bend: { default: 0.24, min: 0.08, max: 0.36, about: 'Distance the standing waves pull each stripe from rest.' },
    angle: { default: 0.22, min: -1.4, max: 1.4, about: 'Direction of the lines across the head in radians.' },
    beats: { default: 2, min: 1, max: 4, about: 'Whole wave cycles in three seconds, rounded to the nearest beat.' },
  },
  variants: {
    bass: { about: 'Thick slow waves roll across a deep bass drum.', params: { count: 4, depth: 0.55, width: 0.5, beats: 1, bend: 0.32 }, hue: 80 },
    snare: { about: 'Fine rapid stripes cross a shallow snare at a steep angle.', params: { count: 9, angle: 1.21, depth: 0.25, beats: 4, bend: 0.13 }, hue: -65 },
    handDrum: { about: 'A small drum viewed from above carries diagonal ripples.', params: { radius: 1.1, tilt: 0.76, angle: -0.84, count: 5 }, hue: 160 },
  },
  build(fx) { drum(fx, false); },
  reduced(fx) { drum(fx, true); },
});
