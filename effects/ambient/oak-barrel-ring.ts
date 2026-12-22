import { defineEffect, ease, keys, TAU } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { cask, caskSolid, lightTrace, lightTraceSolid } from '../../shapes/oak-barrel-ring.ts';

type Params = 'size' | 'boards' | 'bow' | 'hoop' | 'tilt' | 'radius' | 'thickness' | 'travel' | 'ripple' | 'speed';

function mark(fx: Fx<Params>, calm: boolean) {
  const p = fx.p;
  const start = fx.rand.angle();
  const k = Math.sqrt(fx.intensity);
  const swell = keys([0, 0.12], [0.1, 0.96], [0.17, 1], [0.74, 1], [0.86, 0.65], [0.965, 0]);
  const size = (u: number) => p.size * swell(u);
  const barrelSolid = caskSolid(p.boards, p.bow, p.hoop);
  fx.mesh({
    name: 'barrel', geometry: barrelSolid, size,
    color: 'primary', color2: 'secondary', color3: 'accent', emissive: 0,
    fallback: {
      shape: cask,
      spec: {
        name: 'barrel', pos: u => [0, -0.49 * size(u)], size,
        color: 'primary', color2: 'secondary', color3: 'accent', glow: 0,
        p: { tilt: p.tilt, boards: Math.round(p.boards), bow: p.bow, hoop: p.hoop, grain: start },
      },
    },
  });
  const flat = fx.look.solid > 0;
  const gleam = fx.look.backdrop === 'light' ? 'primary' : 'core';
  for (const echo of [false, true]) {
    const phase = (u: number) => Math.max(0, Math.min(1, (u-0.09-(echo ? 0.1 : 0))*p.speed*1.7));
    const strength = keys([0, 0], [echo ? 0.26 : 0.16, 1], [0.57, 0.86], [0.82, 0]);
    const span = (u: number) => size(u)*0.63;
    const rad = (u: number) => p.radius*(1-(calm ? 0.04 : p.travel)*(1-ease.outCubic(phase(u))))*(echo ? 0.78 : 1);
    const traceSolid = lightTraceSolid(p.ripple, echo, Math.max(0.06, (p.thickness * (echo ? 0.65 : 1)) / Math.max(0.25, p.radius)));
    fx.mesh({
      name: echo ? 'echo' : 'ring', geometry: traceSolid,
      size: u => span(u) * rad(u),
      pos: u => [0, 0, (0.935 + (echo ? 0.008 : 0.004)) * size(u)],
      rot: u => start + (calm ? 0.1 : TAU*0.4)*phase(u),
      color: echo ? 'secondary' : 'accent', color2: echo ? 'accent' : gleam, color3: gleam,
      alpha: u => strength(u)*(flat ? 1 : echo ? 0.45 : 0.72),
      emissive: 0.45,
      fallback: {
        shape: lightTrace,
        spec: {
          name: echo ? 'echo' : 'ring', size: [span, u => span(u)*p.tilt],
          color: echo ? 'secondary' : 'accent', color2: echo ? 'accent' : gleam, color3: gleam,
          alpha: u => strength(u)*(flat ? 1 : echo ? 0.45 : 0.72),
          glow: 0.45,
          p: {
            radius: rad,
            width: p.thickness*k*(echo ? 0.65 : 1),
            angle: u => start + (calm ? 0.1 : TAU*0.4)*phase(u),
            ripple: p.ripple, broken: echo ? 1 : 0,
          },
        },
      },
    });
  }
  fx.sound('sparkle', { at: 0.24, volume: 0.16, pitch: 0.72 });
}

export default defineEffect({
  id: 'ambient.oak-barrel-ring',
  title: 'Faint ring on oak barrel',
  category: 'ambient',
  use: 'Mark a searchable cask with a faint expanding reflection centred on its lid.',
  find: {
    en: ['faint ring on oak barrel', 'barrel lid glimmer', 'wooden cask highlight', 'light ring on water'],
    zh: ['橡木桶上的微光环', '木桶盖反光', '水面光圈'],
  },
  events: ['ui.confirm'],
  timing: 'once', duration: 1.8,
  center: [0, -0.74], extent: 1.58, extentMax: 2.25,
  kind: 'rings', objects: ['barrel'],
  params: {
    size: { default: 1.5, min: 1, max: 2, about: 'Half-width of the barrel drawing in units.' },
    boards: { default: 7, min: 4, max: 12, about: 'Number of staves across the front.' },
    bow: { default: 0.1, min: 0.035, max: 0.2, about: 'Bulge of the staves at the waist.' },
    hoop: { default: 0.07, min: 0.04, max: 0.11, about: 'Half-width of each metal hoop.' },
    tilt: { default: 0.5, min: 0.32, max: 0.66, about: 'Perspective squash of the lid and reflected ring.' },
    radius: { default: 0.69, min: 0.42, max: 0.77, about: 'Final ring radius as a share of the lid.' },
    thickness: { default: 0.085, min: 0.04, max: 0.13, about: 'Breadth of the reflected light.' },
    travel: { default: 0.56, min: 0.2, max: 0.8, about: 'Share of the radius covered by the expanding light.' },
    ripple: { default: 0.006, min: 0, max: 0.05, about: 'Surface distortion, with 0 for a smooth circle.' },
    speed: { default: 1, min: 0.6, max: 1.8, about: 'Speed of the widening reflection.' },
  },
  variants: {
    water: {
      about: 'Place a faint blue light ring on the surface of still water.',
      parts: { barrel: { off: true } }, colors: ['#4083a7', '#3fbacf', '#89efff'],
      params: { tilt: 0.47, radius: 0.76, ripple: 0.017, thickness: 0.095, travel: 0.76, size: 2 },
    },
    cellar: {
      about: 'Warm honey oak and broad iron hoops for a cellar stash.',
      colors: ['#d68a47', '#522a20', '#b7ac95'], params: { boards: 5, hoop: 0.105, tilt: 0.4 },
    },
    frost: {
      about: 'Cold silver light runs quickly over a narrow frostbound cask.',
      colors: ['#7197cc', '#443777', '#adffff'], params: { speed: 1.7, bow: 0.045, thickness: 0.11, boards: 10 },
    },
    silverRing: {
      about: 'Faint silver ring brightening smoothly without a barrel.',
      parts: { barrel: { off: true } }, colors: ['#8a95a5', '#c5d0de', '#f2f7ff'],
      params: { tilt: 0.66, radius: 0.75, ripple: 0, thickness: 0.085, travel: 0.32, speed: 0.85, size: 1.9 },
    },
  },
  build: fx => mark(fx, false),
  reduced: fx => mark(fx, true),
});
