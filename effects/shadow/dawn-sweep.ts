import { clamp01, defineEffect, ease, type Fx, type Role, type Vec3 } from '../../core/index.ts';
import { dawnLandscape } from '../../shapes/shadow-dawn-sweep.ts';

type Control = 'trees' | 'height' | 'length' | 'travel' | 'rise' | 'sunSize' | 'slope' | 'ridge';

const f32 = Math.fround;
// The shader's tree hash and crest, in float32, so each fir card meets its own drawn root exactly.
function treeRoot(i: number, count: number, phase: number, slope: number): { root: number; base: number } {
  const fract32 = (v: number): number => f32(f32(v) - Math.floor(v));
  const ph = f32(phase);
  const sp = f32(slope);
  let px = fract32(f32(f32(i + 1) * f32(123.34)));
  let py = fract32(f32(ph * f32(456.21)));
  const d = f32(f32(px * f32(px + f32(45.32))) + f32(py * f32(py + f32(45.32))));
  px = f32(px + d); py = f32(py + d);
  const jitter = fract32(f32(px * py));
  const root = f32(f32(f32(f32(i) / f32(count - 1)) - f32(.5)) * f32(1.13) + f32(f32(.09) * f32(jitter - f32(.5))));
  const cos = f32(Math.cos(f32(f32(f32(4.9) * root) + f32(ph * f32(2)))));
  const crest = f32(f32(f32(.22) + f32(root * sp)) + f32(f32(.054) * cos));
  return { root, base: f32(crest - f32(.054)) };
}

function sunrise(fx: Fx<Control>, calm: boolean) {
  const { trees, height, length, travel, rise, sunSize, slope, ridge } = fx.p;
  const phase = fx.rand.next();
  const day = (u: number) => calm ? .43 : ease.smooth(clamp01((u - .065) / rise));
  const size = (u: number) => 2.6 * Math.sqrt(fx.intensity) *
    ease.outCubic(clamp01(u / .16)) * ease.smooth(clamp01((.98 - u) / .19));
  const count = Math.round(trees);
  const land = { phase, trees: count, height, reach: length, travel, day, sunSize, slope, ridge };
  const paint = (name: 'sun' | 'meadow' | 'shadows' | 'pines', sunlight: boolean) => ({
    color: (sunlight && !fx.recoloured(name) ? 'gold' : 'primary') as Role,
    color2: 'secondary' as Role,
    color3: (name === 'sun' ? 'core' : 'accent') as Role,
  });
  // The low sun is an upright card fixed in the sky far behind the meadow.
  fx.shape(dawnLandscape, {
    name: 'sun', facing: 'upright', pos: [0, 0, -2.4], size, glow: 0,
    ...paint('sun', true), p: { layer: 0, ...land },
  });
  // The meadow and its sweeping cast shadows lie flat on the ground plane.
  fx.shape(dawnLandscape, {
    name: 'meadow', space: 'ground', size, glow: 0,
    ...paint('meadow', true), p: { layer: 1, ...land },
  });
  fx.shape(dawnLandscape, {
    name: 'shadows', space: 'ground', size, glow: 0,
    ...paint('shadows', false), p: { layer: 2, ...land },
  });
  // Each fir stands upright in space above its own ground root, where its shadow starts.
  for (let i = 0; i < count; i++) {
    const { base } = treeRoot(i, count, phase, slope);
    fx.shape(dawnLandscape, {
      name: 'pines', space: 'ground', facing: 'upright',
      pos: (u: number): Vec3 => [0, base * size(u), 0],
      size, glow: 0, ...paint('pines', false),
      p: { layer: 3, ...land, only: i, offY: -base },
    });
  }
  fx.sound('sweep', { pitch: .68, volume: .23 });
}

export default defineEffect({
  id: 'shadow.dawn-sweep',
  title: 'Long sweeping shadows at dawn',
  category: 'shadow',
  kind: 'shadow',
  objects: ['meadow', 'pines', 'sun'],
  use: 'Centre this sunrise over a clearing as a new day begins and the shadows swing across the grass.',
  find: {
    en: ['long sweeping shadows at dawn', 'pine shadows at sunrise', 'morning light across a hillside'],
    zh: ['黎明掠过草地的长影', '日出松树投影', '晨光下的山坡'],
  },
  events: ['level.start'],
  timing: 'once',
  duration: 4.2,
  extent: 2.65,
  params: {
    trees: { default: 4, min: 2, max: 6, about: 'Number of pines casting shadows.' },
    height: { default: .34, min: .2, max: .44, about: 'Height of the trees above the horizon.' },
    length: { default: .92, min: .54, max: 1.2, about: 'Length of the earliest shadows down the hill.' },
    travel: { default: .52, min: .21, max: .68, about: 'How far the low sun swings to either side.' },
    rise: { default: .77, min: .42, max: .88, about: 'Fraction of the scene spent crossing the sky.' },
    sunSize: { default: .25, min: .16, max: .31, about: 'Radius of the rising sun.' },
    slope: { default: .09, min: -.21, max: .21, about: 'Tilt of the grassy skyline.' },
    ridge: { default: .15, min: 0, max: 1, about: 'Reach of the neighbouring hill shadow, 0 for none.' },
  },
  variants: {
    meadow: {
      about: 'A long slope shadow sweeps off a green meadow below two small firs.',
      colors: ['#ffdd7a', '#264254', '#85b353', '#fffde5'],
      params: { ridge: 1, trees: 2, height: .22, slope: -.2, length: .66, travel: .42 },
    },
    frost: {
      about: 'A pale winter sun creeps over a dense stand of tall pines.',
      colors: ['#ffdcc0', '#35335e', '#8dc9ed', '#fffff8'], speed: .78,
      params: { sunSize: .17, trees: 6, height: .43, length: 1.1, travel: .28 },
    },
    solstice: {
      about: 'A huge red sun sends three shadows racing across a copper field.',
      colors: ['#ff7546', '#692344', '#eead4d', '#ffe68a'],
      params: { trees: 3, travel: .67, rise: .54, sunSize: .31, slope: -.08 },
    },
    rye: {
      about: 'A warm low sun sweeps long pine shadows across a flat field of ripe golden rye.',
      colors: ['#fbd35a', '#63401a', '#dda220', '#fff5c8'],
      params: { trees: 3, height: .28, length: 1.08, travel: .48, rise: .7, sunSize: .27, slope: -.02, ridge: 0 },
    },
    fieldSweep: {
      about: 'A stand of pines sends moving shadows sweeping across wide open green fields.',
      colors: ['#ffe27a', '#2c4433', '#96c94e', '#fffbe6'],
      params: { trees: 5, height: .36, length: 1.2, travel: .68, rise: .6, sunSize: .23, slope: .04, ridge: 0 },
    },
  },
  build(fx) { sunrise(fx, false); },
  reduced(fx) { sunrise(fx, true); },
});
