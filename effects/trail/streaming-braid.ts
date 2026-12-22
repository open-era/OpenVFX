import { defineEffect, keys, TAU } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { disc, glow } from '../../shapes/basic.ts';
import { plait } from '../../shapes/trail-streaming-braid.ts';

type Params = 'length' | 'radius' | 'width' | 'turns' | 'sway' | 'speed' | 'knot' | 'sparks';

function weave(fx: Fx<Params>, calm: boolean): void {
  const { length, radius, width, turns, sway, speed, knot, sparks } = fx.p;
  const k = Math.pow(fx.intensity, 0.25);
  const phase = fx.rand.angle();
  const gust = fx.rand.angle();
  const cycles = Math.round(speed);
  const angle = (u: number) => phase - (calm ? 0.08 * Math.sin(TAU * u) : TAU * cycles * u);
  const wave = (u: number) => gust - (calm ? 0.16 * Math.sin(TAU * u) : TAU * u);
  const soft = fx.look.edge > 0.2;
  const collapse = keys([0, 1], [0.22, 1.08], [0.77, 0], [1, 0]);

  fx.sprites({
    name: 'sparks', sprite: 'spark', rate: sparks * fx.intensity,
    from: { shape: 'disc', r: 0.6 * radius, at: [-length * 0.17, 0] },
    dir: Math.PI, spread: 0.72, speed: calm ? [0.45, 1] : [length * 0.78, length * 1.6],
    life: [0.28, 0.5], size: [0.046 * k, 0.086 * k], aspect: [1.25, 3],
    sizeOver: keys([0, 0.2], [0.22, 1], [1, 0]),
    color: ['core', 'accent', 'primary'], glow: 0.78,
    close: { size: keys([0, 1], [0.36, 0], [1, 0]) },
  });

  // Draw the far halves of all three threads first so each crossing can change hands.
  const strands = [
    ['sunThread', 'primary'],
    ['shadeThread', 'secondary'],
    ['gleamThread', 'accent'],
  ] as const;
  for (const plane of [0, 1]) {
    for (const [i, [name, color]] of strands.entries()) {
      fx.shape(plait, {
        name, pos: [-length / 2, 0], size: [length * 0.54, k],
        color, color2: 'core', glow: soft ? 0.18 : 0,
        p: {
          plane, phase: i * TAU / 3, turns, angle, radius, width, reach: 1,
          sway: sway * (calm ? 0.45 : 1), wave, loose: (i - 1) * 0.13,
        },
        close: {
          alpha: keys([0, 1], [0.55, 1], [0.78, 0], [1, 0]),
          p: {
            width: collapse, radius: collapse, sway: collapse,
            reach: keys([0, 1], [0.35, 0.68], [0.78, 0], [1, 0]),
          },
        },
      });
    }
  }

  const bead = knot * k;
  if (soft) {
    fx.shape(glow, {
      name: 'knot', size: bead * 2.8, color: 'accent', color2: 'primary',
      glow: 0.85, alpha: 0.74, close: { size: collapse },
    });
  }
  fx.shape(disc, {
    name: 'knot', size: [bead * 1.65, bead * 1.23], color: 'primary', color2: 'core',
    p: { hole: -0.1, radius: (u) => 0.66 + 0.055 * Math.sin(TAU * u) },
    glow: 0.36, close: { size: keys([0, 1], [0.54, 0.82], [0.9, 0], [1, 0]) },
  });
  fx.sound('whoosh', { volume: 0.38, pitch: 1.3 });
  fx.sound('sweep', { when: 'stop', volume: 0.24, pitch: 1.6 });
}

export default defineEffect({
  id: 'trail.streaming-braid',
  title: 'Streaming braid',
  category: 'trail',
  use: 'Attach the knot to a runner or flying companion facing right to stream three woven strands behind it until stopped.',
  find: {
    en: ['braided strands streaming back', 'woven ribbon trail', 'three strand braid', 'plaited wake', 'trailing silk'],
    zh: ['向后飘动的辫子', '交织丝带拖尾', '三股辫', '编织光带'],
  },
  events: ['buff.speed'],
  timing: 'sustained',
  duration: 2,
  attack: 0.14,
  release: 0.45,
  extent: 2.6,
  center: [-2.2, 0],
  extentMax: 3.65,
  elemental: true,
  kind: 'trail',
  objects: [],
  params: {
    length: { default: 4.4, min: 3.2, max: 5.5, about: 'Distance from the knot to the frayed tips.' },
    radius: { default: 0.42, min: 0.32, max: 0.55, about: 'Each strand swings this far from the centre line.' },
    width: { default: 0.16, min: 0.105, max: 0.22, about: 'Half the thickness of a single strand near the knot.' },
    turns: { default: 1.65, min: 1.05, max: 2.25, about: 'Full weaves from the knot to the trailing ends.' },
    sway: { default: 0.27, min: 0.04, max: 0.39, about: 'Sideways flutter of the loose ends.' },
    speed: { default: 2, min: 1, max: 3, about: 'Weaves passing the knot in two seconds, rounded to a whole number.' },
    knot: { default: 0.24, min: 0.15, max: 0.32, about: 'Size of the bright knot holding the ribbons together.' },
    sparks: { default: 25, min: 0, max: 56, about: 'Loose flecks shed each second, or 0 for none.' },
  },
  variants: {
    prismStream: {
      about: 'Cyan, pink and gold ribbons of light stream out from a bright point.',
      colors: ['#14dfff', '#ff51ae', '#ffc437'],
      glow: 2,
      params: { length: 4.7, radius: 0.55, width: 0.15, turns: 1.05, sway: 0.36, speed: 2, knot: 0.18, sparks: 0 },
    },
    lightRibbon: {
      about: 'A single pale blue ribbon fades behind a glowing dot.',
      colors: ['#409ef4', '#407bd8', '#a5f6ff'],
      glow: 1.2,
      params: { length: 5, radius: 0.32, width: 0.22, turns: 1.05, sway: 0.09, speed: 1, knot: 0.25, sparks: 0 },
      parts: {
        knot: { stretch: [0.83, 1] },
        sunThread: { stretch: [1, 0.46] },
        shadeThread: { off: true },
        gleamThread: { off: true },
      },
    },
    jumpScarf: {
      about: 'A scarlet scarf flares up and ripples behind a jumper.',
      colors: ['#e63836', '#af1c32', '#ff5341'],
      glow: 0,
      params: { length: 4, radius: 0.32, width: 0.22, turns: 1.05, sway: 0.39, speed: 1, sparks: 0 },
      parts: {
        knot: { off: true },
        sunThread: { stretch: [1, 1.8] },
        shadeThread: { off: true },
        gleamThread: { off: true },
      },
    },
    comet: {
      about: 'A long copper and gold wake with flying cinders for fast travel.',
      colors: ['#ff8629', '#b23152', '#ffdb55'],
      params: { length: 5.5, sparks: 54, speed: 3, turns: 1.35 },
    },
    silk: {
      about: 'A broad blue and lilac plait that drifts slowly behind a floating character.',
      colors: ['#87bfff', '#6564ca', '#ffc4ed'],
      params: { radius: 0.5, width: 0.21, speed: 1, turns: 1.12, sparks: 0 },
    },
    cord: {
      about: 'A tight green cord with a small clasp for a short sprint.',
      colors: ['#19bb85', '#126e78', '#bcff82'],
      params: { length: 3.4, radius: 0.32, width: 0.12, knot: 0.16, sway: 0.05, turns: 2 },
    },
    taillight: {
      about: 'A narrow red and amber light streak fading behind a glowing taillight for a bicycle or vehicle.',
      colors: ['#ff2e1f', '#ff8c2b', '#fff0b8'],
      glow: 1.5,
      params: { length: 5.4, radius: 0.32, width: 0.22, turns: 1.05, sway: 0.04, speed: 1, knot: 0.2, sparks: 0 },
      parts: {
        sunThread: { stretch: [1, 0.2] },
        shadeThread: { stretch: [1, 0.16] },
        gleamThread: { stretch: [1, 0.13] },
      },
    },
    thinHair: {
      about: 'Fine warm locks of hair stream back in long, thin, softly fading trails.',
      colors: ['#b07b42', '#7a4f2a', '#ffe2ae'],
      glow: 0,
      params: { length: 5.5, radius: 0.34, width: 0.105, turns: 1.05, sway: 0.35, speed: 1, knot: 0.15, sparks: 0 },
      parts: {
        knot: { off: true },
        sunThread: { stretch: [1, 0.62] },
        shadeThread: { stretch: [1, 0.54] },
        gleamThread: { stretch: [1, 0.46] },
      },
    },
    liquidThreads: {
      about: 'Thin glossy water threads twist and swirl behind a moving hand.',
      colors: ['#2ec4ff', '#1b62cf', '#a8eeff'],
      glow: 1.8,
      params: { length: 4.3, radius: 0.55, width: 0.12, turns: 2.25, sway: 0.36, speed: 3, knot: 0.2, sparks: 18 },
    },
  },
  build(fx) { weave(fx, false); },
  reduced(fx) { weave(fx, true); },
});
