import { defineEffect, ease, fade, keys, TAU, type Fx } from '../../core/index.ts';
import { glow, ring } from '../../shapes/basic.ts';
import { brokenReflection, lanternBloom, skyLantern } from '../../shapes/lanterns-over-water.ts';

type Param = 'count' | 'size' | 'span' | 'height' | 'stagger' | 'reflection' | 'wash' | 'sway';

function release(fx: Fx<Param>, calm: boolean) {
  const { count, size, span, height, stagger, reflection, wash, sway } = fx.p;
  const n = Math.round(count);
  const soft = fx.look.solid === 0;
  const k = Math.sqrt(fx.intensity);
  const visible = keys([0, 0], [0.09, 1], [0.61, 0.98], [0.81, 0.72], [0.98, 0]);
  const gleam = fade(0.115, 0.52);
  const pool = keys([0, 0], [0.12, 1], [0.51, 1], [0.89, 0]);

  for (let i = 0; i < n; i++) {
    const lane = (2 * i) / (n - 1) - 1;
    const phase = fx.rand.range(0, TAU);
    const x = lane * span;
    const depth = i % 2 ? 0.76 : 1;
    const water = (1 - depth) * 1.25;
    const radius = size * depth * k;
    const climb = height * fx.rand.range(0.74, 1.03) * (calm ? 0.23 : 1);
    const at = stagger * ((i * 0.61 + 0.22) % 1);
    const dur = fx.duration - stagger + at * 0.08 - 0.08;
    const drift = (u: number) => x + sway * (calm ? 0.14 : 1) * Math.sin(phase + 5.3*u) * u;
    const pos = (u: number): [number, number] => [
      drift(u), water + radius * 0.75 + climb * u * (0.42 + 0.58 * u),
    ];
    const shimmer = (u: number) => 0.94 + (calm ? 0 : 0.06 * Math.sin(phase + 15 * u));

    fx.shape(lanternBloom, {
      name: 'ripples', at, dur, space: 'ground', pos: [x, water],
      size: [u => wash * depth * pool(u), u => wash * depth * 0.31 * pool(u)],
      color: 'primary', color2: 'accent', alpha: soft ? pool : 1, glow: 0.48,
      p: { wave: u => 0.2 + (calm ? 0.29 : 0.59) * ease.out(u) },
    });
    const length = (u: number) => reflection * depth * (0.51 + 0.49 * ease.out(u)) * gleam(u);
    fx.shape(brokenReflection, {
      name: 'reflections', at, dur, space: 'ground', pos: u => [drift(u), water - length(u)],
      size: [u => radius * 1.5 * gleam(u), length], alpha: soft ? gleam : 1,
      color: 'primary', color2: 'secondary', color3: 'core', glow: 0.5,
      p: { travel: u => (calm ? 0.15 : 1.85) * u + phase },
    });
    fx.shape(soft ? glow : ring, {
      name: 'aureoles', at, dur, pos, size: u => radius * visible(u) * (soft ? 2.3 : 1.16),
      color: 'accent', color2: 'primary', glow: 0.65, alpha: soft ? u => shimmer(u) * visible(u) : 1,
      p: soft ? { power: 2.1 } : { radius: 0.8, width: 0.117 },
    });
    fx.shape(skyLantern, {
      name: 'lanterns', at, dur, pos, size: u => radius * visible(u),
      color: 'primary', color2: 'secondary', color3: 'core', glow: 0,
      rot: u => (calm ? 0.025 : 0.14) * Math.cos(phase + 5.3 * u),
      p: { flame: shimmer },
    });
  }
  fx.sound('rise', { pitch: 0.82, volume: 0.36 });
  fx.sound('sparkle', { at: 0.54, pitch: 0.92, volume: 0.32 });
}

export default defineEffect({
  id: 'light.lanterns-over-water',
  title: 'Lanterns over water',
  category: 'light',
  use: 'Place at the waterline to release glowing paper lanterns above a lake at a festival.',
  find: {
    en: ['glowing lanterns rising over water', 'floating sky lanterns', 'paper lantern festival', 'lake reflections'],
    zh: ['湖面升起孔明灯', '天灯祈福', '水面灯影'],
  },
  timing: 'once',
  duration: 4.2,
  extent: 3.78,
  extentMax: 4.85,
  center: [0, 1.34],
  events: ['victory'],
  kind: 'reflect',
  objects: ['lanterns'],
  params: {
    count: { default: 4, min: 2, max: 4, about: 'Number of lanterns released together.' },
    size: { default: 0.65, min: 0.47, max: 0.86, about: 'Size of the paper envelopes and their lights.' },
    span: { default: 2.34, min: 1.72, max: 2.85, about: 'Half the width of the launch line.' },
    height: { default: 4.45, min: 2.55, max: 5.24, about: 'Distance the lanterns rise before disappearing.' },
    stagger: { default: 0.84, min: 0.18, max: 1.4, about: 'Seconds between the earliest and latest launch slots.' },
    reflection: { default: 1.13, min: 0.62, max: 1.65, about: 'Length of each reflected column of light.' },
    wash: { default: 1.32, min: 0.74, max: 2.1, about: 'Reach of the light spreading across the water.' },
    sway: { default: 0.36, min: 0.08, max: 0.68, about: 'Sideways drift as the lanterns rise.' },
  },
  variants: {
    waterBloom: {
      about: 'Low golden lanterns cast a broad wash of light across the water.',
      params: { count: 3, height: 2.55, size: 0.82, wash: 2.1, reflection: 1.62, stagger: 0.35, span: 1.86 },
      colors: ['#ffad36', '#d94324', '#ffe57a'],
    },
    wishes: {
      about: 'A pair of rose lanterns drift up slowly in a quiet ceremony.',
      params: { count: 2, span: 1.72, size: 0.86, stagger: 1.24, sway: 0.62 },
      colors: ['#ff618a', '#ba2865', '#ffc47a'], speed: 0.75,
    },
    procession: {
      about: 'A row of tiny jade lights lifts off in quick succession.',
      params: { count: 4, span: 2.8, size: 0.48, height: 5.1, stagger: 1.34, wash: 0.85 },
      colors: ['#42efbd', '#0975aa', '#e8ff86'], speed: 1.3,
    },
    skyStitch: {
      about: 'A wide row of small blue-white stitches lights across the sky and mirrors in the lake.',
      params: { count: 4, span: 2.85, size: 0.47, height: 4.3, stagger: 0.18, reflection: 1.65, wash: 1.2, sway: 0.08 },
      colors: ['#a9e6ff', '#3f5dff', '#ffffff'], speed: 0.85, glow: 1.3, intensity: 1.15,
    },
  },
  build(fx) { release(fx, false); },
  reduced(fx) { release(fx, true); },
});
