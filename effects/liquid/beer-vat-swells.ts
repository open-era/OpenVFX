import { defineEffect, keys, TAU } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { ring } from '../../shapes/basic.ts';
import { beerVatSwells } from '../../shapes/beer-vat-swells.ts';

type Params = 'size' | 'swell' | 'swellSpeed' | 'swellCount' | 'foam' | 'sheen' | 'bubbles' | 'steam';

/** Four seconds: a whole number of drawings in both stepped themes (60 at 15 fps, 48 at 12 fps), and every particle life divides it. */
const PERIOD = 4;
const RELEASE = 0.8;
/** Half-size of the beer shape's quad at size 1. */
const BEER_R = 2.05;
/** Liquid disc radius inside the quad, and where the raised rim sits (outer radius of the torus). */
const VUV = 0.90;
const V_RIM = 1.95;

/** Shared builder for the full and the reduced-motion (`calm`) plays, so parts, framing and sounds stay aligned. */
function make(fx: Fx<Params>, calm: boolean): void {
  const { size, swell, swellSpeed, swellCount, foam, sheen, bubbles, steam } = fx.p;
  const k = Math.sqrt(fx.intensity);
  const s = size * k;
  const flat = fx.look.solid > 0;
  const pixel = fx.look.theme.pixel > 0;
  // Swell cycles per loop must be a whole number so the wave pattern closes exactly across the loop seam.
  const cycles = Math.max(1, Math.round(swellSpeed * (calm ? 0.5 : 1)));
  const clock = (u: number): number => u * TAU * cycles;
  const R = BEER_R * s;
  const rim = V_RIM * s;
  const phase = fx.rand.range(0, TAU);
  const closeSize = keys([0, 1], [0.14, 1.06], [0.82, 0], [1, 0]);
  const shrinkOut = { size: keys([0, 1], [0.35, 0]) };
  const drift = calm ? 0.4 : 1;

  const surface = { space: 'ground' as const, size: R, close: { size: closeSize } };
  const shaped = { radius: VUV, waves: swellCount, swell, clock, foam, sheen, phase };

  // ---- 1. Beer body on the ground: deep amber liquid with slow rolling swells.
  fx.shape(beerVatSwells, {
    ...surface, name: 'beer', color: 'secondary', color2: 'primary', color3: 'accent',
    glow: flat ? 0 : 0.1, p: { ...shaped, pass: 0 },
  });
  // ---- 2. Light sheen and glints sliding over the swell crests.
  fx.shape(beerVatSwells, {
    ...surface, name: 'beer', color: 'core', color2: 'accent', color3: 'primary',
    glow: flat ? 0 : 0.5, p: { ...shaped, pass: 1 },
  });
  // ---- 3. Foam rafts and the krausen ring riding the swells.
  fx.shape(beerVatSwells, {
    ...surface, name: 'foam', color: 'core', color2: 'accent', color3: 'primary',
    glow: flat ? 0 : 0.26, p: { ...shaped, pass: 2 },
  });
  // ---- 4. The vat's raised rim hugging the surface on the floor (3D torus; ring fallback in flat hosts).
  fx.mesh({
    name: 'vat', geometry: 'ring3', size: rim, pos: [0, 0, 0.03 * rim],
    color: 'primary', color2: 'secondary', color3: 'accent', variation: 0, rim: 0.6, emissive: 0.16,
    fallback: {
      shape: ring,
      spec: { space: 'ground', size: rim, color: 'primary', color2: 'secondary', color3: 'accent', glow: flat ? 0 : 0.18, p: { radius: 0.92, width: 0.16 } },
    },
    close: { size: closeSize },
  });
  // ---- 5. Bubbles rising through the beer and popping at the surface.
  fx.field({
    name: 'bubbles', space: 'ground', sprite: 'mote',
    rate: bubbles * fx.intensity, life: [0.5, 1],
    from: { shape: 'disc', r: 1.05 * s },
    from3d: { shape: 'box', w: 2.1 * s, h: 2.1 * s, d: 0.05 * s, at: [0, 0, 0.02 * s] },
    speed: [0.05 * s, 0.2 * s * drift], drag: 0.55,
    gravityZ: (calm ? 1.8 : 3.4) * s, dragZ: 0.45,
    size: [0.08 * s, 0.15 * s],
    sizeOver: keys([0, 0.25], [0.35, 1], [0.78, 1.2], [1, 0]),
    alphaOver: keys([0, 0.12], [0.2, 1], [0.82, 1], [1, 0]),
    color: ['core', 'accent', 'primary'], glow: flat ? 0.2 : 0.45,
    close: shrinkOut,
  });
  // ---- 6. Warm vapour lifting off the vat in the air above the surface.
  fx.field({
    name: 'steam', space: 'ground', sprite: 'puff',
    rate: steam * (flat ? 0.4 : 1) * fx.intensity, life: [2, 4],
    from: { shape: 'disc', r: 1.15 * s },
    from3d: { shape: 'box', w: 2.3 * s, h: 2.3 * s, d: 0.06 * s, at: [0, 0, 0.03 * s] },
    speed: [0.07 * s, 0.24 * s * drift], drag: 0.25,
    gravityZ: (calm ? 0.18 : 0.4) * s, dragZ: 0.3,
    size: [(flat ? 0.13 : 0.32) * s, (flat ? 0.23 : 0.6) * s],
    sizeOver: keys([0, 0.45], [0.18, 1], [0.72, 1], [1, 1.3]),
    alphaOver: keys([0, 0.2], [0.18, 0.85], [0.6, 0.55], [1, 0]),
    alpha: flat ? (pixel ? 0.8 : 0.5) : 0.28,
    color: ['core', 'accent'], glow: flat ? 0 : 0.25,
    close: shrinkOut,
  });

  fx.sound('bubble', { loop: true, pitch: calm ? 0.55 : 0.7, volume: 0.22 });
}

export default defineEffect({
  id: 'liquid.beer-vat-swells',
  title: 'Beer vat swells',
  category: 'liquid',
  use: 'Centre on a broad open vat of beer: slow gentle swells roll across the surface, light slides over the crests, foam drifts, bubbles break and warm vapour lifts off. Play it as a brewing scene or backdrop and stop it when the scene ends.',
  find: {
    en: ['gentle swells in beer vat', 'beer vat', 'brewing vat', 'rolling beer surface', 'fermenting wort', 'vat of beer', 'slow liquid swells', 'brewery tank surface'],
    zh: ['啤酒槽轻涌', '发酵槽液面', '啤酒桶摇晃', '缓慢的液面波纹', '啤酒表面泡沫'],
  },
  events: ['weather.fog'],
  timing: 'loop',
  duration: PERIOD,
  attack: 0,
  release: RELEASE,
  extent: 2.1,
  extentMax: 2.6,
  kind: 'reflect',
  objects: ['vat'],
  params: {
    size: { default: 1, min: 0.7, max: 1.25, about: 'Half-size of the vat in units: 0.7 a small tank, 1.25 a broad one.' },
    swell: { default: 1, min: 0.25, max: 1.9, about: 'Height and contrast of the rolling swells: 0.25 nearly flat, 1.9 steep.' },
    swellSpeed: { default: 2, min: 1, max: 5, about: 'Swell cycles sweeping across the vat each loop: 1 a slow roll, 5 a brisk chop.' },
    swellCount: { default: 4, min: 2, max: 6, about: 'How many swell crests cross the vat at once.' },
    foam: { default: 0.6, min: 0.2, max: 1.1, about: 'How much foam rafts and ring the head leaves on the beer: 0.2 a thin ring, 1.1 a thick head.' },
    sheen: { default: 0.8, min: 0.2, max: 1.6, about: 'Strength and count of the light glints sliding over the swell crests.' },
    bubbles: { default: 24, min: 4, max: 52, about: 'Bubbles rising through the beer each second.' },
    steam: { default: 7, min: 1, max: 18, about: 'Wisps of warm vapour lifting off the vat each second.' },
  },
  variants: {
    ferment: {
      about: 'A busy fermentation: a thick pale head, a rush of bubbles and brisk swells.',
      colors: ['#e0a23c', '#7a3e12', '#ffe8b0', '#fff7de'],
      params: { foam: 1.05, bubbles: 44, swellSpeed: 4, swell: 1.35, steam: 10, sheen: 0.9 },
    },
    still: {
      about: 'A calm, nearly still vat: glassy sheen, slow broad swells and only a few lazy bubbles.',
      params: { swell: 0.35, swellSpeed: 1, swellCount: 2, bubbles: 5, steam: 2, foam: 0.3, sheen: 1.25 },
    },
    stout: {
      about: 'A dark stout vat with deep brown body, tan foam and slow heavy swells.',
      colors: ['#c98a3c', '#2e170a', '#f0d29a', '#fff0d0'],
      params: { swell: 1.4, swellSpeed: 1, swellCount: 4, foam: 0.85, bubbles: 12, steam: 8 },
    },
    mini: {
      about: 'A small tabletop vat for a counter or an icon.',
      scale: 0.55,
      params: { size: 0.85, swellCount: 2, bubbles: 12, steam: 4, sheen: 1 },
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
