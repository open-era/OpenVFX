import { defineEffect, ease, fade } from '../../core/index.ts';
import { pearlGlint, pearlLid, pearlSpectrum } from '../../shapes/pearl-lid-sweep.ts';

export default defineEffect({
  id: 'light.pearl-lid-sweep',
  title: 'Rainbow on a pearl lid',
  category: 'light',
  use: 'Play over the centre of a closed jewellery case as rainbow reflections slide across its mother-of-pearl lid.',
  find: {
    en: ['rainbow streaks across pearl lid', 'mother of pearl case', 'iridescent nacre lid', 'prismatic jewellery box shine'],
    zh: ['珍珠母盒盖上的彩虹光带', '珠宝盒流光', '贝母虹彩', '珠光掠过盒盖'],
  },
  events: ['chest.open', 'pickup.item'],
  timing: 'once',
  duration: 1.6,
  extent: 1.95,
  extentMax: 2.5,
  kind: 'sweep',
  objects: ['lid'],
  params: {
    radius: { default: 1.83, min: 1.22, max: 2.38, about: 'Half width of the setting in effect units.' },
    depth: { default: 0.64, min: 0.46, max: 0.86, about: 'Apparent depth of the oval at the viewing angle.' },
    lip: { default: 0.19, min: 0.13, max: 0.24, about: 'Height of the rolled edge below the inlay.' },
    grain: { default: 6, min: 2.5, max: 11, about: 'Number of undulating growth lines in the pearl.' },
    span: { default: 0.245, min: 0.13, max: 0.35, about: 'Half width of the broad spectrum relative to the lid.' },
    slant: { default: 0.46, min: -0.68, max: 0.86, about: 'Horizontal lean of the reflected bands from bottom to top.' },
    echo: { default: 0.56, min: 0.4, max: 0.82, about: 'Distance between the main streak and its narrow echo.' },
    speed: { default: 1, min: 0.8, max: 1.45, about: 'Speed of the reflection as it passes through the centre.' },
    count: { default: 4, min: 2, max: 7, about: 'Number of points of light that catch on the rolled rim.' },
    glint: { default: 0.19, min: 0.1, max: 0.28, about: 'Length of the glint rays in lid radii.' },
  },
  variants: {
    abalone: { about: 'A deep teal shell with fine, closely spaced seams and a reverse slant.',
      colors: ['#39ebcb', '#342363', '#c973ff', '#e1fff8'], params: { grain: 10, slant: -0.56, span: 0.32 } },
    compact: { about: 'A small, nearly circular compact with one quick pair of thin reflections.',
      params: { radius: 1.28, depth: 0.86, span: 0.14, speed: 1.36, count: 2 } },
    roseGold: { about: 'A low rose gold setting with a longer, more lavish trail of glints.',
      colors: ['#ff996b', '#8e384a', '#ffd993', '#fff3e5'], speed: 0.8,
      params: { count: 7, depth: 0.49, lip: 0.24, glint: 0.25, echo: 0.74 } },
  },
  build(fx) {
    const { radius, depth, lip, grain, span, slant, echo, speed, count, glint } = fx.p as Record<
      'radius' | 'depth' | 'lip' | 'grain' | 'span' | 'slant' | 'echo' | 'speed' | 'count' | 'glint', number>;
    const phase = fx.rand.next();
    const calm = fx.reduced;
    const open = fade(0.17, 0.24);
    const reach = radius * Math.sqrt(fx.intensity);
    const scale = (u: number) => reach * ease.out(open(u)) * (1 + (calm ? 0 : 0.024) * Math.sin(u * Math.PI));
    const size = [scale, (u: number) => scale(u) * depth] as const;
    const dur = fx.duration * 0.95;
    const travel = (u: number) => (u - 0.44) * speed * (calm ? 0.68 : 3.86) + (phase - 0.5) * 0.16;
    fx.shape(pearlLid, {
      name: 'lid', pos: [0, 0, 0], facing: 'upright', size, dur, color: 'core', color2: 'secondary', color3: 'accent',
      p: { phase, lip, grain, shift: u => 0.38 * travel(u) },
    });
    fx.shape(pearlSpectrum, {
      name: 'streaks', pos: [0, 0, 0.05], facing: 'upright', size, dur, color: 'primary', color2: 'accent', color3: 'core',
      p: { travel, span, slant, echo, split: fx.recoloured('streaks') ? 0 : 1 },
    });
    // Place glints on the upper and lower rims at the instant the reflection reaches them.
    const n = Math.max(1, Math.round(count * Math.sqrt(fx.intensity)));
    for (let i = 0; i < n; i++) {
      const x = 1.6 * ((i + 0.2 + 0.6 * fx.rand.next()) / n - 0.5);
      const y = (i % 2 === 0 ? 1 : -1) * Math.sqrt(0.9 - x*x);
      const peak = Math.max(0.22, Math.min(0.77, 0.44 + (x - slant*y + 0.076 - (phase - 0.5)*0.16) / (3.86*speed)));
      const weight = glint * (0.68 + 0.38 * fx.rand.next()) * (y < 0 && Math.abs(x) < 0.2 ? 0.62 : 1);
      const ray = (u: number) => Math.max(0, 1 - Math.abs(u - peak) / (calm ? 0.32 : 0.145));
      fx.shape(pearlGlint, {
        name: 'glints', dur, color: 'core', color2: 'primary', glow: 0.36,
        pos: u => [scale(u)*0.93*x, scale(u)*depth*0.85*(y+0.11), 0.1],
        size: u => scale(u)*weight*ease.out(ray(u))*(calm ? 0.58 : 1), rot: (phase-0.5)*0.48,
      });
    }
    fx.sound('hit', { at: dur * 0.16, volume: 0.16 });
  },
});
