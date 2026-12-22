import { clamp01, defineEffect, ease, type Fx } from '../../core/index.ts';
import { eveningWater, sinkingSun, stretchingBird } from '../../shapes/shadow-sunset-wings.ts';

type Controls = 'birds' | 'reach' | 'sunSize' | 'span' | 'ripples' | 'unfold' | 'slant';

function dusk(fx: Fx<Controls>, calm: boolean) {
  const { birds, reach, sunSize, span, ripples, unfold, slant } = fx.p;
  const count = Math.round(birds);
  const k = Math.sqrt(fx.intensity);
  const phase = fx.rand.angle();
  const fall = (u: number) => ease.smooth(clamp01((u - .11) / .69));
  const scale = (u: number) => k * ease.outCubic(clamp01(u / .17)) * ease.smooth(clamp01((.967-u)/.19));
  const sunY = (u: number) => .52 + sunSize * (.39 - .43 * (calm ? .5 : fall(u)));
  fx.shape(sinkingSun, {
    name: 'sun', size: u => sunSize * scale(u),
    pos: u => [-slant * scale(u), sunY(u) * scale(u)],
    color: fx.recoloured('sun') ? 'primary' : 'gold', color2: 'core', glow: 0,
    p: { horizon: u => (.52 - sunY(u)) / sunSize },
  });
  fx.shape(eveningWater, {
    name: 'water', size: [u => 2.19 * scale(u), u => 1.43 * scale(u)],
    pos: u => [0, -.776 * scale(u)], glow: 0,
    color: fx.recoloured('water') ? 'primary' : 'gold', color2: 'secondary', color3: 'accent',
    p: { rows: Math.round(ripples), drift: u => phase + u * (calm ? .34 : 3.9) },
  });

  for (let i = 0; i < count; i++) {
    const offset = (i - (count-1)/2) * 1.46;
    const width = span * (count === 1 ? 1 : .53);
    const height = count === 1 ? .87 : .64;
    const face = count > 1 ? -Math.sign(offset) : fx.rand.next() < .5 ? 1 : -1;
    const spread = (u: number) => {
      const open = ease.smooth(clamp01((u - .08 - i * .09) / unfold));
      const relax = ease.smooth(clamp01((u - .64 - i * .045) / .20));
      return calm ? .75 : .08 + .92 * open - .46 * relax;
    };
    // Both projections share a baseline at the feet, even while the vignette closes.
    for (const side of [-1, 1]) {
      const shadow = side < 0;
      const name = shadow ? 'shadow' : 'birds';
      const length = (u: number) => shadow ? .25 + reach * (calm ? .67 : fall(u)) : height;
      fx.shape(stretchingBird, {
        name, glow: 0,
        pos: u => [offset * scale(u), (.13 + .91 * side * length(u)) * scale(u)],
        size: [u => width * (shadow ? 1.2 : 1) * scale(u), u => length(u) * scale(u)],
        color: fx.recoloured(name) ? 'secondary' : 'dark',
        color2: shadow ? 'secondary' : 'accent',
        p: { spread, face, side, shear: shadow ? u => slant * length(u) * .24 : 0 },
      });
    }
  }
  fx.sound('sweep', { at: .06, volume: .29, pitch: .68 });
  fx.sound('whoosh', { at: .36 + unfold, volume: .22, pitch: 1.24 });
}

export default defineEffect({
  id: 'shadow.sunset-wings',
  title: 'Bird shadow stretching at sunset',
  category: 'shadow',
  kind: 'shadow',
  objects: ['birds', 'sun', 'water'],
  use: 'Place at the waterline as a bird spreads its wings and casts a lengthening shadow in the last light of day.',
  find: {
    en: ['bird shadow stretching at sunset', 'long wing shadow', 'evening silhouette on water', 'roosting birds stretching wings'],
    zh: ['夕阳下拉长的鸟影', '黄昏展翅', '水面鸟影', '栖鸟伸展翅膀'],
  },
  events: ['level.complete'],
  timing: 'once',
  duration: 3.6,
  extent: 2.22,
  extentMax: 2.56,
  params: {
    birds: { default: 1, min: 1, max: 2, about: 'Number of birds sharing the shallows.' },
    reach: { default: .89, min: .42, max: 1.04, about: 'Extra half-length of the shadow as the sun sinks.' },
    sunSize: { default: 1.22, min: .92, max: 1.48, about: 'Radius of the setting sun before it dips out of sight.' },
    span: { default: 1.31, min: .95, max: 1.52, about: 'Width of the wings at full stretch.' },
    ripples: { default: 15, min: 8, max: 23, about: 'Number of reflected bands on the water.' },
    unfold: { default: .36, min: .19, max: .54, about: 'Fraction of the play spent opening the wings.' },
    slant: { default: .24, min: -.45, max: .45, about: 'Offset of the sun and opposing lean of the shadow.' },
  },
  variants: {
    roostingPair: {
      about: 'Two roosting birds stretch their wings in turn under a large sun.',
      params: { birds: 2, unfold: .48, sunSize: 1.47, reach: .59, slant: 0 },
    },
    afterglow: {
      about: 'A long shadow falls across crimson water just before night.',
      params: { reach: 1.02, ripples: 9, slant: -.4 }, colors: ['#ff8260', '#30163e', '#ff446a', '#fff596'],
    },
    moonrise: {
      about: 'A slow, quiet wing stretch against a small blue moon.',
      params: { sunSize: .93, span: 1.06, ripples: 22 }, speed: .76, colors: ['#66bbff', '#141a51', '#906cdc'],
    },
    snowbank: {
      about: 'A long, slanted bird shadow stretches across a pale snowbank in the last sunset light.',
      params: { reach: 1.04, span: 1.42, sunSize: 1.32, ripples: 9, unfold: .42, slant: -.4 },
      speed: .9,
      colors: ['#e3f1ff', '#2b3f73', '#ff9c70', '#ffd08a'],
    },
    seabedDapple: {
      about: 'Long teal wing shadows sweep over dappled light bands on a shallow seabed.',
      params: { reach: 1.04, span: 1.44, sunSize: .94, ripples: 23, unfold: .28, slant: .39 },
      speed: .88,
      colors: ['#8fe6d2', '#0b3342', '#5cf2c0', '#f2fff2'],
    },
  },
  build(fx) { dusk(fx, false); },
  reduced(fx) { dusk(fx, true); },
});
