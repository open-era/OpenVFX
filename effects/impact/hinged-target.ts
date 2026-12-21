import { defineEffect, ease, fall, keys } from '../../core/index.ts';
import { burst } from '../../shapes/basic.ts';
import { targetAxle, targetPlate } from '../../shapes/hinged-target.ts';

export default defineEffect({
  id: 'impact.hinged-target',
  title: 'Knockdown shooting target',
  category: 'impact',
  use: 'Play at the bullseye when a shot knocks a hinged range target flat against its stop.',
  find: {
    en: ['shooting target folds when hit', 'knockdown target', 'steel plate tips over', 'shooting gallery bullseye', 'hinged target falls flat'],
    zh: ['射击靶中弹倒下', '击倒靶', '翻倒的钢靶', '命中靶心', '射击场翻转靶'],
  },
  events: ['bullet.impact', 'hit.light'],
  timing: 'once', duration: 1.16, center: [0.14, -0.23], extent: 1.58, extentMax: 2.05,
  elemental: true, kind: 'jolt', objects: ['plate', 'stem', 'hinge'],
  params: {
    radius: { default: 0.84, min: 0.56, max: 1.04, about: 'Radius of the round steel plate.' },
    stem: { default: 0.34, min: 0.18, max: 0.55, about: 'Exposed length of the neck above the axle.' },
    bull: { default: 0.21, min: 0.13, max: 0.33, about: 'Bullseye radius as a fraction of the face.' },
    fold: { default: 0.36, min: 0.22, max: 0.51, about: 'Seconds from impact to the first contact with the stop.' },
    bounce: { default: 0.24, min: 0.06, max: 0.42, about: 'Angle in radians that the plate kicks back off its stop.' },
    depth: { default: 0.22, min: 0.13, max: 0.38, about: 'Amount of the face visible when flat, seen from above.' },
    count: { default: 12, min: 5, max: 24, about: 'Number of sparks struck from the paint.' },
    speed: { default: 6.8, min: 3, max: 8, about: 'Launch speed of the spark fan in units per second.' },
  },
  variants: {
    fairground: { about: 'A quick red and cream gallery target that springs against its stop.',
      colors: ['#ee3931', '#283649', '#fff2cb', '#fffdf4'], params: { fold: 0.24, bounce: 0.42, bull: 0.31, count: 7 } },
    heavySteel: { about: 'A broad steel disc drops slowly under a shower of hot sparks.',
      colors: ['#5a9eae', '#19395e', '#d9ebeb', '#ffd162'], params: { radius: 1.02, fold: 0.5, bounce: 0.08, count: 23 } },
    longRange: { about: 'A small distant plate on a tall arm with a narrow center mark.',
      params: { radius: 0.57, stem: 0.54, bull: 0.14, depth: 0.14, count: 6, speed: 3.3 }, scale: 0.85 },
  },
  build(fx) {
    const { radius, stem, bull, fold, bounce, depth, count, speed } = fx.p as Record<
      'radius' | 'stem' | 'bull' | 'fold' | 'bounce' | 'depth' | 'count' | 'speed', number>;
    const arm = radius + stem;
    const strike = 0.105;
    const travel = fx.reduced ? 0.5 : fold;
    const stop = strike + travel;
    const azimuth = fx.rand.angle();
    const mx = 0.48 * bull * Math.cos(azimuth);
    const my = 0.48 * bull * Math.sin(azimuth);
    const contact: [number, number] = [mx * radius, my * radius];
    const close = keys([0, 1], [0.69, 1], [0.76, 0.86], [0.88, 0.22], [0.94, 0], [1, 0]);
    const angle = (u: number) => {
      const t = u * fx.duration - strike;
      const f = Math.max(0, Math.min(1, t / travel));
      if (fx.reduced) return Math.PI * 0.5 * ease.smooth(f);
      if (t <= travel) return Math.PI * 0.5 * f * (0.69 + 0.31 * f);
      const rebound = Math.min(1, (t - travel) / 0.26);
      return Math.PI * 0.5 - bounce * Math.abs(Math.sin(2 * Math.PI * rebound)) * (1 - rebound) ** 2;
    };
    // Project the same rigid arm onto the face and the neck, keeping the axle fixed.
    const lean = (u: number) => 0.37 * Math.sin(angle(u));
    const height = (u: number) => Math.cos(angle(u)) + depth * Math.sin(angle(u));
    const w = (u: number) => close(u) * radius;
    fx.ribbon({ name: 'stem', dur: fx.duration, color: ['secondary', 'primary', 'secondary'],
      path: (s, u) => [s * arm * lean(u) * close(u), -arm + s * arm * height(u) * close(u)],
      width: u => w(u) * 0.32, alpha: u => Math.min(1, 3 * close(u)), taper: s => 0.78 + 0.55 * s });
    fx.shape(targetPlate, { name: 'plate', dur: fx.duration,
      pos: u => [arm * lean(u) * close(u), -arm + arm * height(u) * close(u)],
      size: u => 1.16 * w(u), color: 'primary', color2: 'secondary', color3: 'accent', glow: 0,
      p: { lean, depth: height, bull, markX: mx, markY: my, chip: u => u * fx.duration >= strike ? 1 : 0 } });
    fx.shape(targetAxle, { name: 'hinge', dur: fx.duration, pos: [0, -arm],
      size: [u => 0.92 * w(u), u => 0.27 * w(u)], color: 'primary', color2: 'secondary', color3: 'accent', glow: 0 });
    fx.shape(burst, { name: 'strike', at: strike, dur: 0.16, pos: contact, rot: azimuth,
      size: u => radius * (0.44 + 0.68 * ease.outCubic(u)) * (1 - u * u),
      color: 'core', color2: 'primary', glow: 0.65, p: { spikes: 7, sharp: 2.5, inner: 0.18, jitter: 0.5 } });
    fx.sprites({ name: 'sparks', sprite: 'spark', at: strike, from: { shape: 'point', at: contact },
      count: count * fx.intensity, life: [0.18, 0.34], dir: Math.PI / 2, spread: 5.6,
      speed: [0.55 * speed, speed], gravity: 7, drag: 3.8, size: [0.035, 0.06], aspect: [2.2, 4.6],
      sizeOver: fall(0.18), color: ['core', 'accent', 'secondary'], glow: 0.78 });
    fx.sprites({ name: 'chips', sprite: 'shard', at: stop,
      from: { shape: 'point', at: [arm * 0.37 + 0.65 * radius, -arm + arm * depth - 0.07 * radius] },
      count: Math.ceil(count * 0.45) * fx.intensity, life: [0.14, 0.29], speed: [0.24 * speed, 0.56 * speed],
      dir: 1.57, spread: 2.8, gravity: 10, drag: 2, size: [0.04, 0.065], sizeOver: fall(0.24),
      color: ['accent', 'primary', 'secondary'], spin: [-9, 9] });
    fx.feel({ at: strike, shake: 0.08 });
    fx.sound('hit', { at: strike, pitch: 1.45 });
    fx.sound('hit', { at: stop, pitch: 0.68, volume: 0.54 });
    fx.signal('down', stop);
  },
});
