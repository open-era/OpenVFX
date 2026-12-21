import { clamp01, defineEffect, ease, fade } from '../../core/index.ts';
import { swashFoot, swashSand, swashWater } from '../../shapes/footprint-swash.ts';

export default defineEffect({
  id: 'liquid.footprint-swash', title: 'Waves washing away footprints', category: 'liquid',
  use: 'Centre on a trail of bare footprints at the waterline as the surf runs up the beach and draws back over smooth wet sand.',
  find: {
    en: ['waves washing away footprints', 'tide erasing bare footprints in sand', 'surf filling beach tracks', 'sea foam receding over wet sand', 'shore break washing away footsteps'],
    zh: ['海浪冲走脚印', '潮水抹去沙滩上的足迹', '海水漫过赤脚印', '浪花退去留下平整的湿沙'],
  },
  events: ['water.splash'], timing: 'once', duration: 3.6, extent: 2.8, extentMax: 3.7,
  kind: 'sweep', objects: ['sand', 'footprints'], elemental: true,
  params: {
    radius: { default: 2.72, min: 1.9, max: 3.6, about: 'Half span of the shore patch in scene units.' },
    count: { default: 4, min: 2, max: 5, about: 'Number of alternating bare footprints in the sand.' },
    printSize: { default: 1, min: 0.78, max: 1.13, about: 'Length and width of the impressions relative to the stride.' },
    stance: { default: 0.19, min: 0.145, max: 0.265, about: 'Distance of each foot from the trail centre in beach radii.' },
    pause: { default: 0.5, min: 0.14, max: 0.85, about: 'Seconds of dry tracks before the water rushes in.' },
    chop: { default: 1, min: 0.3, max: 1.55, about: 'Depth of the scallops and ripples in the advancing wave.' },
    foam: { default: 0.145, min: 0.065, max: 0.235, about: 'Breadth of the foamy leading edge in beach radii.' },
    spray: { default: 12, min: 4, max: 24, about: 'Droplets lifted from each print as it fills.' },
  },
  variants: {
    lagoon: {
      about: 'A clear turquoise wave slides gently over two large impressions in golden sand.',
      params: { count: 2, chop: 0.34, foam: 0.075, spray: 5, printSize: 1.12 }, speed: 0.82,
      colors: ['#24cebe', '#126ba2', '#efb86b', '#f0fff7'],
    },
    stormTide: {
      about: 'A fast slate breaker throws thick white foam across a long trail of hurried steps.',
      params: { count: 5, chop: 1.5, foam: 0.228, pause: 0.2, spray: 23 }, speed: 1.28,
      colors: ['#5a98b5', '#18385c', '#af9783', '#ecfaff'],
    },
    sunset: {
      about: 'Rose surf curls around three widely spaced tracks on a copper shore.',
      params: { count: 3, stance: 0.25, pause: 0.75, chop: 1.24 },
      colors: ['#db728d', '#543678', '#fa9b52', '#ffebc4'],
    },
  },
  build(fx) {
    const { radius, count, printSize, stance, pause, chop, foam, spray } = fx.p as Record<
      'radius' | 'count' | 'printSize' | 'stance' | 'pause' | 'chop' | 'foam' | 'spray', number>;
    const r = radius * Math.sqrt(fx.intensity);
    const dur = 3.54;
    const phase = fx.rand.range(0, 6.28);
    const advance = (u: number) => clamp01((dur*u - pause) / (1.97 - pause));
    const ebb = (u: number) => ease.smooth(clamp01((dur*u - 1.97) / 1.12));
    const flood = (u: number) => -0.79 + 1.76 * ease.smooth(advance(u));
    const front = (u: number) => flood(u) - 2.05 * ebb(u);
    const clock = (u: number) => u * (fx.reduced ? 1.1 : 5.8);
    const surf = { phase, clock, chop: chop * (fx.reduced ? 0.38 : 1), front };
    const finish = (u: number) => ease.smooth(clamp01((u - 0.855) / 0.133));
    fx.shape(swashSand, {
      name: 'sand', space: 'ground', dur, size: u => r * (1-ease.smooth(clamp01((u-0.972)/0.017))), glow: 0,
      color: 'accent', color2: 'core', color3: 'secondary',
      p: { ...surf, wet: u => advance(u) * (1 - 0.36*ebb(u)), erosion: finish },
    });
    const n = Math.round(count);
    const span = printSize * (0.32 - 0.028*(n-2) - (n === 5 ? 0.028 : 0));
    const steps: [number, number, number][] = [];
    const stride = Math.min(0.44, 0.737 - span*0.94 - 0.24*stance);
    for (let i = 0; i < n; i++) {
      const side = i % 2 === 0 ? -1 : 1;
      const cy = (i - (n-1)*0.5) * (2*stride/(n-1)) + fx.rand.range(-0.012, 0.012);
      const cx = side * stance + cy * 0.17 + fx.rand.range(-0.016, 0.016);
      const angle = 0.24 + side * fx.rand.range(0.075, 0.23);
      // Use the advancing front only: the retreat exposes level sand, never the old tracks.
      fx.shape(swashFoot, {
        name: 'footprints', space: 'ground', pos: [cx*r, cy*r], dur, glow: 0,
        size: u => r*span*(1-ease.smooth(clamp01((flood(u)-cy-span-0.1)/0.17))),
        color: 'secondary', color2: 'core', color3: 'primary',
        p: { ...surf, front: flood, cx, cy, span, side, angle },
      });
      // Invert the smooth run-up to launch a low burst from the hollow when the lip arrives.
      const progress = clamp01((cy - 0.16*cx + 0.19*cx*cx + 0.79)/1.76);
      const at = pause + (1.97-pause)*(0.5-Math.sin(Math.asin(1-2*progress)/3));
      steps.push([cx, cy, at]);
    }
    fx.shape(swashWater, {
      name: 'surf', space: 'ground', dur, size: u => r*(1-finish(u)), glow: 0,
      color: 'primary', color2: 'secondary', color3: 'core', p: { ...surf, foam, ebb },
    });
    for (const [cx, cy, at] of steps) {
      fx.field({
        name: 'spray', space: 'ground', at, emit: 0.12, count: Math.round(spray*fx.intensity),
        from3d: { shape: 'box', at: [cx*r,cy*r,0.014*r], w: span*r*0.8, h: span*r*0.42, d: 0.026*r },
        sprite: 'mote', dir: Math.PI/2, spread: 2.6, tilt: 0.66, drag: 1.7, gravityZ: -1.85*r,
        speed: [0.24*r,(fx.reduced ? 0.33 : 0.69)*r], life: [0.18,0.39], size: [0.013*r,0.034*r],
        color: ['core','primary','secondary'], alphaOver: fade(0.1,0.52), sizeOver: u => 1-u*u, glow: 0.12,
      });
    }
    fx.sound('water', { at: pause, volume: 0.58, pitch: 0.86 });
    fx.sound('rain', { at: 1.97, volume: 0.2, pitch: 1.14 });
  },
});
