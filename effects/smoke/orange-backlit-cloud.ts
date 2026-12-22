import { defineEffect, ease, fade, fall, keys, ramp } from '../../core/index.ts';
import { smokeLobes } from '../../blocks/smoke.ts';
import { smokeBank } from '../../shapes/smoke-bank.ts';

export default defineEffect({
  id: 'smoke.orange-backlit-cloud',
  title: 'Orange-backlit smoke cloud',
  category: 'smoke',
  use: 'Place over a burning wreck or a blast site to silhouette a rolling cloud of soot against the fire behind it.',
  find: {
    en: ['dark smoke cloud backlit orange', 'firelit black smoke', 'embers behind soot', 'orange rim light', 'billowing smoke silhouette'],
    zh: ['橙色逆光黑烟', '火光映照的烟云', '浓烟翻滚', '余烬烟尘'],
  },
  events: ['hit.heavy'],
  timing: 'once',
  duration: 2.2,
  extent: 2.4,
  extentMax: 3.1,
  kind: 'vapour',
  objects: [],
  params: {
    radius: { default: 1.85, min: 1.25, max: 2.35, about: 'Size of the cloud as it opens.' },
    spread: { default: 1, min: 0.65, max: 1.1, about: 'Width of the bank relative to its height.' },
    roll: { default: 1, min: 0.4, max: 1.9, about: 'Speed of the eddies turning through the soot.' },
    rim: { default: 0.14, min: 0.06, max: 0.32, about: 'Depth of the light catching the near folds.' },
    linger: { default: 0.48, min: 0.29, max: 0.64, about: 'Fraction of the play before the smoke starts breaking apart.' },
    count: { default: 20, min: 6, max: 42, about: 'Number of embers carried out of the cloud.' },
    buoyancy: { default: 2.5, min: 1, max: 4, about: 'Lift on loose embers.' },
  },
  variants: {
    furnace: { about: 'A wide bank with a bright lower lip and a shower of sparks for an open furnace.',
      params: { count: 40, spread: 1.1, rim: 0.3, roll: 1.6 }, colors: ['#ff5d0a', '#dc2405', '#ffdc65'] },
    moonlit: { about: 'A slow blue silhouette with no embers for a night scene.',
      colors: ['#648ed7', '#485599', '#c3f6ff'], speed: 0.72, params: { roll: 0.45, linger: 0.63 }, parts: { embers: { off: true } } },
    vent: { about: 'A narrow, fast puff of green smoke over a ruptured vent.',
      colors: ['#76d82a', '#36834a', '#e5ff83'], speed: 1.45, params: { spread: 0.66, radius: 1.3, count: 8, linger: 0.32 } },
    flareHaze: { about: 'A short, bright furnace flare that breaks apart early into pale thin haze.',
      colors: ['#ff6e0a', '#d63a06', '#ffc956'], speed: 1.2, glow: 1.25,
      params: { linger: 0.29, rim: 0.32, count: 42, buoyancy: 3.8, roll: 1.6, spread: 1, radius: 1.7 } },
  },
  build(fx) {
    const { radius, spread, roll, rim, linger, count, buoyancy } = fx.p;
    const size = radius * Math.sqrt(fx.intensity);
    const soft = fx.look.edge > 0.2;
    const drift = 0.08;
    smokeLobes(fx, '', { at: 0.065, duration: 2.03, radius: 0.59 * radius, spread: spread * 1.34,
      rise: 0.57, pos: [0, 0.025 * size], opacity: 0.62, lobes: 5 });
    for (const name of ['backlight', 'smoke'] as const) {
      const front = name === 'smoke';
      const tinted = fx.recoloured(name);
      fx.shape(smokeBank, {
        name, dur: 2.1,
        size: u => size * (0.24 + 0.76 * ease.outCubic(Math.min(1, u * 2.4)) + 0.12 * u),
        color: tinted ? 'primary' : 'gold', color2: tinted ? 'secondary' : 'bad', color3: tinted ? 'accent' : 'gold',
        glow: front ? 0 : 0.38,
        alpha: fade(0.08, soft ? (front ? 0.56 : 0.36) : 0.88),
        p: {
          bank: front ? 1 : 0, spread, roll, rim, drift: ramp(0, drift), softness: soft ? 1 : 0, tint: tinted ? 1 : 0,
          erosion: u => Math.pow(Math.max(0, (u - linger) / (1 - linger)), 1.65) * 1.15 + (front ? 0 : 0.04 * u),
        },
      });
    }
    fx.sprites({
      name: 'embers', sprite: 'mote', at: 0.09, emit: 0.9, count: Math.round(count * fx.intensity),
      life: [0.48, 1.08], speed: [size * 0.65, size * 1.48], spread: Math.PI * 2, dir: 0, drag: 2, gravity: -buoyancy,
      size: [0.038, 0.078], sizeOver: keys([0, 0.2], [0.18, 1], [0.65, 0.64], [1, 0]), alphaOver: fall(0.45),
      color: fx.recoloured('embers') ? ['accent', 'primary', 'secondary'] : ['gold', 'bad'], glow: 0.76,
    });
    fx.sound('boom' as Parameters<typeof fx.sound>[0], { volume: 0.46 });
  },
});
