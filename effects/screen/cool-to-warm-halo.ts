import { defineEffect } from '../../core/index.ts';
import { thawHalo, thawHeart, thawWash } from '../../shapes/cool-to-warm-halo.ts';

function smooth(a: number, b: number, u: number) {
  const t = Math.max(0, Math.min(1, (u - a) / (b - a)));
  return t * t * (3 - 2 * t);
}

export default defineEffect({
  id: 'screen.cool-to-warm-halo',
  title: 'Cool tint warming with a halo',
  category: 'screen',
  use: 'Play at the returning light source as a frozen scene thaws or a character regains consciousness.',
  find: {
    en: ['cool tint warming with halo', 'cold to warm screen wash', 'thawing blue tint', 'warm light returning', 'sunrise halo'],
    zh: ['冷色调渐暖光晕', '画面由冷转暖', '解冻暖光', '日出光环'],
  },
  events: ['respawn'],
  timing: 'once',
  duration: 2.4,
  extent: 1,
  kind: 'wash',
  objects: [],
  params: {
    strength: { default: 0.42, min: 0.2, max: 0.62, about: 'Opacity of the colour wash across the view.' },
    thaw: { default: 0.23, min: 0.08, max: 0.4, about: 'Fraction of the play spent in the cold before warmth enters.' },
    radius: { default: 0.65, min: 0.32, max: 0.88, about: 'Final halo radius as a fraction of half the view height.' },
    width: { default: 0.19, min: 0.08, max: 0.32, about: 'Breadth of the soft light on either side of the halo.' },
    radiance: { default: 0.86, min: 0.4, max: 1.2, about: 'Brightness of the ring around the thawing area.' },
    bloom: { default: 0.34, min: 0.12, max: 0.56, about: 'Strength of the soft light inside the warm ring.' },
  },
  variants: {
    sunrise: {
      about: 'A wide amber dawn spreads slowly out of indigo night.',
      colors: ['#659aff', '#383088', '#ffa839', '#fff4cf'], speed: 0.7,
      params: { radius: 0.87, width: 0.29, thaw: 0.15, bloom: 0.5 },
    },
    revival: {
      about: 'A small quick blush of light for waking up after a knockout.',
      colors: ['#79ddff', '#3256ad', '#ff7065', '#ffeedc'], speed: 1.6,
      params: { radius: 0.37, width: 0.1, strength: 0.27, radiance: 1.1 },
    },
    lateThaw: {
      about: 'A deep lingering chill gives way to a fine rim of late sunlight.',
      params: { thaw: 0.4, strength: 0.57, width: 0.08, bloom: 0.15, radiance: 0.65 },
    },
    pinkThaw: {
      about: 'A blue chill flushes quickly to pink in a small tight halo around the focus.',
      colors: ['#0080ff', '#16307a', '#ff66c4', '#ffe3f3'], speed: 1.15,
      params: { thaw: 0.16, strength: 0.2, radius: 0.32, width: 0.08, radiance: 1.05, bloom: 0.26 },
    },
    peachBackdrop: {
      about: 'A cool stage veil softens into a broad flat peach backdrop glow.',
      colors: ['#86aae6', '#3b4384', '#ffc49e', '#ffd2a8'], speed: 0.95,
      params: { thaw: 0.08, strength: 0.62, radius: 0.88, width: 0.32, radiance: 0.4, bloom: 0.56 },
    },
  },
  build: composeWash(false),
  reduced: composeWash(true),
});

function composeWash(calm: boolean): Parameters<typeof defineEffect>[0]['build'] {
  return (fx) => {
    const { strength, thaw, radius, width, radiance, bloom } = fx.p as Record<'strength' | 'thaw' | 'radius' | 'width' | 'radiance' | 'bloom', number>;
    const k = Math.sqrt(fx.intensity) * (calm ? 0.38 : 1);
    const warmth = (u: number) => smooth(thaw, 0.72, u);
    const reach = (u: number) => radius * (calm ? 0.86 : 0.38 + 0.62 * smooth(thaw * 0.55, 0.78, u));
    const light = (u: number) => smooth(thaw * 0.55, 0.55, u) * (1 - smooth(0.68, 0.96, u));
    const flat = fx.look.solid > 0;
    const coolTint = flat && !fx.recoloured('tint');
    fx.post(thawWash, {
      name: 'tint', dur: 2.4, color: coolTint ? 'core' : 'primary', color2: coolTint ? 'accent' : 'secondary',
      color3: fx.recoloured('tint') ? 'accent' : 'gold',
      alpha: u => Math.min(0.72, strength * k) * smooth(0, 0.14, u) * (1 - smooth(0.7, 0.99, u)),
      p: { warmth, radius: reach, softness: width * 1.6 },
    });
    fx.post(thawHeart, {
      name: 'bloom', dur: 2.4, color: fx.recoloured('bloom') ? 'accent' : 'gold', color2: 'core',
      alpha: u => Math.min(0.65, bloom * k) * light(u) * smooth(thaw * 0.8, 0.55, u),
      p: { radius: u => reach(u) * 1.2 },
    });
    fx.post(thawHalo, {
      name: 'halo', dur: 2.4, color: flat && !fx.recoloured('halo') ? 'accent' : 'primary',
      color2: fx.recoloured('halo') ? 'accent' : 'gold', color3: 'core',
      alpha: u => Math.min(1, radiance * k) * light(u),
      p: { radius: reach, warmth, width },
    });
    fx.sound('shield', { at: thaw * 2.4, volume: 0.32, pitch: 1.2 });
  };
}
