import { defineEffect, keys } from '../../core/index.ts';
import { goldJarHighlights } from '../../shapes/gold-jar-highlights.ts';

export default defineEffect({
  id: 'light.gold-jar-highlights',
  title: 'Flickering gold jar highlights',
  category: 'light',
  kind: 'glints',
  objects: ['jar'],
  use: 'Centre on a treasure jar to catch torchlight along its lip and belly, with objects off for an existing jar sprite.',
  find: {
    en: ['flickering gold jar highlights', 'gilded pot glints', 'golden urn shimmer', 'treasure jar sparkle', 'torchlight on polished brass'],
    zh: ['金罐高光闪烁', '金壶反光', '宝罐闪光', '镀金陶罐', '黄铜光泽'],
  },
  events: ['pickup.coin'],
  timing: 'loop',
  duration: 3,
  release: 0.42,
  extent: 1.15,
  extentMax: 1.58,
  params: {
    radius: { default: 1.12, min: 0.78, max: 1.55, about: 'Scale the vessel and its reflections together.' },
    breadth: { default: 1, min: 0.73, max: 1.23, about: 'Stretch the rounded shoulders and their reflections sideways.' },
    mouth: { default: 0.44, min: 0.34, max: 0.55, about: 'Set the width of the mouth and spacing of the lip glints.' },
    sheen: { default: 0.12, min: 0.065, max: 0.21, about: 'Widen the curved strips of reflected light.' },
    rays: { default: 0.183, min: 0.09, max: 0.27, about: 'Length of the four points at each bright catch.' },
    count: { default: 4, min: 2, max: 6, about: 'Number of glint sites from the shoulder to the foot.' },
    beats: { default: 4, min: 2, max: 7, about: 'Number of flickers at each site in a three-second cycle.' },
  },
  variants: {
    moonSilver: { about: 'A slim silver vase with long, slow glints for a moonlit room.', colors: ['#c2d7f2', '#273250', '#f6ffff'], params: { breadth: 0.77, rays: 0.24, beats: 2 } },
    copperPot: { about: 'A broad hammered copper pot with wide strips of reflected firelight.', colors: ['#f47832', '#641932', '#ffda85'], params: { breadth: 1.19, mouth: 0.53, count: 2, sheen: 0.2 } },
    lootGlints: { about: 'Wide amber reflections and rapid pinpricks for an existing treasure sprite.', objects: false, colors: ['#df6c13', '#ffbd3d', '#ffdc69'], blend: 'normal', params: { count: 6, beats: 6, sheen: 0.19, rays: 0.24 } },
    moonGlass: { about: 'A cool glass jar with broad moonlit reflections sweeping slowly across its body.', colors: ['#9fe3ea', '#1f5a6e', '#f6ffff'], speed: 0.65, glow: 1.6, params: { radius: 1.18, breadth: 1.12, mouth: 0.48, sheen: 0.21, rays: 0.09, count: 3, beats: 2 } },
  },
  build: build(0),
  reduced: build(1),
});

function build(calm: number): Parameters<typeof defineEffect>[0]['build'] {
  return (fx) => {
    const { radius, breadth, mouth, sheen, rays, count, beats } = fx.p as Record<'radius' | 'breadth' | 'mouth' | 'sheen' | 'rays' | 'count' | 'beats', number>;
    const size = radius * Math.sqrt(fx.intensity);
    const close = { size: keys([0, 1], [0.22, 0.96], [0.67, 0.25], [0.88, 0], [1, 0]) };
    const p = { breadth, mouth, sheen, rays, count: Math.round(count), beats: Math.round(beats), calm };
    fx.shape(goldJarHighlights, {
      name: 'jar', size, close, dur: 3, color: 'gold', color2: 'secondary', color3: 'accent', glow: 0,
      p: { ...p, pass: 0, tint: fx.recoloured('jar') ? 1 : 0 },
    });
    fx.shape(goldJarHighlights, {
      name: 'reflections', size, close, dur: 3, color: 'gold', glow: 0.24,
      color2: fx.recoloured('reflections') ? 'accent' : 'light',
      color3: fx.recoloured('reflections') ? 'primary' : 'light',
      p: { ...p, pass: 1 },
    });
    fx.shape(goldJarHighlights, {
      name: 'glints', size, close, dur: 3, color: 'gold', color2: 'accent', glow: 0.58,
      color3: fx.recoloured('glints') ? 'primary' : 'light',
      p: { ...p, pass: 2 },
    });
    fx.sound('coin');
  };
}
