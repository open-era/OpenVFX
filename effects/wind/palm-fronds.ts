import { defineEffect } from '../../core/index.ts';
import { palmFrond } from '../../shapes/palm-frond.ts';

type Frame = Parameters<Parameters<typeof defineEffect>[0]['build']>[0];

function crown(fx: Frame, calm: boolean) {
  const p = fx.p;
  const count = Math.round(p.count!);
  const scale = p.length! * Math.sqrt(fx.intensity);
  const swing = p.rock! * (calm ? 0.16 : 1);
  const ripple = p.ripple! * (calm ? 0.12 : 1);
  const tau = Math.PI * 2;
  // Draw the high rear leaves first. The two long outside leaves bend down
  // towards the beach; shorter spears in the middle catch the wind last.
  for (let j = 0; j < count; j++) {
    const index = j % 2 === 0 ? Math.floor((count - 1 - j) / 2) : Math.floor((count + j) / 2);
    const position = index / (count - 1);
    const side = position * 2 - 1;
    const outer = Math.abs(side);
    const angle = Math.PI / 2 - side * p.spread! + fx.rand.range(-0.05, 0.05);
    const delay = p.lag! * position + 0.18 * Math.sin(index * 4.3);
    const phase = (u: number) => tau * u - delay;
    const drift = (u: number) => Math.sin(phase(u)) + 0.24 * Math.sin(2 * phase(u) - 0.7);
    const size = scale * (0.79 + 0.21 * outer + 0.045 * Math.sin(index * 3.7 + 1));
    const yaw = outer > 0.85 ? side * 0.42 : outer > 0.36 ? -side * 0.62 : (j % 2 ? 0.56 : -0.56);
    const crownZ = outer > 0.85 ? (side < 0 ? -0.18 : 0.20) : outer > 0.36 ? (side < 0 ? 0.24 : -0.24) : (j % 2 ? 0.16 : -0.16);
    const facing: readonly [number, number, number] = [Math.sin(yaw), 0.18 * (1 - outer), Math.cos(yaw)];
    fx.shape(palmFrond, {
      name: outer > 0.85 ? 'lowerFronds' : outer > 0.36 ? 'sideFronds' : 'spears',
      pos: [0, 0, crownZ], facing,
      dur: 4, size, rot: u => angle - swing * drift(u),
      color: j % 2 ? 'primary' : 'secondary', color2: j % 2 ? 'secondary' : 'primary',
      color3: 'accent', glow: 0.04,
      p: {
        bow: u => side * p.arch! + swing * 1.25 * Math.sin(phase(u) - 0.8),
        breadth: p.width! * (1 - 0.12 * outer), count: Math.round(p.leaflets!),
        phase: u => 2 * phase(u) + 0.2 * index, flutter: ripple,
        seed: index * 0.63, sweep: p.sweep!,
      },
      close: { size: u => Math.pow(Math.max(0, 1 - u * 1.25), 2) },
    });
  }
  fx.sound('wind' as Parameters<typeof fx.sound>[0], { loop: true, volume: 0.24 });
}

export default defineEffect({
  id: 'wind.palm-fronds',
  title: 'Palm leaves rocking in wind',
  category: 'wind',
  use: 'Place the shared base of these swaying palm fronds on the crown of a tropical tree.',
  find: {
    en: ['palm leaves rocking in wind', 'swaying coconut fronds', 'tropical canopy breeze', 'palm leaf rustle'],
    zh: ['棕榈叶随风摇摆', '椰树叶摇曳', '海风吹动棕榈树冠'],
  },
  events: [],
  timing: 'loop', duration: 4, release: 0.55,
  extent: 4.2, extentMax: 5.3, center: [0, 0.45],
  kind: 'strips', objects: [],
  params: {
    count: { default: 5, min: 5, max: 7, about: 'Number of palm fronds in the crown.' },
    length: { default: 2.7, min: 1.8, max: 3.45, about: 'Length of the outer fronds in world units.' },
    width: { default: 0.16, min: 0.115, max: 0.2, about: 'Reach of each leaflet across its rib.' },
    leaflets: { default: 10, min: 7, max: 12, about: 'Pairs of pointed leaflets per frond.' },
    spread: { default: 1.83, min: 1.45, max: 2.02, about: 'Angle in radians from the upright spear to either outside frond.' },
    arch: { default: 1.05, min: 0.45, max: 1.45, about: 'How high the ribs curve before their tips droop.' },
    rock: { default: 0.17, min: 0.05, max: 0.29, about: 'Angular excursion of each stem in the breeze.' },
    lag: { default: 0.8, min: 0.15, max: 4.8, about: 'Wind phase difference in radians across the crown.' },
    ripple: { default: 0.066, min: 0.02, max: 0.11, about: 'Strength of the flutter running out to each tip.' },
    sweep: { default: 0.63, min: 0.35, max: 0.91, about: 'How far the leaflets rake towards the tip.' },
  },
  variants: {
    windWave: {
      about: 'A gust crosses a full green crown, bending one palm leaf after another.',
      colors: ['#60b944', '#13674a', '#d4ee71'], speed: 1.3,
      params: { count: 7, lag: 4.65, rock: 0.21, ripple: 0.1, width: 0.135, spread: 1.95 },
    },
    stillMorning: {
      about: 'Upright young leaves stir slowly in the first light of day.',
      colors: ['#a5ca42', '#408141', '#ffe789'], speed: 0.65,
      params: { spread: 1.46, length: 2.1, arch: 0.57, rock: 0.07, leaflets: 8 },
    },
    sunset: {
      about: 'Long, drooping violet fronds frame a tropical sunset.',
      colors: ['#713872', '#302256', '#fc9266'],
      params: { spread: 2, length: 3.1, arch: 1.39, sweep: 0.87, leaflets: 12 },
    },
  },
  build(fx) { crown(fx, false); },
  reduced(fx) { crown(fx, true); },
});
