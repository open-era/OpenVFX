import { clamp01, defineEffect, keys } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { laneArrows, laneCrossbar, laneRails, laneWash } from '../../shapes/lane-color-sweep.ts';

type Param = 'length' | 'width' | 'count' | 'rail' | 'lineWidth' | 'reach' | 'travel';
const duration = 1.5;

function sweep(fx: Fx<Param>, calm: boolean): void {
  const { length, width, count, rail, lineWidth, reach, travel } = fx.p;
  const power = Math.sqrt(fx.intensity);
  const finish = 0.09 + travel;
  const progress = (u: number): number => {
    const t = clamp01((u - 0.09) / travel);
    return t * (0.65 + 0.35 * t * (3 - 2 * t));
  };
  const front = (u: number): number => (progress(u) * 2 - 1) * (calm ? 0.12 : 1.045);
  const open = keys([0, 0], [0.08, 1], [0.8, 1], [0.93, 0]);
  const fold = keys([0, 0.45], [0.08, 1], [0.8, 1], [0.93, 0]);
  const lit = keys([0, 0], [0.09, 1], [finish, 1], [finish + 0.12, 0]);
  const halfHeight = width * 0.95;
  const span = length * 0.62;
  const halfLength = (u: number): number => span * fold(u);
  const size = [halfLength, (u: number) => halfHeight * open(u)] as const;
  const paint = { front, calm: calm ? 1 : 0, progress };
  const marks = Math.round(count);
  const flare = 0.92 + fx.rand.int(17) * 0.01;

  fx.shape(laneWash, {
    name: 'lane', space: 'ground', pos: [0, 0, 0.01], size, color: 'secondary', color2: 'accent', color3: 'primary', glow: 0, p: paint,
  });
  fx.shape(laneRails, {
    name: 'rails', space: 'ground', pos: [0, 0, 0.055], size, color: 'primary', color2: 'accent', color3: 'core', glow: 0.2,
    p: { ...paint, count: marks, rail },
  });
  fx.shape(laneArrows, {
    name: 'chevrons', space: 'ground', pos: [0, 0, 0.03], size, color: 'primary', color2: 'core', color3: 'accent', glow: 0,
    p: { ...paint, count: marks },
  });
  fx.shape(laneCrossbar, {
    name: 'line', space: 'ground', pos: [0, 0, 0.075], size: [halfLength, (u) => halfHeight * lit(u)],
    color: 'accent', color2: 'primary', color3: 'core', glow: 0.65,
    p: { front, width: lineWidth * (0.8 + 0.2 * power), reach, wake: 0.27 * flare * power },
  });
  // Arched 3D scanning light gate sweeping over the lane at the exact moving front position.
  const archH = calm ? 0.24 : Math.min(0.85, width * 0.45);
  fx.ribbon({
    name: 'line',
    space: 'ground',
    path: (s, u) => {
      const x = (front(u) / 1.24) * halfLength(u);
      const y = (s * 2 - 1) * (reach / 1.9) * halfHeight * lit(u);
      const z = 0.075 + Math.sin(s * Math.PI) * archH * lit(u);
      return [x, y, z];
    },
    width: (u) => lineWidth * span * 0.72 * (0.8 + 0.2 * power) * lit(u),
    taper: (s) => 0.55 + 0.45 * Math.sin(s * Math.PI),
    color: ['accent', 'core', 'accent'],
    alpha: (u) => (lit(u) > 0.04 ? 0.85 : 0),
    glow: 0.9,
    segments: 16,
  });
  fx.sound('sweep', { at: 0.09 * duration, pitch: 0.6 / travel, volume: 0.55 });
  fx.sound('sparkle', { at: finish * duration, pitch: 1.2, volume: 0.32 });
}

export default defineEffect({
  id: 'light.lane-color-sweep',
  title: 'Glowing lane color sweep',
  category: 'light',
  use: 'Center on a racing or rhythm lane to repaint it along +x when a player activates a boost or crosses a checkpoint.',
  find: {
    en: ['glowing line changing lane color', 'lane color change', 'boost strip activation', 'track recolor sweep', 'luminous checkpoint line'],
    zh: ['发光线改变车道颜色', '赛道变色', '加速带激活', '光线扫过跑道', '检查点光带'],
  },
  events: ['checkpoint', 'pickup.powerup'],
  timing: 'once', duration, extent: 3.5, extentMax: 4.65,
  kind: 'sweep', objects: ['rails'],
  params: {
    length: { default: 5.6, min: 3.4, max: 7.5, about: 'Length of the lane in world units.' },
    width: { default: 1.7, min: 1, max: 2.7, about: 'Distance between the two lane rails.' },
    count: { default: 5, min: 3, max: 9, about: 'Number of direction arrows and pairs of reflectors.' },
    rail: { default: 0.092, min: 0.055, max: 0.14, about: 'Weight of the guide rails and reflectors.' },
    lineWidth: { default: 0.045, min: 0.026, max: 0.072, about: 'Thickness of the luminous line relative to the lane length.' },
    reach: { default: 1.36, min: 1.05, max: 1.52, about: 'How far the line tips reach past the rails.' },
    travel: { default: 0.59, min: 0.36, max: 0.68, about: 'Fraction of the play spent crossing the lane before the new color holds.' },
  },
  variants: {
    turbo: { about: 'A fast orange to lime sweep for a narrow speed strip.', colors: ['#ffb834', '#de4521', '#84ff36'], params: { width: 1.25, travel: 0.37, count: 8 }, speed: 1.25 },
    capture: { about: 'A broad violet lane turns cyan as a team secures it.', colors: ['#e387ff', '#802acb', '#22e8ee'], params: { width: 2.5, count: 3, lineWidth: 0.065, travel: 0.67 } },
    divider: { about: 'A thin line switches the rails without arrows over an existing track.', parts: { chevrons: { off: true }, lane: { off: true } }, params: { rail: 0.13, lineWidth: 0.03, count: 7 } },
    trainGlow: { about: 'A passing head-lamp run that makes both rails glow in the red and cream livery of a train.', colors: ['#c8372d', '#ffd166', '#fff3d0'], glow: 1.5, parts: { rails: { colors: ['#ff2d1e', '#ffe066', '#fff7e0'], glow: 4 }, lane: { opacity: 0.25 }, chevrons: { colors: ['#ff2d1e', '#ffe066', '#fff3d0'] } }, params: { width: 1.6, rail: 0.14, count: 6, travel: 0.5 }, speed: 1.05 },
    nameplateUnderline: { about: 'A thin underline strip wipes from orange to violet beneath a nameplate.', colors: { secondary: '#ff8800', accent: '#8800ff', primary: '#ffbf66', core: '#fff0d0' }, params: { width: 1, length: 7.4, count: 3, lineWidth: 0.026, reach: 1.05 }, parts: { chevrons: { off: true }, rails: { off: true }, line: { stretch: [1, 0.24] }, lane: { stretch: [1, 0.46] } } },
  },
  build(fx) { sweep(fx, false); },
  reduced(fx) { sweep(fx, true); },
});
