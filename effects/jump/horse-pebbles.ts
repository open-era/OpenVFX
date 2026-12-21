import { clamp01, defineEffect, ease, keys } from '../../core/index.ts';
import { disc } from '../../shapes/basic.ts';
import { jumpingHorse } from '../../shapes/jumping-horse.ts';

export default defineEffect({
  id: 'jump.horse-pebbles',
  title: 'Jumping horse scattering pebbles',
  category: 'jump',
  use: 'Place at ground level midway across a horse jump to kick gravel back at takeoff and forward on landing.',
  find: {
    en: ['jumping horse scattering pebbles', 'horse jump', 'leaping steed', 'hooves kicking up gravel', 'horse landing on stones'],
    zh: ['骏马跳跃溅起碎石', '马匹腾跃', '马蹄踢飞石子', '跳马落地'],
  },
  events: ['jump', 'land'],
  timing: 'once', duration: 1.65, extent: 2.85, extentMax: 3.8, center: [0, 1.18],
  kind: 'figure', objects: ['horse', 'shadow'], elemental: true,
  params: {
    stature: { default: 1.43, min: 1.05, max: 1.68, about: 'Size of the horse from muzzle to tail in half-lengths.' },
    height: { default: 1.13, min: 0.56, max: 1.64, about: 'Height gained by the body at the crest of the jump.' },
    stride: { default: 1.84, min: 1.02, max: 2.42, about: 'Distance covered between launch and landing.' },
    flight: { default: 0.8, min: 0.59, max: 0.91, about: 'Seconds spent in the air before the forefeet touch down.' },
    count: { default: 17, min: 7, max: 31, about: 'Number of pebbles dislodged per hoof strike.' },
    radius: { default: 0.078, min: 0.047, max: 0.108, about: 'Typical radius of a tumbling stone.' },
    speed: { default: 3.65, min: 2.5, max: 4.6, about: 'Speed of the gravel leaving the hoof in units per second.' },
    spread: { default: 1.08, min: 0.48, max: 1.65, about: 'Width of each fan of stones in radians.' },
  },
  variants: {
    chestnut: { about: 'A chestnut show horse clears a high fence in a long floating jump.',
      colors: ['#ce713b', '#482337', '#ffd598'], params: { height: 1.61, stride: 2.32, flight: 0.91, count: 10 } },
    pony: { about: 'A small grey pony hops briskly across loose grit.',
      colors: ['#c6e0ef', '#465479', '#fff4d5'], params: { stature: 1.08, height: 0.64, flight: 0.6, stride: 1.25, radius: 0.052 } },
    scree: { about: 'A heavy draft horse sends a broad spray of coarse stones down a rocky slope.',
      colors: ['#97745f', '#343549', '#e9bb76'], params: { stature: 1.64, count: 30, radius: 0.103, speed: 4.14, spread: 1.53, height: 0.82 } },
  },
  build(fx) {
    const { stature, height, stride, flight, count, radius, speed, spread } = fx.p as Record<
      'stature' | 'height' | 'stride' | 'flight' | 'count' | 'radius' | 'speed' | 'spread', number>;
    const calm = fx.reduced;
    const travel = stride * (calm ? 0.32 : 1);
    const leap = height * (calm ? 0.35 : 1);
    const launch = 0.2;
    const landing = launch + flight;
    const duration = landing + 0.43;
    const phase = fx.rand.range(-1.8, 1.8);
    const angle = fx.rand.range(0.095, 0.145) * (calm ? 0.24 : 1);
    const progress = (u: number) => clamp01((u * duration - launch) / flight);
    const arc = (u: number) => 4 * progress(u) * (1 - progress(u));
    const squash = keys([0, 1], [0.14 / duration, 0.86], [launch / duration, 1],
      [landing / duration, 1], [(landing + 0.077) / duration, 0.83], [(landing + 0.21) / duration, 1]);
    const envelope = (u: number) => ease.smooth(clamp01(u * duration / 0.12)) * ease.smooth(clamp01((1 - u) * duration / 0.27));
    const x = (u: number) => travel * (progress(u) - 0.5);
    const size = (u: number) => stature * envelope(u);
    const fold = keys([0, 0], [0.22, 0.74], [0.47, 1], [0.69, 0.82], [0.93, 0.12], [1, 0]);
    const extend = keys([0, 0], [0.48, 0], [0.78, 1], [1, 0]);

    fx.shape(disc, {
      name: 'shadow', space: 'ground', dur: duration, pos: u => [x(u), 0],
      size: [u => size(u) * (0.81 - 0.26 * arc(u)), u => size(u) * (0.127 - 0.048 * arc(u))],
      color: 'secondary', color2: 'secondary', alpha: u => 0.57 - 0.29 * arc(u), glow: 0,
      p: { radius: 0.91, hole: -0.1, bloom: 0 },
    });
    fx.shape(jumpingHorse, {
      name: 'horse', dur: duration,
      pos: u => [x(u), 0.675 * size(u) * squash(u) + leap * arc(u)],
      size: [size, u => size(u) * squash(u)], rot: u => angle * Math.sin(2 * Math.PI * progress(u)),
      color: 'primary', color2: 'secondary', color3: 'accent', glow: 0,
      p: {
        tuck: u => fold(progress(u)), reach: u => extend(progress(u)),
        flick: u => phase + u * (calm ? 2 : 9), nod: u => (1 - squash(u)) * 3 + arc(u) * 0.86,
      },
    });

    // The last hind foot pushes back; the first forefoot ploughs forward into fresh gravel.
    for (const side of [-1, 1]) {
      const at = side < 0 ? launch : landing;
      const origin = side * (travel * 0.5 + 0.31 * stature);
      const dir = Math.PI / 2 - side * fx.rand.range(0.43, 0.59);
      const kick = speed * (calm ? 0.55 : 1);
      const from = { shape: 'point' as const, at: [origin, 0.04] as const };
      fx.sprites({
        name: 'dust', at, from, count: count * 0.58 * fx.intensity, emit: 0.068, sprite: 'puff',
        life: [0.18, 0.38], dir: dir - side * 0.52, spread: 0.84, speed: [kick * 0.35, kick * 0.93],
        drag: 4, gravity: 2, size: [radius * 1.2, radius * 2.15], sizeOver: keys([0, 0.38], [0.32, 1], [1, 0]),
        alpha: 0.52, color: ['secondary', 'primary', 'accent'], glow: 0,
      });
      // Keep the low, fast chips short-lived; the steeper stones carry the long arc.
      for (const high of [false, true]) {
        fx.sprites({
          name: 'pebbles', at, from, count: count * (high ? 0.45 : 0.55) * fx.intensity, emit: 0.035, sprite: 'shard',
          life: high ? [0.37, 0.48] : [0.21, 0.31], dir: dir + side * spread * (high ? 0.26 : -0.21),
          spread: spread * (high ? 0.46 : 0.38), speed: high ? [0.76 * kick, kick] : [kick, 1.23 * kick], gravity: 2.96 * kick,
          size: [radius * 0.66, radius * 1.22], aspect: [1, 1.46], rot: [0, Math.PI], spin: [-11, 11],
          sizeOver: keys([0, 0.65], [0.12, 1], [0.68, 0.92], [1, 0]),
          color: ['accent', 'secondary', 'primary'], glow: 0,
        });
      }
      fx.mesh({
        name: 'pebbles', at, dur: 0.39, geometry: 'chunks', count: Math.ceil(count * 0.36 * fx.intensity),
        pos: [origin, 0, 0.04], radius: 0.04, size: u => radius * 1.12 * (1 - u ** 4),
        speed: kick * 0.42, lift: kick * 0.83, gravity: kick * 3.7, variation: 0.36, spin: 8,
        color: 'secondary', color2: 'primary', color3: 'accent', rim: 0.36, fallback: 'none',
      });
      fx.sound('hit', { at, pitch: side < 0 ? 0.86 : 0.64, volume: side < 0 ? 0.45 : 0.63 });
      fx.sound('hit', { at: at + 0.064, pitch: 1.65, volume: 0.22 });
    }
    fx.feel({ at: landing, shake: 0.105 });
    fx.signal('land', landing);
  },
});
