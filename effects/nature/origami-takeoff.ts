import { clamp01, defineEffect, ease, TAU } from '../../core/index.ts';
import type { Fx, Vec3 } from '../../core/index.ts';
import { flightFold } from '../../shapes/origami-takeoff.ts';

const duration = 2.6;

function build(fx: Fx) {
  const { count, size, span, spacing, climb, unfold, beats, wake } = fx.p as
    Record<'count' | 'size' | 'span' | 'spacing' | 'climb' | 'unfold' | 'beats' | 'wake', number>;
  const calm = fx.reduced;
  const strength = Math.pow(fx.intensity, 0.18);
  const launch = 0.07 + unfold * 0.72;
  const birds = Math.round(count);
  for (let i = birds - 1; i >= 0; --i) {
    const lead = i === 0;
    const row = Math.ceil(i / 2);
    const side = i % 2 ? -1 : 1;
    const at = i * 0.085;
    const dur = duration - 0.15 - 0.055 * i;
    const radius = size * (lead ? 1 : row === 1 ? 0.82 : 0.67) * strength * fx.rand.range(0.96, 1.04);
    const x = side * (row === 1 ? 1.24 : row === 2 ? 0.68 : 0) * spacing;
    const y = 0.16 - row * 0.74 + fx.rand.range(-0.05, 0.05);
    const reach = (lead ? 1.04 : row === 1 ? 1.18 : 0.33) * fx.rand.range(0.9, 1.1);
    const height = climb * (lead ? 1 : 0.87) * fx.rand.range(0.95, 1.05);
    const rate = beats * fx.rand.range(0.92, 1.08);
    const open = (u: number) => ease.smooth(clamp01((u - 0.07) / unfold));
    const flight = (u: number) => clamp01((u - launch) / (1 - launch));
    const beat = (u: number) => calm ? 0.26 * Math.cos(flight(u) * Math.PI) : Math.cos(flight(u) * TAU * rate);
    const position = (u: number): [number, number] => {
      const f = flight(u);
      const run = f * f * (calm ? 0.31 : 1);
      const bob = calm ? 0 : 0.095 * (1 - beat(u)) * (1 - f);
      return [x + side * reach * run, y + height * (0.6 * f + 0.4 * f * f) * (calm ? 0.32 : 1) + bob - 0.1 * Math.sin(open(u) * Math.PI)];
    };
    // 3D-first: the paper flock is a wedge in space. The leader flies ahead, the flanking birds fan out toward
    // their own side in depth as they climb, and each folded-paper plate faces out along its line of flight.
    // The 2D view keeps the exact x/y and rot it always drew; only world z and the facing differ per bird.
    const fanZ = lead ? 0.14 : side * (row === 1 ? 0.42 : 0.5);
    const driftZ = (lead ? 0.28 : side * 0.26) * (calm ? 0.3 : 1);
    const swayZ = calm ? 0 : 0.08 * radius;
    const depth = (u: number): number => {
      const f = flight(u);
      return fanZ + driftZ * f * f + swayZ * (1 - beat(u)) * Math.sin(open(u) * Math.PI) * (1 - 0.6 * f);
    };
    const yaw = lead ? 0 : side * (row === 1 ? 0.42 : 0.32);
    const lean = lead ? 0.28 : 0.2 + 0.03 * row;
    const facing: Vec3 = [Math.sin(yaw) * Math.cos(lean), Math.sin(lean), Math.cos(yaw) * Math.cos(lean)];
    const appear = (u: number) => ease.outCubic(clamp01(u / 0.105));
    const depart = (u: number) => ease.smooth(clamp01((1 - u) / 0.31));
    fx.ribbon({
      name: 'slipstream', at, dur, segments: 16,
      path: (s, u) => {
        const su = Math.max(launch, u - (1 - s) * 0.31);
        const [px, py] = position(su);
        const tail = 1 - s;
        return [px - side * radius * tail * 0.76, py - radius * tail * 0.38, depth(su) + side * radius * tail * 0.42];
      },
      width: u => wake * radius * Math.sin(Math.PI * flight(u)) * depart(u) * (calm ? 0.42 : 1),
      taper: s => s * (2 - s), color: ['secondary', 'primary', 'core'], glow: 0.28,
    });
    fx.shape(flightFold, {
      name: lead ? 'leader' : 'flock', at, dur,
      pos: (u: number): [number, number, number] => {
        const [px, py] = position(u);
        return [px, py, depth(u)];
      },
      facing,
      size: u => radius * appear(u) * depart(u) * (1 - 0.2 * flight(u)),
      rot: u => side * (0.05 + 0.34 * open(u) - 0.18 * flight(u) + (calm ? 0 : 0.05 * beat(u))),
      color: lead ? 'core' : 'primary', color2: 'secondary', color3: lead ? 'primary' : 'accent',
      p: { open, beat, span, facing: side },
    });
    fx.sprites({
      name: 'snippets', at: at + launch * dur, from: { shape: 'disc', at: [x, y], r: radius * 0.3 },
      flight: { from3d: { shape: 'sphere', at: [x, y, depth(launch)], r: radius * 0.3 } },
      sprite: 'shard', count: 5 * fx.intensity, speed: [0.4, 1.35], gravity: 2.4, drag: 1.2,
      life: [0.4, 0.84], size: [radius * 0.045, radius * 0.095], spin: [-5, 5],
      sizeOver: u => (1 - u * u) * (1 - u * u), color: ['core', 'accent', 'secondary'],
    });
  }
  fx.sound('sparkle', { at: 0.09, volume: 0.26, pitch: 1.24 });
  fx.sound('whoosh', { at: launch * (duration - 0.15), volume: 0.34, pitch: 1.52 });
}

export default defineEffect({
  id: 'nature.origami-takeoff', title: 'Origami birds unfold into flight', category: 'nature',
  use: 'Play at a released wish to open folded paper into a flock of cranes that beat their wings and climb away.',
  find: {
    en: ['origami birds unfold into flight', 'paper cranes take off', 'folded paper spreads wings', 'release a flock of origami birds'],
    zh: ['折纸鸟展开翅膀飞起', '千纸鹤展翅高飞', '放飞纸鹤', '折纸群鸟起飞'],
  },
  events: ['charge.release', 'spawn'], kind: 'figure', objects: ['leader', 'flock'], elemental: true,
  timing: 'once', duration, center: [0, 0.68], extent: 2.85, extentMax: 3.65,
  params: {
    count: { default: 3, min: 2, max: 5, about: 'Number of birds, including the leader.' },
    size: { default: 1.1, min: 0.82, max: 1.32, about: 'Half length of the leading sheet in units.' },
    span: { default: 1, min: 0.74, max: 1.16, about: 'Reach of the wing tips from their hinges.' },
    spacing: { default: 1, min: 0.84, max: 1.27, about: 'Horizontal separation of the folded birds.' },
    climb: { default: 2.75, min: 1.8, max: 3.65, about: 'Height the leader flies above its first fold.' },
    unfold: { default: 0.24, min: 0.15, max: 0.38, about: 'Share of each flight spent opening the paper.' },
    beats: { default: 2.5, min: 1.2, max: 3.6, about: 'Wing strokes during the climb.' },
    wake: { default: 0.075, min: 0.025, max: 0.11, about: 'Width of the curved slipstream relative to bird size.' },
  },
  variants: {
    duet: { about: 'Two broad paper birds open slowly for a quiet wish.', params: { count: 2, span: 1.15, size: 1.28, beats: 1.3, unfold: 0.36 }, speed: 0.82 },
    festival: { about: 'Five small bright cranes leap up together for a celebration.', params: { count: 5, size: 0.89, spacing: 1.24, beats: 3.4 }, colors: ['#fc5977', '#a12e7f', '#ffc447', '#fff4ce'] },
    skyward: { about: 'A high swift launch with long bold wakes marks a release.', params: { climb: 3.6, unfold: 0.16, wake: 0.105 }, speed: 1.32, parts: { snippets: { off: true } } },
  },
  build, reduced: build,
});
