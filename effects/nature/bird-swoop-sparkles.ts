import { clamp01, defineEffect, keys, TAU } from '../../core/index.ts';
import type { Fx, Vec2 } from '../../core/index.ts';
import { swoopingSwallow, swallowGlimmer } from '../../shapes/swooping-swallow.ts';

type Control = 'span' | 'depth' | 'birdSize' | 'beats' | 'count' | 'scatter' | 'starSize' | 'width' | 'linger';

function fly(fx: Fx<Control>, calm: boolean) {
  const p = fx.p;
  const k = Math.sqrt(fx.intensity);
  const flight = 1.16;
  const span = p.span * (calm ? 0.42 : 1);
  const depth = p.depth * (calm ? 0.24 : 1);
  const phase = fx.rand.range(-0.6, 0.6);
  const beat = (u: number) => calm ? 0.35 : Math.sin(TAU * p.beats * u + phase);

  // Speed up at the bottom of the dive. The tangent also steers the beak.
  const progress = (u: number) => 2 * u - 1 - 0.082 * Math.sin(TAU * u);
  const arc = (u: number): Vec2 => {
    const x = progress(u);
    return [span * x, depth * x * x];
  };
  const heading = (u: number) => Math.atan2(2 * depth * progress(u), span);
  const appear = keys([0, 0], [0.15, 1], [0.78, 1], [0.9, 0.74], [1, 0]);
  const ribbonLife = flight + p.linger;
  const fullness = keys([0, 0], [0.11, 1], [flight / ribbonLife * 0.86, 1], [1, 0]);
  for (const side of [-1, 1]) {
    fx.ribbon({
      name: 'wake', dur: ribbonLife,
      path: (s, u) => {
        const time = u * ribbonLife;
        const start = clamp01((time - p.linger) / flight);
        const end = clamp01(time / flight);
        const t = start + s * (end - start);
        const [x, y] = arc(t);
        const a = heading(t);
        const offset = side * (0.09 + 0.075 * Math.sin(TAU * 2 * t)) * k;
        return [x - offset * Math.sin(a), y + offset * Math.cos(a)];
      },
      width: u => p.width * k * fullness(u),
      taper: s => Math.sin(Math.PI * s) ** 0.7,
      color: side < 0 ? ['secondary', 'primary'] : ['accent', 'core'], glow: 0.55, segments: 30,
    });
  }

  // Leave gems at successive points on the curve. Only the loose dust drifts.
  const dust: { at: number; center: Vec2 }[] = [];
  const n = Math.round(p.count * k * (calm ? 0.56 : 1));
  for (let i = 0; i < n; i++) {
    const t = 0.055 + 0.86 * (i + fx.rand.range(0.15, 0.85)) / n;
    const [x, y] = arc(t);
    const a = heading(t);
    const side = i % 2 === 0 ? 1 : -1;
    const offset = side * fx.rand.range(0.25, 1) * p.scatter;
    const at = t * flight + 0.038;
    const size = p.starSize * k * fx.rand.range(0.73, 1.2);
    const bloom = keys([0, 0], [0.24, 1], [0.48, 0.78], [0.66, 0.85], [1, 0]);
    fx.shape(swallowGlimmer, {
      name: 'stars', at, dur: fx.rand.range(0.32, 0.45),
      pos: [x - offset * Math.sin(a), y + offset * Math.cos(a)],
      size: u => size * bloom(u), rot: u => side * (u - 0.4) * (calm ? 0 : 0.68),
      color: i % 3 === 0 ? 'primary' : 'accent', color2: 'core', glow: 0.58,
    });
    dust.push({ at, center: [x, y] });
  }
  // Keep the mote bursts adjacent so the renderer can draw them as a batch.
  for (const { at, center } of dust) {
    fx.sprites({
      name: 'dust', at, sprite: 'mote', count: 3 * k,
      from: { shape: 'disc', r: p.scatter * 0.35, at: center },
      life: [0.21, 0.48], speed: [0.22, 1.38], drag: 1.4, gravity: 1.4,
      size: [0.038 * k, 0.093 * k], sizeOver: keys([0, 0.4], [0.2, 1], [1, 0]),
      color: ['core', 'accent', 'primary'], glow: 0.78,
    });
  }
  fx.shape(swoopingSwallow, {
    name: 'bird', dur: flight, pos: arc, rot: heading,
    size: u => p.birdSize * k * appear(u),
    color: 'primary', color2: 'secondary', color3: 'core', glow: 0.08,
    p: { beat, bank: u => calm ? 0 : 0.064 * Math.sin(TAU * u) },
  });
  fx.sound('whoosh', { at: 0.28, volume: 0.29, pitch: 1.32 });
  fx.sound('sparkle', { at: 0.57, volume: 0.4, pitch: 1.15 });
}

export default defineEffect({
  id: 'nature.bird-swoop-sparkles',
  title: 'Bird swoop with a sparkling trail',
  category: 'nature', kind: 'trail', objects: ['bird'],
  use: 'Place the low point of a magical swallow’s dive over a checkpoint or reward as it flies to the right.',
  find: {
    en: ['bird swoop sparkling trail', 'swallow diving through stardust', 'flying bird leaving glitter', 'sparkling wing trail'],
    zh: ['飞鸟俯冲闪光拖尾', '燕子掠过', '星光轨迹'],
  },
  events: ['dash', 'spawn'], elemental: true, timing: 'once',
  duration: 1.72, center: [0, 0.95], extent: 3.55, extentMax: 4.5,
  params: {
    span: { default: 3.18, min: 2.2, max: 4, about: 'Horizontal distance from the low point to either end of the flight.' },
    depth: { default: 2.48, min: 0.68, max: 3.65, about: 'Height lost in the dive and regained on the climb.' },
    birdSize: { default: 1.13, min: 0.68, max: 1.36, about: 'Size of the swallow at full stretch.' },
    beats: { default: 3, min: 1, max: 5, about: 'Number of wingbeats during the crossing.' },
    count: { default: 18, min: 9, max: 23, about: 'Number of stars shed along the flight.' },
    scatter: { default: 0.56, min: 0.22, max: 0.83, about: 'Distance the stars spread to either side of the wake.' },
    starSize: { default: 0.4, min: 0.21, max: 0.55, about: 'Radius of each four-point sparkle.' },
    width: { default: 0.13, min: 0.045, max: 0.21, about: 'Thickness of the two luminous strands.' },
    linger: { default: 0.43, min: 0.24, max: 0.54, about: 'Seconds the wake hangs in the air.' },
  },
  variants: {
    reddeningStarTrail: {
      about: 'A trail of four-point stars sweeps across a shallow arc as its golden wake turns red.',
      colors: ['#ffbd31', '#ed0016', '#fb0018', '#ffed99'],
      parts: { bird: { off: true } },
      params: { depth: 1.22, span: 3.45, scatter: 0.44, count: 21, starSize: 0.54, width: 0.18, linger: 0.39 },
    },
    skimmer: { about: 'A swift skims just above the water with a blue wake.', colors: ['#29b9ff', '#303896', '#5594ed'], speed: 1.32, params: { depth: 0.73, birdSize: 1.07, width: 0.14 } },
    sunbird: { about: 'A golden bird climbs steeply through large sparks for a reward.', colors: ['#ff9f28', '#b42c67', '#ffe356'], params: { starSize: 0.39, count: 15, depth: 3.5, birdSize: 1.1 } },
    fairy: { about: 'A slow violet glide scatters a wide cloud of fairy dust.', speed: 0.79, colors: ['#ad74ff', '#653fbc', '#f9aeed'], parts: { wake: { off: true } }, params: { count: 23, scatter: 0.8, beats: 1.4 } },
    sunsetSkim: {
      about: 'A seabird skims low over sunset waves and climbs away on a warm orange-pink wake.',
      speed: 1.16,
      colors: ['#ff7a3d', '#f23d7a', '#7a3dff', '#ffe9a8'],
      params: { depth: 0.7, span: 3.6, birdSize: 1.24, beats: 2.4, count: 16, scatter: 0.46, starSize: 0.44, width: 0.16, linger: 0.36 },
    },
  },
  build: fx => fly(fx, false),
  reduced: fx => fly(fx, true),
});
