import { defineEffect, keys } from '../../core/index.ts';
import { rainlitHalo, rainlitReflection } from '../../shapes/rainlit-glow.ts';

export default defineEffect({
  id: 'light.rainlit-glow',
  title: 'Warm glow under light rain',
  category: 'light',
  use: 'Place at the centre of a warm outdoor light to catch a passing drizzle and reflect it on wet ground below.',
  find: {
    en: ['warm glow under light rain', 'lamplight in drizzle', 'rain around a light', 'wet street reflection'],
    zh: ['细雨中的暖光', '雨夜灯光', '灯下飘雨', '湿地倒影'],
  },
  events: ['weather.rain'],
  timing: 'loop',
  duration: 2,
  release: 0.55,
  extent: 2.25,
  extentMax: 3.15,
  kind: 'glow',
  objects: [],
  params: {
    radius: { default: 1.55, min: 0.95, max: 2.1, about: 'Radius of the mist lit by the source.' },
    lens: { default: 0.115, min: 0.065, max: 0.21, about: 'Size of the bright centre relative to the glow.' },
    rate: { default: 32, min: 16, max: 56, about: 'Drops per second in the curtain of rain.' },
    spread: { default: 1.62, min: 1, max: 2.15, about: 'Half the width of the shower.' },
    streak: { default: 3.2, min: 1.7, max: 4.4, about: 'Length of each drop relative to its width.' },
    sway: { default: 0.08, min: 0.02, max: 0.42, about: 'Sideways travel of the drops as the breeze turns.' },
    reflection: { default: 1.18, min: 0.64, max: 1.66, about: 'Width of the patch of light on the wet ground.' },
    ripple: { default: 0.85, min: 0.15, max: 1.65, about: 'How far the ripples displace the reflected light.' },
  },
  variants: {
    swayingDrops: {
      about: 'Slow, short drops sway from side to side in a narrow pool of lamplight.',
      speed: 0.67, particleSize: 1.4, params: { sway: 0.42, streak: 2.4, spread: 1.3, rate: 26, radius: 1.32 },
    },
    blueHour: {
      about: 'A cool blue light throws a broad reflection through a thicker shower at dusk.',
      colors: ['#7abfff', '#3857ba', '#74ebf7', '#f2ffff'], params: { rate: 49, radius: 1.96, reflection: 1.64 },
    },
    distantEmber: {
      about: 'A small copper glow shines through sparse fine rain without a ground reflection.',
      colors: ['#ff943d', '#b74521', '#ffd392', '#fff6da'], parts: { reflection: { off: true } },
      params: { radius: 1, lens: 0.18, rate: 17, spread: 1.26, streak: 2.2 },
    },
    slantingSquall: {
      about: 'Wind-driven rain slants sideways across a bright streetlamp, its drops glinting over the wet ground.',
      colors: ['#ffb347', '#d96a1c', '#ffe7ad', '#fffdf5'], wind: 11, speed: 1.2, glow: 1.25, particleSize: 1.1,
      params: { streak: 4, spread: 1.35, sway: 0.1, rate: 50, radius: 1.42, lens: 0.15, reflection: 1.3, ripple: 1.35 },
    },
    ghostlyShimmer: {
      about: 'Pale green drops shimmer and drift sideways in a wide veil while the lamp shrinks to a dim spectral halo.',
      colors: ['#7dffd0', '#2c5a66', '#c2fff1', '#f4fffb'], speed: 1.05, particleSize: 1.35, density: 1.85, glow: 1.25,
      parts: { glow: { size: 0.58, opacity: 0.44 }, reflection: { opacity: 0.5 } },
      params: { rate: 56, spread: 2, sway: 0.42, streak: 2.3, radius: 1.2, lens: 0.095, reflection: 1.05, ripple: 1.4 },
    },
  },
  build(fx) {
    const p = fx.p;
    const k = Math.sqrt(fx.intensity);
    const close = { size: keys([0, 1], [0.28, 0.78], [0.8, 0]) };
    const pulse = (u: number) => 1 + 0.055 * Math.sin(2 * Math.PI * u);
    fx.shape(rainlitHalo, {
      name: 'glow', dur: 2, size: u => p.radius * k * pulse(u),
      color: 'gold', color2: 'secondary', color3: fx.recoloured('glow') ? 'accent' : 'core', glow: 0.48, close,
      p: { lens: p.lens, shimmer: pulse },
    });
    fx.shape(rainlitReflection, {
      name: 'reflection', dur: 2, size: [p.reflection * k, 0.32 * k], pos: [0, -1.43 * k],
      color: 'gold', color2: 'accent', glow: 0.36, close, p: { ripple: p.ripple },
    });
    for (const near of [false, true]) {
      const width = (near ? 0.06 : 0.043) / Math.sqrt(fx.look.chunk);
      const fall = 3.35 * k;
      const pull = fx.look.gravity;
      fx.sprites({
        name: near ? 'drops' : 'drizzle', sprite: 'spark', rate: p.rate * (near ? 0.42 : 0.58) * fx.intensity,
        from: { shape: 'line', from: [-p.spread * k, 1.8 * k], to: [p.spread * k, 1.8 * k] },
        life: 1, dir: -Math.sign(pull) * Math.PI / 2, spread: 0, speed: fall * Math.abs(pull),
        gravity: fall * 4, drag: 4, wobble: { amp: p.sway * k, freq: 1.2 },
        size: [width * k, width * 1.42 * k], aspect: [p.streak * 0.74, p.streak * 1.15],
        sizeOver: keys([0, 0], [0.24, 0.64], [0.72, 1], [0.93, 0.92], [1, 0]),
        color: near ? ['primary', 'primary', 'core', 'accent'] : ['secondary', 'accent', 'gold', 'primary'],
        glow: 0.32, close: { size: keys([0, 1], [0.32, 0]) },
      });
    }
    fx.sound('rain', { loop: true, volume: 0.32 });
  },
});
