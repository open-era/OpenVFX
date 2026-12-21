import { defineEffect, ease, fall, ramp } from '../../core/index.ts';
import { burst } from '../../shapes/basic.ts';
import { rimArrow, rimPot } from '../../shapes/arrow-pot-ricochet.ts';

export default defineEffect({
  id: 'impact.arrow-pot-ricochet',
  title: 'Arrow bounces off pot rim',
  category: 'impact',
  use: 'Place the origin on the left lip of a cooking pot when an incoming arrow skips up and over it.',
  find: {
    en: ['arrow bounces off pot rim', 'arrow ricochets off cauldron', 'arrow deflected by a cooking pot', 'arrow glances off metal lip', 'fletched arrow rebound'],
    zh: ['箭矢从锅沿弹开', '箭头碰到锅边反弹', '铁锅弹飞弓箭', '箭矢跳弹'],
  },
  events: ['hit.light'], timing: 'once', duration: 1.06,
  extent: 2.76, extentMax: 3.46, kind: 'jolt', objects: ['pot'], elemental: true,
  params: {
    potSize: { default: 1.42, min: 1.02, max: 1.76, about: 'Scale of the pot around the point struck on its lip.' },
    length: { default: 1.77, min: 1.3, max: 2.15, about: 'Length of the arrow from nock to point in units.' },
    girth: { default: 1, min: 0.77, max: 1.5, about: 'Thickness of the shaft between the feathers and the point.' },
    approach: { default: 0.32, min: 0.23, max: 0.4, about: 'Seconds before the point meets the rim.' },
    reach: { default: 2.38, min: 1.52, max: 3.07, about: 'Horizontal reach of the point after it glances off.' },
    rebound: { default: 1.74, min: 1.2, max: 2.46, about: 'Height the arrow gains above the rim.' },
    sparks: { default: 9, min: 4, max: 19, about: 'Number of metal sparks thrown from the strike.' },
    glint: { default: 0.64, min: 0.36, max: 0.93, about: 'Radius of the sharp glint at contact.' },
  },
  variants: {
    skip: { about: 'A low, fast skip over a broad pot with just a few sparks.', speed: 1.25, params: { potSize: 1.7, reach: 3, rebound: 1.2, glint: 0.39, sparks: 4 } },
    copper: { about: 'A short bolt kicks high off a small copper kettle.', colors: ['#e38143', '#642c37', '#ffc65d', '#fff4c6'], params: { length: 1.33, potSize: 1.07, reach: 1.62, rebound: 2.39 } },
    longbow: { about: 'A heavy longbow shaft strikes with a wide spray of sparks in slow motion.', speed: 0.74, params: { length: 2.13, girth: 1.4, sparks: 18, glint: 0.91, approach: 0.38 } },
  },
  build(fx) {
    const { potSize, length, girth, approach, reach, rebound, sparks, glint } = fx.p as Record<
      'potSize' | 'length' | 'girth' | 'approach' | 'reach' | 'rebound' | 'sparks' | 'glint', number>;
    const calm = fx.reduced;
    const power = Math.sqrt(fx.intensity);
    const slope = 0.53 + 0.14 * fx.rand.next();
    const departure = Math.atan2(rebound, reach) * 0.77;
    const gleam = fx.rand.angle();
    const end = 0.96;
    const tuck = (u: number) => ease.smooth(Math.min(1, (1 - u) / 0.25));
    const ringTime = (u: number) => Math.max(0, u * end - approach);
    const rock = (u: number) => {
      const t = ringTime(u);
      return calm ? 0 : 0.085 * power * Math.sin(38 * t) * Math.exp(-10 * t);
    };
    // Keep the left edge of the raised lip at the play origin in every size.
    fx.shape(rimPot, {
      name: 'pot', dur: end, size: u => potSize * tuck(u),
      pos: u => [potSize * (0.75 + rock(u)), -potSize * (0.53 + 0.55 * rock(u))], rot: rock,
      color: 'primary', color2: 'secondary', color3: 'accent', glow: 0,
      p: { gleam: u => gleam + 6 * rock(u) },
    });

    // Translate the point, not the shaft centre: even a long arrow meets the same spot.
    const half = length / 1.88;
    const travel = (u: number) => Math.min(1, Math.max(0, (u * end - approach - 0.035) / (end - approach - 0.035)));
    const angle = (u: number) => {
      const f = travel(u);
      const turn = ease.outCubic(Math.min(1, f * 2.1));
      return -slope + (slope + departure) * turn * (calm ? 0.48 : 1) - 0.11 * f * f;
    };
    const shaftScale = (u: number) => ease.smooth(Math.max(0, Math.min(1, (0.94 - u) / 0.18)));
    fx.shape(rimArrow, {
      name: 'arrow', dur: end, size: [u => half * shaftScale(u), u => half * 0.32 * shaftScale(u)], rot: angle,
      pos: u => {
        const before = Math.max(0, 1 - u * end / approach) * (calm ? 0.42 : 1.19);
        const f = travel(u);
        const distance = (calm ? 0.36 : 1) * f * (1.32 - 0.32 * f);
        const pivot = 0.5 * length * shaftScale(u);
        return [reach * distance - before * Math.cos(slope) - pivot * Math.cos(angle(u)),
          rebound * distance * (1.36 - 0.36 * f) + before * Math.sin(slope) - pivot * Math.sin(angle(u))];
      },
      color: 'primary', color2: 'accent', color3: 'core', glow: 0,
      p: { girth },
    });
    fx.shape(burst, {
      name: 'glint', at: approach, dur: 0.18, rot: fx.rand.angle(),
      size: ramp(glint * power * (calm ? 0.45 : 0.86), glint * power, ease.out),
      p: { spikes: 6, inner: 0.22, jitter: 0.2, sharp: 1.65 },
      color: 'accent', color2: 'core', alpha: fall(0.33), glow: 0.58,
    });
    // Kick filings back toward the nock, clear of the outgoing arrow.
    const speed = calm ? 2.3 : 8.7;
    fx.sprites({
      name: 'sparks', sprite: 'spark', at: approach + 0.012, count: sparks * fx.intensity,
      dir: 1.92, spread: 2.25, life: [0.19, 0.41], speed: [speed * 0.44, speed], drag: 4.8, gravity: 7,
      size: [0.043, 0.073], aspect: [1.9, 3.5], sizeOver: fall(0.12),
      color: ['core', 'accent', 'secondary'], glow: 0.72,
    });
    fx.signal('ricochet', approach);
    fx.feel({ at: approach, shake: 0.09, hitstop: 24 });
    fx.sound('hit', { at: approach, pitch: 1.7, volume: 0.76 });
  },
});
