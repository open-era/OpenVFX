import { defineEffect, ease } from '../../core/index.ts';
import { disc } from '../../shapes/basic.ts';
import { rollingTimber, trackVerge } from '../../shapes/wobbly-log-roll.ts';

const smooth = (t: number) => ease.smooth(Math.min(1, Math.max(0, t)));

export default defineEffect({
  id: 'ambient.wobbly-log-roll',
  title: 'Wobbly log rolls across a lane',
  category: 'ambient',
  use: 'Place at the centre of a lane as a loose tree trunk rolls from left to right across the player’s path.',
  find: {
    en: ['wobbly log rolls across lane', 'rolling log obstacle', 'tree trunk tumbling across road', 'wooden cylinder rolling trap'],
    zh: ['摇晃的圆木滚过跑道', '滚木障碍', '树干横滚过小路', '滚木陷阱'],
  },
  events: ['land'], timing: 'once', duration: 2.2,
  extent: 3.2, extentMax: 4.05, center: [0, 0.25],
  kind: 'debris', objects: ['lane', 'log'],
  params: {
    travel: { default: 1.92, min: 1.3, max: 2.4, about: 'Distance from the lane centre to either end of the crossing.' },
    radius: { default: 0.61, min: 0.43, max: 0.76, about: 'Radius of the sawn end of the trunk.' },
    length: { default: 2.5, min: 1.92, max: 3.1, about: 'Length of the log along its axis before projection.' },
    wobble: { default: 0.25, min: 0.06, max: 0.42, about: 'Rocking angle in radians as alternate ends touch down.' },
    flutes: { default: 10, min: 6, max: 15, about: 'Number of long bark ridges around the trunk.' },
    rollTime: { default: 1.84, min: 1.36, max: 2.04, about: 'Seconds the log takes to cross the lane.' },
    chips: { default: 6, min: 2, max: 12, about: 'Splinters thrown backwards on each knock.' },
  },
  variants: {
    oak: { about: 'A heavy oak trunk lumbers across the road, shedding plenty of bark.',
      colors: ['#af5829', '#53271d', '#ffc979'], params: { length: 3.1, radius: 0.74, rollTime: 2.04, chips: 11, wobble: 0.14 } },
    birch: { about: 'A slim silver birch spins quickly across an unmarked trail.',
      colors: ['#e2d7bc', '#524541', '#ffbc63'], params: { flutes: 15, radius: 0.45, rollTime: 1.4, travel: 2.3 }, parts: { lane: { off: true } } },
    crooked: { about: 'A short, knotty log rocks hard from end to end on a narrow lane.',
      params: { length: 1.94, wobble: 0.42, travel: 1.42, flutes: 6, chips: 9 }, speed: 1.12 },
  },
  build(fx) {
    const { travel, radius, length, wobble, flutes, rollTime, chips } = fx.p as Record<
      'travel' | 'radius' | 'length' | 'wobble' | 'flutes' | 'rollTime' | 'chips', number>;
    const phase = fx.rand.range(-0.52, 0.52);
    const knot = fx.rand.range(-0.2, 0.48);
    const reach = travel * (fx.reduced ? 0.39 : 1);
    const rock = wobble * (fx.reduced ? 0.2 : 1);
    const r = radius * Math.pow(fx.intensity, 0.14);
    const appear = (u: number) => smooth(u / 0.115) * smooth((0.976 - u) / 0.155);
    const x = (u: number) => reach * (2 * u - 1 + 0.023 * Math.sin(4 * Math.PI * u));
    const turn = (u: number) => phase + (x(u) + reach) / r;
    const rockPhase = (u: number) => u * Math.PI * 5 + phase;
    const tilt = (u: number) => 0.39 + rock * Math.sin(rockPhase(u));
    const facing = (u: number) => 0.66 + rock * 0.48 * Math.cos(rockPhase(u));
    const half = (u: number) => 0.5 * length * Math.sqrt(1 - facing(u) ** 2);
    const height = (u: number) => r * (0.84 + 0.48 * rock * Math.abs(Math.sin(rockPhase(u))));

    fx.shape(trackVerge, { name: 'lane', space: 'ground', dur: rollTime + 0.12,
      size: [travel * 0.87, u => 2.1 * appear(u)],
      color: 'secondary', color2: 'primary', glow: 0 });
    fx.shape(disc, { name: 'shadow', space: 'ground', dur: rollTime,
      size: [u => (half(u) + 0.67 * r) * appear(u), u => 0.5 * r * appear(u)],
      pos: u => [x(u), 0], rot: tilt, color: 'dark', color2: 'secondary', glow: 0,
      p: { hole: -0.2, radius: 0.92, bloom: 0 } });
    fx.shape(rollingTimber, { name: 'log', dur: rollTime,
      size: [u => (half(u) + 1.04 * r) * appear(u), u => 1.18 * r * appear(u)],
      pos: u => [x(u), height(u) * appear(u)], rot: tilt,
      color: 'primary', color2: 'secondary', color3: 'accent', glow: 0,
      p: { span: u => half(u) / r, slant: facing, roll: turn, flutes: Math.round(flutes), knot } });

    // A knock alternates between ends. Place each spray at that end in space,
    // leaving the detached splinters free to respond to the game's forces.
    for (let i = 1; i <= 4; i++) {
      const u = (i - phase / Math.PI) / 5;
      const end = i % 2 ? -1 : 1;
      const at = u * rollTime;
      fx.field({ name: 'splinters', at, count: Math.round(chips * fx.intensity), sprite: 'shard',
        from3d: { shape: 'box', at: [x(u) + end * half(u) * 0.65 - 0.42 * r, r * 0.12, end * facing(u) * length * 0.4],
          w: r * 0.54, h: r * 0.15, d: r * 0.5 },
        dir: 2.41, spread: 1.06, tilt: end * 0.36, speed: [1.9, 3.65], gravity: 10, drag: 1.3,
        spin: [-9, 9], life: [0.25, 0.39], size: [0.062, 0.116], aspect: [1.2, 2.1],
        sizeOver: t => 1 - t * t, color: ['accent', 'primary', 'secondary'], glow: 0 });
      fx.sound('hit', { at, volume: i % 2 ? 0.27 : 0.17, pitch: i % 2 ? 0.64 : 0.79 });
    }
  },
});
