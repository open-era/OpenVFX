import { defineEffect, keys, TAU } from '../../core/index.ts';
import type { ShapeSpec, Vec3 } from '../../core/index.ts';
import { bubbleNeck } from '../../shapes/bubble-neck.ts';

function smooth(t: number): number {
  const x = Math.min(1, Math.max(0, t));
  return x * x * (3 - 2 * x);
}

const duration = 2.4;

export default defineEffect({
  id: 'water.bubble-merge-split',
  title: 'Rising bubbles merge and split',
  category: 'water',
  use: 'Play at a submerged vent or splash to send up two bubbles that fuse, stretch and break apart again.',
  find: {
    en: ['rising bubbles combine and split', 'air bubbles merging underwater', 'coalescing bubbles', 'bubble pinches in two'],
    zh: ['上升的气泡合并再分裂', '水下气泡融合', '气泡一分为二'],
  },
  events: ['water.splash'],
  timing: 'once', duration, elemental: true,
  extent: 2.12, extentMax: 2.95, center: [0, 1.48],
  kind: 'bubbles', objects: [],
  params: {
    radius: { default: 0.48, min: 0.34, max: 0.64, about: 'Radius of each bubble before the films touch.' },
    rise: { default: 2.96, min: 2.1, max: 3.78, about: 'Height of the climb from the source.' },
    spread: { default: 1.8, min: 1.42, max: 2.22, about: 'Half the separation of the free bubbles in radii.' },
    hold: { default: 0.18, min: 0.06, max: 0.31, about: 'Share of the climb spent as one round bubble.' },
    sway: { default: 0.18, min: 0.04, max: 0.34, about: 'Sideways drift of the pair in the current.' },
    rim: { default: 0.16, min: 0.1, max: 0.24, about: 'Film thickness as a fraction of the radius.' },
    count: { default: 10, min: 4, max: 19, about: 'Number of small bubbles in the wake.' },
  },
  variants: {
    soda: { about: 'Quick little bubbles in a dense stream of golden fizz.', speed: 1.4, colors: ['#ffc345', '#f27738', '#fff39a'], params: { radius: 0.35, count: 19, hold: 0.07 } },
    deepSea: { about: 'Large blue pockets drift together slowly and stay joined longer.', speed: 0.74, colors: ['#56dcff', '#436ad4', '#50f4cd'], params: { radius: 0.62, sway: 0.09, hold: 0.3, count: 5 } },
    soap: { about: 'Thin pearly films rock apart in a wide pink and violet arc.', colors: ['#ff99d1', '#8463e8', '#76ffee'], params: { rim: 0.11, spread: 2.2, sway: 0.32 } },
    onGlass: {
      about: 'Tiny clear beads cling close on a cold pane and slowly fuse into one.',
      colors: ['#2fc8d8', '#1a5f78', '#9ff5ff'], speed: 0.85,
      params: { radius: 0.34, rise: 2.1, spread: 1.42, hold: 0.26, sway: 0.05, rim: 0.17, count: 19 },
      parts: { fizz: { size: 1.4 } },
    },
  },
  build(fx) {
    const { radius, rise, spread, hold, sway, rim, count } = fx.p as Record<
      'radius' | 'rise' | 'spread' | 'hold' | 'sway' | 'rim' | 'count', number>;
    const calm = fx.reduced;
    const phase = fx.rand.next() * TAU;
    const tilt = (fx.rand.next() - 0.5) * 0.12;
    const reach = calm ? 1.38 : spread;
    const travel = rise * (calm ? 0.48 : 1) * fx.look.gravity;
    const size = radius * Math.sqrt(fx.intensity);
    const meet = 0.5 - hold / 2;
    const divide = 0.5 + hold / 2;
    // Linger near contact so the narrow bridge survives even at a stepped frame rate.
    const contact = 1.08;
    const interval = meet - 0.085;
    const gap = (u: number) => {
      const t = (Math.abs(u - 0.5) - hold / 2) / interval;
      return t < 0.5 ? contact * smooth(t * 2) : contact + (reach - contact) * smooth(t * 2 - 1);
    };
    const envelope = (u: number) => size * smooth(u / 0.12) * smooth((0.945 - u) / 0.12);
    const depthSway = calm ? 0 : sway * 3.0 + 0.22;
    const center = (u: number): Vec3 => [
      (calm ? 0 : sway * Math.sin(TAU * u + phase)) + fx.look.wind * 0.5 * u * u,
      travel * (0.68 * u + 0.32 * u * u),
      depthSway * Math.cos(TAU * u + phase),
    ];
    // Both surface passes follow the same 3D helical rise, keeping the glossy reflections on the front hemisphere.
    const body: Pick<ShapeSpec, 'pos' | 'size' | 'dur' | 'p' | 'facing'> = {
      dur: duration,
      facing: 'camera',
      pos: center,
      size: [u => 3.5 * envelope(u), u => 1.75 * envelope(u)],
      p: { gap, slope: u => calm ? 0 : tilt + 0.16 * Math.cos(Math.PI * u), rim, waist: 0.68 },
    };
    fx.sprites({
      name: 'fizz', sprite: 'ring', count: count * fx.intensity, emit: 1.12,
      from: { shape: 'line', from: [-radius * spread, 0], to: [radius * spread, 0] },
      flight: { from3d: { shape: 'sphere', at: [0, radius * 0.6, 0], r: radius * spread * 0.72 }, tilt: 0.18, dragZ: 1.4, flowZ: 0.35 },
      depthOffset: p => (p.r[3] - 0.5) * 1.6 * size * (0.4 + 0.6 * p.u),
      speed: 0, gravity: -rise * (calm ? 1.15 : 2.45), drag: 1.6, life: [0.72, 1.18],
      size: [size * 0.11, size * 0.26], sizeOver: keys([0, 0], [0.19, 1], [0.65, 0.83], [1, 0]),
      color: ['secondary', 'primary', 'accent'], glow: 0.3,
    });
    fx.shape(bubbleNeck, { ...body, name: 'film', color: 'primary', color2: 'secondary', color3: 'accent', glow: 0.24 });
    fx.shape(bubbleNeck, {
      ...body,
      name: 'reflections',
      pos: u => {
        const [x, y, z] = center(u);
        return [x, y, z + 0.28 * envelope(u)];
      },
      p: { ...body.p, glints: 1 },
      color: 'core', color2: 'accent', glow: 0.52,
    });
    fx.sound('bubble', { at: duration * (meet - interval * 0.54), volume: 0.36, pitch: 0.84 });
    fx.sound('bubble', { at: duration * (divide + interval * 0.6), volume: 0.28, pitch: 1.32 });
  },
});
