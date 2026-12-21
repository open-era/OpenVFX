import { clamp01, defineEffect, ease } from '../../core/index.ts';
import { disc } from '../../shapes/basic.ts';
import { ridgeSnow, steelGlint, steelWolf, winterMoon } from '../../shapes/moonlit-steel-wolf.ts';

export default defineEffect({
  id: 'light.moonlit-steel-wolf', title: 'Moonlit steel wolf', category: 'light',
  use: 'Place at the centre of a night encounter to reveal a howling metal wolf as moonlight catches its armour.',
  find: {
    en: ['moonlight reveals metal wolf silhouette', 'moonlit steel wolf', 'silver glint on a mechanical wolf', 'armoured wolf howling on snow', 'lunar reflection on metal fur'],
    zh: ['月光映出金属狼剪影', '月下机械狼', '钢狼仰天长啸', '月光掠过狼身铠甲', '雪地银狼'],
  },
  events: ['spawn.enemy', 'spawn'], timing: 'once', duration: 2.8,
  extent: 2.65, extentMax: 3.6, kind: 'sweep', objects: ['wolf', 'moon', 'snow'],
  params: {
    size: { default: 2.25, min: 1.65, max: 2.7, about: 'Half-width of the wolf and its ledge in world units.' },
    moon: { default: .65, min: .4, max: .8, about: 'Lunar radius relative to the wolf.' },
    offset: { default: .16, min: -.28, max: .34, about: 'Horizontal position of the moon behind the wolf.' },
    crossing: { default: .53, min: .32, max: .66, about: 'Fraction of the play for the reflection to cross from nose to tail.' },
    beam: { default: .35, min: .16, max: .63, about: 'Breadth of the moving band of reflected moonlight.' },
    rim: { default: .024, min: .012, max: .049, about: 'Thickness of the polished bevels along the armour.' },
    glints: { default: 4, min: 2, max: 6, about: 'Number of sharp reflections along the metal plates.' },
  },
  variants: {
    bloodMoon: { about: 'A broad red moon throws a slow copper reflection over heavy armour.', colors: ['#ff9954', '#661838', '#e9483a', '#ffebbc'], params: { moon: .8, offset: -.19, rim: .042, crossing: .65 }, speed: .85 },
    quicksilver: { about: 'A narrow silver glimmer races along a small scout wolf.', colors: ['#b4edff', '#344277', '#6598c8', '#f5feff'], params: { size: 1.78, beam: .17, crossing: .33, glints: 6 }, speed: 1.28 },
    blackIce: { about: 'A dark sentinel stands on bare ice under a small violet moon.', colors: ['#9276ee', '#231753', '#3957ac', '#e9ebff'], params: { moon: .42, offset: .33, rim: .015, glints: 2, beam: .56 }, parts: { snow: { off: true } } },
  },
  build(fx) {
    const { size, moon, offset, crossing, beam, rim, glints } = fx.p as Record<
      'size' | 'moon' | 'offset' | 'crossing' | 'beam' | 'rim' | 'glints', number>;
    const r = size * Math.sqrt(fx.intensity);
    const dur = fx.duration;
    const smooth = (t: number) => ease.smooth(clamp01(t));
    const envelope = (u: number) => smooth(u / .16) * smooth((.937 - u) / .174);
    const scale = (u: number) => r * envelope(u);
    const tilt = fx.rand.range(-1.3, 1.3);
    const start = .145 + fx.rand.range(-.018, .018);
    const front = (u: number) => 1.3 - 2.55 * clamp01((u - start) / crossing);
    const calm = fx.reduced;
    fx.shape(winterMoon, {
      name: 'moon', facing: 'upright', dur, pos: u => [offset * scale(u), (.29 + (calm ? 0 : .08 * smooth(u))) * scale(u), -.9 * scale(u)],
      size: u => scale(u) * moon / .91, color: 'core', color2: 'primary', color3: 'accent', glow: 0,
      p: { tilt, relief: .45 },
    });
    // Snow shelf: rear and front wind-cut ridge cliffs beneath the far/near paws, bridged by a floor snow deck.
    fx.shape(ridgeSnow, {
      name: 'snow', facing: 'upright', dur, size: [u => scale(u) * .92, u => scale(u) * .34], pos: u => [0, -.637 * scale(u), -.18 * scale(u)],
      color: 'secondary', color2: 'accent', color3: 'core', glow: 0,
    });
    fx.shape(disc, {
      name: 'snow', facing: 'floor', dur, size: [u => scale(u) * .72, u => scale(u) * .11], pos: u => [0, -.66 * scale(u), -.08 * scale(u)],
      color: 'secondary', color2: 'accent', glow: 0, p: { hole: -.1, radius: .92, bloom: 0 },
    });
    fx.shape(ridgeSnow, {
      name: 'snow', facing: 'upright', dur, size: [u => scale(u) * .92, u => scale(u) * .34], pos: u => [0, -.637 * scale(u), .02 * scale(u)],
      color: 'secondary', color2: 'accent', color3: 'core', glow: 0,
    });
    const wolfP = {
      front, beam: calm ? beam * 1.5 : beam, rim, polish: calm ? .68 : 1,
      eye: (u: number) => smooth((.79 - front(u)) / .16), shade: fx.recoloured('wolf') ? .68 : .095,
    };
    // Far legs behind the main armoured body behind raised near bevel plates.
    fx.shape(steelWolf, {
      name: 'wolf', facing: 'upright', pos: u => [0, 0, -.15 * scale(u)], dur, size: scale,
      color: 'secondary', color2: 'primary', color3: 'core', glow: 0, p: { ...wolfP, layer: 1 },
    });
    fx.shape(steelWolf, {
      name: 'wolf', facing: 'upright', pos: [0, 0, 0], dur, size: scale,
      color: 'secondary', color2: 'primary', color3: 'core', glow: 0, p: { ...wolfP, layer: 2 },
    });
    fx.shape(steelWolf, {
      name: 'wolf', facing: 'upright', pos: u => [0, 0, .1 * scale(u)], dur, size: scale,
      color: 'secondary', color2: 'primary', color3: 'core', glow: 0, p: { ...wolfP, layer: 3 },
    });
    const joints = [[.814,.674], [.214,.163], [-.474,.101], [.574,.476], [-.51,-.384], [.342,-.227]] as const;
    for (let i = 0; i < Math.round(glints); i++) {
      const [x, y] = joints[i]!;
      const peak = start + crossing * (1.3 - x - .42*y) / 2.55;
      const span = crossing * (calm ? .21 : .125);
      const radius = fx.rand.range(.08,.135) * (calm ? .5 : 1);
      fx.shape(steelGlint, {
        name: 'glints', facing: 'camera', dur, pos: u => [x * scale(u), y * scale(u), .15 * scale(u)], rot: fx.rand.range(-.35,.35),
        size: u => scale(u) * radius * smooth(1 - Math.abs(u - peak) / span),
        color: 'core', color2: 'primary', glow: .72,
      });
    }
    fx.sound('whoosh', { at: dur * start, volume: .22, pitch: .66 });
  },
});
