import { defineEffect } from '../../core/index.ts';
import type { Fx } from '../../core/types.ts';
import { disc } from '../../shapes/basic.ts';
import { curlingGrip, curlingRock } from '../../shapes/curling-stone.ts';

const duration = 2.4;

function build(fx: Fx) {
  const { radius, distance, curl, slide, turns, grip, streak, frost } = fx.p as Record<
    'radius' | 'distance' | 'curl' | 'slide' | 'turns' | 'grip' | 'streak' | 'frost', number>;
  const calm = fx.reduced;
  const r = radius * Math.pow(fx.intensity, 0.22);
  const run = distance * (calm ? 0.32 : 1);
  const bow = curl * (calm ? 0.25 : 1);
  const angle = (fx.rand.next() - 0.5) * 0.55;
  const spin = 2 * Math.PI * turns * (calm ? 0.08 : 1);
  const end = slide / duration;
  const travel = (u: number) => 1 - Math.max(0, 1 - u / end) ** 2;
  const x = (s: number) => run * (s - 1);
  const y = (s: number) => -4 * bow * s * (1 - s);
  const turn = (u: number) => angle + spin * (travel(u) - 1);
  const close = (u: number) => {
    const t = Math.min(1, Math.max(0, (0.985 - u) / 0.15));
    return t * t * (3 - 2 * t);
  };
  const size = (u: number) => r * close(u);
  const pos = (u: number) => [x(travel(u)), y(travel(u)) + 0.475 * size(u)] as const;

  // Twin tracks cut by the edges of the running ring, not by the full body.
  // Spread the grooves and brushed ice dust in z to match the 3D running ring; 2D ignores z.
  const trackLife = slide + 0.24;
  const trackTime = (u: number) => u * trackLife / duration;
  for (const side of [-1, 1]) {
    fx.ribbon({
      name: 'tracks', dur: trackLife, segments: 28,
      path: s => [x(s), y(s) + side * 0.105 * r, side * 0.26 * r],
      head: u => travel(trackTime(u)), tail: u => travel(Math.max(0, trackTime(u) - 0.38)),
      width: u => streak * r * (1 - u ** 3), alpha: u => 1 - u ** 5,
      taper: s => 0.35 + 0.65 * Math.sin(Math.PI * s),
      color: side > 0 ? ['secondary', 'primary'] : ['primary', 'core'], glow: 0.22,
    });
  }

  // Small ice grains kicked out at successive contact points, thinning as the rock slows.
  const n = Math.round(frost * fx.intensity);
  for (let i = 0; i < n; ++i) {
    const t = 0.7 * (i + fx.rand.next()) / n;
    const s = travel(t * end);
    const sign = i % 2 ? -1 : 1;
    fx.sprites({
      name: 'iceDust', at: t * slide, count: 1, sprite: 'shard',
      from: { shape: 'point', at: [x(s) - 0.38 * r, y(s) + sign * 0.08 * r] },
      depthOffset: sign * 0.24 * r,
      life: [0.19, 0.37], speed: (calm ? 0.45 : 1.65) * r * (1 - t),
      dir: Math.PI + sign * 0.58, spread: 0.52, drag: 3,
      size: [0.032 * r, 0.074 * r], sizeOver: u => 1 - u * u, aspect: [1.3, 2.3],
      color: ['core', 'primary', 'secondary'], glow: 0.32,
    });
  }
  fx.shape(disc, {
    name: 'contact', dur: duration, facing: 'upright', pos: u => [x(travel(u)), y(travel(u)), 0],
    size: [u => 1.06 * size(u), u => 0.14 * size(u)],
    color: 'secondary', color2: 'dark', glow: 0, p: { hole: -0.1, radius: 0.88, bloom: 0 },
  });
  // Stack chord-tapered upright slices for a rounded 3D granite body and cap, drawing the full slice last so 2D stays identical.
  const rockSlices: readonly [number, number, number, number][] = [
    [-0.5, 0.78, 0.93, 0.68],
    [-0.26, 0.94, 0.98, 0.85],
    [0.26, 0.94, 0.98, 0.85],
    [0.5, 0.78, 0.93, 0.68],
    [0, 1, 1, 1],
  ];
  for (const [z, sx, sy, shade] of rockSlices) {
    fx.shape(curlingRock, {
      name: 'granite', dur: duration, facing: 'upright',
      size: [u => sx * size(u), u => sy * size(u)],
      pos: u => {
        const [px, py] = pos(u);
        return [px, py, z * size(u)];
      },
      color: 'secondary', color2: 'core', color3: 'primary',
      glow: 0, p: { turn, shade },
    });
  }
  const capSlices: readonly [number, number, number, number][] = [
    [-0.14, 0.92, 0.96, 0.72],
    [0.14, 0.92, 0.96, 0.72],
  ];
  for (const [z, sx, sy, shade] of capSlices) {
    fx.shape(curlingGrip, {
      name: 'handle', dur: duration, facing: 'upright',
      size: [u => sx * size(u), u => sy * size(u)],
      pos: u => {
        const [px, py] = pos(u);
        return [px, py, z * size(u)];
      },
      color: 'accent', color2: 'primary', color3: 'core',
      glow: 0, p: { turn, height: grip, capOnly: 1, shade },
    });
  }
  fx.shape(curlingGrip, {
    name: 'handle', dur: duration, facing: 'upright', size,
    pos: u => {
      const [px, py] = pos(u);
      return [px, py, 0];
    },
    color: 'accent', color2: 'primary', color3: 'core',
    glow: 0, p: { turn, height: grip, capOnly: 0, shade: 1 },
  });
  fx.sound('hit', { at: slide, volume: 0.13, pitch: 0.72 });
  fx.signal('rest', slide);
}

export default defineEffect({
  id: 'ice.curling-stone', title: 'Curling stone sliding to rest', category: 'ice',
  use: 'Place at the intended stop on the ice as a curling stone glides in from the left and settles.',
  find: {
    en: ['curling stone sliding to rest', 'curling rock slowing on ice', 'curling draw shot', 'spinning granite stone glide'],
    zh: ['冰壶滑行至停止', '冰壶旋转减速', '冰面滑行轨迹', '冰壶投壶'],
  },
  events: ['projectile.fire'], timing: 'once', duration, kind: 'trail', elemental: true,
  objects: ['granite', 'handle'], center: [-1.4, 0.31], extent: 2.38, extentMax: 3.25,
  params: {
    radius: { default: 0.87, min: 0.63, max: 1.08, about: 'Size of the granite rock and its running ring.' },
    distance: { default: 2.8, min: 1.7, max: 3.5, about: 'Distance to the stopping point in effect units.' },
    curl: { default: 0.29, min: -0.52, max: 0.62, about: 'Signed sideways bend at the midpoint of the glide.' },
    slide: { default: 1.68, min: 1.12, max: 1.9, about: 'Seconds of travel before the stone rests.' },
    turns: { default: 0.91, min: -1.35, max: 1.45, about: 'Signed revolutions of the handle during the delivery.' },
    grip: { default: 1.12, min: 0.93, max: 1.31, about: 'Height of the grip above the cap.' },
    streak: { default: 0.093, min: 0.047, max: 0.135, about: 'Width of each ice track relative to the rock.' },
    frost: { default: 18, min: 6, max: 32, about: 'Number of ice grains brushed out by the running ring.' },
  },
  variants: {
    guard: { about: 'A short, quiet guard shot with a yellow handle.', params: { distance: 1.85, turns: 0.35, frost: 7 }, parts: { handle: { colors: ['#ffbc16', '#a45209', '#ffe237'] } } },
    outTurn: { about: 'A red-handled stone curls the opposite way on a long draw.', params: { curl: -0.5, turns: -1.21, slide: 1.88 }, parts: { handle: { colors: ['#ed3531', '#912121', '#fa4633'] } } },
    fastIce: { about: 'A swift, nearly straight run cuts bright grooves in frosty ice.', params: { radius: 0.72, distance: 3.45, curl: 0.06, slide: 1.15, streak: 0.105, frost: 30 }, colors: ['#45b9da', '#134179', '#4ce4b7'] },
  },
  build, reduced: build,
});
