import { defineEffect, ease, fade, keys, ramp } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { brickLedge } from '../../shapes/brick-dust-breeze.ts';

type Control = 'grain' | 'span' | 'lift' | 'count' | 'speed' | 'width';

function breeze(fx: Fx<Control>, calm: boolean) {
  const p = fx.p;
  const travel = calm ? 0.45 : 1;
  const span = p.span;
  const grain = p.grain * (1 + 0.7 * fx.look.edge);
  fx.shape(brickLedge, {
    name: 'bricks', dur: 1.77, facing: 'upright', pos: [0, -0.36, -0.06], size: [span, 0.36],
    color: 'primary', color2: 'secondary', color3: 'accent', glow: 0,
    p: { open: keys([0, 0], [0.12, 1], [0.74, 1], [0.97, 0]) },
  });

  for (let i = 0; i < 2; i++) {
    const at = 0.09 + i * 0.31;
    const x = span * (-0.84 + 0.73 * i);
    const lift = travel * p.lift * (1 - 0.29 * i);
    const zSign = i === 0 ? 1 : -1;
    const source = { shape: 'line', from: [x, 0.025], to: [x + 0.64 * span, 0.025] } as const;
    fx.ribbon({
      name: 'gust', at, dur: 0.94, segments: 40,
      path: s => [
        x - 0.18 + s * (0.65 * span + p.speed * 0.83 * travel),
        0.09 + lift * (0.61 * s + 0.19 * Math.sin(6.28 * s) * s),
        zSign * (0.28 * s + 0.16 * Math.sin(6.28 * s) - 0.12),
      ],
      head: ramp(0, 1, ease.out), tail: keys([0, 0], [0.23, 0], [1, 1]),
      taper: s => Math.sin(Math.PI * s), width: keys([0, 0], [0.32, p.width * (1 + fx.look.edge)], [1, 0]),
      color: ['primary', 'accent', 'core'], glow: 0.12,
    });
    fx.sprites({
      name: 'grit', at: at + 0.06, from: source, count: p.count * fx.intensity, emit: 0.26,
      sprite: 'shard', size: [grain * 0.58, grain], aspect: [1, 1.55],
      sizeOver: keys([0, 0.48], [0.18, 1], [0.64, 0.85], [1, 0]),
      rot: [-3, 3], spin: [-6 * travel, 6 * travel],
      dir: 0.77, spread: 0.34, speed: [p.speed * 0.79 * travel, p.speed * 1.26 * travel],
      gravity: 2.95 * travel, life: [0.47, 0.89],
      depthOffset: (pt) => (pt.r[3] - 0.5) * 1.2 * (0.3 + 0.7 * pt.u) + zSign * 0.12,
      color: ['accent', 'primary', 'secondary'], glow: 0,
    });
    fx.sprites({
      name: 'powder', at: at + 0.12, from: source, count: p.count * 1.4 * fx.intensity, emit: 0.29,
      sprite: 'mote', size: [0.48 * grain, 1.13 * grain],
      dir: 0.36, spread: 0.24, speed: [p.speed * 0.56 * travel, p.speed * 0.98 * travel],
      gravity: -lift * 0.86, life: [0.69, 1.04], wobble: { amp: 0.063 * travel, freq: 2 },
      depthOffset: (pt) => (pt.r[3] - 0.5) * 1.4 * (0.25 + 0.75 * pt.u) + zSign * 0.1,
      alphaOver: fade(0.12, 0.48), color: ['primary', 'accent', 'core'], glow: 0.14,
    });
  }
  fx.sound('whoosh', { at: 0.08, volume: 0.25, pitch: 0.85 });
}

export default defineEffect({
  id: 'ambient.brick-dust-breeze',
  title: 'Breeze lifting brick dust',
  category: 'ambient',
  use: 'Place on a brick ledge when a breeze or a passing dash lifts loose grit to the right.',
  find: {
    en: ['breeze lifting grit off brick', 'windblown masonry dust', 'gust across a brick ledge'],
    zh: ['微风吹起砖墙上的砂砾', '砖墙扬尘', '风吹砖粉'],
  },
  events: ['dash'],
  timing: 'once', duration: 1.9, center: [0.38, 0.44], extent: 2.18, extentMax: 3.1,
  kind: 'grains', objects: ['bricks'],
  params: {
    span: { default: 1.52, min: 1.1, max: 1.9, about: 'Half the length of the brick ledge.' },
    count: { default: 19, min: 8, max: 36, about: 'Number of loose grains caught by each gust.' },
    grain: { default: 0.081, min: 0.055, max: 0.116, about: 'Radius of the larger grains.' },
    speed: { default: 2, min: 1.55, max: 2.4, about: 'Speed of the breeze along the ledge.' },
    lift: { default: 1.37, min: 0.65, max: 1.95, about: 'How sharply the breeze bends up and carries powder away.' },
    width: { default: 0.077, min: 0.038, max: 0.14, about: 'Thickness of the streaks of wind.' },
  },
  variants: {
    whisper: { about: 'A slow trickle of fine dust lifts from a sheltered sill.', speed: 0.72, params: { grain: 0.058, count: 10, lift: 0.71 } },
    terracotta: { about: 'A strong gust strips a sunbaked red brick wall.', colors: ['#de7945', '#743635', '#ffce89'], params: { count: 33, speed: 2.32, width: 0.12 } },
    rubble: { about: 'Large crumbs tumble off a short broken ledge.', parts: { powder: { off: true } }, params: { grain: 0.115, span: 1.16, speed: 1.84 } },
    crossGusts: {
      about: 'Faint pale particles drift along two crossing air currents with no ledge.',
      colors: ['#b8dced', '#7ba4bf', '#e6f3fa'],
      glow: 0.25,
      params: { span: 1.65, count: 28, grain: 0.068, speed: 2.25, lift: 1.05, width: 0.068 },
      parts: {
        bricks: { off: true },
        gust: { opacity: 0.5, rotation: -0.52, offset: [0.05, 0.85] },
        grit: { opacity: 0.55, size: 0.95, density: 1.2, rotation: -0.58, offset: [0.1, 0.88], delay: 0.02 },
        powder: { opacity: 0.52, size: 0.84, rotation: 0.28, offset: [-0.05, -0.25], delay: -0.04 },
      },
    },
    bookDust: {
      about: 'Soft pale dust puffs and fine motes bloom gently upward as if shaken off an old book.',
      colors: ['#e8dfc9', '#bfb39a', '#faf5e8'],
      speed: 0.72,
      scale: 1,
      glow: 0.04,
      params: { span: 1.52, count: 24, grain: 0.096, speed: 1.58, lift: 1.42, width: 0.045 },
      parts: {
        bricks: { off: true },
        gust: { off: true },
        grit: { opacity: 0.78, size: 0.82, density: 1.25, rotation: 0.18, offset: [0.02, 0.06], speed: 0.86 },
        powder: { opacity: 0.34, size: 3.15, density: 0.9, rotation: 0.16, offset: [-0.08, -0.02], delay: -0.05 },
      },
    },
    balustradeDust: {
      about: 'Warm limestone dust wisps and fine stone grit rise diagonally along a sloped carved balustrade.',
      colors: ['#d9c198', '#8b6f4e', '#f5e5c4'],
      speed: 0.85,
      scale: 1.12,
      glow: 0.06,
      params: { span: 1.84, count: 28, grain: 0.076, speed: 1.82, lift: 1.9, width: 0.092 },
      parts: {
        bricks: { off: true },
        gust: { opacity: 0.24, rotation: 0.32, offset: [-0.08, -0.22] },
        grit: { opacity: 0.88, size: 0.9, density: 1.25, rotation: 0.34, offset: [-0.08, -0.22], speed: 0.85 },
        powder: { opacity: 0.3, size: 1.95, density: 1.15, rotation: 0.34, offset: [-0.08, -0.22] },
      },
    },
    whitePowderPuffs: {
      about: 'Crisp white powder puffs and fine pale motes billow out and drift across a brisk breeze.',
      colors: ['#ffffff', '#b8cadb', '#eef6fc'],
      speed: 1.08,
      scale: 1.1,
      glow: 0.1,
      params: { span: 1.62, count: 28, grain: 0.092, speed: 2.32, lift: 1.1, width: 0.115 },
      parts: {
        bricks: { off: true },
        gust: { opacity: 0.26, offset: [0, 0.06] },
        grit: { opacity: 0.85, size: 0.92, density: 1.35, rotation: -0.14, offset: [0, 0.06], speed: 1.05 },
        powder: { opacity: 0.34, size: 2.55, density: 1.1, offset: [-0.05, 0.02] },
      },
    },
    sleevePuff: {
      about: 'A quick puff of yellow dust lifts off a sleeve and scatters into fine golden specks.',
      colors: ['#f3d91c', '#ac8509', '#fff05c'],
      speed: 1.46,
      scale: 0.78,
      glow: 0.04,
      params: { span: 1.1, count: 22, grain: 0.092, speed: 1.74, lift: 1.58 },
      parts: {
        bricks: { off: true },
        gust: { off: true },
        grit: { size: 0.95, opacity: 0.94, rotation: 0.1, speed: 1.22 },
        powder: { size: 3.2, opacity: 0.26, rotation: 0.26, delay: -0.06 },
      },
    },
    clayUpdraft: {
      about: 'Warm air lifts fine red clay dust into a slowly rising plume.',
      colors: ['#c46840', '#91452f', '#f4ad72'],
      speed: 0.72,
      glow: 0.04,
      params: { span: 1.16, count: 32, grain: 0.078, speed: 1.6, lift: 1.88 },
      parts: {
        bricks: { off: true },
        gust: { off: true },
        grit: { size: 0.8, opacity: 0.9, rotation: 1.03, offset: [0.36, 0.12] },
        powder: { size: 1.95, opacity: 0.26, density: 1.18, rotation: 1.17, offset: [0.36, 0.14], delay: -0.06 },
      },
    },
    craterDrift: {
      about: 'A column of sandy dust rises from a crater and bends to the right in the wind.',
      colors: ['#b88c64', '#77543e', '#e4c599'],
      speed: 0.78,
      glow: 0.04,
      params: { span: 1.1, count: 34, grain: 0.108, speed: 2.2, lift: 0.65 },
      parts: {
        bricks: { off: true },
        gust: { off: true },
        grit: { size: 1.42, opacity: 0.66, rotation: 1.12, offset: [0.24, -0.28] },
        powder: { size: 2.95, opacity: 0.24, rotation: 0.12, offset: [0.49, 0.41], delay: 0.24, speed: 1.16 },
      },
    },
    roofGrit: {
      about: 'Rippling gusts sweep dark gravel grit and fine dust low across a slate roof.',
      colors: ['#9aa0a8', '#4b5058', '#ddd6c8'],
      speed: 1.12,
      glow: 0.08,
      params: { span: 1.86, count: 34, grain: 0.078, speed: 2.35, lift: 0.72, width: 0.095 },
      parts: {
        gust: { opacity: 0.72 },
        grit: { opacity: 0.95, size: 1.05, density: 1.4, speed: 1.08 },
        powder: { opacity: 0.55, size: 0.85, density: 1.15 },
      },
    },
    wallSlideGrit: {
      about: 'A sliding scrape down a brick wall sheds a trail of sandy grit and fine dust.',
      colors: ['#ac7753', '#60463a', '#efbf85'],
      speed: 0.74,
      glow: 0.04,
      params: { span: 1.5, count: 20, grain: 0.09, speed: 1.68, lift: 0.7 },
      parts: {
        bricks: { rotation: -1.571, offset: [0.24, 0.58] },
        gust: { off: true },
        grit: { rotation: -1.571, offset: [0.24, 0.58], size: 1.04, speed: 0.86 },
        powder: { rotation: -1.571, offset: [0.24, 0.58], size: 0.77, opacity: 0.22, delay: 0.04 },
      },
    },
  },
  build(fx) { breeze(fx, false); },
  reduced(fx) { breeze(fx, true); },
});
