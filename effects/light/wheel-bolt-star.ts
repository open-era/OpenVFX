import { defineEffect, ease, type Fx } from '../../core/index.ts';
import { ring } from '../../shapes/basic.ts';
import { lugTrace, lugWheel, wheelLug } from '../../shapes/wheel-bolt-star.ts';

const duration = 2.2;
const clamp = (x: number) => Math.max(0, Math.min(1, x));

function assemble(calm: boolean) {
  return function build(fx: Fx) {
    const { radius, rim, spoke, boltSize, traceTime, width, sparks, spread } = fx.p as Record<
      'radius' | 'rim' | 'spoke' | 'boltSize' | 'traceTime' | 'width' | 'sparks' | 'spread', number>;
    const r = radius * Math.sqrt(fx.intensity);
    const turn = Math.PI / 2 + fx.rand.range(-0.13, 0.13);
    const begin = 0.24;
    const finish = begin + traceTime;
    const size = (u: number) => r * ease.outCubic(clamp(u * duration / begin)) *
      (1 - ease.smooth(clamp((u * duration - 1.68) / 0.41)));
    const progress = (u: number) => {
      const t = clamp((duration * u - begin) / traceTime) * 5;
      return calm ? t : Math.floor(t) + ease.smooth(t % 1);
    };
    fx.shape(lugWheel, {
      name: 'wheel', size, color: 'secondary', color2: 'primary', color3: 'accent', glow: 0,
      p: { turn, rim, spoke },
    });
    for (let i = 0; i < 5; i++) {
      const angle = turn - i * 4 * Math.PI / 5;
      const x = 0.64 * Math.cos(angle), y = 0.64 * Math.sin(angle);
      const at = begin + i * traceTime / 5;
      const charge = (u: number) => ease.smooth(clamp((u * duration - at + 0.035) / 0.1));
      fx.shape(wheelLug, {
        name: 'bolts', pos: u => [x * size(u), y * size(u)], size: u => boltSize * size(u),
        color: 'accent', color2: 'secondary', color3: 'core', glow: 0.04,
        p: { charge, twist: fx.rand.angle() },
      });
      fx.shape(ring, {
        name: 'contacts', at, dur: 0.28, pos: [r*x, r*y], size: boltSize * r * 1.65,
        color: 'primary', color2: 'accent', glow: 0.6,
        p: { radius: u => 0.36 + 0.51 * ease.outCubic(u), width: u => 0.16 * (1 - u) },
        alpha: u => 1 - u*u,
      });
      // The outside face is in the xy plane. Hot filings leave the proud end of each bolt in depth too.
      fx.field({
        name: 'filings', at, sprite: 'spark', count: Math.round(sparks * fx.intensity),
        from3d: { shape: 'sphere', at: [r*x, r*y, r*boltSize*0.55], r: r*boltSize*0.32 },
        life: [0.14, 0.29], speed: [r * spread * 0.45, r * spread], drag: 3.6, gravity: 2.8,
        size: [r*0.014, r*0.028], aspect: [1.7, 3.4], sizeOver: u => 1 - u*u,
        color: ['core', 'accent', 'primary'], glow: 0.74,
      });
      fx.sound('hit', { at, pitch: 1.18 + i * 0.13, volume: 0.12 });
    }
    fx.shape(lugTrace, {
      name: 'star', size, color: 'primary', color2: 'accent', color3: 'core', glow: 0.63,
      p: { turn, progress, width: u => width + (calm ? 0 : 0.007) * Math.max(0, 1 - Math.abs(u*duration-finish)/0.16),
        bloom: width*3.8, calm: calm ? 1 : 0 },
    });
    fx.signal('locked', finish);
    fx.sound('hit', { at: finish, pitch: 0.86, volume: 0.32 });
    fx.feel({ at: finish, shake: 0.045 });
  };
}

export default defineEffect({
  id: 'light.wheel-bolt-star', title: 'Wheel bolts trace a glowing star', category: 'light',
  use: 'Centre on the axle when a wheel is secured to show the five lug bolts lighting in cross-tightening order.',
  find: {
    en: ['wheel bolts trace glowing star', 'five lug nuts light up in order', 'wheel hub star pattern', 'cross tighten wheel bolts', 'glowing pentagram between studs'],
    zh: ['车轮螺栓连成发光五角星', '轮毂螺母依次点亮', '车轮螺丝星形交叉拧紧'],
  },
  events: ['ui.confirm', 'achievement'], timing: 'once', duration, extent: 2, extentMax: 3.1,
  kind: 'glow', objects: ['wheel', 'bolts'], elemental: true,
  params: {
    radius: { default: 1.9, min: 1.2, max: 2.6, about: 'Half size of the wheel in world units.' },
    rim: { default: 0.086, min: 0.05, max: 0.15, about: 'Thickness of the rim as a fraction of the wheel radius.' },
    spoke: { default: 0.095, min: 0.058, max: 0.14, about: 'Half width of the tapered wheel spokes relative to the radius.' },
    boltSize: { default: 0.136, min: 0.09, max: 0.175, about: 'Washer radius relative to the wheel.' },
    traceTime: { default: 1, min: 0.6, max: 1.28, about: 'Seconds to visit all five bolts and return to the first.' },
    width: { default: 0.026, min: 0.016, max: 0.042, about: 'Half width of the luminous line in wheel radii.' },
    sparks: { default: 8, min: 3, max: 17, about: 'Number of hot metal filings kicked off each bolt.' },
    spread: { default: 1.65, min: 0.8, max: 2.55, about: 'Launch speed of the fastest filings in wheel radii per second.' },
  },
  variants: {
    pitStop: { about: 'A rapid orange trace with a shower of filings for a racing pit stop.',
      colors: ['#ff862a', '#672d40', '#ffc541', '#fff6db'], params: { traceTime: 0.61, sparks: 16, spread: 2.42, width: 0.036 } },
    precision: { about: 'A slow blue alignment check with fine lines and small bolts.',
      colors: ['#28b6ef', '#344481', '#58f7cf', '#ecffff'], params: { traceTime: 1.26, boltSize: 0.095, width: 0.017, sparks: 3, spoke: 0.06 } },
    heavyDuty: { about: 'A broad steel rim and oversized lugs for a heavy vehicle.',
      params: { boltSize: 0.174, spoke: 0.139, rim: 0.146, width: 0.04, spread: 0.92 }, scale: 1.15 },
  },
  build: assemble(false), reduced: assemble(true),
});
