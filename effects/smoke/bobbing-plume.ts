import { defineEffect } from '../../core/index.ts';
import { bobbingPlume } from '../../shapes/bobbing-plume.ts';

const turn = Math.PI * 2;

export default defineEffect({
  id: 'smoke.bobbing-plume',
  title: 'Tiny bobbing plume',
  category: 'smoke',
  kind: 'vapour',
  objects: [],
  use: 'Place at a small vent or magic impact to let a curl of vapour bob upward twice and unravel.',
  find: {
    en: ['tiny blue plume bobbing up', 'little bouncing wisp', 'small rising curl of vapour', 'bobbing smoke puff'],
    zh: ['向上浮动的蓝色小烟羽', '轻轻起伏的烟气', '一小缕蓝烟', '飘起的烟卷'],
  },
  events: ['hit.light'],
  timing: 'once',
  duration: 1.35,
  elemental: true,
  extent: 0.78,
  center: [0, 0.61],
  extentMax: 1.15,
  params: {
    height: { default: 0.82, min: 0.55, max: 1.08, about: 'Distance the plume travels as it floats clear.' },
    radius: { default: 0.17, min: 0.12, max: 0.22, about: 'Breadth of the rounded crest.' },
    bob: { default: 0.115, min: 0.04, max: 0.16, about: 'Height of each little upward bounce.' },
    sway: { default: 0.095, min: 0.035, max: 0.15, about: 'Sideways reach of the winding stem.' },
    length: { default: 0.52, min: 0.38, max: 0.65, about: 'Length of the vapour trailing below the crest.' },
    beats: { default: 2, min: 1, max: 2.7, about: 'Number of bobs during the ascent.' },
    count: { default: 6, min: 3, max: 12, about: 'Number of loose flecks of mist near the foot.' },
  },
  variants: {
    blue: { about: 'A tiny azure plume with a buoyant double bounce for a cold vent.', colors: ['#238fff', '#1940bb', '#7cdeff'], params: { radius: 0.14, bob: 0.15, sway: 0.07 } },
    incense: { about: 'A long, narrow thread that unwinds slowly above incense.', speed: 0.72, params: { length: 0.65, radius: 0.12, beats: 1, count: 3, height: 1.04 } },
    bubblegum: { about: 'A squat pink curl that springs up quickly and sheds extra mist.', colors: ['#ff68ae', '#b03590', '#ffbfde'], speed: 1.3, params: { height: 0.56, radius: 0.22, count: 12, sway: 0.14 } },
    prism: {
      about: 'A multicolour plume whose amber and pink inner curls burn away to leave blue smoke alone.',
      colors: [{ at: 0, color: '#ff9a3c' }, { at: 0.25, color: '#ff4f9a' }, { at: 0.5, color: '#7d6bff' }, { at: 1, color: '#1c5fe8' }],
      params: { count: 10, length: 0.58 },
      parts: {
        plume: { colors: '#1c5fe8' },
        fold: { colors: ['#ff9a3c', '#ff4f9a'], speed: 1.6 },
        wisp: { colors: ['#ff4f9a', '#b36bff'], speed: 1.9 },
      },
    },
    tempo: { about: 'A tall amber incense coil that bobs briskly on the beat as it swirls upward, trailing a few warm flecks of mist.', speed: 1.05, colors: ['#ffb347', '#c2458f', '#ffe0b0'], params: { height: 1, radius: 0.13, bob: 0.14, sway: 0.15, length: 0.62, beats: 2.6, count: 7 } },
  },
  reduced(fx) {
    const { height, radius, length, sway } = fx.p as Record<'height' | 'radius' | 'length' | 'sway', number>;
    const bend = fx.rand.range(-0.7, 0.7) * sway;
    const k = Math.sqrt(fx.intensity);
    const breathe = (u: number) => u >= 0.94 ? 0 : Math.sin(Math.PI * u / 0.94) ** 0.7;
    for (const [name, weight, offset, color] of [
      ['plume', 2, 0, 'secondary'], ['fold', 1.35, -0.2, 'primary'], ['wisp', 0.48, -0.35, 'accent'],
    ] as const) {
      fx.ribbon({
        name, color, dur: 1.27, alpha: u => Math.min(1, breathe(u) * 3), width: u => weight * radius * k * breathe(u),
        path: (s, u) => [k * breathe(u) * (bend * Math.sin(turn * s) + offset * radius * Math.sin(Math.PI * s)),
          k * (height * 0.3 * u + s * length * breathe(u))],
        taper: s => Math.sqrt(4 * s * (1 - s)) * (0.22 + 1.28 * s * s),
      });
    }
    fx.sound('hit', { volume: 0.09 });
  },
  build(fx) {
    const { height, radius, bob, sway, length, beats, count } = fx.p as Record<'height' | 'radius' | 'bob' | 'sway' | 'length' | 'beats' | 'count', number>;
    const phase = fx.rand.range(-0.55, 0.55);
    const side = fx.rand.range(-1, 1) < 0 ? -1 : 1;
    const k = Math.sqrt(fx.intensity);
    const open = (u: number) => 1 - Math.pow(1 - Math.min(1, u / 0.19), 3);
    const fade = (u: number) => Math.min(1, Math.max(0, (0.95 - u) / 0.38));
    const half = length / 1.56;
    const rise = (u: number) => height * (u + 0.065 * Math.sin(turn * u)) + length * open(u) * (0.78 - 0.5 * fade(u))
      + bob * (0.78 - 0.78 * Math.cos(turn * beats * u));
    for (const [name, weight, offset, bottom, middle, top] of [
      ['plume', 1, 0, 'secondary', 'secondary', 'primary'],
      ['fold', 0.67, -0.22, 'primary', 'primary', 'accent'],
      ['wisp', 0.22, -0.4, 'accent', 'core', 'accent'],
    ] as const) {
      fx.shape(bobbingPlume, {
        name, dur: 1.28, size: u => k * half * open(u) * fade(u),
        pos: u => [0, k * rise(u)], color: bottom, color2: middle, color3: top,
        p: {
          phase: u => turn * beats * u * 0.72 + phase,
          bend: side * sway / half, offset: side * offset, weight,
          breadth: u => radius / half * (1 + 0.11 * Math.sin(turn * beats * u + phase)),
        },
      });
    }
    fx.sprites({
      name: 'mist', sprite: 'puff', count: count * fx.intensity, emit: 0.24, life: [0.44, 0.72],
      from: { shape: 'disc', r: radius * 0.4, at: [0, length * 0.14] }, speed: [0.06, 0.22], gravity: -3.4 * height,
      size: [radius * 0.26, radius * 0.53], sizeOver: u => Math.sin(Math.PI * u),
      color: ['accent', 'primary', 'secondary'], alphaOver: u => 0.8 * (1 - u * u), glow: 0.09,
    });
    fx.sound('hit', { volume: 0.09 });
  },
});
