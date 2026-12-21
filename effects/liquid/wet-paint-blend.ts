import { clamp01, defineEffect, ease, fall } from '../../core/index.ts';
import { paintBlend } from '../../shapes/wet-paint-blend.ts';

const duration = 2.6;

export default defineEffect({
  id: 'liquid.wet-paint-blend',
  title: 'Wet paints blending into orange',
  category: 'liquid',
  use: 'Play at the meeting point of two wet paints to show red and yellow folding into a glossy orange pool.',
  find: {
    en: ['wet paints blending into orange', 'mix red and yellow paint', 'two pigments swirling together', 'wet on wet color mixing', 'paint puddles merging'],
    zh: ['湿颜料混成橙色', '红黄颜料混合', '两种颜料交融', '湿画法调色', '颜料漩涡'],
  },
  events: ['water.splash'],
  timing: 'once', duration, extent: 2.05, extentMax: 2.7,
  kind: 'creep', objects: [],
  params: {
    radius: { default: 1.9, min: 1.25, max: 2.5, about: 'Half-width of the area where the two dabs spread.' },
    depth: { default: 0.83, min: 0.56, max: 1, about: 'Front-to-back length of the pool relative to its width.' },
    contact: { default: 0.52, min: 0.32, max: 0.82, about: 'Seconds until the wet edges touch and the colours start to mix.' },
    swirl: { default: 6.6, min: 2, max: 10, about: 'Twist of the pigment seam in radians before it levels out.' },
    ripple: { default: 1, min: 0.3, max: 1.45, about: 'Irregularity of the shoreline and the folds in the paint.' },
    gloss: { default: 1, min: 0.55, max: 1.7, about: 'Width of the reflections on the raised wet edges.' },
    count: { default: 12, min: 4, max: 26, about: 'Number of tiny paint flecks kicked up as the edges meet.' },
  },
  variants: {
    orange: { about: 'Scarlet and lemon yellow make a bright orange with a tight spiral of gloss.',
      colors: ['#ff800e', '#ed2011', '#ffdf12'], params: { swirl: 9, gloss: 1.45, depth: 0.95 } },
    seaGreen: { about: 'A wide slow fold of blue and yellow settles into sea green.',
      colors: ['#18ad80', '#1464e7', '#ffdf38'], params: { depth: 0.61, swirl: 3, contact: 0.78, count: 5 } },
    violet: { about: 'A small splash of magenta and blue spins quickly into violet.',
      colors: ['#9838db', '#ff296d', '#2164ff'], speed: 1.3, params: { radius: 1.4, contact: 0.35, count: 20, ripple: 1.4 } },
  },
  build(fx) {
    const { radius, depth, contact, swirl, ripple, gloss, count } = fx.p as Record<
      'radius' | 'depth' | 'contact' | 'swirl' | 'ripple' | 'gloss' | 'count', number>;
    const R = radius * Math.sqrt(fx.intensity);
    const seed = fx.rand.range(0.2, 8);
    const rot = fx.rand.range(-0.14, 0.14);
    const join = contact / duration;
    const size = (u: number) => R * (1 - ease.smooth(clamp01((u - 0.78) / 0.2)));
    const surface = {
      space: 'ground' as const, dur: duration, rot, glow: 0,
      size: [size, (u: number) => depth * size(u)] as const,
    };
    const p = {
      seed, ripple, gloss, swirl: swirl * (fx.reduced ? 0.24 : 1),
      spread: (u: number) => ease.smooth(clamp01(u / (join * 1.75))),
      stir: (u: number) => ease.smooth(clamp01((u - join) / (0.72 - join))),
      settle: (u: number) => ease.smooth(clamp01((u - 0.55) / 0.18)),
    };
    // With a game palette the first colour is the result, the next two are the sources.
    const custom = fx.recoloured('paint');
    fx.shape(paintBlend, {
      ...surface, name: 'paint', color: custom ? 'secondary' : 'bad', color2: custom ? 'accent' : 'gold',
      color3: 'primary', p: { ...p, palette: custom ? 1 : 0 },
    });
    const tinted = fx.recoloured('reflections');
    fx.shape(paintBlend, {
      ...surface, name: 'reflections', color: tinted ? 'secondary' : 'bad',
      color2: tinted ? 'accent' : 'gold', color3: 'primary', p: { ...p, shine: 1, palette: tinted ? 1 : 0 },
    });
    fx.field({
      name: 'flecks', at: contact, count: Math.round(count * fx.intensity), emit: 0.16,
      from3d: { shape: 'sphere', r: 0.08 * R, at: [0, 0.05 * R, 0] },
      sprite: 'disc', size: [0.026 * R, 0.051 * R], sizeOver: fall(0.52, ease.in), life: [0.29, 0.55],
      dir: Math.PI / 2, spread: 2.6, speed: [0.9 * R, 1.9 * R], gravity: 5.7 * R, drag: 0.85,
      color: fx.recoloured('flecks') ? ['secondary', 'accent', 'primary'] : ['bad', 'gold'], glow: 0,
    });
    fx.sound('pop', { at: contact, volume: 0.22, pitch: 0.82 });
    fx.sound('sweep', { at: contact + 0.1, volume: 0.13, pitch: 0.77 });
  },
});
