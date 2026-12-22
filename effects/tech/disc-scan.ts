import { defineEffect, keys } from '../../core/index.ts';
import { scanHead, scanPlatter, scanTracks, scanWake } from '../../shapes/disc-scan.ts';

const turn = Math.PI * 2;

const reader = (calm: boolean): Parameters<typeof defineEffect>[0]['build'] => fx => {
  const { radius, lanes, hub, coverage, turns, passes, reach, width, spread, shoe } = fx.p as Record<
    'radius' | 'lanes' | 'hub' | 'coverage' | 'turns' | 'passes' | 'reach' | 'width' | 'spread' | 'shoe', number>;
  const size = radius * Math.sqrt(fx.intensity) / 0.8;
  const start = fx.rand.range(0, turn);
  const phase = (u: number) => start - (calm ? 0.08 * Math.sin(turn * u) : turn * Math.round(turns) * u);
  const sweep = (u: number) => turn * u * (calm ? 1 : Math.round(passes));
  const height = (u: number) => Math.min(reach, 0.79 - width) * Math.cos(sweep(u)) * (calm ? 0.2 : 1);
  const travel = (u: number) => -Math.sin(sweep(u));
  const close = { size: keys([0, 1], [0.22, 0.92], [0.72, 0], [1, 0]) };
  const discSlices: readonly [number, number][] = [
    [-0.2, 0.55], [-0.16, 0.63], [-0.12, 0.72], [-0.08, 0.81], [-0.04, 0.9], [0, 1],
  ];
  for (const [z, shade] of discSlices) {
    fx.shape(scanPlatter, {
      name: 'disc', size, close, facing: 'upright', pos: [0, 0, z * size],
      color: 'secondary', color2: 'primary', color3: 'accent',
      p: { hub, phase: u => phase(u) + 0.59, shade },
    });
  }
  fx.shape(scanTracks, {
    name: 'tracks', size, close, facing: 'upright', pos: [0, 0, 0.025 * size],
    color: 'primary', color2: 'accent', color3: 'core',
    p: { phase, lanes: Math.round(lanes), hub, coverage },
  });
  fx.shape(scanWake, {
    name: 'reflection', size, close, facing: 'upright', pos: [0, 0, 0.055 * size],
    color: 'accent', color2: 'primary', glow: 0.65,
    p: { height, travel, spread, width },
  });
  const headSlices: readonly [number, number, number][] = [
    [0.095, 0.62, 0], [0.13, 0.8, 0], [0.165, 1, 0.25],
  ];
  for (const [z, shade, glow] of headSlices) {
    fx.shape(scanHead, {
      name: 'lightBar', size, close, facing: 'upright', pos: [0, 0, z * size],
      color: 'accent', color2: 'core', color3: 'secondary', glow,
      p: { height, width, shoe, shade },
    });
  }
  fx.sound('hit', { volume: 0.12, pitch: 1.8 });
};

export default defineEffect({
  id: 'tech.disc-scan',
  title: 'Light bar scanning a rotating disc',
  category: 'tech',
  use: 'Centre on a data reader while it scans a spinning platter, then stop when the read completes.',
  find: {
    en: ['light bar scanning rotating disc', 'laser sweep across spinning disk', 'optical disc reader', 'rotating data platter scan line'],
    zh: ['光条扫描旋转圆盘', '激光扫描旋转光盘', '光盘读取器', '磁盘扫描线'],
  },
  events: ['ui.select'],
  timing: 'loop', duration: 3, release: 0.36,
  extent: 1.85, extentMax: 2.55,
  kind: 'sweep', objects: ['disc', 'tracks'],
  params: {
    radius: { default: 1.44, min: 0.9, max: 2, about: 'Radius of the recording surface in units.' },
    lanes: { default: 4, min: 2, max: 6, about: 'Number of concentric data lanes.' },
    hub: { default: 0.2, min: 0.13, max: 0.31, about: 'Radius of the spindle collar relative to the drawing box.' },
    coverage: { default: 0.55, min: 0.26, max: 0.86, about: 'Fraction of each lane filled by a recording.' },
    turns: { default: 1, min: 1, max: 3, about: 'Whole revolutions of the platter per cycle.' },
    passes: { default: 1, min: 1, max: 3, about: 'Complete return trips of the light bar per cycle.' },
    reach: { default: 0.68, min: 0.38, max: 0.75, about: 'Distance the light bar travels above and below the spindle.' },
    width: { default: 0.047, min: 0.028, max: 0.08, about: 'Half thickness of the illuminated stripe.' },
    spread: { default: 0.31, min: 0.15, max: 0.53, about: 'Length of the light reflected behind the moving stripe.' },
    shoe: { default: 0.087, min: 0.055, max: 0.12, about: 'Size of the reader shoes sliding along the rim.' },
  },
  variants: {
    quickRead: { about: 'A fine green beam makes fast return passes over tightly packed lanes.',
      colors: ['#2ede95', '#103d50', '#acff52'], params: { passes: 3, width: 0.03, lanes: 6, spread: 0.18 } },
    deepScan: { about: 'A broad amber band leaves a long reflection on a slow industrial reader.',
      colors: ['#ff993a', '#542247', '#ffde65'], speed: 0.65, params: { width: 0.078, spread: 0.5, hub: 0.28, lanes: 2 } },
    pocket: { about: 'A compact violet reader with short tracks spins twice per scan.',
      colors: ['#b891ff', '#42257d', '#ff77c1'], params: { radius: 0.96, turns: 2, coverage: 0.32, lanes: 3 } },
    greenRead: { about: 'A bold green scan line sweeps the platter and trails a long green reflection as it reads.',
      colors: ['#0a6b2e', '#031a0e', '#22dd55'], params: { width: 0.062, spread: 0.46, lanes: 3 } },
  },
  build: reader(false),
  reduced: reader(true),
});
