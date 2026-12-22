import { defineEffect, ease } from '../../core/index.ts';
import { rayHalo, rayStars, rayVeil } from '../../shapes/shadow-rays-to-starlight.ts';

const duration = 2.6;

export default defineEffect({
  id: 'transition.shadow-rays-to-starlight',
  title: 'Shadow rays dissolve into starlight',
  category: 'transition',
  use: 'Cover the scene in night with distinct dark rays for a timed scene change, then let the rays crumble into starlight on the covered signal.',
  find: {
    en: ['shadow rays dissolve into starlight', 'dark rays turning into stars', 'night shadow fan transition', 'stars breaking out of shadow', 'dark sky rays into starlight'],
    zh: ['暗影光线散作星光', '黑影化成星空', '暗影光芒碎裂成星', '夜色星空转场'],
  },
  events: ['scene.change'],
  timing: 'transition',
  duration,
  extent: 4,
  kind: 'transition',
  objects: [],
  params: {
    rays: { default: 7, min: 4, max: 11, about: 'Number of distinct dark shadow rays fanning out from the hub.' },
    width: { default: 0.18, min: 0.09, max: 0.30, about: 'Thickness of each dark ray relative to its slice of sky.' },
    slant: { default: 0, min: -0.35, max: 0.35, about: 'Horizontal position of the umbral hub, tilting the fan left or right.' },
    rise: { default: 0.36, min: 0.12, max: 0.58, about: 'Height of the umbral hub above the screen centre.' },
    curl: { default: 0.16, min: -0.35, max: 0.35, about: 'How strongly the shadow rays bend around the hub as they extend.' },
    stars: { default: 9, min: 5, max: 14, about: 'Density of the star field the shadow rays dissolve into.' },
    starSize: { default: 1, min: 0.6, max: 1.45, about: 'Size of the starlight points and their four-point sparkles.' },
    twinkle: { default: 2.2, min: 0.5, max: 4, about: 'How quickly the emerging stars twinkle.' },
    hold: { default: 0.05, min: 0.03, max: 0.14, about: 'Share of the transition the sky stays fully dark before the rays break apart.' },
    hub: { default: 0.3, min: 0.18, max: 0.46, about: 'Size of the umbral hub the rays fan from, and of the star it blooms into.' },
    feather: { default: 1, min: 0.4, max: 2.2, about: 'Softness of the dark rays and the glow along their edges.' },
  },
  variants: {
    eclipse: {
      about: 'A slow copper-dark fan with a few thick rays and a large hub for a solemn cut.',
      speed: 0.85, colors: { primary: '#ffcf8a', secondary: '#5b2a78', accent: '#ffe0b4', core: '#fffdf2' },
      params: { rays: 5, width: 0.3, rise: 0.5, curl: 0.02, hub: 0.44, starSize: 1.25, hold: 0.14 },
    },
    starburst: {
      about: 'A quick crown of many fine rays bursting into dense, large bright stars.',
      speed: 1.2, colors: ['#eaf6ff', '#7a5cff', '#fff6c9'],
      params: { rays: 11, width: 0.14, curl: -0.3, stars: 13, starSize: 1.4, twinkle: 3.6, hold: 0.05 },
    },
    auroraVeil: {
      about: 'Wide curling blue-green rays that break slowly into a sparse field of large stars.',
      speed: 0.8, colors: ['#8fffe1', '#2a58c9', '#d8fff4'],
      params: { rays: 8, width: 0.3, curl: 0.34, slant: -0.26, rise: 0.22, stars: 6, starSize: 1.35, twinkle: 0.7, hold: 0.14 },
    },
    meteorTide: {
      about: 'A slanted fan of thin rays giving way to a dense field of tiny lancing stars.',
      colors: { primary: '#ffb36b', secondary: '#7b2350', accent: '#ff6f9c', core: '#fff1d6' },
      params: { slant: 0.3, width: 0.16, curl: -0.12, stars: 12, starSize: 0.7, twinkle: 3.2, feather: 1.5 },
    },
  },
  build(fx) {
    const { rays, width, slant, rise, curl, stars, starSize, twinkle, hold, hub, feather } = fx.p;
    const calm = fx.reduced === true;
    const phase = fx.rand.range(0, Math.PI * 2);
    const twist = fx.rand.range(-0.6, 0.6);
    const clamp01 = (x: number) => Math.max(0, Math.min(1, x));
    const spreadEnd = 0.46;
    const breakEnd = 0.93;
    const breakStart = spreadEnd + hold;
    const spread = (u: number) => ease.smooth(clamp01(u / spreadEnd));
    const fill = (u: number) => ease.smooth(clamp01((u - 0.18) / (spreadEnd - 0.18)));
    const brk = (u: number) => ease.smooth(clamp01((u - breakStart) / (breakEnd - breakStart)));
    const raysAlpha = (u: number) => ease.smooth(clamp01(u / 0.06)) * (1 - ease.smooth(clamp01((u - 0.85) / (0.985 - 0.85))));
    const starOut = (u: number) => 1 - ease.smooth(clamp01((u - 0.86) / (0.985 - 0.86)));
    const bloomAlpha = (u: number) => ease.smooth(clamp01((u - 0.42) / 0.16)) * (1 - ease.smooth(clamp01((u - 0.80) / (0.985 - 0.80))));
    const flat = fx.look.solid > 0;
    const pixel = fx.look.theme.pixel > 0;
    const cells = stars * (pixel ? 0.75 : 1);
    const minR = flat ? 0.17 : 0;
    const spin = calm ? 0 : 1;
    const fan = { slant, rise, rays: Math.round(rays), phase: phase + twist * 0.4, curl };

    fx.post(rayVeil, {
      name: 'rays', dur: duration, color: 'primary', color2: 'secondary', color3: 'accent',
      alpha: raysAlpha,
      p: { ...fan, width, reach: (u: number) => 4.4 * spread(u), fill, brk, hub, feather, tint: fx.recoloured('rays') ? 1 : 0 },
    });
    fx.post(rayStars, {
      name: 'stars', dur: duration, color: 'primary', color2: 'accent', color3: 'core',
      alpha: starOut,
      p: { ...fan, width, cells, size: flat ? starSize * 1.25 : starSize, twinkle: calm ? 0 : twinkle, brk, fine: 0, seed: twist, minR },
    });
    fx.post(rayStars, {
      name: 'stars', dur: duration, color: 'accent', color2: 'primary', color3: 'core',
      alpha: (u: number) => starOut(u) * 0.62,
      p: { ...fan, width, cells: cells * 1.75, size: starSize * 0.62, twinkle: calm ? 0 : twinkle * 1.3 + spin * 0.6, brk, fine: 1, seed: twist + 1.7, minR: minR * 0.7 },
    });
    fx.post(rayHalo, {
      name: 'bloom', dur: duration, color: 'accent', color2: 'primary', color3: 'core',
      alpha: bloomAlpha,
      p: { slant, rise, radius: hub, glow: 1, phase, star: calm ? 0.7 : 1, brk },
    });
    fx.signal('covered', duration * 0.5);
    fx.sound('whoosh', { pitch: 0.62, volume: 0.36 });
    fx.sound('sparkle', { at: duration * Math.min(0.8, 0.56 + hold * 0.6), volume: 0.26 });
  },
});
