import { defineEffect, keys } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { groundSilk, silkBreath } from '../../shapes/mist-web.ts';

type Param = 'radius' | 'depth' | 'spokes' | 'rings' | 'sag' | 'thread' | 'breaths' | 'height' | 'curl' | 'dew';

function weave(calm: boolean) {
  return function build(fx: Fx<Param>) {
    const { radius, depth, spokes, rings, sag, thread, breaths, height, curl, dew } = fx.p as Record<Param, number>;
    const size = radius * Math.sqrt(fx.intensity);
    const seed = fx.rand.range(0, 6.28);
    const phase = (u: number) => 2 * Math.PI * u * (calm ? 1 : Math.round(breaths));
    const swell = (u: number) => 0.61 - (calm ? 0.09 : 0.39) * Math.cos(phase(u) - 1.12);
    const close = { size: keys([0, 1], [0.12, 0.96], [0.74, 0], [1, 0]) };
    const vanish = { size: keys([0, 1], [0.27, 0], [1, 0]) };
    const flat = fx.look.solid > 0;

    fx.shape(groundSilk, {
      name: 'web', space: 'ground', size: [size * 1.16, size * 1.16 * depth], close,
      color: 'secondary', color2: 'primary', color3: 'core', glow: 0.54,
      p: { rays: Math.round(spokes), rows: Math.round(rings), sag, width: thread, phase, seed, surge: calm ? 0.2 : 1 },
    });
    // The centre exhales first; two smaller vents follow along the silk.
    for (const side of [-1, 1, 0]) {
      const lag = Math.abs(side) * fx.rand.range(0.52, 1.16);
      const breath = (u: number) => swell(u - lag / (2 * Math.PI * (calm ? 1 : Math.round(breaths))));
      const width = size * (side === 0 ? 0.52 : 0.34);
      const rise = size * height * (side === 0 ? 1 : 0.64);
      fx.shape(silkBreath, {
        name: 'mist', size: [width, rise], pos: [side * size * 0.43, rise * 0.11], close: vanish,
        color: 'secondary', color2: 'accent', color3: 'primary', alpha: flat ? 1 : 0.83, glow: 0.27,
        p: { seed: fx.rand.range(1, 13), phase: u => phase(u) - lag, swell: breath, curl: calm ? 0.06 : curl },
      });
    }
    fx.sprites({
      name: 'dew', sprite: 'mote', rate: dew * fx.intensity, life: [0.62, 1],
      from: { shape: 'box', w: 1.24 * size, h: 0.48 * depth * size },
      size: [0.019 * size, 0.039 * size], sizeOver: keys([0, 0], [0.25, 1], [0.64, 0.7], [1, 0]),
      speed: [0.02 * size, 0.1 * size], gravity: -size * height * (calm ? 0.16 : 0.84),
      color: ['primary', 'core', 'accent'], glow: 0.68, close: vanish,
    });
    fx.sound('rain', { loop: true, pitch: 0.64, volume: 0.08 });
  };
}

export default defineEffect({
  id: 'ambient.mist-web', title: 'Glowing ground web breathing mist', category: 'ambient',
  use: 'Place at the centre of a haunted floor trap where luminous silk exhales curling mist in slow pulses.',
  find: {
    en: ['glowing ground web breathing mist', 'luminous spiderweb on the floor', 'pulsing cobweb fog', 'mist rising from enchanted silk'],
    zh: ['发光蛛网吞吐雾气', '地面蜘蛛网', '脉动的蛛丝', '雾气升腾的魔法蛛网'],
  },
  events: ['weather.fog'], timing: 'loop', duration: 4, release: 0.72, elemental: true,
  kind: 'vapour', objects: ['web'], extent: 2.64, extentMax: 3.7,
  params: {
    radius: { default: 2.25, min: 1.45, max: 3, about: 'Reach of the web and its bank of mist.' },
    depth: { default: 0.57, min: 0.37, max: 0.92, about: 'Ground depth as a fraction of the web radius.' },
    spokes: { default: 9, min: 6, max: 13, about: 'Number of radial anchor threads.' },
    rings: { default: 4, min: 3, max: 6, about: 'Number of scalloped cross threads on each spoke.' },
    sag: { default: 0.19, min: 0.08, max: 0.31, about: 'How far each span bows in towards the centre.' },
    thread: { default: 0.022, min: 0.014, max: 0.032, about: 'Silk thickness relative to the web radius.' },
    breaths: { default: 2, min: 1, max: 3, about: 'Whole breaths of the web in four seconds.' },
    height: { default: 0.85, min: 0.53, max: 1.09, about: 'Height of the central vapour fold in web radii.' },
    curl: { default: 0.36, min: 0.12, max: 0.58, about: 'Sideways curl of the mist as it swells.' },
    dew: { default: 14, min: 5, max: 27, about: 'Glints lifted from the silk per second.' },
  },
  variants: {
    frostLace: { about: 'Fine ice-blue silk under a low veil of frost.', colors: ['#68cce8', '#3f599c', '#c3faff'], params: { spokes: 12, rings: 6, thread: 0.015, height: 0.56 } },
    venom: { about: 'A loose snare puffing tall, fast curls of poison.', colors: ['#b6f248', '#347755', '#d1ff91'], params: { spokes: 7, sag: 0.29, breaths: 3, height: 1.08, curl: 0.55 } },
    dormant: { about: 'A compact web taking a long quiet breath between ambushes.', scale: 0.76, params: { breaths: 1, rings: 3, depth: 0.85, dew: 6, thread: 0.029 }, parts: { dew: { off: true } } },
  },
  build: weave(false), reduced: weave(true),
});
