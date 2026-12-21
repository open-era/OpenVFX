import { defineEffect, ease, keys, type Fx } from '../../core/index.ts';
import { TAU, clamp01 } from '../../core/curve.ts';
import { glow } from '../../shapes/basic.ts';
import { silkwing, wickLantern } from '../../shapes/moth-ring-scatter.ts';

function build(fx: Fx) {
  const { count, radius, span, beats, curl, lanternSize, linger, dust } = fx.p as Record<
    'count' | 'radius' | 'span' | 'beats' | 'curl' | 'lanternSize' | 'linger' | 'dust', number>;
  const calm = fx.reduced;
  const scale = Math.sqrt(fx.intensity);
  const n = Math.max(5, Math.round(count * scale * (calm ? 0.72 : 1)));
  const start = fx.rand.angle();
  const dim = (u: number) => 1 - ease.smooth(clamp01((u - linger + 0.055) / 0.205));
  const light = keys([0, 0.18], [0.07, 1], [0.72, 1], [0.88, 0]);
  fx.shape(glow, {
    name: 'lamplight', dur: fx.duration, color: 'primary', color2: 'core',
    size: u => (0.68 + 1.27 * lanternSize) * scale * light(u) * dim(u),
    alpha: u => (fx.look.solid ? 0.22 : 0.8) * dim(u), glow: 0.85,
  });
  fx.shape(wickLantern, {
    name: 'lantern', dur: fx.duration, size: u => lanternSize * scale * light(u),
    color: 'secondary', color2: 'accent', color3: 'core', p: { flame: dim },
  });

  // The flock stirs up a single expanding wake of loose wing scales.
  fx.sprites({
    name: 'wingDust', at: linger * fx.duration, from: { shape: 'ring', r: scale * (0.42 + 0.76 * lanternSize) },
    sprite: 'mote', count: count * dust * fx.intensity, emit: 0.23, life: [0.32, 0.79],
    spread: 0.38, speed: [0.82 * radius, 1.62 * radius], drag: 2.3, gravity: 0.41,
    size: [0.038, 0.085], sizeOver: keys([0, 0.36], [0.21, 1], [1, 0]),
    color: ['core', 'accent', 'primary'], glow: 0.8,
  });

  // Each moth gets a sector of the ring, but breaks formation on its own last beat.
  for (let i = 0; i < n; i++) {
    const angle = start + TAU * (i + fx.rand.range(-0.16, 0.16)) / n;
    const phase = fx.rand.angle();
    const kick = linger + fx.rand.range(-0.03, 0.045);
    const end = fx.rand.range(0.83, 0.985);
    const reach = radius * fx.rand.range(0.91, 1.04);
    const inner = (0.42 + lanternSize * 0.76) * fx.rand.range(0.87, 1.17);
    const width = span * fx.rand.range(0.83, 1.12);
    const rate = TAU * beats * fx.rand.range(0.86, 1.12) * (calm ? 0.22 : 1);
    const sway = fx.rand.range(11, 19);
    const departure = (u: number) => clamp01((u - kick) / (1 - kick));
    const bearing = (u: number) => {
      const t = departure(u);
      return angle + (calm ? 0 : curl * (ease.out(t) - 0.56 + 0.28 * Math.min(u / kick, 1))
        + Math.min(0.045 + t * t * 0.13, 1.15 / n) * Math.sin(sway * u + phase));
    };
    const pos = (u: number): [number, number] => {
      const t = departure(u);
      const r = calm ? reach * (0.53 + 0.19 * ease.smooth(t)) :
        inner + (reach - inner) * (0.76 * ease.outCubic(t) + 0.24 * t) + 0.063 * Math.cos(phase + sway * u);
      const a = bearing(u);
      return [scale * r * Math.cos(a), scale * r * Math.sin(a)];
    };
    const size = keys([0, 0], [0.09, 0.59], [kick + 0.13, 1], [end - 0.225, 0.96], [end, 0]);
    const open = (u: number) => 0.75 + (calm ? 0.08 : 0.25) * Math.cos(rate * u + phase);
    fx.shape(silkwing, {
      name: i % 2 ? 'silkMoths' : 'moonMoths', dur: fx.duration, pos,
      size: u => 1.32 * width * scale * size(u), rot: u => bearing(u) - Math.PI / 2 +
        (calm ? 0 : 0.29 * Math.sin(phase + sway * u) + 0.59 * (1 - ease.outCubic(departure(u)))),
      color: i % 2 ? 'primary' : 'accent', color2: 'secondary', color3: 'core',
      alpha: u => ease.smooth(clamp01((end - u) / 0.2)), glow: 0.45, p: { open },
    });
  }
  fx.sound('whoosh', { at: linger * fx.duration, volume: 0.16, pitch: 1.52 });
  fx.sound('sparkle', { at: (linger + 0.08) * fx.duration, volume: 0.22, pitch: 1.27 });
}

export default defineEffect({
  id: 'ambient.moth-ring-scatter', title: 'Glowing moths scatter in a ring', category: 'ambient',
  use: 'Play at a disturbed light source to send glowing moths fluttering outward in a widening circle.',
  find: {
    en: ['glowing moths scatter in ring', 'moths burst outward', 'luminous moth circle', 'radial moth swarm'],
    zh: ['发光飞蛾环形散开', '飞蛾向四周飞散', '光蛾扩散', '飞蛾群惊飞'],
  },
  events: ['debuff.clear'], timing: 'once', duration: 2.2, extent: 3.4, extentMax: 4.3,
  elemental: true, kind: 'flock', objects: ['lantern'],
  params: {
    count: { default: 10, min: 6, max: 13, about: 'Moths around the light before they scatter.' },
    radius: { default: 2.82, min: 2.1, max: 3.6, about: 'Outer radius reached by the departing flock.' },
    span: { default: 0.53, min: 0.32, max: 0.61, about: 'Half span of the open wings.' },
    beats: { default: 8, min: 4, max: 11, about: 'Wingbeats per flight, with a different rhythm for each moth.' },
    curl: { default: 0.54, min: -0.84, max: 0.94, about: 'Signed angle the flock turns as it flies out.' },
    lanternSize: { default: 0.38, min: 0.26, max: 0.89, about: 'Half height of the lantern and the size of its pool of light.' },
    linger: { default: 0.15, min: 0.1, max: 0.34, about: 'Fraction of the flight spent waiting for the light to dim.' },
    dust: { default: 4, min: 1, max: 8, about: 'Loose scales shed per moth as it flutters away.' },
  },
  variants: {
    dimmingLantern: {
      about: 'Moths hover around a warm lantern and scatter as its last light dies.',
      params: { lanternSize: 0.88, linger: 0.33, count: 8, curl: -0.43, span: 0.49 },
      parts: { lantern: { colors: ['#784035', '#ffab33', '#fff9ac'] }, lamplight: { colors: '#ffbb40' } },
      colors: ['#ffd479', '#bb6c47', '#fff0ac', '#fffbea'],
    },
    moonrise: {
      about: 'Six large silver moths glide in a loose circle with slow wingbeats.',
      colors: ['#82bdff', '#5761c8', '#c4f7ff', '#f5fdff'], speed: 0.8, objects: false,
      params: { count: 6, span: 0.58, beats: 4, dust: 2, radius: 2.45 },
    },
    wildSpiral: {
      about: 'A dense flock of small moths spins away in a shower of bright scales.',
      params: { count: 13, curl: -0.84, beats: 10, dust: 8, span: 0.34, radius: 3.1 }, speed: 1.32,
    },
  },
  build, reduced: build,
});
