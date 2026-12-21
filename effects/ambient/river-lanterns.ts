import { clamp01, defineEffect, type Fx, type Vec2 } from '../../core/index.ts';
import { riverGleam, riverShade, riverWick } from '../../shapes/ambient-river-lanterns.ts';

type Param = 'count' | 'size' | 'travel' | 'spread' | 'release' | 'bend' | 'reflection';

function build(fx: Fx<Param>) {
  const { count, size, travel, spread, release, bend, reflection } = fx.p as Record<Param, number>;
  const calm = fx.reduced;
  const n = Math.min(5, Math.max(3, Math.round(count * Math.sqrt(fx.intensity))));
  const flow = calm ? 0.42 : 1;
  const turn = fx.rand.sign();
  const clock = fx.duration;
  const packed = Math.min(spread * 0.67, Math.max(0.61, (n - 1) * size * 0.31));
  const smooth = (v: number) => {
    const t = clamp01(v);
    return t * t * (3 - 2 * t);
  };

  // Paint from the far bank to the near bank. The middle of the channel runs
  // faster than the edges, and two staggered rows leave the landing together.
  for (let i = 0; i < n; i++) {
    const lane = 1 - 2 * i / (n - 1);
    const row = i % 2 === 0 ? -1 : 1;
    const phase = fx.rand.range(0, 6.28);
    const offset = fx.rand.range(-0.12, 0.12);
    const start = row * size * 0.84 + offset;
    const current = travel * (0.91 - 0.37 * lane * lane + offset * 0.65 + 0.07 * row);
    const r = size * (1 - 0.12 * lane) * fx.rand.range(0.92, 1.09);
    const wait = release * (0.76 + 0.18 * row + offset);
    const end = 0.96 - 0.035 * Math.cos(phase);
    const progress = (u: number) => {
      const t = clamp01((u - wait) / (1 - wait));
      return t * (0.35 + 0.65 * smooth(t * 3.2));
    };
    const scale = (u: number) => r * smooth((u - 0.025 * (1 + Math.sin(phase))) / 0.105)
      * (1 - smooth((u - end + 0.21) / 0.21)) * (1 - 0.18 * progress(u));
    const wave = (u: number) => phase + u * 15 * flow;
    const center = (u: number): Vec2 => {
      const p = progress(u);
      const split = calm ? 0.28 + 0.41 * p : 1 - (1 - p) ** 1.8;
      const x = start * (1 + 0.5 * p) + current * flow * p;
      const y = lane * (packed + (spread - packed) * split) + turn * bend * flow * Math.sin(p * 4.8)
        + flow * (0.046 * Math.sin(wave(u)) + offset * split);
      // Project the lane spacing from the water plane to the flat host.
      return [x, y * 0.72];
    };
    // Mesh batches use polar motion. A distant upstream pivot keeps each front
    // panel almost parallel to its upright painting as the river bends.
    const pivot = -travel * 12;
    const drift = {
      dur: clock, size: scale, variation: 0,
      pos: [pivot, 0, 0] as const,
      radius: (u: number) => {
        const [x, y] = center(u);
        return Math.hypot(x - pivot, 2 * y);
      },
      rot: (u: number) => {
        const [x, y] = center(u);
        return Math.atan2(2 * y, x - pivot);
      },
    };
    // The flat mesh projection halves the away axis. Pad the bow wave so its
    // centre can follow the waterline in the full-depth view as well.
    const wakeHeight = (u: number) => reflection * scale(u) + Math.abs(center(u)[1]);
    fx.shape(riverGleam, {
      name: 'ripples', dur: clock, space: 'ground',
      pos: u => {
        const [x, y] = center(u);
        return [x, y - scale(u) * 0.47 * reflection];
      },
      size: [u => (1.55 + 0.48 * smooth(progress(u) * 4)) * scale(u), wakeHeight],
      color: 'primary', color2: 'secondary', color3: 'accent', glow: 0.26,
      p: { tide: wave, reach: u => reflection * scale(u), bank: u => center(u)[1] },
    });
    fx.mesh({
      ...drift, name: 'lanterns', color: 'primary', color2: 'secondary', color3: 'accent', emissive: 0.12,
      geometry: { kind: 'extrude', depth: 0.78, bevel: 0.022, outline: [
        [-0.56, 0], [0.56, 0], [0.76, 0.23], [0.53, 0.23],
        [0.57, 1.22], [0.62, 1.22], [0.62, 1.35], [0.22, 1.32],
        [-0.62, 1.54], [-0.62, 1.41], [-0.57, 1.4], [-0.53, 0.23], [-0.76, 0.23],
      ] },
      fallback: { shape: riverShade, spec: {
        name: 'lanterns', dur: clock, pos: u => {
          const [x, y] = center(u);
          return [x, y + 0.61 * scale(u)];
        }, size: scale,
        color: 'primary', color2: 'secondary', color3: 'accent', glow: 0.1,
        p: { fold: u => 0.22 + 0.095 * flow * Math.sin(wave(u) * 0.6) },
      } },
    });
    fx.shape(riverWick, {
      name: 'candlelight', dur: clock, facing: 'upright',
      pos: u => {
        const [x, y] = center(u);
        return [x, y + 0.6 * scale(u), 0.46 * scale(u) - 2 * y];
      },
      size: [scale, u => scale(u) + Math.abs(center(u)[1])],
      color: 'core', color2: 'accent', color3: 'secondary', glow: 0.33,
      p: {
        lean: u => flow * 0.17 * Math.sin(wave(u)),
        flicker: u => 0.64 + flow * 0.055 * Math.sin(1.7 * wave(u)),
        fold: u => 0.22 + 0.095 * flow * Math.sin(wave(u) * 0.6),
        bank: u => center(u)[1], radius: scale,
      },
    });
  }
  fx.sound('sparkle', { at: 0.12, volume: 0.23, pitch: 0.83 });
  fx.sound('whoosh', { at: release * clock, volume: 0.13, pitch: 0.65 });
}

export default defineEffect({
  id: 'ambient.river-lanterns', title: 'Floating lanterns fan out downstream', category: 'ambient',
  use: 'Play at the river landing to release a close group of paper lanterns into a widening current toward +x.',
  find: {
    en: ['floating lanterns fan out downstream', 'river lantern release', 'paper lamps drift apart on water', 'festival candles carried away by the current'],
    zh: ['河灯顺流散开', '放河灯', '水面漂浮的灯笼渐渐分开', '祈愿灯随水流漂远'],
  },
  events: ['spawn', 'checkpoint'], timing: 'once', duration: 4.2,
  center: [1.8, 0], extent: 3.65, extentMax: 6, kind: 'glow', objects: ['lanterns'],
  params: {
    count: { default: 5, min: 3, max: 5, about: 'Number of lanterns released together.' },
    size: { default: 0.57, min: 0.39, max: 0.69, about: 'Half-size of each paper lantern at launch.' },
    travel: { default: 4.6, min: 3.1, max: 5.8, about: 'Downstream reach of the fastest part of the current.' },
    spread: { default: 2.38, min: 1.55, max: 3.1, about: 'Distance from midstream to each outer lane at the end.' },
    release: { default: 0.13, min: 0.04, max: 0.27, about: 'Fraction of the play spent moored together before drifting.' },
    bend: { default: 0.28, min: 0.05, max: 0.59, about: 'Sideways sweep of the river bend in units.' },
    reflection: { default: 0.95, min: 0.52, max: 1.42, about: 'Length of reflected candlelight in lantern radii.' },
  },
  variants: {
    vigil: {
      about: 'Three large amber lanterns linger together before drifting down a quiet channel.',
      colors: ['#ff9c35', '#9b3222', '#ffe872'], speed: 0.76,
      params: { count: 3, size: 0.61, release: 0.25, spread: 1.67, bend: 0.08 },
    },
    festival: {
      about: 'A flotilla of small rose lanterns fills a wide stretch of water.',
      colors: ['#ff5377', '#932861', '#ffcd69'], params: { count: 5, size: 0.42, spread: 3, reflection: 1.36 },
    },
    rapids: {
      about: 'A swift curved current whisks the lanterns away, leaving short glints on the water.',
      speed: 1.4, params: { travel: 5.7, release: 0.05, bend: 0.58, reflection: 0.55, count: 5 },
    },
  },
  build, reduced: build,
});
