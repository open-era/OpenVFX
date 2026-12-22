import { defineEffect, keys } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { tailPlume } from '../../shapes/tail-plume.ts';

function plumage(motion: number) {
  return (fx: Fx) => {
    const { count, length, width, spread, bend, twist, eye, mantle } = fx.p as Record<
      'count' | 'length' | 'width' | 'spread' | 'bend' | 'twist' | 'eye' | 'mantle', number>;
    const root = fx.rand.range(0, Math.PI * 2);
    const strength = Math.sqrt(fx.intensity);
    const pairs = Math.round(count);
    const vane = width * (1 - 0.14 * Math.max(0, pairs - 2));
    const envelope = keys([0, 0], [0.05, 0.72], [0.14, 1], [0.8, 1], [0.89, 0.68], [0.96, 0]);
    // The plume is a twisted 3D fan: every feather card is rolled around its quill and yawed
    // around the stream axis by angles that grow with its fan lane, so the quills stay pinned
    // together at the roots while the vanes sweep through depth, upper lanes toward the viewer
    // and lower lanes away. The root's depth shift keeps it at z = 0. The 2D view ignores facing
    // and depth and draws the same authored x, y and size.
    const fanRoll = Math.min(0.52, Math.max(0.18, twist * 0.085));
    const rootRoll = Math.min(0.32, Math.max(0.1, twist * 0.045));
    const yaw = Math.min(0.3, Math.max(0.12, twist * 0.05));
    const rollOf = (lane: number) => rootRoll + Math.abs(lane) * (fanRoll - rootRoll);
    const box = (radius: number, height: number, lane: number) => {
      const roll = rollOf(lane);
      const turn = lane * yaw;
      const c = Math.cos(turn);
      const s = Math.sin(turn);
      const rollC = Math.cos(roll);
      const rollS = Math.sin(roll);
      return {
        pos: (u: number): [number, number, number] => {
          const span = 0.465 * radius * envelope(u);
          return [span, 0, -span * s];
        },
        size: [(u: number) => 0.49 * radius * envelope(u), (u: number) => height * radius * envelope(u)] as const,
        facing: [rollC * s, -rollS, rollC * c] as [number, number, number],
      };
    };
    // Outside feathers lie behind the long central train. Each successive pair
    // catches the same travelling bend a little later than its neighbours.
    for (let i = pairs; i >= 0; i--) {
      for (const sign of i === 0 ? [1] : [-1, 1]) {
        const lane = sign * i / pairs;
        const reach = length * (1 - 0.25 * Math.abs(lane)) * fx.rand.range(0.97, 1.01);
        const phase = root + lane * 1.48 + fx.rand.range(-0.1, 0.1);
        const height = Math.abs(lane) * spread + bend * strength * 1.42 + vane * 1.3;
        fx.shape(tailPlume, {
          name: i === 0 ? 'train' : 'fan', ...box(reach / 0.93, height, lane),
          color: i === 0 ? 'accent' : 'primary', color2: 'secondary', color3: i === 0 ? 'core' : 'accent',
          p: { height, fan: lane * spread, bend: bend * strength, roll: twist, phase, motion,
            width: vane * (i === 0 ? 1.18 : 1) * (0.72 + 0.28 * strength), eye },
        });
      }
    }
    for (let j = -1; j <= 1; j++) {
      const height = Math.abs(j) * spread * 0.82 + bend * strength + width * 2.1;
      fx.shape(tailPlume, {
        name: 'coverts', ...box(length * mantle * (j === 0 ? 1.11 : 0.88), height, j * 0.82),
        color: 'secondary', color2: 'primary', color3: 'accent',
        p: { height, fan: j * spread * 0.82, bend: bend * 0.6 * strength, roll: twist * 0.43,
          phase: root + j * 0.65, motion, width: width * 1.85, eye: eye * 0.45 },
      });
    }
    fx.sound('whoosh', { volume: 0.26 });
  };
}

export default defineEffect({
  id: 'wind.twisting-tail-feathers',
  title: 'Twisting tail feathers',
  category: 'wind',
  use: 'Pin the roots to a flying bird or a feathered costume and point the long rolling plumes back along its flight path.',
  find: {
    en: ['long tail feathers twisting', 'bird tail plumage', 'streaming feather train', 'twisting peacock plumes', 'fluttering tail fan'],
    zh: ['长尾羽扭动', '鸟尾羽随风飘动', '孔雀尾翎', '长羽翻转', '尾羽摇曳'],
  },
  events: ['jump', 'dash'],
  timing: 'once', duration: 3,
  center: [1.75, 0], extent: 2.1, extentMax: 3.4,
  elemental: true, kind: 'strips', objects: ['fan', 'train', 'coverts'],
  params: {
    count: { default: 2, min: 1, max: 3, about: 'Pairs of outer feathers beside the central train.' },
    length: { default: 3.5, min: 2.5, max: 4.4, about: 'Reach of the central tail feather in units.' },
    width: { default: 0.084, min: 0.06, max: 0.115, about: 'Breadth of each open vane relative to its quill.' },
    spread: { default: 0.43, min: 0.24, max: 0.56, about: 'How far the outer quills fan away from the middle.' },
    bend: { default: 0.105, min: 0.04, max: 0.155, about: 'Depth of the travelling bend along the feather shafts.' },
    twist: { default: 5.3, min: 2.2, max: 8.5, about: 'Roll in radians from each bare quill to its feather tip.' },
    eye: { default: 0.9, min: 0.15, max: 1, about: 'Strength of the nested eye markings near each tip.' },
    mantle: { default: 0.36, min: 0.23, max: 0.52, about: 'Length of the short overlapping feathers covering the roots.' },
  },
  variants: {
    peacock: { about: 'A broad emerald display with bright gold eyes for a courtship fan.', colors: ['#1ec79f', '#163d86', '#ffcb51'], params: { count: 3, spread: 0.56, width: 0.104, eye: 1, twist: 3.2 } },
    swallow: { about: 'A slim pair of midnight side feathers flanks a long silver streamer in fast flight.', colors: ['#6282cf', '#302557', '#c0eaff'], params: { count: 1, length: 4.25, width: 0.061, spread: 0.28, eye: 0.18 }, speed: 1.32 },
    firebird: { about: 'Short flame-coloured plumes turn sharply in a rising gust.', colors: ['#f44224', '#a71550', '#ffcb39'], params: { length: 2.65, bend: 0.155, twist: 7.9, mantle: 0.48 }, speed: 1.2 },
    horseTail: { about: 'Many narrow dark chestnut strands fan wide with faint markings like a loose horse tail.', colors: ['#3d2114', '#1a0f0a', '#e8c58a'], params: { count: 3, length: 4.15, width: 0.06, spread: 0.56, bend: 0.14, twist: 8, eye: 0.15, mantle: 0.23 } },
  },
  build: plumage(1),
  reduced: plumage(0.12),
});
