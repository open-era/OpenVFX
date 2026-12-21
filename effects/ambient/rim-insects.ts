import { defineEffect, TAU } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { rimBeetle, vesselLip } from '../../shapes/rim-insects.ts';

type Controls = 'count' | 'radius' | 'depth' | 'lip' | 'bugSize' | 'shuffle' | 'legReach';

function procession(calm: boolean) {
  return function build(fx: Fx<Controls>): void {
    const { count, radius, depth, lip, bugSize, shuffle, legReach } = fx.p as Record<Controls, number>;
    const n = Math.max(3, Math.min(12, Math.round(count * Math.sqrt(fx.intensity))));
    const weight = Math.pow(fx.intensity, 0.16);
    const start = fx.rand.angle();
    const direction = fx.rand.sign();
    const spacing = TAU / n;
    const groupBeat = fx.rand.angle();
    const box = radius / 0.82;
    const thin = (e: number): number => Math.max(0, 1 - e / 0.78);
    const vanish = (e: number): number => Math.min(1, thin(e) * 3.5);
    fx.shape(vesselLip, {
      name: 'rim', size: [box, box * depth], color: 'primary', color2: 'secondary', color3: 'accent',
      p: { width: lip, depth: lip * 1.18 }, glow: 0,
      close: { p: { width: thin, depth: thin }, alpha: vanish },
    });

    for (let i = 0; i < n; i++) {
      const scout = i % 3 === 0;
      const home = start + spacing * (i + fx.rand.range(-0.105, 0.105));
      const phase = fx.rand.angle();
      const pace = 4 + fx.rand.int(4);
      const lane = fx.rand.range(-0.55, 0.55);
      const size = Math.min(bugSize * weight, 2.85 * radius / n) * fx.rand.range(0.85, 1.12) * (scout ? 1.1 : 1);
      const cycle = (u: number): number => TAU * u * (calm ? 1 : pace) + phase;
      // Each pause occupies a different stretch of the lip. Whole cycles keep the last step joined to the first.
      const angle = (u: number): number => home + direction * (calm ? 0.024 * Math.sin(cycle(u)) :
        TAU * u + shuffle * (Math.min(0.12 * spacing, 0.52 / pace) * Math.sin(cycle(u)) +
          0.095 * Math.sin(5 * TAU * u + groupBeat)));
      const stride = (u: number): number => Math.sin(cycle(u) * 3) * (calm ? 0.18 : 0.67 + 0.33 * Math.cos(cycle(u)));
      fx.shape(rimBeetle, {
        name: scout ? 'scouts' : 'beetles', size, glow: 0,
        pos: u => {
          const a = angle(u);
          const r = radius + box * lip * (lane + 0.24 * stride(u));
          return [r * Math.cos(a), depth * r * Math.sin(a)];
        },
        rot: u => {
          const a = angle(u);
          return Math.atan2(direction * depth * Math.cos(a), -direction * Math.sin(a)) + 0.1 * stride(u);
        },
        color: scout ? 'primary' : 'accent', color2: 'secondary', color3: scout ? 'accent' : 'core',
        p: { stepPhase: stride, reach: legReach, probe: u => Math.cos(2 * cycle(u)) },
        close: { size: e => Math.max(0, 1 - e / (0.47 + 0.15 * Math.sin(phase))) },
      });
    }
    fx.sound('charge', { loop: true, volume: 0.055, pitch: 1.65 });
  };
}

export default defineEffect({
  id: 'ambient.rim-insects', title: 'Tiny insects shuffling on a rim', category: 'ambient',
  use: 'Place at the centre of a pot, well or bowl to send little beetles in a stop-and-go procession around its lip.',
  find: {
    en: ['tiny insects shuffling on rim', 'bugs crawling around a bowl', 'beetles walking along a lip', 'ants circling a pot', 'insects on the edge of a well'],
    zh: ['小虫沿着边缘挪动', '碗沿上的小虫', '甲虫绕着罐口爬行', '沿井口爬行的蚂蚁'],
  },
  events: [], timing: 'loop', duration: 6, release: 0.5, extent: 2.14, extentMax: 2.93,
  kind: 'flock', objects: ['rim'],
  params: {
    count: { default: 8, min: 4, max: 12, about: 'Number of little insects around the opening.' },
    radius: { default: 1.68, min: 1.26, max: 2.32, about: 'Horizontal radius of the path along the rim.' },
    depth: { default: 0.68, min: 0.46, max: 1, about: 'Depth of the opening relative to its width, up to a top view.' },
    lip: { default: 0.049, min: 0.026, max: 0.081, about: 'Thickness of the rolled lip and room to wander across it.' },
    bugSize: { default: 0.37, min: 0.18, max: 0.46, about: 'Size of each beetle, limited by space between neighbours.' },
    shuffle: { default: 0.87, min: 0.15, max: 1.18, about: 'How sharply each insect brakes between scurries.' },
    legReach: { default: 0.66, min: 0.49, max: 0.88, about: 'How far the six jointed legs spread out from the shell.' },
  },
  variants: {
    antTrail: { about: 'Many tiny copper ants hurry around a narrow pot lip.', colors: ['#fc9c43', '#652832', '#dc4733'], speed: 1.38, params: { count: 12, bugSize: 0.2, lip: 0.029 } },
    pondSkaters: { about: 'A few long-legged blue insects patrol a wide, low pool.', colors: ['#3abac6', '#173066', '#c2f77a'], params: { count: 6, legReach: 0.87, radius: 2.08, depth: 0.48 } },
    jewelBeetles: { about: 'Large emerald beetles pause on a thick round gold rim.', colors: ['#efb544', '#153147', '#1dd4a1'], speed: 0.65, params: { count: 7, depth: 0.95, lip: 0.076, bugSize: 0.41, shuffle: 1.14 } },
    rimShadow: { about: 'Dark slate beetles creep like cast shadows around a wide pot rim.', colors: ['#4a5364', '#1c1f28', '#a6b4c6'], speed: 0.75, params: { count: 9, radius: 1.86, depth: 0.78, lip: 0.064, bugSize: 0.34, shuffle: 0.55, legReach: 0.7 } },
  },
  build: procession(false), reduced: procession(true),
});
