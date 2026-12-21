import { defineEffect, type Fx } from '../../core/index.ts';
import { scanlineJelly } from '../../shapes/scanline-jelly.ts';

type Controls = 'radius' | 'rows' | 'wobble' | 'slide' | 'sweep' | 'gap' | 'gloss';

function build(fx: Fx<Controls>) {
  const { radius, rows, wobble, slide, sweep, gap, gloss } = fx.p as Record<Controls, number>;
  const k = radius * Math.sqrt(fx.intensity);
  const motion = fx.reduced ? 0.14 : 1;
  const p = {
    rows: Math.round(rows), swing: wobble * motion, phase: fx.rand.range(-1.1, 1.1),
    slide: slide * motion, sweep, gap, gloss,
  };
  // Let the remaining film lose its shine as the last rows retract.
  const release = (u: number) => {
    const tail = Math.max(0, Math.min(1, (u - sweep - 0.20) / 0.27));
    return 1 - tail * tail * (3 - 2 * tail);
  };
  // The two cheeks meet on the centre line. The alternating cuts pull forward
  // and back as the sweep reaches the foot, carrying all three coats together.
  for (const strip of [-1, 1]) for (const wing of [-1, 1]) {
    const common = {
      dur: fx.duration, size: 1.62 * k, alpha: release, facing: [wing * 0.19, 0, 1] as const,
      pos: (u: number): [number, number, number] => {
        const split = Math.max(0, Math.min(1, (u - sweep) / 0.29));
        return [0, 0.78 * k, k * (0.22 - strip * p.slide * split * split * 0.56)];
      },
    };
    fx.shape(scanlineJelly, {
      ...common, name: 'gel', color: 'primary', color2: 'secondary', color3: 'accent',
      glow: 0.08, p: { ...p, strip, wing, coat: 0 },
    });
    fx.shape(scanlineJelly, {
      ...common, name: 'reflections', color: 'core', color2: 'accent',
      glow: 0.32, p: { ...p, strip, wing, coat: 1 },
    });
    fx.shape(scanlineJelly, {
      ...common, name: 'scanlines', color: 'accent', color2: 'core',
      glow: 0.36, p: { ...p, strip, wing, coat: 2 },
    });
  }
  fx.sound('sweep', { at: 0.1, volume: 0.48, pitch: 1.2 });
  fx.sound('sparkle', { at: fx.duration * (sweep + 0.16), volume: 0.24, pitch: 0.86 });
}

export default defineEffect({
  id: 'death.scanline-jelly',
  title: 'Scanline jelly dissolve',
  category: 'death',
  use: 'Center on a defeated slime to wobble its translucent body apart in horizontal strips.',
  find: {
    en: ['horizontal scanline jelly dissolve', 'gelatin wobble', 'slime death', 'gel disintegrates in strips', 'glitch jelly despawn'],
    zh: ['水平扫描线果冻溶解', '史莱姆消失', '果冻抖动', '凝胶横条分解'],
  },
  kind: 'sweep', objects: [], events: ['death.enemy'], elemental: true,
  timing: 'once', duration: 1.35, extent: 1.62, extentMax: 2.27, center: [0, 0.78],
  params: {
    radius: { default: 1, min: 0.65, max: 1.4, about: 'Half-width of the relaxed jelly in units.' },
    rows: { default: 12, min: 6, max: 16, about: 'Number of horizontal slices through the dome.' },
    wobble: { default: 0.14, min: 0.04, max: 0.23, about: 'Elastic stretch and side sway before the cut.' },
    slide: { default: 0.65, min: 0.2, max: 1.02, about: 'Sideways travel of a melting strip in jelly radii.' },
    sweep: { default: 0.42, min: 0.24, max: 0.49, about: 'Fraction of the play between cutting the crown and the base.' },
    gap: { default: 0.28, min: 0.12, max: 0.45, about: 'Fraction of each exposed strip opened into a gap.' },
    gloss: { default: 1, min: 0.56, max: 1.55, about: 'Width of the reflected highlights and trapped bubbles.' },
  },
  variants: {
    lime: { about: 'A bouncy lime slime breaks into thick, slippery slices.',
      colors: ['#a4f252', '#229d69', '#f8ff89'], params: { rows: 7, wobble: 0.22, gloss: 1.4 } },
    hologram: { about: 'Fine blue raster lines separate rapidly on a digital decoy.',
      colors: ['#55daff', '#5946df', '#72ffef'], speed: 1.32, params: { rows: 16, slide: 0.94, wobble: 0.06, gap: 0.43 } },
    syrup: { about: 'A heavy amber gel unwinds slowly with little sideways drift.',
      colors: ['#ff9731', '#a92949', '#ffe668'], speed: 0.76, params: { radius: 1.23, sweep: 0.49, slide: 0.28, rows: 9 } },
  },
  build, reduced: build,
});
