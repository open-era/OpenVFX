import { defineEffect, ease, fall, keys, ramp } from '../../core/index.ts';
import { ring } from '../../shapes/basic.ts';
import { emberTread } from '../../shapes/ember-tread.ts';

export default defineEffect({
  id: 'impact.twin-foot-stamp-embers',
  title: 'Twin foot stamp embers',
  category: 'impact',
  use: 'Play between the feet as a fighter stamps left then right, kicking hot coals out of two glowing boot prints.',
  find: {
    en: ['twin foot stamp embers', 'double stomp sparks', 'burning boot prints', 'fiery footsteps', 'two foot landing', 'stamping on hot coals'],
    zh: ['双脚跺地火星', '双脚踏火', '燃烧的脚印', '踩出余烬', '落地火花'],
  },
  events: ['hit.heavy'],
  timing: 'once', duration: 1.12, extent: 1.95, extentMax: 2.65, center: [0, 0.25],
  kind: 'spray', objects: [], elemental: true,
  params: {
    stance: { default: 1.18, min: 0.95, max: 1.6, about: 'Distance between the two sole centres.' },
    sole: { default: 0.86, min: 0.62, max: 1.02, about: 'Half-length of each boot stamp before the rounded edges.' },
    beat: { default: 0.17, min: 0, max: 0.29, about: 'Seconds between stamps; 0 lands both feet together.' },
    wave: { default: 1, min: 0.72, max: 1.32, about: 'Radius of the pressure ripple from each foot.' },
    count: { default: 18, min: 7, max: 34, about: 'Embers kicked up by each sole.' },
    speed: { default: 5.4, min: 3.4, max: 7.2, about: 'Launch speed of the fastest hot coals in units per second.' },
    spread: { default: 1.95, min: 1.1, max: 2.65, about: 'Opening angle of each outward spray in radians.' },
    grain: { default: 0.068, min: 0.045, max: 0.092, about: 'Half-width of the largest coal.' },
  },
  variants: {
    landing: { about: 'Both boots land together in a wide stance and throw a dense crown of sparks.',
      params: { beat: 0, stance: 1.5, wave: 1.3, count: 30, spread: 2.5 }, shake: 1.5 },
    tiptoe: { about: 'Quick little steps scatter a few fine cinders without a shock ring.',
      params: { sole: 0.64, stance: 0.98, count: 9, grain: 0.05, speed: 3.8 }, parts: { ripple: { off: true } }, speed: 1.3 },
    forge: { about: 'Two deliberate hammering steps throw chunky orange coals high into the air.',
      colors: ['#ff792a', '#a3230c', '#ffd43a', '#fff5ce'], params: { beat: 0.28, sole: 1, speed: 6.9, grain: 0.09, spread: 1.3 } },
  },
  build(fx) {
    const { stance, sole, beat, wave, count, speed, spread, grain } = fx.p as Record<
      'stance' | 'sole' | 'beat' | 'wave' | 'count' | 'speed' | 'spread' | 'grain', number>;
    const k = Math.sqrt(fx.intensity);
    const coal = grain / Math.sqrt(Math.max(1, fx.look.chunk));
    for (const side of [-1, 1]) {
      const at = side < 0 ? 0 : beat;
      const x = side * stance * k / 2;
      const angle = -side * fx.rand.range(0.13, 0.28);
      const length = sole * k;
      const out = Math.PI / 2 - side * 0.52;
      fx.shape(ring, {
        name: 'ripple', space: 'ground', at, dur: 0.27, pos: [x, 0], size: wave * k,
        color: 'primary', color2: 'accent', glow: 0.65, alpha: fall(0.28),
        p: { radius: ramp(0.23, 0.9, ease.outCubic), width: ramp(0.13, 0.01, ease.out) },
      });
      fx.shape(emberTread, {
        name: 'footprints', space: 'ground', at, dur: 0.77, pos: [x, 0], rot: angle,
        size: keys([0, length * 0.74], [0.08, length * 1.06], [0.16, length], [0.7, length], [1, 0]),
        color: 'primary', color2: 'secondary', color3: 'accent', glow: 0.4, alpha: fall(0.58),
        p: { side, heat: fall(0.1, ease.out) },
      });
      // A short, low fan breaks sideways off the outside edge before the coals rise.
      const edge = x + side * length * 0.26;
      fx.sprites({
        name: 'sparks', sprite: 'spark', at, emit: 0.045, count: count * 0.55 * fx.intensity, life: [0.19, 0.34],
        from: { shape: 'disc', at: [edge, 0], r: length * 0.11 },
        flight: { from3d: { shape: 'sphere', at: [edge, 0.04, 0], r: 0.11 * length }, tilt: side * 0.2, flowZ: 0.18 },
        dir: out - side * 0.66, spread: spread * 0.92, speed: [speed * 0.8, speed * 1.45], drag: 4.7, gravity: 5,
        size: [grain * 0.52, grain], sizeOver: fall(0.3), velocityStretch: { amount: 0.55, max: 4 },
        color: ['core', 'accent', 'primary'], material: 'embers', glow: 0.95,
      });
      fx.field({
        name: 'embers', sprite: 'spark', at: at + 0.025, emit: 0.1, count: count * fx.intensity, life: [0.37, 0.69],
        from3d: { shape: 'box', at: [x + side * 0.14 * length, 0.04, 0], w: length * 0.62, h: 0.08, d: length * 1.2 },
        dir: out, spread, speed: [0.58 * speed, speed], gravity: 5.9, drag: 2.45,
        flow: { strength: 0.18, z: 0.6, scale: 0.32, scroll: 3 },
        size: [coal * 0.72, coal * 1.28], aspect: [1.1, 1.7], spin: [-6, 6],
        sizeOver: keys([0, 0.65], [0.16, 1], [0.55, 0.86], [1, 0]),
        color: ['accent', 'primary', 'primary', 'secondary'], material: 'embers', alphaOver: fall(0.5), glow: 0.85,
      });
      fx.feel({ at, shake: 0.13 });
      fx.sound('hit', { at, pitch: side < 0 ? 0.82 : 0.69, volume: 0.68 });
    }
  },
});
