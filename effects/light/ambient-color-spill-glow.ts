import { defineEffect, TAU } from '../../core/index.ts';
import type { Fx, Role } from '../../core/index.ts';
import { ambientSpill } from '../../shapes/ambient-spill.ts';

type SpillParam = 'radius' | 'depth' | 'separation' | 'bounce' | 'breath' | 'falloff' | 'focus';

function spill(fx: Fx<SpillParam>, calm: boolean) {
  const { radius, depth, separation, bounce, breath, falloff, focus } = fx.p;
  const flat = fx.look.solid > 0;
  const phase = fx.rand.angle();
  const tilt = fx.rand.range(-0.13, 0.13);
  const wave = (u: number) => calm ? 0 : Math.sin(phase + TAU * u);
  const fade = (e: number) => Math.pow(Math.max(0, 1 - e * (flat ? 2.8 : 1)), 2);

  function pool(name: string, color: Role, color2: Role, side: number, width: number,
    height: number, bend: number, strength: number) {
    const swell = (u: number) => (1 + breath * wave(u + side * 0.23)) *
      (flat && side > 0 ? Math.sqrt(strength) : 1);
    const bloom = name === 'hotspot';
    const spread = (u: number) => radius * depth * height * swell(u);
    // Solid pools shrink on release, so keep their bright patch seated in the wash.
    const lift = flat ? 0.12 : 0.38;
    const layerZ = bloom ? 0 : side === 0 ? 0 : side < 0 ? 0.015 : 0.03;
    fx.shape(ambientSpill, {
      name, color, color2,
      space: bloom ? undefined : 'ground',
      ...(bloom ? { facing: 'floor' as const } : {}),
      size: [(u) => radius * width * swell(u), spread],
      pos: (u) => [
        radius * side * (separation + breath * 0.4 * wave(u)),
        bloom ? spread(u) * lift : radius * depth * side * (tilt + breath * wave(u + 0.25)),
        layerZ,
      ],
      rot: tilt + side * 0.21,
      glow: flat ? 0 : 0.48,
      alpha: flat ? 1 : strength,
      p: { flat: flat ? 1 : 0, bend, falloff },
      close: flat ? { size: (e) => fade(e * (side ? 1.8 : 1.12)) } : { alpha: fade },
    });
  }

  pool('wash', 'secondary', 'primary', 0, 1, 1, 0.28, 0.52);
  pool('reflection', 'primary', 'secondary', -1, 0.68, 0.7, -0.38, 0.68);
  pool('bounce', 'accent', 'primary', 1, 0.68, 0.78, 0.3, bounce);
  pool('hotspot', 'primary', 'core', 0, focus, focus * 0.84, 0.18, 0.8);
  fx.light({
    name: 'wash', color: 'primary', radius: radius * 1.4, space: 'ground',
    intensity: (u) => (0.65 + 0.18 * wave(u)) * Math.min(fx.intensity, 2),
    close: { alpha: fade },
  });
  fx.sound('rise', { volume: 0.12, pitch: 0.76 });
}

export default defineEffect({
  id: 'light.ambient-color-spill-glow',
  title: 'Ambient Color Spill Glow',
  category: 'light',
  use: 'Place behind a luminous object to tint its surroundings with slowly shifting pools of reflected color.',
  find: {
    en: ['ambient color spill glow', 'colored bounce light', 'soft light bleed', 'diffuse backlight', 'pool of reflected light'],
    zh: ['环境溢光', '彩色反射光', '柔和背光', '漫射光晕'],
  },
  kind: 'glow',
  objects: [],
  events: ['objective'],
  timing: 'sustained',
  duration: 4,
  release: 0.68,
  extent: 2.3,
  extentMax: 3.7,
  params: {
    radius: { default: 2, min: 1, max: 2.6, about: 'Radius of the surrounding wash in units.' },
    depth: { default: 0.7, min: 0.32, max: 1, about: 'Vertical spread relative to the width.' },
    separation: { default: 0.31, min: 0.15, max: 0.5, about: 'Distance of the side reflections from the center.' },
    bounce: { default: 0.7, min: 0.32, max: 1, about: 'Strength of the accent reflection.' },
    breath: { default: 0.1, min: 0.02, max: 0.19, about: 'How far the light swells and drifts each cycle.' },
    falloff: { default: 2.3, min: 1.2, max: 4, about: 'How quickly each color fades towards its edges.' },
    focus: { default: 0.38, min: 0.2, max: 0.62, about: 'Width of the bright central patch.' },
  },
  variants: {
    underglow: {
      about: 'A low strip of light spilling out from under a sign.',
      params: { depth: 0.32, separation: 0.48, focus: 0.24 },
    },
    hearth: {
      about: 'A compact amber pool with a restless copper fringe.',
      colors: ['#ff982b', '#bc3d28', '#ef492f', '#fff1a8'],
      params: { radius: 1.4, depth: 0.92, breath: 0.18, focus: 0.52 },
    },
    moonlight: {
      about: 'A wide and nearly still patch of pale blue light.',
      colors: ['#75bfff', '#5359b7', '#79f3da', '#defaff'],
      params: { depth: 0.94, breath: 0.03, falloff: 1.4, focus: 0.61 },
    },
    chestLight: {
      about: 'A small centered light softly breathing on a chest.',
      colors: ['#7ae8c8', '#338a7e', '#b2f5df', '#f0fffb'],
      intensity: 0.82,
      params: { radius: 1.3, depth: 0.96, breath: 0.19, falloff: 2.1, focus: 0.52 },
      parts: { reflection: { off: true }, bounce: { off: true } },
    },
    sleeveSmears: {
      about: 'Two soft smears of cyan and pink light angle across a sleeve.',
      colors: ['#8344bc', '#13eeff', '#ff375c', '#ffcbdc'],
      intensity: 1.15,
      params: { radius: 1.46, depth: 0.32, separation: 0.31, bounce: 0.84, breath: 0.085, falloff: 2 },
      parts: { wash: { size: 0.62 }, hotspot: { off: true }, bounce: { size: 0.74 } },
    },
    tableZone: {
      about: 'A soft turquoise oval marks a play zone on the tabletop.',
      colors: ['#27d8cf', '#188fd5', '#50ecc0', '#48e7d5'],
      intensity: 0.74,
      params: { radius: 2.3, depth: 0.46, breath: 0.025, falloff: 1.2, focus: 0.62 },
      parts: { reflection: { off: true }, bounce: { off: true } },
    },
    warmTouch: {
      about: 'A soft red glow pulsing at the center where a warm object is touched.',
      colors: ['#ff3030', '#a51b1b', '#ff5a30', '#ffb89e'],
      intensity: 1.15,
      params: { radius: 1.5, depth: 0.9, breath: 0.17, falloff: 2.4, focus: 0.58 },
      parts: { reflection: { off: true }, bounce: { off: true } },
    },
  },
  build(fx) { spill(fx, false); },
  reduced(fx) { spill(fx, true); },
});
