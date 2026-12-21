import { bump, defineEffect, ease, fall, ramp } from '../../core/index.ts';
import { burst } from '../../shapes/basic.ts';
import { driveBelt, driveSheave } from '../../shapes/pulley-flare.ts';

export default defineEffect({
  id: 'impact.pulley-flare',
  title: 'Pulley flare with rubber dust',
  category: 'impact',
  use: 'Place at the upper belt contact when a drive pulley slips and throws rubber dust along the outgoing tangent.',
  find: {
    en: ['pulley flare with rubber dust', 'drive belt slipping', 'belt friction flash', 'pulley throwing rubber crumbs', 'belt drive skid'],
    zh: ['皮带轮摩擦闪光', '传动带打滑', '橡胶粉尘飞溅', '皮带轮冒火花'],
  },
  events: ['hit.light'],
  timing: 'once', duration: 1.04, extent: 2.25, extentMax: 3.05, center: [-0.16, -0.15],
  kind: 'spray', objects: ['belt', 'pulleys'],
  params: {
    radius: { default: 0.58, min: 0.42, max: 0.75, about: 'Radius of each drive pulley in units.' },
    thickness: { default: 0.22, min: 0.15, max: 0.32, about: 'Belt thickness as a fraction of the wheel radius.' },
    spokes: { default: 5, min: 3, max: 8, about: 'Number of spokes around each axle.' },
    spin: { default: 4.8, min: 1.6, max: 7, about: 'Radians the driving wheel turns before coming to rest.' },
    flare: { default: 0.72, min: 0.38, max: 1.05, about: 'Radius of the flash at the slipping contact.' },
    count: { default: 36, min: 12, max: 68, about: 'Number of rubber grains shed by the belt.' },
    speed: { default: 5.8, min: 3.6, max: 7.8, about: 'Top ejection speed of rubber particles in units per second.' },
    spread: { default: 1.15, min: 0.5, max: 1.8, about: 'Width of the dust fan in radians.' },
  },
  variants: {
    seized: { about: 'A heavy belt catches hard and sheds a dense cloud of coarse rubber.', params: { spin: 1.7, thickness: 0.31, spokes: 3, count: 64, spread: 1.75 }, speed: 0.82 },
    racing: { about: 'A narrow racing belt shoots a fast jet of hot grit.', params: { radius: 0.46, thickness: 0.16, spin: 7, speed: 7.6, spread: 0.56, flare: 0.95 }, speed: 1.26, colors: ['#ff9342', '#572d46', '#ffdb54', '#fff8cb'] },
    worn: { about: 'A worn drive barely catches, giving a weak flash and a few slow crumbs.', params: { count: 14, speed: 3.7, flare: 0.39, spokes: 7 }, parts: { sparks: { off: true } }, scale: 0.82 },
  },
  build(fx) {
    const { radius, thickness, spokes, spin, flare, count, speed, spread } = fx.p as Record<
      'radius' | 'thickness' | 'spokes' | 'spin' | 'flare' | 'count' | 'speed' | 'spread', number>;
    const phase = fx.rand.angle();
    const turn = spin * (fx.reduced ? 0.1 : 1);
    const drive = (u: number) => turn * (1 - (1 - u) ** 2);
    // Shrink the whole assembly together, keeping the slipping edge pinned to the origin.
    const wheel = (u: number) => {
      const t = Math.max(0, (u - 0.54) / 0.46);
      return radius * (1 - t * t * (3 - 2 * t));
    };
    const dur = 0.91;
    fx.shape(driveBelt, {
      name: 'belt', dur, pos: u => [-1.325 * wheel(u), -wheel(u)], size: u => 2.7 * wheel(u),
      color: 'secondary', color2: 'primary', color3: 'accent', glow: 0,
      p: { travel: u => drive(u) * 0.78, thickness },
    });
    for (let i = 0; i < 2; i++) {
      fx.shape(driveSheave, {
        name: 'pulleys', dur, pos: u => [-2.65 * i * wheel(u), -wheel(u)], size: u => wheel(u) / 0.90,
        color: 'primary', color2: 'secondary', color3: 'accent', glow: 0,
        p: { turn: u => phase + i * 0.62 + drive(u) * (i ? 0.78 : 1), spokes: Math.round(spokes) },
      });
    }

    const jet = speed * (fx.reduced ? 0.55 : 1);
    const aim = 0.32 + 0.16 * fx.rand.next();
    const grain = fx.look.solid > 0 ? 0.94 : 1.38;
    fx.sprites({
      name: 'dust', at: 0.09, count: count * 0.37 * fx.intensity, emit: 0.21, life: [0.34, 0.67],
      sprite: 'puff', dir: aim, spread, speed: [jet * 0.24, jet * 0.78], drag: 3, gravity: 1.9,
      size: [0.09 * grain, 0.19 * grain], sizeOver: bump(0.38), spin: [-3, 3], alphaOver: fall(0.44),
      color: ['accent', 'secondary', 'secondary'], glow: 0,
    });
    fx.sprites({
      name: 'crumbs', at: 0.08, count: count * fx.intensity, emit: 0.18, life: [0.28, 0.67],
      sprite: 'shard', dir: aim, spread, speed: [jet * 0.45, jet], drag: 2.25, gravity: 6.8,
      size: [0.039 * grain, 0.081 * grain], aspect: [1, 1.65], spin: [-11, 11], sizeOver: fall(0.52),
      color: ['core', 'primary', 'secondary', 'secondary'], glow: 0,
    });
    fx.sprites({
      name: 'sparks', at: 0.065, count: count * 0.28 * fx.intensity, emit: 0.095,
      sprite: 'spark', life: [0.14, 0.29], dir: 0.16, spread: spread * 0.62,
      speed: [jet * 0.84, jet * 1.41], drag: 3.4, gravity: 3.8,
      size: [0.032, 0.057], aspect: [2.3, 4.6], sizeOver: fall(0.32),
      color: ['core', 'accent', 'primary'], glow: 0.84,
    });
    const heat = flare * Math.sqrt(fx.intensity) * (fx.reduced ? 0.65 : 1);
    const flashSize = bump(0.26);
    fx.ribbon({
      name: 'flare', at: 0.045, dur: 0.31, segments: 12,
      path: s => [(s * 2.1 - 0.69) * heat, 0.04 * heat + 0.105 * heat * s * s],
      width: u => 0.16 * heat * flashSize(u), taper: s => Math.sin(Math.PI * s),
      head: ramp(0.34, 1, ease.outCubic), tail: u => u ** 3,
      color: ['primary', 'core', 'accent'], glow: 0.84,
    });
    fx.shape(burst, {
      name: 'flare', at: 0.04, dur: 0.26, size: u => heat * flashSize(u), rot: phase,
      color: 'accent', color2: 'core', glow: 0.86,
      p: { spikes: 7, sharp: 2.4, inner: ramp(0.42, 0.09), jitter: 0.48 },
    });
    fx.light({ name: 'flare', at: 0.05, dur: 0.21, intensity: fall(0.18), radius: heat * 2, color: 'accent' });
    fx.feel({ at: 0.06, shake: 0.06 });
    fx.sound('hit', { at: 0.06, volume: 0.45 });
  },
});
