import { defineEffect, keys } from '../../core/index.ts';
import { leatherFinish } from '../../shapes/leather-sheen-dulling.ts';

export default defineEffect({
  id: 'light.leather-sheen-dulling',
  title: 'Leather sheen dulling slowly',
  category: 'light',
  use: 'Play at the centre of a leather item as its protective polish wears off and the grain turns matte.',
  find: {
    en: ['faint leather sheen dulling slowly', 'leather losing its shine', 'wax polish fading', 'matte worn hide', 'leather tag patina'],
    zh: ['皮革微弱的光泽慢慢变暗', '皮面逐渐失去光泽', '皮革抛光褪去', '哑光皮牌'],
  },
  events: ['pickup.coin'],
  timing: 'once', duration: 4.4, extent: 2.35, extentMax: 3.1,
  kind: 'glow', objects: ['hide', 'thread'],
  params: {
    radius: { default: 2, min: 1.4, max: 2.6, about: 'Half span of the leather and its polish in world units.' },
    height: { default: 0.57, min: 0.41, max: 0.74, about: 'Height relative to the length of the tag.' },
    stitches: { default: 16, min: 9, max: 23, about: 'Number of saddle stitches across a full length.' },
    grain: { default: 22, min: 10, max: 35, about: 'Density of pebbles in the leather grain.' },
    gloss: { default: 0.59, min: 0.28, max: 1, about: 'Initial strength of the wax reflection.' },
    width: { default: 0.46, min: 0.24, max: 0.68, about: 'Breadth of the reflected pool across the grain.' },
    slope: { default: 0.38, min: -0.55, max: 0.65, about: 'Inclination of the reflected light along the hide.' },
    dullTime: { default: 0.7, min: 0.38, max: 0.78, about: 'Fraction of the play before the wax turns completely matte.' },
  },
  variants: {
    saddlery: {
      about: 'A wide chestnut swatch holds a broad reflection in the coarse leather.',
      colors: { primary: '#bb6536', secondary: '#482114', accent: '#efa663', core: '#ffe5b6' },
      params: { height: 0.73, grain: 12, width: 0.63, gloss: 0.8, stitches: 11 }, speed: 0.82,
    },
    patent: {
      about: 'A narrow bright glint lingers on finely stitched blue patent leather.',
      colors: { primary: '#345785', secondary: '#101932', accent: '#70b7cd', core: '#d5faff' },
      params: { gloss: 1, width: 0.29, slope: -0.45, grain: 32, stitches: 22, dullTime: 0.78 },
    },
    wornStrap: {
      about: 'A thin strap of weathered red hide loses the last of its wax early.',
      colors: { primary: '#9e3d34', secondary: '#3c1521', accent: '#ea9371', core: '#ffd199' },
      params: { height: 0.41, gloss: 0.41, dullTime: 0.44, grain: 14, stitches: 10 }, scale: 0.85,
    },
  },
  build(fx) {
    const { radius, height, stitches, grain, gloss, width, slope, dullTime } = fx.p as Record<
      'radius' | 'height' | 'stitches' | 'grain' | 'gloss' | 'width' | 'slope' | 'dullTime', number>;
    const k = radius * Math.sqrt(fx.intensity);
    const envelope = keys([0, 0], [0.04, 0.85], [0.08, 1], [0.81, 1], [0.89, 0.64], [0.968, 0]);
    const flat = fx.look.solid > 0;
    // Lay the stitched hide tag flat on the floor with stacked leather layers for slab thickness.
    const common = {
      dur: fx.duration, space: 'ground' as const, rot: 0.16 + fx.rand.next() * 0.08, glow: 0,
      size: (u: number) => k * (flat ? envelope(u) : 1),
      alpha: (u: number) => flat ? 1 : envelope(u),
    };
    const surface = { height, stitches, grain, width, slope, offset: fx.rand.next() * 0.22 - 0.04 };
    // The high points lose their sharp reflection first, then the film between them dries out.
    const polish = (u: number) => gloss * Math.max(0, 1 - Math.max(0, u - 0.06) / dullTime);
    const hideColor2 = fx.recoloured('hide') ? 'primary' : 'gold';
    const hideDyed = fx.recoloured('hide') ? 1 : 0;
    for (const z of [0.02, 0.06, 0.1]) {
      fx.shape(leatherFinish, { ...common, pos: [0, 0, z], name: 'hide', color: 'secondary',
        color2: 'secondary', color3: 'accent',
        p: { ...surface, layer: 0, dyed: hideDyed } });
    }
    fx.shape(leatherFinish, { ...common, pos: [0, 0, 0.14], name: 'hide', color: 'secondary',
      color2: hideColor2, color3: 'accent',
      p: { ...surface, layer: 0, dyed: hideDyed } });
    fx.shape(leatherFinish, { ...common, pos: [0, 0, 0.155], name: 'thread', color: 'accent', color2: 'core', color3: 'secondary',
      p: { ...surface, layer: 1 } });
    fx.shape(leatherFinish, { ...common, pos: [0, 0, 0.165], name: 'sheen', color: 'secondary', color2: fx.recoloured('sheen') ? 'primary' : 'gold', color3: fx.recoloured('sheen') ? 'accent' : 'core',
      p: { ...surface, layer: 2, polish, dyed: fx.recoloured('sheen') ? 1 : 0 } });
    fx.shape(leatherFinish, { ...common, pos: [0, 0, 0.175], name: 'highlights', color: 'primary', color2: 'core', color3: 'accent',
      p: { ...surface, layer: 3, polish: (u) => polish(u) * Math.max(0, 1 - u / dullTime) } });
    fx.sound('chime', { at: 0.12, volume: 0.09 });
  },
});
