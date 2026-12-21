import { defineEffect, ease, keys, TAU } from '../../core/index.ts';
import type { Fx, Vec3 } from '../../core/index.ts';
import { castingPalm } from '../../shapes/wind-palm-vortex-cast.ts';

type Dial = 'reach' | 'radius' | 'depth' | 'turns' | 'width' | 'wake' | 'wisps' | 'handSize';

function build(fx: Fx<Dial>) {
  const { reach, radius, depth, turns, width, wake, wisps, handSize } = fx.p as Record<Dial, number>;
  const calm = fx.reduced;
  const k = Math.sqrt(fx.intensity);
  const phase = fx.rand.angle();
  const flat = fx.look.solid > 0;
  const life = 1.03;
  const release = (u: number) => Math.min(1, Math.max(0, (u - 0.135) / 0.865));
  const advance = (u: number) => {
    const t = release(u);
    return 0.055 + reach * (calm ? 0.58 * ease.inOut(t) : t * (1.43 - 0.43 * t));
  };
  const roll = (u: number) => phase + turns * TAU * (calm ? 0.09 : 1) * u * (1.15 - 0.15 * u);
  const form = (u: number) => 0.18 + 0.82 * ease.outCubic(Math.min(1, u / 0.42));
  const handEnvelope = keys([0, 0.42], [0.14, 1], [0.65, 0.96], [0.98, 0]);
  const unwind = (u: number) => Math.min(1, Math.max(0, (u - 0.73) / 0.225)) ** 2;
  const weight = keys([0, 0], [0.12, 0.76], [0.23, 1], [0.64, 0.91], [0.81, 0.69], [0.9, 0.49], [0.96, 0]);
  const radiusAt = (u: number) => radius * k * form(u) * (1 + 0.24 * release(u) ** 4);
  // A true 3D ring tilted about the vertical: its 2D x width is `depth` of the radius, so the rest of the
  // circle reaches along z, opening the ring toward the viewer as the camera turns.
  const tilt = Math.sqrt(Math.max(0, 1 - depth * depth));
  const point = (u: number, a: number, r: number): Vec3 => {
    const y = Math.sin(a) * radiusAt(u) * r;
    const across = Math.cos(a) * radiusAt(u) * r;
    return [advance(u) + depth * across + 0.15 * y, y, -tilt * across];
  };
  const thickness = (u: number) => width * k * weight(u) * (flat ? 1.1 : 1);

  // The palm opens into the cast, then pulls back while the vortex flies free.
  fx.shape(castingPalm, {
    name: 'hand', dur: 0.78, color: 'secondary', color2: 'primary', color3: 'accent', glow: 0.06,
    size: u => handSize * (0.93 + 0.07 * k) * handEnvelope(u),
    pos: u => [-0.18 * handSize - (calm ? 0.04 : 0.2) * (1 - Math.min(1, u * 6) + 0.82 * u), -0.035, 0],
    facing: [0.24, 0, 1],
    rot: u => (calm ? 0 : 0.18 * (1 - Math.min(1, u * 5))) - 0.12,
    p: { open: u => ease.outCubic(Math.min(1, u * 4)) },
  });

  // Each streamer follows a different patch of the rim, with a short angular lag at its tip.
  const count = Math.max(2, Math.round(wisps * k));
  for (let i = 0; i < count; i++) {
    const angle = Math.PI * (0.55 + 0.9 * (i + fx.rand.range(0.08, 0.92)) / count);
    const span = wake * fx.rand.range(0.62, 1.06) * (calm ? 0.5 : 1);
    const drift = fx.rand.range(0.4, 1.2);
    fx.ribbon({
      name: 'wake', dur: life, tail: unwind, segments: 22,
      path: (s, u) => {
        const lag = (1 - s) * Math.min(release(u), span);
        const a = angle + 0.13 * Math.sin(roll(u) - 3 * lag);
        const [x, y, z] = point(u, a, 0.96 - drift * lag * 0.64);
        return [x - advance(u) + advance(u - lag), y + lag * 0.28 * Math.sin(roll(u) - 5 * lag), z];
      },
      width: u => thickness(u) * 0.82 * Math.min(1, 6 * release(u)),
      taper: s => Math.sin(Math.PI * s) * (0.36 + 0.96 * s),
      color: ['secondary', 'primary', 'accent'], glow: 0.38,
    });
  }

  // A steeply foreshortened torus. Its differently sized crests travel around the opening.
  fx.ribbon({
    name: 'ring', dur: life, segments: 72,
    path: (s, u) => point(u, s * TAU + roll(u), 1),
    width: u => thickness(u) * 1.27, taper: s => 0.84 + 0.16 * Math.cos(s * TAU * 3),
    color: ['primary', 'secondary', 'primary', 'accent', 'primary'], glow: 0.32,
    tail: unwind,
  });
  for (let i = 0; i < 3; i++) {
    const arc = 2.46 - i * 0.37;
    const offset = TAU * i / 3;
    fx.ribbon({
      name: 'crests', dur: life, tail: unwind, segments: 28,
      path: (s, u) => point(u, roll(u) + offset - arc * (1 - s), 1 + (0.46 - 0.085 * i) * (1 - s ** 2)),
      width: u => thickness(u) * (1.44 - 0.23 * i),
      taper: s => Math.pow(s, 0.72) * (1 - s ** 10) * 1.42,
      color: ['primary', 'accent', 'core'], glow: 0.55,
    });
    fx.ribbon({
      name: 'slipstream', dur: life, tail: unwind, segments: 22,
      path: (s, u) => point(u, roll(u) + offset - 0.32 - arc * 0.78 * (1 - s), 0.71 + 0.15 * s),
      width: u => thickness(u) * 0.46, taper: s => Math.sin(s * Math.PI),
      color: ['secondary', 'accent', 'primary'], glow: 0.32,
    });
  }
  fx.sound('whoosh', { at: 0.12, pitch: 1.09, volume: 0.72 });
}

export default defineEffect({
  id: 'wind.palm-vortex-cast', title: 'Spinning air ring cast', category: 'wind',
  use: 'Play at an open palm facing the target to launch a spinning ring of compressed air along +x.',
  find: {
    en: ['spinning air ring leaving hand', 'palm launched wind vortex', 'throw a wind ring', 'air donut projectile', 'gust from an open hand'],
    zh: ['掌心发射旋转气环', '手掌打出风圈', '空气涡环弹', '掌风飞环'],
  },
  kind: 'rings', objects: ['hand'], events: ['projectile.fire', 'spell.cast'], elemental: true,
  timing: 'once', duration: 1.1, center: [1.3, 0], extent: 2.55, extentMax: 3.55,
  params: {
    reach: { default: 3.05, min: 2, max: 3.65, about: 'Distance the vortex travels from the hand.' },
    radius: { default: 0.87, min: 0.62, max: 1.1, about: 'Radius of the open air ring in flight.' },
    depth: { default: 0.54, min: 0.36, max: 0.81, about: 'Apparent width of the opening relative to its height.' },
    turns: { default: 1.48, min: 0.52, max: 2.3, about: 'Revolutions of the curling crests before dispersal.' },
    width: { default: 0.137, min: 0.085, max: 0.186, about: 'Thickness of the wind bands around the rim.' },
    wake: { default: 0.42, min: 0.2, max: 0.63, about: 'Fraction of the cast traced by the longest streamers.' },
    wisps: { default: 5, min: 3, max: 8, about: 'Number of wind streaks trailing the ring.' },
    handSize: { default: 0.87, min: 0.64, max: 1.12, about: 'Size of the open glove at the casting point.' },
  },
  variants: {
    razor: { about: 'A thin, fast, edge-on ring with a long wake for a cutting shot.', speed: 1.28, params: { depth: 0.36, width: 0.09, turns: 2.2, wake: 0.6, reach: 3.62 } },
    billow: { about: 'A wide, slow gust with a broad opening for pushing enemies back.', speed: 0.81, params: { radius: 1.1, depth: 0.74, width: 0.18, turns: 0.76, wisps: 8 } },
    flick: { about: 'A compact puff for a quick cast at close range.', params: { handSize: 0.72, reach: 2.06, radius: 0.62, wake: 0.21, wisps: 3 }, parts: { slipstream: { off: true } } },
  },
  build, reduced: build,
});
