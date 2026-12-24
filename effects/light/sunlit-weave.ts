import { defineEffect, keys } from '../../core/index.ts';
import { sunlitWeave } from '../../shapes/sunlit-weave.ts';

export default defineEffect({
  id: 'light.sunlit-weave',
  title: 'Warm sunlight shimmer on fabric',
  category: 'light',
  use: 'Centre on a scarf or sunlit curtain to let a breeze turn its threads into the light, with objects off for your own cloth.',
  find: {
    en: ['warm sunlight shimmer on fabric', 'sunlit linen', 'shimmering cloth', 'golden thread highlights', 'sunlight through woven fabric'],
    zh: ['阳光照在织物上', '布料暖光闪烁', '亚麻布透光', '丝巾金色光泽'],
  },
  events: ['ambient.fireflies'],
  timing: 'loop', duration: 4, release: 0.65,
  extent: 2.3, extentMax: 3.1,
  kind: 'sweep', objects: ['fabric'],
  params: {
    span: { default: 2.2, min: 1.45, max: 3, about: 'Half width of the billowing swatch in units.' },
    threads: { default: 13, min: 7, max: 19, about: 'Thread spacings from the centre to one side.' },
    folds: { default: 3.3, min: 1.6, max: 5, about: 'Number of soft folds along the fabric.' },
    breeze: { default: 0.63, min: 0.12, max: 1, about: 'How far the hem and folds swing in a breeze.' },
    sunlight: { default: 0.42, min: 0.2, max: 0.78, about: 'Width of the moving diagonal pool of sun.' },
    openness: { default: 0.22, min: 0.08, max: 0.6, about: 'Gap between yarns admitting light from behind.' },
    sparkle: { default: 0.54, min: 0.16, max: 1, about: 'Share of crossings that catch a sharp glint.' },
  },
  variants: {
    backlit: {
      about: 'Sunlight streams through the square gaps of loosely woven linen.',
      colors: ['#ffcd71', '#7f4421', '#ffe6a1', '#fffbe5'],
      params: { openness: 0.46, threads: 11, folds: 2.4, sunlight: 0.73, sparkle: 0.28 },
    },
    silk: {
      about: 'A narrow gleam slides slowly along the fine nap of a rose silk scarf.',
      colors: ['#f38568', '#722443', '#ffa980', '#fff0cd'], speed: 0.7,
      params: { threads: 19, openness: 0.09, sunlight: 0.24, breeze: 0.38, folds: 4.4 },
    },
    silverBrocade: {
      about: 'Silver flecks wink across a stiff blue brocade with deep pleats.',
      colors: ['#789ed9', '#202650', '#8ee9f9', '#eeffff'],
      params: { sparkle: 1, breeze: 0.16, threads: 11, folds: 5, sunlight: 0.54 },
    },
    sunBleached: {
      about: 'A slow pool of sunlight fades the exposed hem of a sea-green cloth to bleached cream.',
      colors: ['#1e8c7e', '#0a3836', '#f4eed6', '#fffdf2'], speed: 0.5,
      params: { span: 2.35, threads: 15, folds: 2.4, breeze: 0.3, sunlight: 0.62, openness: 0.3, sparkle: 0.16 },
    },
    dewRipple: {
      about: 'A narrow band of morning sunlight ripples along a dew-beaded clothesline, every droplet catching a bright glint.',
      colors: ['#8fd4f0', '#26506e', '#ffe6b0', '#ffffff'], speed: 1.05,
      params: { span: 2.5, threads: 9, folds: 1.8, breeze: 0.34, sunlight: 0.28, openness: 0.1, sparkle: 1 },
    },
    lampWool: {
      about: 'Warm lamplight drifts slowly over dense wool, catching a fine glint on every yarn crossing.',
      colors: ['#ffae55', '#241811', '#ffcc80', '#ffebc2'], speed: 0.55, glow: 1.35,
      params: { threads: 19, folds: 3.6, breeze: 0.2, sunlight: 0.22, openness: 0.11, sparkle: 1 },
    },
  },
  build(fx) {
    const { span, threads, folds, breeze, sunlight, openness, sparkle } = fx.p as Record<
      'span' | 'threads' | 'folds' | 'breeze' | 'sunlight' | 'openness' | 'sparkle', number>;
    const phase = fx.rand.angle();
    const offset = fx.rand.range(-1, 1);
    const motion = fx.reduced ? 0.16 : 1;
    const br = breeze * motion;
    const sway = (u: number) => Math.sin(u * Math.PI * 2 + phase);
    const roll = (u: number) => Math.cos(u * Math.PI * 2 + phase);
    const p = {
      threads, folds, sunlight, openness, sparkle, breeze: br,
      offset, motion, sway, roll,
    };
    const sc = span * Math.sqrt(fx.intensity);
    const closeSize = keys([0, 1], [0.2, 0.93], [0.74, 0], [1, 0]);
    const common = {
      size: sc, facing: 'upright' as const,
      close: { size: closeSize },
    };
    const ribbonClose = { size: closeSize, alpha: keys([0, 1], [0.06, 1], [0.08, 0]) };
    const soft = fx.look.edge > 0.2;
    const weaveAt = (xMat: number, yMat: number, u: number): [number, number, number] => {
      const sw = sway(u), rl = roll(u);
      let uvY = yMat + 0.17 * xMat;
      let fold = 0;
      for (let i = 0; i < 3; i++) {
        const a = xMat * Math.PI * folds + 1.14 * uvY + offset;
        fold = a + br * (0.74 * rl + 0.55 * sw * Math.sin(a * 0.38 + uvY));
        const hem = 0.17 * xMat + 0.075 * Math.sin(3.6 * xMat + offset) + 0.064 * Math.sin(fold)
          + br * 0.08 * (sw * Math.cos(3.3 * xMat) - rl * Math.sin(3.3 * xMat));
        uvY = yMat + hem;
      }
      const uvX = xMat + 0.09 * uvY - 0.035 * br * Math.sin(4.0 * uvY + sw);
      const z = 0.02 + 0.16 * br * Math.sin(fold);
      return [uvX * sc, uvY * sc, z * sc];
    };
    const fabricC2 = fx.recoloured('fabric') ? 'primary' : 'gold';
    const fabricC3 = fx.recoloured('fabric') ? 'accent' : 'core';
    const sunC1 = fx.recoloured('sunbeam') ? 'primary' : 'gold';
    const sunC2 = fx.recoloured('sunbeam') ? 'core' : 'light';
    const sunC3 = fx.recoloured('sunbeam') ? 'accent' : 'gold';
    // Stacked weave planes give the billowing cloth thickness in 3D while keeping pores aligned in 2D.
    for (const cz of [-0.042, 0, 0.042] as const) {
      fx.shape(sunlitWeave, {
        ...common, name: 'fabric', pos: [0, 0, cz * sc], p: { ...p, layer: 0 }, glow: 0,
        color: 'secondary', color2: fabricC2, color3: fabricC3,
      });
    }
    fx.shape(sunlitWeave, {
      ...common, name: 'sunbeam', pos: [0, 0, 0.058 * sc], p: { ...p, layer: 1 }, glow: 0.3,
      color: sunC1, color2: sunC2, color3: sunC3,
    });
    // Synced 3D hem and selvage ribbons ripple forward and back along the cloth folds.
    for (const sign of [-1, 1] as const) {
      fx.ribbon({
        name: 'sunbeam', dur: 4, close: ribbonClose,
        path: (s, u) => {
          const xMat = -0.82 + 1.64 * s;
          const yMat = sign * (0.53 - 0.04 * Math.cos(2.8 * xMat));
          return weaveAt(xMat, yMat, u);
        },
        width: 0.022 * sc,
        color: [sunC1, sunC2, sunC3],
        alpha: soft ? 0.72 : 1,
        glow: soft ? 0.3 : 0,
        segments: 24,
      });
      fx.ribbon({
        name: 'sunbeam', dur: 4, close: ribbonClose,
        path: (s, u) => {
          const xMat = sign * 0.82;
          const halfY = 0.53 - 0.04 * Math.cos(2.8 * xMat);
          return weaveAt(xMat, -halfY + 2 * halfY * s, u);
        },
        width: 0.022 * sc,
        color: [sunC1, sunC2, sunC3],
        alpha: soft ? 0.72 : 1,
        glow: soft ? 0.3 : 0,
        segments: 12,
      });
    }
    fx.shape(sunlitWeave, {
      ...common, name: 'flecks', pos: [0, 0, 0.088 * sc], p: { ...p, layer: 2 }, glow: 0.68,
      color: fx.recoloured('flecks') ? 'accent' : 'gold', color2: fx.recoloured('flecks') ? 'core' : 'light', color3: 'primary',
    });
    fx.sound('whoosh', { volume: 0.07, pitch: 0.78, loop: true });
  },
});
