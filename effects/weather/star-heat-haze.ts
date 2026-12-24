import { defineEffect } from '../../core/index.ts';
import { nightThermals, refractedStars } from '../../shapes/star-heat-haze.ts';

export default defineEffect({
  id: 'weather.star-heat-haze',
  title: 'Heat haze dimming night stars',
  category: 'weather',
  use: 'Place over the night sky to let stars waver and fade as a bank of hot air rolls up from the horizon.',
  find: {
    en: ['heat haze dimming night stars', 'stars fading in hot air', 'night sky heat shimmer', 'star mirage', 'twinkling stars behind haze'],
    zh: ['热浪遮暗星光', '夜空热霾', '星光逐渐暗淡', '热气中的星星'],
  },
  events: ['weather.fog'],
  timing: 'loop',
  duration: 6,
  release: 0.65,
  extent: 4,
  extentMax: 5.5,
  kind: 'shimmer',
  objects: [],
  params: {
    radius: { default: 4, min: 2.5, max: 5.5, about: 'Half the span of the sky in world units.' },
    count: { default: 6, min: 4, max: 8, about: 'Number of faint star cells per sky radius.' },
    size: { default: 1, min: 0.8, max: 1.32, about: 'Size of the star points and their rays.' },
    depth: { default: 0.38, min: 0.22, max: 0.62, about: 'Thickness of the haze and the distance over which stars dim.' },
    ripple: { default: 5, min: 2.5, max: 9, about: 'How tightly the hot air curls across the sky.' },
    travel: { default: 0.46, min: 0.22, max: 0.67, about: 'How far the front sweeps up and down each cycle.' },
    bend: { default: 1, min: 0.22, max: 1.55, about: 'How much the star images waver as the heat passes.' },
  },
  variants: {
    orangeHaze: {
      about: 'A thick orange veil swallows most of the stars on a smoky night.',
      colors: ['#ff922d', '#ed5815', '#ffc362', '#fff5ce'],
      params: { depth: 0.58, travel: 0.6, ripple: 3.3, count: 7 },
    },
    desertDusk: {
      about: 'A low rose mirage distorts a few oversized stars over cooling sand.',
      colors: ['#f76286', '#6b3280', '#ffbd91', '#fff1da'],
      params: { travel: 0.24, depth: 0.27, count: 4, size: 1.3, bend: 1.45 },
    },
    highMist: {
      about: 'A narrow silver blue current crosses a dense field of small stars high in the sky.',
      colors: ['#63b7ed', '#474cbd', '#b6f4ff', '#f1faff'],
      params: { ripple: 8.5, count: 8, depth: 0.23, size: 0.8, travel: 0.65 },
      speed: 0.72,
    },
    warmFade: {
      about: 'A slow golden amber haze rolls up and fades away to clear the night stars.',
      colors: ['#ffc069', '#d9742e', '#ffe4ad', '#fffaf0'],
      params: { depth: 0.34, travel: 0.58, ripple: 3.9, count: 5, size: 1.05, bend: 1.1 },
      speed: 0.5,
    },
  },
  build(fx) { sky(fx, false); },
  reduced(fx) { sky(fx, true); },
});

function sky(fx: Parameters<Parameters<typeof defineEffect>[0]['build']>[0], calm: boolean) {
  const p = fx.p;
  const size = p.radius! * Math.sqrt(fx.intensity);
  const phase = (u: number) => calm ? 0.85 + 0.22*Math.sin(u*2*Math.PI) : 2*Math.PI*u;
  const air = { phase, depth: p.depth!, ripple: p.ripple!, travel: p.travel! * (calm ? 0.4 : 1) };
  const star = { ...air, bend: calm ? 0 : p.bend! };
  const settle = (u: number) => Math.max(0, 1 - u / 0.78) ** 1.35;
  // Retire the quads after the light has died, without pulling the stars out of place.
  const retire = (u: number) => Math.max(0, Math.min(1, (0.88 - u) / 0.12));
  const close = { size: retire, p: { brilliance: settle } };
  const point = p.size! * (fx.look.solid > 0 ? 1.35 : 1);
  fx.shape(refractedStars, {
    name: 'stars', dur: 6, size, color: 'secondary', color2: 'primary', color3: 'accent', glow: 0.36,
    p: { ...star, cells: p.count!, radius: 0.029*point, brilliance: 1 }, close,
  });
  fx.shape(refractedStars, {
    name: 'starlight', dur: 6, size, color: 'accent', color2: 'primary', color3: 'core', glow: 0.64,
    p: { ...star, cells: p.count!*0.52, radius: 0.064*point, brilliance: 1 }, close,
  });
  fx.shape(nightThermals, {
    name: 'haze', dur: 6, size, color: 'primary', color2: 'secondary', color3: 'accent', glow: 0.08,
    p: { ...air, strength: 1 }, close: { size: retire, p: { strength: settle } },
  });
  fx.sound('wind' as Parameters<typeof fx.sound>[0], { loop: true, volume: 0.14 });
}
