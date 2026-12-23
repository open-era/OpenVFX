import { clamp01, defineEffect, ease, type Closing, type Fx, TAU } from '../../core/index.ts';
import { snowCast } from '../../shapes/shadow-snow-cast.ts';

type Keys = 'count' | 'length' | 'width' | 'height' | 'swing' | 'softness' | 'posts' | 'mist';

function cast(fx: Fx<Keys>, calm: boolean) {
  const { count, length, width, height, swing, softness, posts, mist } = fx.p;
  const phase = fx.rand.angle();
  const vanish = (u: number) => ease.smooth(clamp01(1 - u * 1.35));
  const close = calm ? { p: { reveal: vanish } } : { size: vanish };
  const cool = fx.look.solid > 0 ? 'accent' : 'primary';
  const travel = (u: number) => phase + TAU * u;
  const p = {
    count: Math.round(count), width, height, softness, posts, mist,
    reach: (u: number) => length * (1 + (calm ? 0 : .1 * Math.sin(travel(u)))),
    slope: (u: number) => .44 + (calm ? 0 : swing * Math.cos(travel(u))),
    drift: (u: number) => calm ? phase : travel(u),
  };
  // The snowfield and its cast shadows lie flat on the floor, so the 3D view shows them in true perspective.
  for (const [mode, name] of (['snow', 'shadows'] as const).entries()) {
    const styled = fx.recoloured(name);
    fx.shape(snowCast, {
      name, space: 'ground', close, glow: 0, size: 3 * Math.sqrt(fx.intensity),
      color: styled ? 'primary' : cool,
      color2: styled ? 'secondary' : 'dark',
      color3: styled ? 'accent' : cool,
      p: { ...p, mode, reveal: 1, frost: styled ? 0 : 1, calm: calm ? 1 : 0, tree: -1 },
    });
  }
  // Each pine stands upright on the snowfield at its own spot and depth. Its painted ground coordinate (bx, by)
  // becomes the floor position (bx, -by) with height from the card, so the grove recedes into the scene while the
  // 2D projection keeps the original layout pixel for pixel.
  const trees = Math.max(1, Math.round(count));
  const styled = fx.recoloured('trees');
  // The grove's release shrinks the whole snowfield toward its origin; each card carries the same scale so its pine
  // stays at its painted place on the field while the field closes in. The card drops to zero size only once that
  // fade has already hidden the pines, so the last frame is empty in the frame data as well as on screen.
  const closedOut = (e: number): number => (e < 0.7407 ? 1 : 0);
  const treeClose: Closing = calm
    ? { p: { reveal: vanish } }
    : { p: { shrink: vanish }, size: closedOut };
  const k = Math.sqrt(fx.intensity);
  // Window of the painted snowfield each pine card spans, in the painting's own uv coordinates: the pines all stand
  // in the left half, from just above the base row to above the tallest crown allowed by the parameters.
  const HX = 1.08, HY = 0.68;
  for (let i = 0; i < trees; i += 1) {
    const row = (i + .5) / trees - .5;
    const by = 0.02 + row * 0.8;
    fx.shape(snowCast, {
      name: 'trees', space: 'ground', facing: 'upright',
      pos: [0, by * 3 * k, 0],
      close: treeClose, glow: 0, size: [3 * k * HX, 3 * k * HY],
      color: styled ? 'primary' : cool,
      color2: styled ? 'secondary' : 'dark',
      color3: styled ? 'accent' : cool,
      p: { ...p, mode: 2, reveal: 1, frost: styled ? 0 : 1, calm: calm ? 1 : 0, tree: i },
    });
  }
  fx.sound('sweep', { loop: true, volume: .13, pitch: .58 });
}

export default defineEffect({
  id: 'shadow.snow-cast',
  title: 'Long blue shadows on snow',
  category: 'shadow',
  kind: 'shadow',
  objects: ['snow', 'trees'],
  use: 'Place at the centre of a snowy clearing to cast long pine shadows in shifting winter light.',
  find: {
    en: ['long blue shadow on snow', 'pine tree shadows', 'winter afternoon light', 'long cast shadows'],
    zh: ['雪地上的蓝色长影', '松树投影', '冬日斜阳', '雪地树影'],
  },
  events: ['weather.snow'],
  timing: 'loop',
  duration: 6,
  attack: .42,
  release: .55,
  extent: 3,
  params: {
    count: { default: 3, min: 1, max: 4, about: 'Number of trees casting shadows.' },
    length: { default: 1.22, min: .66, max: 1.48, about: 'Reach of the projected silhouettes across the ground.' },
    width: { default: .135, min: .08, max: .19, about: 'Spread of the low branches and their shadows.' },
    height: { default: .52, min: .32, max: .63, about: 'Height of the standing trees.' },
    swing: { default: .19, min: .04, max: .33, about: 'How far the shadow tips swing as the light moves.' },
    softness: { default: .022, min: .005, max: .13, about: 'Penumbra width at the far end of each shadow.' },
    posts: { default: 0, min: 0, max: 1, about: 'Morph the trees into square columns, with 0 for natural pines.' },
    mist: { default: .06, min: 0, max: 1, about: 'Strength of passing veils of mist, 0 for clear air.' },
  },
  variants: {
    mist: {
      about: 'A screen of fog softens long shadows in a silver grove.',
      colors: ['#82a1a6', '#425268', '#edf7ed'],
      params: { mist: .92, count: 4, softness: .12, width: .16, swing: .08 },
    },
    warehouse: {
      about: 'Steel columns throw long dark shadows over warm concrete.',
      colors: ['#aa8968', '#222334', '#fcd69c'],
      params: { posts: 1, count: 4, softness: .009, mist: 0, length: 1.4, swing: .28 },
    },
    moonrise: {
      about: 'One broad fir stands against violet snow by moonlight.',
      colors: ['#6862b7', '#201e47', '#ccafff'],
      params: { count: 1, height: .62, width: .19, swing: .32, length: 1.36 },
    },
    bough: {
      about: 'A single short evergreen sways its broad crisp shadow across fresh snow.',
      colors: ['#d5e8dc', '#183a2b', '#9fe3bd'],
      params: { count: 1, height: .4, width: .19, swing: .33, length: 1.46, softness: .012, mist: 0 },
    },
    gate: {
      about: 'A row of iron gate bars casts long crisp shadows that stretch across pale snow.',
      colors: ['#e2eef7', '#1d3049', '#f4fbff'],
      params: { posts: 1, count: 4, height: .6, width: .19, swing: .3, length: 1.48, softness: .009, mist: 0 },
    },
  },
  build(fx) { cast(fx, false); },
  reduced(fx) { cast(fx, true); },
});
