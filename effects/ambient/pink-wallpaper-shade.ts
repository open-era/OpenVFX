import { defineEffect, keys } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import {
  wallpaperBloom,
  wallpaperDamask,
  wallpaperPaper,
  wallpaperShade,
} from '../../shapes/ambient-pink-wallpaper-shade.ts';

type Param =
  | 'rows'
  | 'motif'
  | 'ornament'
  | 'stripes'
  | 'grain'
  | 'shadeDepth'
  | 'drift'
  | 'bandWidth'
  | 'shifts'
  | 'luster';

// Eight seconds: a whole number of 1/3 s steps in the stepped themes, and slow enough for a shade tide to read.
const DURATION = 8;

/** Shared builder for the normal and reduced-motion versions, so the two can never drift apart. */
function make(fx: Fx<Param>, calm: boolean): void {
  const { rows, motif, ornament, stripes, grain, shadeDepth, drift, bandWidth, shifts, luster } =
    fx.p as Record<Param, number>;
  const seed = fx.rand.next();
  const strength = Math.min(1.35, Math.sqrt(fx.intensity));
  const flat = fx.look.solid > 0;
  const bands = fx.look.theme.pixel > 0 ? 6 : flat ? 8 : 0;
  const loops = Math.max(1, Math.min(3, Math.round(shifts)));
  // Reduced motion: the same wallpaper and shade held still at one pleasant moment of the tide. The still holds
  // from the first frame to the last without fades, so no brightness pulse is left in the calm version.
  const phase: number | ((u: number) => number) = calm ? 0.45 : (u) => u * loops;
  const close = { alpha: keys([0, 1], [0.15, 0.92], [0.9, 0], [1, 0]) };
  const still = calm ? { loop: false, dur: 1e9, close: { alpha: 1 } } : { close };

  // 1. The paper field: opaque base, tonal stripes, fibres and flecks.
  fx.post(wallpaperPaper, {
    name: 'wallpaper', color: 'primary', color2: 'secondary', color3: 'accent',
    ...still,
    p: {
      stripes: Math.max(0, Math.min(8, Math.round(stripes))),
      grain: grain * (flat ? 0.55 : 1),
      seed,
    },
  });

  // 2. The printed damask: medallions and rosettes in a checkerboard repeat.
  fx.post(wallpaperDamask, {
    name: 'damask', color: 'accent', color2: 'primary', color3: 'core',
    ...still,
    p: {
      rows: Math.max(2, Math.min(5, Math.round(rows))),
      motif,
      ornament,
      seed,
    },
  });

  // 3. The slow shade: a broad deep pool drifting across the wall and breathing.
  fx.post(wallpaperShade, {
    name: 'shade', color: 'secondary', color2: 'primary',
    ...still,
    p: {
      phase,
      depth: shadeDepth * strength,
      drift,
      width: bandWidth,
      angle: 0.32,
      seed,
      bands,
    },
  });

  // 4. The slow light: a broad pool on the far side of the shade, lifting the wall as it passes.
  fx.post(wallpaperBloom, {
    name: 'bloom', color: 'core', color2: 'accent',
    ...still,
    p: {
      phase,
      strength: luster * strength,
      drift,
      width: bandWidth,
      angle: 0.32,
      seed,
      bands,
    },
  });

  fx.sound('hum', { loop: true, volume: 0.07, pitch: 0.5 });
}

export default defineEffect({
  id: 'ambient.pink-wallpaper-shade',
  title: 'Pink wallpaper in changing shade',
  category: 'ambient',
  kind: 'wash',
  objects: [],
  use: 'Play full screen behind a room, menu or story backdrop for a pink damask wallpaper whose light and shade drift slowly across the wall.',
  find: {
    en: [
      'pink wallpaper slowly changing shade',
      'wallpaper shade drift',
      'rose damask wallpaper',
      'pink damask wall',
      'slowly shifting wallpaper',
      'changing wall shade',
      'patterned background',
    ],
    zh: ['粉色墙纸缓慢变色', '粉色壁纸渐变', '大马士革壁纸', '粉色花纹墙纸', '缓慢变化的墙面', '墙纸光影'],
  },
  events: ['scene.change', 'level.start'],
  timing: 'loop',
  duration: DURATION,
  attack: 1.1,
  release: 2.0,
  extent: 4,
  params: {
    rows: { default: 3, min: 2, max: 5, about: 'Whole rows of damask motifs down the screen, rounded to a whole number.' },
    motif: { default: 1, min: 0.65, max: 1.25, about: 'How large each damask medallion sits inside its repeat.' },
    ornament: { default: 1, min: 0.35, max: 1.5, about: 'How heavy the inner contours, pearl dots and small rosettes are.' },
    stripes: { default: 4, min: 0, max: 8, about: 'Stripe pairs in the paper field across the screen, rounded to a whole number; 0 leaves a plain unstriped field.' },
    grain: { default: 0.5, min: 0, max: 1, about: 'Strength of the paper fibres and flecks; 0 for smooth paper.' },
    shadeDepth: { default: 0.65, min: 0.15, max: 1, about: 'How deep the moving pool of shade darkens the wallpaper.' },
    drift: { default: 1, min: 0.2, max: 1.6, about: 'How far the shade pool and its light pool travel across the wall.' },
    bandWidth: { default: 0.6, min: 0.3, max: 1.2, about: 'How soft the shade front and its light front are across the wall.' },
    shifts: { default: 1, min: 1, max: 3, about: 'Shade changes in each loop, rounded to a whole number.' },
    luster: { default: 0.7, min: 0.25, max: 1, about: 'Strength of the slow bright pool that lifts the shade.' },
  },
  variants: {
    blushDamask: {
      about: 'A soft blush-pink damask on cream paper with wide, gentle shade drift.',
      colors: ['#f58aa8', '#8f2f5c', '#ffe1e6', '#fff7f2'],
      params: { rows: 2, motif: 1.15, ornament: 1.25, shadeDepth: 0.45, drift: 1.2, bandWidth: 1.15, shifts: 1 },
      speed: 0.85,
    },
    plumDusk: {
      about: 'A deep plum wall where a dark pool of shade crosses slowly beneath a pale rose print.',
      colors: ['#b64a7a', '#3d1735', '#f2a7c6', '#ffe6ef'],
      params: { rows: 2, motif: 1.15, ornament: 1.1, shadeDepth: 1, luster: 0.35, drift: 1.4, bandWidth: 0.8 },
      speed: 1.1,
    },
    stripedLinen: {
      about: 'Faded narrow stripes on cream paper with the damask motifs taken away and only shallow shade.',
      colors: ['#e8b4c2', '#b06a85', '#f7e0dd', '#fff6f0'],
      params: { stripes: 8, grain: 0.8, rows: 4, ornament: 0.5, shadeDepth: 0.35, luster: 0.4 },
      parts: { damask: { off: true } },
      speed: 0.8,
    },
    fadedRose: {
      about: 'A muted dusty-rose print with fine small motifs and a very slow, shallow shade.',
      colors: ['#d9a1ad', '#7d4a63', '#f3ddd8', '#fdf4ee'],
      params: { rows: 4, motif: 0.8, ornament: 0.55, shadeDepth: 0.3, drift: 0.5, bandWidth: 1.1, shifts: 1, luster: 0.35 },
      speed: 0.7,
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
