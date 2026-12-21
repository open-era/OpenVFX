import { defineEffect, ease } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { mudFilm, mudRidge, mudSplats, wiperBlade } from '../../shapes/muddy-wipe.ts';

type Param = 'angle' | 'hold' | 'closing' | 'lumps' | 'clots' | 'grit' | 'gloss' | 'blade' | 'curve';

// Tiny clean margins so the transition draws nothing at its exact first and last moments.
const START_PAD = 0.004;
const END_PAD = 0.992;

function sweep(fx: Fx<Param>, calm: boolean): void {
  const { angle, hold, closing, lumps, clots, grit, gloss, blade, curve } = fx.p;
  const span = END_PAD - START_PAD;
  const shut = START_PAD + span * (1 - hold) * closing;
  const lift = shut + span * hold;
  const glide = (x: number): number => {
    const t = Math.min(1, Math.max(0, x));
    return t * 0.55 + ease.smooth(t) * 0.45;
  };
  const cover = (u: number): number => glide((u - START_PAD) / (shut - START_PAD));
  const clear = (u: number): number => glide((u - lift) / (END_PAD - lift));
  const clearing = (u: number): number => (u >= lift ? 1 : 0);
  const rad = (angle * Math.PI) / 180;
  // A generous margin past the screen corners for the lumpy edge and bowed blade at their widest.
  const margin = 1.42 + 0.5 * lumps + 0.68 * curve;
  const front = { cover, clear, clearing, angle: rad, lumps, clots, curve, margin };

  if (calm) {
    // Reduced motion: the same mud rises in place and fades away instead of sweeping across the screen.
    const calmAlpha = (u: number): number =>
      Math.min(glide((u - START_PAD) / (shut - START_PAD)), 1 - glide((u - lift) / (END_PAD - lift)));
    fx.post(mudFilm, {
      name: 'mud', color: 'primary', color2: 'secondary', color3: 'accent', alpha: calmAlpha,
      p: { ...front, cover: 1, clear: 0, clearing: 0, gloss, grit, dim: 0.2 },
    });
  } else {
    fx.post(mudFilm, {
      name: 'mud', color: 'primary', color2: 'secondary', color3: 'accent',
      p: { ...front, gloss, grit },
    });
    fx.post(mudRidge, {
      name: 'ridge', flash: true, color: 'secondary', color2: 'primary', color3: 'accent',
      p: { ...front, gloss },
    });
    fx.post(mudSplats, {
      name: 'splats', flash: true, color: 'primary', color2: 'accent', color3: 'secondary',
      p: { ...front, grit },
    });
    fx.post(wiperBlade, {
      name: 'wiper', color: 'accent', color2: 'primary', color3: 'secondary',
      p: { clear, clearing, angle: rad, curve, margin, blade },
    });
  }

  fx.signal('covered', fx.duration * ((shut + lift) / 2));
  fx.sound('sweep', { at: fx.duration * START_PAD, volume: 0.72, pitch: 0.72 });
  fx.sound('sweep', { at: fx.duration * lift, volume: 0.66, pitch: 1.2 });
}

export default defineEffect({
  id: 'transition.muddy-wipe',
  title: 'Muddy screen wipe',
  category: 'transition',
  use: 'Change scene or level: mud slops across the whole screen, fires "covered" while it is opaque, then a squeegee blade wipes it clean to reveal the new scene.',
  find: {
    en: ['muddy screen wipe', 'mud wipe transition', 'dirty screen wipe clear', 'squeegee wipe', 'mud splatter transition', 'grimy wipe'],
    zh: ['泥浆擦屏转场', '泥巴屏幕擦除', '脏屏幕擦净', '刮板擦泥'],
  },
  events: ['scene.change', 'level.start', 'level.complete'],
  kind: 'transition',
  objects: ['wiper'],
  timing: 'transition',
  duration: 1.7,
  extent: 4,
  params: {
    angle: {
      default: 0, min: -180, max: 180,
      about: 'Direction the mud front and wiper blade travel across the screen, in degrees: 0 left to right, 90 bottom to top, 45 diagonally.',
    },
    hold: {
      default: 0.17, min: 0.07, max: 0.32,
      about: 'Share of the transition the screen stays fully covered in mud while the game swaps scenes.',
    },
    closing: {
      default: 0.46, min: 0.28, max: 0.66,
      about: 'Share of the moving time spent mudding the screen rather than wiping it clear.',
    },
    lumps: {
      default: 0.65, min: 0.2, max: 1.2,
      about: 'Raggedness of the lumpy mud edge, as a share of half the screen: 0.2 is almost straight, 1.2 is very clumpy.',
    },
    clots: {
      default: 5.5, min: 2.5, max: 10,
      about: 'How many lumps and smear bands fit along one half of the mud edge.',
    },
    grit: {
      default: 0.55, min: 0.15, max: 1,
      about: 'Density of clods stuck in the mud and droplets flung off the edge: 0.15 is a sparse spatter, 1 is packed.',
    },
    gloss: {
      default: 0.55, min: 0.1, max: 1,
      about: 'How wet and shiny the mud is: 0.1 is dull dry mud, 1 is sloppy wet highlights and a wide ridge.',
    },
    blade: {
      default: 0.8, min: 0.4, max: 1.4,
      about: 'Thickness of the squeegee blade that wipes the mud away.',
    },
    curve: {
      default: 0.05, min: 0, max: 0.12,
      about: 'Bow of the blade and its clean edge: 0 is straight, 0.12 curves the ends forward.',
    },
  },
  variants: {
    clay: {
      about: 'Thick terracotta clay is slopped over the screen and slowly squeezed off in heavy lumps.',
      colors: ['#c2653a', '#6b321b', '#ffc07a'],
      params: { lumps: 1.02, clots: 4, gloss: 0.72, closing: 0.42, hold: 0.24, grit: 0.4, blade: 0.95 },
      speed: 0.85,
    },
    quickWash: {
      about: 'A thin quick spatter of pale mud is wiped clear in a blink with a wide blade.',
      colors: ['#a9b3a2', '#58665a', '#f4f8ee'],
      params: { lumps: 0.3, clots: 7.5, grit: 0.9, gloss: 0.3, blade: 1.25, hold: 0.1, closing: 0.36 },
      speed: 1.4,
    },
    swamp: {
      about: 'Dark green swamp muck clings to the screen and oozes clear on its own with no wiper.',
      colors: ['#6f8f3f', '#33441c', '#d9e68a'],
      params: { lumps: 0.92, clots: 8, grit: 0.82, gloss: 0.28, hold: 0.26, closing: 0.5 },
      parts: { wiper: { off: true } },
      speed: 0.8,
    },
    diagonal: {
      about: 'Mud is slung across at a steep diagonal and dragged off with a narrow bowed blade.',
      params: { angle: 34, curve: 0.1, blade: 0.62, lumps: 0.8, closing: 0.52 },
      speed: 1.12,
    },
  },
  build(fx) { sweep(fx, false); },
  reduced(fx) { sweep(fx, true); },
});
