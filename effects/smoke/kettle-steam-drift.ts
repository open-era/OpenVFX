import { defineEffect } from '../../core/index.ts';

const pi = Math.PI;

function smooth(t: number) {
  const x = Math.min(1, Math.max(0, t));
  return x * x * (3 - 2 * x);
}

// Grow the pot about its lip so the jet never separates from the spout.
function pot(u: number, size: number) {
  return size * smooth(u / 0.09) * smooth((1 - u) / 0.2);
}

type Enamel = 'secondary' | 'accent' | 'primary' | 'core';

function kettle(size: number) {
  const stroke = (color: Enamel | Enamel[], line: (s: number) => [number, number], width: number, taper = (_s: number) => 1) => ({
    name: 'kettle', dur: 2.18, color, glow: 0, taper,
    path: (s: number, u: number): [number, number] => {
      const [x, y] = line(s);
      return [x * pot(u, size), y * pot(u, size)];
    },
    width: (u: number) => width * pot(u, size),
  });
  return [
    stroke(['secondary', 'accent', 'secondary'], s => [-0.88 - 0.45 * Math.cos(pi * s), -0.48 + 0.85 * Math.sin(pi * s)], 0.128),
    stroke(['secondary', 'primary', 'accent'], s => [-0.56 + 0.56 * s, -0.61 + 0.61 * smooth(s)], 0.32, s => 1 - 0.58 * Math.sin(s * 2.19)),
    stroke(['secondary', 'primary', 'primary', 'secondary'], s => [-1.46 + 1.16 * s, -0.55], 0.8,
      s => Math.min(1, 1.22 * Math.sqrt(Math.max(0, 4 * s * (1 - s))))),
    stroke('accent', s => [-1.25 + 0.74 * s, -0.18 + 0.078 * Math.sin(pi * s)], 0.106, s => 0.4 + 0.6 * Math.sin(pi * s)),
    stroke('secondary', s => [-0.88, -0.104 + 0.134 * s], 0.17, s => 0.45 + 0.55 * Math.sin(pi * s)),
    stroke('core', s => [-1.31 + 0.19 * s * s, -0.62 + 0.32 * s], 0.067, s => Math.sin(pi * s)),
  ];
}

// The narrow jet bends over into a clockwise roll centred on the receiving sprite.
function drift(s: number, u: number, reach: number, rise: number, curl: number, lane: number, motion: number): [number, number] {
  const t = Math.min(1, s / 0.58);
  const turn = Math.max(0, (s - 0.58) / 0.42);
  const phase = 3.6 * pi * t - 6.4 * motion * u + lane * 1.3;
  const wave = Math.sin(pi * t) * (0.14 * Math.sin(phase) + 0.13 * lane);
  const radius = curl * (1 + lane * 0.24 + 0.09 * motion * Math.sin(5 * u + lane)) * (1 - 0.81 * smooth(turn));
  const angle = turn * (5.5 + 0.55 * lane + 0.6 * motion * u);
  return [
    reach * (1 - Math.cos(t * pi / 2)) + radius * Math.sin(angle) - wave * (1 - t),
    rise * (1 - (1 - t) ** 2) + radius * Math.cos(angle) * smooth(t) + wave * t,
  ];
}

export default defineEffect({
  id: 'smoke.kettle-steam-drift',
  title: 'Kettle steam drift',
  category: 'smoke',
  use: 'Place the origin at a kettle spout and set reach and rise to curl a breath of steam around a nearby sprite.',
  find: {
    en: ['kettle steam drifting to sprite', 'tea kettle spout', 'hot vapor curling toward a character', 'waft of steam', 'teapot steam trail'],
    zh: ['水壶蒸汽飘向角色', '茶壶冒热气', '壶嘴白汽', '蒸气缭绕', '热气飘向精灵'],
  },
  events: ['debuff.clear'],
  timing: 'once',
  duration: 2.4,
  extent: 2.22,
  extentMax: 3.2,
  center: [0.54, 0.34],
  kind: 'vapour',
  objects: ['kettle'],
  params: {
    reach: { default: 1.95, min: 1.15, max: 2.8, about: 'Horizontal distance from the spout to the sprite.' },
    rise: { default: 0.88, min: 0.36, max: 1.55, about: 'Height of the sprite above the spout.' },
    curl: { default: 0.42, min: 0.25, max: 0.65, about: 'Radius of the roll as it wraps around the sprite.' },
    width: { default: 0.25, min: 0.13, max: 0.4, about: 'Thickness of the expanding steam strands.' },
    travel: { default: 0.56, min: 0.38, max: 0.72, about: 'Fraction of a breath spent reaching the end of the curl.' },
    count: { default: 14, min: 5, max: 26, about: 'Number of small clouds shed from the spout.' },
    puffSize: { default: 0.14, min: 0.08, max: 0.24, about: 'Radius of loose vapour near the jet.' },
    kettleSize: { default: 1, min: 0.68, max: 1.34, about: 'Size of the kettle measured from the lip of the spout.' },
  },
  variants: {
    simmer: { about: 'A small pot lets out a fine, slow thread of steam.', params: { width: 0.14, count: 6, kettleSize: 0.74, travel: 0.71, curl: 0.28 }, speed: 0.82 },
    rollingBoil: { about: 'A vigorous boil sends a broad, quick roll across the gap.', params: { width: 0.38, travel: 0.4, puffSize: 0.21, count: 25, curl: 0.58 }, speed: 1.18 },
    highShelf: { about: 'A close, high curl climbs to a sprite on a shelf above the kettle.', params: { reach: 1.22, rise: 1.54, curl: 0.34 }, colors: ['#77b9ce', '#48619c', '#f7cc83'] },
    clearCurl: { about: 'A thin, tall thread of steam climbs from a clear kettle, winds around a standing figure and thins out without a heavy veil.', params: { reach: 1.58, rise: 1.32, curl: 0.34, width: 0.15, travel: 0.7, count: 7, puffSize: 0.09, kettleSize: 1.12 }, parts: { billows: { size: 0.8 } }, colors: ['#9fe3d2', '#3d7f8c', '#f2fff7'], speed: 0.9 },
    giftWrapSweep: { about: 'A low, broad plume of steam sweeps sideways across a gift-wrapped surface in warm gold and red tones.', params: { reach: 2.6, rise: 0.36, curl: 0.36, width: 0.38, travel: 0.68, count: 24, puffSize: 0.2, kettleSize: 0.95 }, parts: { billows: { size: 1.15 } }, colors: ['#f3c969', '#e04b5a', '#fff3dc'], speed: 0.86 },
  },
  build(fx) {
    const { reach, rise, curl, width, travel, count, puffSize, kettleSize } = fx.p as Record<
      'reach' | 'rise' | 'curl' | 'width' | 'travel' | 'count' | 'puffSize' | 'kettleSize', number>;
    const soft = fx.look.edge > 0.2;
    const weight = Math.sqrt(fx.intensity);
    const steam = width * weight;
    const end = (u: number) => smooth((1 - u) / 0.28);
    for (const stroke of kettle(kettleSize)) fx.ribbon(stroke);

    // A loose bank of small clouds follows the bent jet. Only the fine spray is free to blow away.
    for (let i = 0; i < 7; i++) {
      const side = i % 2 ? 1 : -1;
      const span = 0.09 + i * 0.005;
      fx.ribbon({ name: 'billows', at: 0.16 + 0.094 * i, dur: 1.33 + travel * 0.26,
        path: (s, u) => {
          const t = 0.08 + (1 - (1 - u) ** 1.5) * (0.53 - i * 0.022) + (s - 0.5) * span;
          return drift(t, u, reach, rise, curl, 0.83 * side, 1);
        },
        taper: s => Math.sqrt(Math.max(0, 4 * s * (1 - s))),
        width: u => steam * Math.sin(pi * u) * (0.48 + 1.7 * u) * (soft ? 1.7 : 0.96) * end(u),
        color: side === 1 ? ['primary', 'core'] : ['secondary', 'primary'], alpha: soft ? 0.29 : 0.96, glow: 0.03 });
    }

    fx.sprites({ name: 'puffs', at: 0.13, count: count * fx.intensity, emit: 1.12, life: [0.42, 0.85],
      sprite: 'puff', dir: 0.97, spread: 0.46, speed: [0.51, 1.11], gravity: -0.8, drag: 0.85,
      size: [puffSize * 0.61, puffSize * 1.22], sizeOver: u => Math.sin(pi * u) ** 0.65 * (0.5 + u),
      color: ['core', 'primary', 'secondary'], alphaOver: u => (1 - u * u) * (soft ? 0.61 : 0.92), glow: 0.04 });

    for (const lane of [-1, 1, 0]) {
      const main = lane === 0;
      fx.ribbon({ name: main ? 'plume' : 'wisps', at: main ? 0.1 : lane < 0 ? 0.19 : 0.34, dur: main ? 2.13 : 1.86,
        path: (s, u) => drift(s, u, reach, rise, curl, lane, 1),
        head: u => 1 - (1 - Math.min(1, u / travel)) ** 1.45,
        tail: u => smooth((u - 0.39) / 0.61),
        width: u => steam * (main ? 1 : 0.54) * smooth(u / 0.16) * end(u),
        taper: s => (0.22 + 0.9 * Math.sin(pi * s) ** 0.8) * (1 + 0.19 * Math.sin(18 * s + lane)),
        color: main ? ['core', 'primary', 'core'] : lane < 0 ? ['primary', 'secondary', 'accent'] : ['accent', 'primary', 'accent'],
        alpha: soft ? main ? 0.81 : 0.48 : 1, glow: 0.09 });
    }
    fx.sound('whoosh', { at: 0.1, volume: 0.22, pitch: 1.3 });
  },
  reduced(fx) {
    const { reach, rise, curl, width, kettleSize } = fx.p as Record<'reach' | 'rise' | 'curl' | 'width' | 'kettleSize', number>;
    for (const stroke of kettle(kettleSize)) fx.ribbon(stroke);
    for (const lane of [-1, 1, 0]) {
      fx.ribbon({ name: lane === 0 ? 'plume' : 'wisps', at: 0.1, dur: 2.13,
        path: s => drift(s, 0.42, reach, rise, curl, lane, 0),
        width: u => width * (lane === 0 ? 1 : 0.5) * smooth(u / 0.35) * smooth((1 - u) / 0.43),
        taper: s => Math.sin(pi * s) ** 0.72, color: lane === 0 ? ['core', 'primary', 'core'] : ['secondary', 'accent'], glow: 0.05 });
    }
    fx.sound('whoosh', { at: 0.1, volume: 0.22, pitch: 1.3 });
  },
});
