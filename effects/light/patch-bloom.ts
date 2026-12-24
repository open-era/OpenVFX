import { defineEffect, ease } from '../../core/index.ts';
import { patchBloom } from '../../shapes/patch-bloom.ts';

function smooth(x: number): number {
  return ease.smooth(Math.max(0, Math.min(1, x)));
}

export default defineEffect({
  id: 'light.patch-bloom',
  title: 'Dim patch fading into glow',
  category: 'light',
  use: 'Place at a point of interest to let a dim patch of colour bloom into light and fade away.',
  find: {
    en: ['dim patch fading into glow', 'patch of light brightening', 'diffuse glow emerging', 'soft light bloom', 'hazy spot lighting up'],
    zh: ['暗斑渐渐发光', '朦胧光斑亮起', '光晕渐显', '柔光扩散'],
  },
  events: ['spawn', 'charge.release'],
  timing: 'once',
  duration: 2,
  extent: 2,
  extentMax: 3.05,
  elemental: true,
  kind: 'glow',
  objects: [],
  params: {
    count: { default: 1, min: 1, max: 5, about: 'Number of separate patches across the lit area.' },
    radius: { default: 1.4, min: 0.85, max: 1.9, about: 'Half-width of the lit area in units before the outer haze.' },
    height: { default: 0.67, min: 0.32, max: 1, about: 'Height relative to width, from a streak to a round patch.' },
    grain: { default: 0.34, min: 0.08, max: 0.52, about: 'Depth of the folds along the patch edges.' },
    peak: { default: 0.56, min: 0.04, max: 0.71, about: 'Fraction of the play before the light reaches full strength.' },
    startLight: { default: 0.08, min: 0, max: 1, about: 'Initial brightness, from a dim stain at 0 to full light at 1.' },
    halo: { default: 1.4, min: 1.15, max: 1.6, about: 'Width of the haze around each patch relative to its body.' },
    heart: { default: 0.55, min: 0.32, max: 0.76, about: 'Share of each patch occupied by its brightest pool.' },
  },
  variants: {
    skyFade: {
      about: 'Several bright gaps in a cloudy sky fade out one after another as the sun passes behind cloud.',
      colors: ['#8acbff', '#4162ae', '#ffe9ac', '#fffdf0'],
      params: { count: 4, height: 0.43, radius: 1.8, peak: 0.06, startLight: 1, grain: 0.46, heart: 0.62 },
      speed: 0.72, glow: 0.28, parts: { heart: { opacity: 0.72 } },
    },
    ember: {
      about: 'A small round amber glow wells up slowly for a coal coming back to life.',
      colors: ['#ff7426', '#bf282f', '#ffc343', '#fff2bb'],
      params: { radius: 0.96, height: 0.98, grain: 0.16, peak: 0.7, heart: 0.4 },
    },
    violetMist: {
      about: 'Two long violet smudges light up together to reveal a hidden trail.',
      colors: ['#ad7bff', '#532f99', '#fa99ef', '#f8d9ff'],
      params: { count: 2, height: 0.37, peak: 0.34, halo: 1.6, grain: 0.51 },
    },
    darkRune: {
      about: 'An ember rune rim stays lit while its center darkens to black.',
      colors: ['#ff9a3c', '#b03a18', '#000000', '#000000'],
      params: { radius: 1.5, height: 0.96, grain: 0.28, peak: 0.71, startLight: 1, halo: 1.4, heart: 0.5 },
      speed: 0.75, glow: 0.4,
    },
    warningRetreat: {
      about: 'A dim amber warning smudge slides back and thins into the dark as a leak clears.',
      colors: ['#ff8f1a', '#7a2210', '#ffc83d', '#ffe9a6'],
      params: { radius: 1.65, height: 0.35, grain: 0.52, peak: 0.71, startLight: 0, halo: 1.6, heart: 0.32 },
      reverse: true, speed: 0.55, intensity: 0.66, brightness: 0.78, opacity: 0.9, glow: 0.45,
      stretch: [1.2, 0.72],
      parts: { heart: { opacity: 0.36 }, patch: { opacity: 0.8 } },
    },
    bikeFlash: {
      about: 'A small round bicycle lamp flashes once, a tight white core spreading a wide soft halo into the dark.',
      colors: ['#cfeaff', '#3f7fe0', '#fff3cf', '#ffffff'],
      params: { radius: 0.85, height: 0.98, grain: 0.08, halo: 1.6, heart: 0.33, peak: 0.08, startLight: 0.05 },
      speed: 1.5, glow: 1.8, brightness: 1.15,
      parts: { heart: { brightness: 1.25, glow: 1.6 }, haze: { opacity: 0.75 } },
    },
    tendonGlow: {
      about: 'Several narrow warm cords of light brighten softly side by side like tendons lit from within.',
      colors: ['#ffc9a8', '#cf6b5a', '#ffeecc', '#fffaf2'],
      params: { count: 4, radius: 1.35, height: 1, grain: 0.1, peak: 0.5, startLight: 0.06, halo: 1.15, heart: 0.6 },
      stretch: [0.34, 2.6], speed: 0.8, glow: 0.7,
      parts: { heart: { opacity: 0.7 } },
    },
    whiteHalo: {
      about: 'A round lamp bursts once into a wide white halo that fills the air before fading out.',
      colors: ['#ffffff', '#e9f0ff', '#ffffff', '#fffdf6'],
      params: { count: 1, radius: 1.55, height: 0.99, grain: 0.18, peak: 0.09, startLight: 0.05, halo: 1.6, heart: 0.5 },
      speed: 1.2, glow: 1.45, brightness: 1,
      parts: { heart: { brightness: 1.06, glow: 1.35 }, haze: { opacity: 0.85 } },
    },
  },
  build(fx) {
    const p = fx.p;
    const flat = fx.look.solid > 0;
    const n = Math.round(p.count);
    const span = p.radius * Math.sqrt(fx.intensity);
    const width = span / Math.sqrt(n);
    const tilt = (fx.rand.next() - 0.5) * 0.32;
    for (let i = 0; i < n; i++) {
      const t = n === 1 ? 0 : (2 * i / (n - 1) - 1);
      const x = t * span * (1 - 0.85 / Math.sqrt(n));
      const y = n === 1 ? 0 : span * ((i % 2 ? 1 : -1) * (0.15 + 0.19 * fx.rand.next()) + t * 0.17);
      const r = width * (n === 1 ? 1 : 0.75 + 0.34 * fx.rand.next());
      const phase = fx.rand.next() * 11;
      const peak = p.peak * (1 - 0.15 * Math.abs(t));
      const heat = (u: number) => p.startLight + (1 - p.startLight) * smooth(u / peak);
      const end = n === 1 ? 0.96 : 0.96 - (1 - t) * (0.96 - peak) * 0.19;
      const fade = (u: number) => 1 - smooth((u - peak) / (end - peak));
      const open = (u: number) => 0.63 + 0.37 * heat(u);
      const layer = (name: string, scale: number, color: 'primary' | 'secondary' | 'accent',
        color2: 'primary' | 'accent' | 'core', level: (u: number) => number, glow: number) => {
        const size = (u: number) => r * scale * open(u) * (flat ? Math.sqrt(level(u)) * fade(u) : 1);
        fx.shape(patchBloom, {
          name, dur: fx.duration, pos: [x, y], rot: tilt - t * 0.1,
          size: [size, u => size(u) * p.height], color, color2, glow,
          alpha: flat ? 1 : u => level(u) * fade(u),
          p: {
            grain: p.grain * (name === 'haze' ? 0.62 : 1), phase: phase + (name === 'heart' ? 0.65 : 0),
            heat: u => heat(u) * fade(u), flat: flat ? 1 : 0, mist: name === 'haze' ? 1 : 0,
          },
        });
      };
      layer('haze', p.halo, 'secondary', 'primary', u => 0.36 + 0.54 * heat(u), 0.56);
      layer('patch', 1, 'primary', 'accent', u => 0.17 + 0.68 * heat(u), 0.26);
      layer('heart', p.heart, 'accent', 'core', u => heat(u) ** 2, 0.66);
    }
    fx.sound('rise', { volume: 0.18, pitch: 0.84 });
    fx.sound('sparkle', { at: p.peak * fx.duration, volume: 0.13 });
  },
});
