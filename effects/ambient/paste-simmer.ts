import { clamp01, defineEffect, ease, keys } from '../../core/index.ts';
import { pasteBed, pasteVent } from '../../shapes/paste-simmer.ts';

const period = 3;
type Controls = 'width' | 'depth' | 'vents' | 'radius' | 'tension' | 'rise' | 'puffSize' | 'spatter';

export default defineEffect({
  id: 'ambient.paste-simmer',
  title: 'Simmering paste',
  category: 'ambient',
  use: 'Place at the surface of a thick sauce, starch vat or mud pool for slow blisters that burst in little puffs of steam.',
  find: {
    en: ['thick paste simmering puffs', 'porridge bubbling', 'thick sauce plopping', 'mud pot steam', 'viscous bubbles popping'],
    zh: ['浓稠糊状物冒热气', '煮粥冒泡', '黏稠酱汁咕嘟', '泥浆气泡破裂'],
  },
  events: ['ambient.dust'],
  timing: 'loop',
  duration: period,
  release: 0.65,
  extent: 1.65,
  extentMax: 2.25,
  center: [0, 0.45],
  kind: 'bubbles',
  objects: [],
  elemental: true,
  params: {
    width: { default: 1.48, min: 1.1, max: 1.95, about: 'Half-width of the paste and spacing of the hot spots.' },
    depth: { default: 0.48, min: 0.32, max: 0.72, about: 'Depth of the folded lip in the side view.' },
    vents: { default: 5, min: 3, max: 7, about: 'Number of blisters that break in each simmer cycle.' },
    radius: { default: 0.46, min: 0.32, max: 0.58, about: 'Size of each swollen cap and its dimple.' },
    tension: { default: 1.08, min: 0.6, max: 1.55, about: 'Seconds the paste stretches before it breaks.' },
    rise: { default: 1.35, min: 0.75, max: 1.8, about: 'Speed of the steam escaping each vent.' },
    puffSize: { default: 0.22, min: 0.14, max: 0.31, about: 'Radius of a steam lobe before it disperses.' },
    spatter: { default: 3, min: 1, max: 6, about: 'Flecks of sticky paste tossed up with a puff.' },
  },
  variants: {
    porridge: {
      about: 'Wide oat-coloured blisters heave slowly under a soft cloud of steam.',
      colors: ['#efc279', '#904423', '#ffefbc'], speed: 0.78,
      params: { vents: 3, radius: 0.57, tension: 1.5, puffSize: 0.29, spatter: 1 },
    },
    hotSauce: {
      about: 'A quick red boil spits little flecks from many small vents.',
      colors: ['#ff5427', '#9d1421', '#ffc562'], speed: 1.22,
      params: { vents: 7, radius: 0.33, tension: 0.7, rise: 1.68, spatter: 6 },
    },
    boilingMilk: {
      about: 'Creamy bubbles crowd the surface of boiling milk and break into wisps of steam.',
      colors: ['#fffaea', '#8691a0', '#f1faff'], speed: 1.85, intensity: 1.7,
      params: { width: 1.15, depth: 0.32, vents: 7, radius: 0.44, tension: 1.55, rise: 1.54, puffSize: 0.19, spatter: 4 },
    },
    mudPot: {
      about: 'A broad grey clay pool exhales low puffs without throwing droplets.',
      colors: ['#938681', '#423437', '#ddd4bc'], parts: { flecks: { off: true } },
      params: { width: 1.89, depth: 0.63, rise: 0.85, radius: 0.54, vents: 4 },
    },
    wetConcrete: {
      about: 'Small bubbles of trapped air pop across matte grey cement and leave tiny pits with no steam.',
      colors: ['#93958f', '#4b4d48', '#d0d2cb'], speed: 0.9,
      parts: { steam: { off: true } },
      params: { width: 1.7, depth: 0.38, vents: 7, radius: 0.35, tension: 0.72, rise: 0.85, puffSize: 0.15, spatter: 1 },
    },
    steamSheet: {
      about: 'A brisk pot of pale broth lifts a thick white sheet of steam that pours off the surface.',
      colors: ['#e6d3a8', '#7f512e', '#fff7e6', '#ffffff'], speed: 1, intensity: 1.8,
      parts: { steam: { size: 1.65, density: 1.8, opacity: 0.9 }, flecks: { off: true } },
      params: { width: 1.62, depth: 0.44, vents: 7, radius: 0.34, tension: 0.78, rise: 1.35, puffSize: 0.31, spatter: 1 },
    },
  },
  build(fx) {
    const { width, depth, vents, radius, tension, rise, puffSize, spatter } = fx.p as Record<Controls, number>;
    const n = Math.min(9, Math.max(2, Math.round(vents * Math.sqrt(fx.intensity))));
    const phase = fx.rand.range(0, 1);
    const lobe = puffSize * (fx.look.edge > 0.2 ? 1.66 : 1.02);
    const close = { size: keys([0, 1], [0.3, 0]) };
    fx.shape(pasteBed, {
      name: 'paste', size: [width, depth], color: 'primary', color2: 'secondary', color3: 'accent',
      p: { phase, fold: fx.rand.range(0.045, 0.085) }, glow: 0,
      close: { size: keys([0, 1], [0.18, 0.95], [0.69, 0.13], [0.84, 0]) },
    });

    // Visit alternate sides of the pool. A cap may already be growing as the clock wraps;
    // the last puff finishes before the next cycle so no steam is clipped at the seam.
    for (let i = 0; i < n; i++) {
      const lane = i % 2 === 0 ? Math.floor(i / 2) : n - 1 - Math.floor(i / 2);
      const x = ((lane + fx.rand.range(0.31, 0.69)) / n - 0.5) * width * 1.32;
      const y = depth * fx.rand.range(-0.12, 0.36);
      const r = radius * fx.rand.range(0.79, 1.12);
      const at = 0.12 + 1.95 * i / (n - 1) + fx.rand.range(-0.06, 0.06);
      const stretch = tension * fx.rand.range(0.83, 1.13);
      const age = (u: number) => (u * period + period - at + stretch) % period;
      const collapse = (u: number) => ease.outCubic(clamp01((age(u) - stretch) / 0.21));
      fx.shape(pasteVent, {
        name: 'blisters', pos: [x, y], color: 'primary', color2: 'secondary', color3: 'core', glow: 0,
        size: u => r * ease.out(clamp01(age(u) / stretch)) * (1 - ease.smooth(clamp01((age(u) - stretch - 0.09) / 0.48))),
        p: {
          swell: u => ease.smooth(clamp01(age(u) / stretch)) * (1 - collapse(u)),
          rupture: collapse, lean: fx.rand.range(-0.18, 0.18),
        },
        close,
      });
      fx.sprites({
        name: 'steam', sprite: fx.look.edge > 0.2 ? 'mote' : 'puff', at, count: Math.ceil(5 * Math.sqrt(fx.intensity)), emit: 0.08,
        from: { shape: 'point', at: [x, y + r * 0.55] }, life: [0.53, 0.77],
        dir: Math.PI / 2, spread: 1.24, speed: [0.52 * rise, rise], gravity: -1.55 * rise, drag: 1.25,
        size: [lobe * 0.69, lobe], sizeOver: keys([0, 0], [0.18, 0.84], [0.5, 1.18], [0.78, 0.94], [1, 0]),
        color: ['core', 'accent', 'primary'], alphaOver: keys([0, 0.8], [0.32, 1], [0.65, 0.82], [1, 0]),
        spin: [-1.6, 1.6], glow: 0, alpha: fx.look.edge > 0.2 ? 0.76 : 1, close,
      });
      fx.sprites({
        name: 'flecks', sprite: 'mote', at, count: Math.max(1, Math.round(spatter * Math.sqrt(fx.intensity))),
        from: { shape: 'point', at: [x, y + r * 0.46] }, life: [0.33, 0.47],
        dir: Math.PI / 2, spread: 1.65, speed: [1.5, 2.15], gravity: 9.4, drag: 0.38,
        size: [0.11 * r, 0.18 * r], sizeOver: keys([0, 0.4], [0.19, 1], [0.63, 0.9], [1, 0]),
        aspect: [1, 1.5], rot: 'velocity', color: ['accent', 'primary', 'secondary'], glow: 0, close,
      });
    }
    fx.sound('rise', { loop: true, pitch: 0.56, volume: 0.1 });
  },
});
