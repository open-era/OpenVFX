import { defineEffect, keys } from '../../core/index.ts';
import { skippingPebbles, stairFlight } from '../../shapes/pebble-steps.ts';

const duration = 2.8;

function cascade(fx: Parameters<Parameters<typeof defineEffect>[0]['build']>[0], calm: boolean) {
  const { run, rise, depth, radius, jump, count, stagger, roundness } = fx.p as Record<'run' | 'rise' | 'depth' | 'radius' | 'jump' | 'count' | 'stagger' | 'roundness', number>;
  const span = Math.max(2.6, run * 2.5 + depth * 0.5 + 0.25, rise * 2 + jump * 1.2 + radius * 2.4);
  const beat = 0.31;
  const start = 0.26;
  const finish = keys([0, 1], [0.82, 1], [0.91, 0.74], [0.98, 0]);
  const size = (u: number) => span * finish(u);
  const stones = Math.min(8, Math.max(1, Math.round(count * fx.intensity)));
  const lane = fx.rand.range(-0.18, 0.18) * depth;
  fx.shape(stairFlight, {
    name: 'steps', dur: duration, size, color: 'primary', color2: 'secondary', color3: 'accent', glow: 0,
    p: { span, run, rise, depth, reveal: keys([0, 0.8], [0.06, 1], [1, 1]) },
  });
  for (let i = 0; i < 5; i++) {
    const at = start + beat * i;
    const x = (i - 2) * run;
    const y = (2 - i) * rise - 0.18;
    const reach = (calm ? 0.16 : 0.33) * Math.sqrt(fx.intensity);
    const scatter = fx.rand.range(-0.24, 0.24);
    const chip = radius * (0.48 - roundness * 0.17);
    fx.sprites({
      name: 'chips', at, life: [0.21, 0.32], count: Math.ceil(4 * fx.intensity + stones * 0.6), sprite: 'shard',
      from: { shape: 'point', at: [x, y] },
      flight: { from3d: { shape: 'sphere', at: [x, y, lane], r: depth * 0.27 }, dragZ: 1.4 },
      dir: Math.PI / 2 + scatter, spread: 2.55, speed: [reach * 4, reach * 7], gravity: reach * 40,
      size: [chip * 0.64, chip * 1.12], aspect: 2.1, sizeOver: keys([0, 0.5], [0.21, 1], [0.98, 0]),
      color: ['core', 'accent'], glow: 0.42,
    });
    // A loose splinter skips off the lip into the next impact, scattering across the tread.
    if (i < 4) {
      const hop = (calm ? 0.27 : 0.55) * jump;
      const vx = run / beat;
      const vy = (4 * hop - rise) / beat;
      const tilt = (i % 2 ? -1 : 1) * Math.atan2(depth * 1.3, Math.hypot(run, 4 * hop - rise));
      fx.sprites({
        name: 'chips', at, life: beat, count: Math.ceil(stones / 3), sprite: 'shard',
        from: { shape: 'point', at: [x, y + chip] },
        flight: { from3d: { shape: 'sphere', at: [x, y + chip, lane], r: chip }, tilt },
        speed: Math.hypot(vx, vy), dir: Math.atan2(vy, vx), spread: 0.22, gravity: 8 * hop / (beat * beat),
        size: [chip, chip * 1.4], sizeOver: keys([0, 0.55], [0.19, 1], [0.76, 0.9], [1, 0]),
        color: ['core', 'accent'], glow: 0.28,
      });
    }
    fx.sound('hit', { at, volume: 0.22 - i * 0.025, pitch: 1.24 + 0.1 * i });
  }
  fx.shape(skippingPebbles, {
    name: 'pebbles', dur: duration, size, color: 'accent', color2: 'secondary', color3: 'core', glow: roundness * 0.75,
    p: {
      span, run, rise, radius, jump, roundness, count: stones,
      calm: calm ? 1 : 0, delay: stagger / beat, phase: u => (u * duration - start) / beat,
    },
  });
}

export default defineEffect({
  id: 'earth.pebble-steps',
  title: 'Small pebbles bouncing on steps',
  category: 'earth',
  use: 'Centre on a stair flight to show loose stones rattling from the upper left to the bottom right.',
  find: {
    en: ['small pebbles bouncing on steps', 'gravel tumbling downstairs', 'stones clattering down stairs', 'rocks hopping down steps'],
    zh: ['小石子在台阶上弹跳', '碎石滚下楼梯', '石子蹦下台阶'],
  },
  events: ['hit.light'],
  timing: 'once', duration, extent: 2.62, extentMax: 3.1,
  kind: 'debris', objects: ['steps'],
  params: {
    count: { default: 5, min: 1, max: 8, about: 'Number of pebbles in the descending group.' },
    run: { default: 0.88, min: 0.68, max: 1.02, about: 'Horizontal distance between consecutive treads.' },
    rise: { default: 0.48, min: 0.34, max: 0.63, about: 'Height of each stair riser.' },
    depth: { default: 0.32, min: 0.18, max: 0.44, about: 'Visible depth of the top and end faces.' },
    radius: { default: 0.135, min: 0.09, max: 0.225, about: 'Radius of the tumbling stones.' },
    jump: { default: 0.62, min: 0.36, max: 0.9, about: 'Height gained above the slope in each bounce.' },
    stagger: { default: 0.63, min: 0.28, max: 0.74, about: 'Seconds between the first and last pebble leaving.' },
    roundness: { default: 0, min: 0, max: 1, about: 'Round the facets into luminous spheres, with 0 for plain angular rock.' },
  },
  variants: {
    glowingBall: {
      about: 'A single golden light ball bounds down a flight of blue steps.',
      params: { count: 1, jump: 0.87, roundness: 1, radius: 0.215 },
      colors: ['#4875ac', '#262753', '#ffad26', '#fffbd4'], speed: 0.84,
    },
    scree: {
      about: 'A quick shower of fine shale skips down steep narrow steps.',
      params: { count: 8, jump: 0.38, radius: 0.102, run: 0.7, rise: 0.61, stagger: 0.74 },
      colors: ['#b37654', '#593341', '#f3c488'], speed: 1.24,
    },
    cobbles: {
      about: 'Two large river stones knock slowly across broad shallow steps.',
      params: { count: 2, radius: 0.21, run: 1, rise: 0.35, depth: 0.42, stagger: 0.34 },
      colors: ['#439685', '#215464', '#cde88e'], speed: 0.72,
    },
    glintingOre: {
      about: 'Chunks of gold ore catch the light as they bounce down slate steps.',
      params: { count: 3, radius: 0.225, jump: 0.76, rise: 0.54, stagger: 0.49, roundness: 0.04 },
      colors: ['#445066', '#6a3410', '#ffbc18', '#fff9bf'], speed: 0.86, glow: 1.6,
      parts: { steps: { colors: ['#526079', '#232639', '#8592a4'] }, chips: { size: 1.6 } },
    },
    gustGravel: {
      about: 'A gust drives many small stones in low hops across bare rock.',
      params: { count: 8, radius: 0.2, jump: 0.36, rise: 0.34, run: 1.02, depth: 0.18, stagger: 0.74 },
      colors: ['#8a7a66', '#4c443b', '#d8c7a4', '#f2e8d2'], speed: 1.38,
      parts: {
        steps: { off: true },
        pebbles: { rotation: 0.32, offset: [-0.2, 0.15] },
        chips: { rotation: 0.32, offset: [-0.2, 0.15], size: 4 },
      },
    },
  },
  build(fx) { cascade(fx, false); },
  reduced(fx) { cascade(fx, true); },
});
