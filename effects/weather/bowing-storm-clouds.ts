import { defineEffect, keys } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { stormShelf } from '../../shapes/storm-shelf.ts';

type Controls = 'span' | 'sag' | 'thickness' | 'rolls' | 'churn' | 'descent' | 'scud';

function cloudPass(calm: boolean) {
  return function build(fx: Fx<Controls>) {
    const { span, sag, thickness, rolls, churn, descent, scud } = fx.p;
    const scale = Math.sqrt(fx.intensity);
    const phase = fx.rand.range(0, 6.28);
    const softness = fx.look.edge > 0.2 ? 1 : 0;
    const turn = churn * (calm ? 0.24 : 1);
    const dip = keys([0, 0], [0.17, 0.05], [descent, 1], [0.68, 0.94], [0.92, 0.12], [1, 0]);
    const mass = keys([0, 0], [0.14, 0.84], [0.3, 1], [0.7, 1], [0.85, 0.65], [0.97, 0]);
    // The high deck barely moves. Successive shelves bend further and a little later.
    for (const [name, at, altitude, breadth, drop, depth, offset] of [
      ['crown', 0, 2.16, 0.92, 0.22, 1, 0],
      ['bank', 0.12, 1.81, 1, 0.64, 1.08, 2.1],
      ['base', 0.25, 1.53, 0.86, 1, 0.92, 4.5],
    ] as const) {
      fx.shape(stormShelf, {
        name, at, dur: fx.duration - at, glow: 0,
        pos: u => [scale * 0.08 * Math.sin(phase + offset + turn * u), scale * (1.96 + (altitude - 1.96) * mass(u))],
        size: [u => span * breadth * scale * mass(u), u => 2.04 * scale * Math.pow(mass(u), 0.78)],
        color: name === 'crown' ? 'accent' : name === 'base' ? 'secondary' : 'primary',
        color2: name === 'base' ? 'primary' : 'secondary',
        color3: name === 'crown' ? 'core' : 'accent',
        p: {
          bow: u => drop * sag * (calm ? 0.58 + 0.22 * dip(u) : 0.08 + 0.92 * dip(u)),
          depth: thickness * depth, rolls: Math.round(rolls), phase: phase + offset,
          drift: u => u * turn * (1.2 - 0.4 * drop), softness,
          tone: fx.recoloured(name) ? 0 : 1,
        },
      });
    }
    const spread = keys([0, 0], [0.35, 0.7], [0.55, 1], [0.8, 0.5], [0.94, 0]);
    // Torn low strips are pushed out from beneath the deepest point of the bow.
    for (const side of [-1, 1]) {
      fx.shape(stormShelf, {
        name: 'scud', at: descent * fx.duration - 0.42 + side * 0.13, dur: 1.55,
        pos: u => [side * span * (0.16 + (calm ? 0.1 : 0.34) * u) * scale, (0.13 + side * 0.095 + u * 0.16) * scale],
        size: [u => span * scud * scale * 0.29 * Math.sqrt(spread(u)), u => 0.53 * scud * scale * spread(u)],
        rot: side * 0.09,
        color: 'secondary', color2: 'primary', color3: 'accent', glow: 0,
        p: { bow: 0.2, rolls: 5, phase: phase + side, drift: u => turn * u, softness, tone: fx.recoloured('scud') ? 0 : 1 },
      });
    }
    fx.sound('thunder', { at: descent * fx.duration - 0.3, pitch: 0.7, volume: 0.45 });
  };
}

export default defineEffect({
  id: 'weather.bowing-storm-clouds',
  title: 'Bowing storm clouds',
  category: 'weather',
  use: 'Place at ground level beneath a gathering storm as the dark cloud base bends low and pulls back up.',
  find: {
    en: ['dark clouds bowing toward ground', 'lowering storm clouds', 'sagging cloud bank', 'low shelf cloud', 'storm front dipping down'],
    zh: ['乌云压地', '低垂的积雨云', '黑云下沉', '弧形暴风云墙'],
  },
  events: ['weather.thunder'],
  kind: 'fog', objects: [],
  timing: 'once', duration: 3.8,
  center: [0, 1.7], extent: 3.45, extentMax: 4.3,
  params: {
    span: { default: 3.4, min: 2.65, max: 4.25, about: 'Half-width of the upper cloud bank.' },
    sag: { default: 0.82, min: 0.51, max: 0.89, about: 'How deeply the central rolls bow toward the ground.' },
    thickness: { default: 1, min: 0.74, max: 1.15, about: 'Vertical fullness of the three cloud shelves.' },
    rolls: { default: 7, min: 5, max: 8, about: 'Number of joined billows along each shelf.' },
    churn: { default: 2.6, min: 1, max: 4.5, about: 'How far the folds turn through the cloud bank.' },
    descent: { default: 0.52, min: 0.38, max: 0.62, about: 'Fraction of the pass before the clouds hang lowest.' },
    scud: { default: 1, min: 0.55, max: 1.4, about: 'Size of the trailing shreds just above the ground.' },
  },
  variants: {
    squall: { about: 'A fast narrow squall drives a deep pocket of cloud down to the ground.', speed: 1.4, params: { span: 2.7, rolls: 5, sag: 0.89, churn: 4.4 } },
    overcast: { about: 'A broad shallow ceiling lowers slowly without trailing wisps.', speed: 0.71, params: { span: 4.2, thickness: 0.8, sag: 0.54 }, parts: { scud: { off: true } } },
    dusk: { about: 'A violet storm catches the last copper light along its billows.', colors: ['#584876', '#221f42', '#c78175', '#ffdeb3'], params: { rolls: 8, thickness: 1.13, scud: 1.35 } },
    streaks: {
      about: 'Thin pale cloud streaks quiver on a brisk wind before drooping low over the ground.',
      colors: ['#b9c9e6', '#4b5a80', '#eef5ff', '#ffffff'],
      speed: 1.2,
      params: { span: 4.25, sag: 0.89, thickness: 0.74, rolls: 8, churn: 4.5, descent: 0.48, scud: 1.35 },
      parts: {
        crown: { stretch: [1.12, 0.36], offset: [0, 1.16] },
        bank: { stretch: [1.12, 0.38], offset: [0, 1.12] },
        base: { stretch: [1.12, 0.42], offset: [0, 1.02] },
      },
    },
  },
  build: cloudPass(false), reduced: cloudPass(true),
});
