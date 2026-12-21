import { bump, defineEffect, fade, keys, type Fx } from '../../core/index.ts';
import { soapBend, soapBentLight, soapFilm } from '../../shapes/wide-bubble-sheet.ts';

type Controls = 'width' | 'height' | 'bend' | 'ripple' | 'bands' | 'flow' | 'foam' | 'bubbles' | 'gleam';

/** Both builders share one design; `calm` is the reduced-motion sheet: slower flow and barely drifting bubbles. */
function make(calm: boolean) {
  return function build(fx: Fx<Controls>): void {
    const { width, height, bend, ripple, bands, flow, foam, bubbles, gleam } = fx.p as Record<Controls, number>;
    const flat = fx.look.solid > 0;
    const k = Math.sqrt(fx.intensity);
    const flowK = calm ? 0.05 : 1;
    const ripK = calm ? 0.5 : 1;
    const spinK = calm ? 0.05 : 1;
    // Over the release the sheet snaps closed to nothing, so every theme ends clean.
    const sheetClose = { size: (e: number) => Math.max(0, 1 - e / 0.82) ** 2 };
    const moteClose = { size: (e: number) => Math.max(0, 1 - e / 0.84) };
    // Refraction of the picture behind the sheet, where the host hands over its scene.
    // Drawn first so the film, its bent light and its bubbles sit over the bent picture.
    fx.post(soapBend, {
      name: 'bentLight', anchored: true, fallback: 'none',
      p: { halfW: width, halfH: height, bend, ripple: ripple * ripK, flow: flow * flowK },
      close: { alpha: keys([0, 1], [0.9, 0]) },
    });
    // The broad continuous film: moving interference bands, meniscus rim and clusters of tiny bubbles.
    fx.shape(soapFilm, {
      name: 'film', size: [width, height], color: 'primary', color2: 'secondary', color3: 'accent',
      glow: flat ? 0.04 : 0.26, close: sheetClose,
      p: { bend, ripple: ripple * ripK, bands, flow: flow * flowK, foam, gleam, flat: flat ? 1 : 0 },
    });
    // Light bent through the film into crossing caustic filaments and a sweeping refracted beam.
    fx.shape(soapBentLight, {
      name: 'bentLight', size: [width, height], color: 'core', color2: 'accent',
      glow: flat ? 0.08 : 0.85, close: sheetClose,
      p: { bend, ripple: ripple * ripK, bands, flow: flow * flowK, flat: flat ? 1 : 0 },
    });
    // Bubbles held in and drifting along the sheet, in depth.
    const depth = 0.55 + 0.2 * height;
    fx.field({
      name: 'bubbles', sprite: 'mote', rate: bubbles * fx.intensity, life: [0.5, 1],
      from3d: { shape: 'box', w: width * 1.72, h: height * 1.62, d: depth },
      speed: [0.03, 0.2], gravity: calm ? -0.03 : -0.14, gravityZ: 0.10, drag: 1.1,
      flow: { strength: calm ? 0.04 : 0.10 + 0.06 * flow, scale: 0.8, scroll: calm ? 0 : 0.4 * flow, z: 0.08 },
      size: [0.058 * k, 0.13 * k], sizeOver: u => 0.72 + 0.28 * Math.sin(Math.PI * u),
      alphaOver: fade(0.14, 0.3), color: ['core', 'primary', 'accent'],
      spin: [-1.5 * spinK, 1.5 * spinK], glow: flat ? 0 : 0.85, close: moteClose,
    });
    // Winking glints where the ripples catch the light.
    const glint = 0.55 + 0.45 * gleam;
    fx.field({
      name: 'glints', sprite: 'flare', rate: (9 + 0.55 * bubbles) * fx.intensity, life: [0.5, 1],
      from3d: { shape: 'box', w: width * 1.62, h: height * 1.56, d: depth * 0.85 },
      speed: [0.02, 0.11], gravity: calm ? -0.02 : -0.06, gravityZ: 0.05, drag: 1.6,
      flow: { strength: calm ? 0.02 : 0.05 + 0.03 * flow, scale: 1.1, scroll: calm ? 0 : 0.3 * flow, z: 0.04 },
      size: [0.10 * k * glint, 0.19 * k * glint], sizeOver: bump(0.35), alphaOver: bump(0.35),
      color: ['accent', 'core'], spin: [-0.8 * spinK, 0.8 * spinK], glow: flat ? 0 : 1, close: moteClose,
    });
    fx.sound('shimmer', { loop: true, volume: 0.26 });
  };
}

export default defineEffect({
  id: 'light.wide-bubble-sheet',
  title: 'Wide bubble sheet',
  category: 'light',
  kind: 'shimmer',
  objects: [],
  use: 'Span a doorway, window or arena with a wide soap film that ripples, foams and bends the light and the picture behind it.',
  find: {
    en: ['wide bubble sheet bends light', 'broad soap film refraction', 'soap bubble sheet shimmer', 'wide bubble film bending light', 'continuous iridescent film warp', 'bubble sheet refracting light'],
    zh: ['宽泡泡膜折射光线', '大肥皂膜弯曲光线', '宽气泡膜反光', '薄膜折射扭曲', '大片泡泡膜'],
  },
  events: ['shield.on', 'buff.defense'],
  timing: 'loop',
  duration: 2,
  release: 0.5,
  extent: 3.4,
  extentMax: 4.5,
  elemental: true,
  needs: ['scene-image'],
  params: {
    width: { default: 3.4, min: 2.8, max: 4.4, about: 'Half-width of the soap film in effect units.' },
    height: { default: 1.7, min: 1.25, max: 2.05, about: 'Half-height of the soap film in effect units.' },
    bend: { default: 1, min: 0.35, max: 1.8, about: 'How strongly the film bends light and the picture behind it.' },
    ripple: { default: 0.5, min: 0.15, max: 1, about: 'Strength of the swells and ripples across the film.' },
    bands: { default: 5, min: 2, max: 9, about: 'Number of thin-film colour bands across the sheet.' },
    flow: { default: 0.8, min: 0.2, max: 1.8, about: 'Speed the bands and ripples flow across the film.' },
    foam: { default: 0.5, min: 0.15, max: 1, about: 'Density of tiny bubbles clustered on the film.' },
    bubbles: { default: 30, min: 10, max: 70, about: 'Bubbles drifting on and off the film per second.' },
    gleam: { default: 0.55, min: 0.2, max: 1, about: 'Size and strength of the gleam and glints caught on the ripples.' },
  },
  variants: {
    foamHeavy: {
      about: 'A dense, busy foam sheet crowded with bubbles and strong moving bands.',
      colors: ['#d8f6ff', '#5aa9e6', '#fff2c4', '#ffffff'],
      params: { foam: 0.95, bubbles: 68, bands: 6.5, gleam: 0.8 },
    },
    slim: {
      about: 'A narrower, calmer sheet with sparser bubbles and broad slow bands.',
      colors: ['#9be7ff', '#3f6fb5', '#ffd27a', '#f4ffff'],
      params: { width: 2.9, height: 1.35, bubbles: 14, bands: 3, flow: 0.5, foam: 0.3 },
    },
    prism: {
      about: 'A fast, strongly bent rainbow sheet with dense wavy bands and bright refracted rays.',
      colors: ['#ff5ec4', '#7a35ff', '#fff06b', '#ffffff'],
      params: { bend: 1.75, bands: 8.2, ripple: 0.85, flow: 1.5, gleam: 0.95 },
    },
    bareFilm: {
      about: 'The bare film bending light alone, with no bubbles or glints.',
      parts: { bubbles: { off: true }, glints: { off: true } },
      params: { foam: 0.22, bands: 4 },
    },
  },
  build: make(false),
  reduced: make(true),
});
