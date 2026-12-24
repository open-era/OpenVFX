import { defineEffect, ease, keys } from '../../core/index.ts';
import { acidRock } from '../../shapes/acid-rock.ts';

export default defineEffect({
  id: 'poison.acid-rock',
  title: 'Glowing acid eating away rock',
  category: 'poison',
  kind: 'creep',
  objects: ['rock'],
  use: 'Play at the centre of a rock when acid starts to dissolve it from the top down.',
  find: {
    en: ['glowing acid eating away rock', 'acid dissolving stone', 'corrosive slime', 'bubbling acid on a boulder', 'chemical erosion'],
    zh: ['发光酸液侵蚀岩石', '强酸溶解石头', '腐蚀性黏液', '酸液冒泡', '化学侵蚀'],
  },
  events: ['break.stone'],
  timing: 'once', duration: 2.5, extent: 1.95, extentMax: 2.55, center: [0, 0.28], elemental: true,
  params: {
    radius: { default: 1.72, min: 1.16, max: 2.2, about: 'Size of the boulder and the trail of acid in units.' },
    spread: { default: 1.04, min: 0.78, max: 1.48, about: 'Width of the bite relative to its depth.' },
    film: { default: 0.17, min: 0.09, max: 0.28, about: 'Thickness of the liquid coating the cut.' },
    pitting: { default: 0.14, min: 0.045, max: 0.24, about: 'How far the acid tunnels ahead through soft spots.' },
    burnTime: { default: 1.84, min: 1.44, max: 2.05, about: 'Seconds for the acid to reach the foot of the stone.' },
    bubbles: { default: 32, min: 12, max: 62, about: 'Number of gas bubbles released along the cut.' },
    fizz: { default: 0.124, min: 0.075, max: 0.17, about: 'Typical radius of a bubble in units.' },
    grit: { default: 20, min: 8, max: 42, about: 'Amount of loose stone spat out as the rock dissolves.' },
    bloom: { default: 1, min: 0.45, max: 1.4, about: 'Reach of the reflected light around the wet edge.' },
  },
  variants: {
    caustic: { about: 'Lime acid boils across the whole crown in a fast, frothy wash.',
      colors: ['#99ff21', '#395955', '#eaff48', '#ffffda'], params: { spread: 1.44, fizz: 0.12, bubbles: 54, burnTime: 1.48 } },
    bore: { about: 'A narrow violet solvent cuts slowly through a large rock.',
      colors: ['#cb59ff', '#423357', '#fe96cb', '#ffeaff'], params: { spread: 0.78, film: 0.1, radius: 2.1, burnTime: 2.05, bubbles: 14 } },
    seaFoam: { about: 'Turquoise foam strips a small stone with very little flying grit.',
      colors: ['#1edbc6', '#195375', '#7afaff', '#eeffff'], params: { radius: 1.19, pitting: 0.21, film: 0.26, bubbles: 46 }, parts: { grit: { off: true } } },
    driedBubbles: { about: 'Chalky pale rings of dried bubbles crust a dusty stone with almost no wet sheen.',
      colors: ['#e9e0cb', '#8a7f6a', '#fbf6e8', '#fffdf6'], glow: 0.35, gravity: 0.1,
      params: { film: 0.09, bloom: 0.45, bubbles: 62, fizz: 0.17, burnTime: 2.05, pitting: 0.24, grit: 8, spread: 1.18 },
      parts: { bubbles: { sprite: 'ring', size: 1.35 } } },
  },
  build(fx) {
    const { radius, spread, film, pitting, burnTime, bubbles, fizz, bloom } = fx.p;
    const r = radius * Math.sqrt(fx.intensity);
    const duration = burnTime + 0.34;
    const advance = (t: number) => 0.075 + 1.04 * t / burnTime + 0.52 * ease.in(Math.max(0, (t - burnTime * 0.78) / (duration - burnTime * 0.78)));
    const surface = {
      dur: duration, size: keys([0, 1.16 * r], [0.83, 1.16 * r], [0.92, 0.95 * r], [1, 0]),
      p: { bite: (u: number) => advance(u * duration), widthRatio: spread, grain: pitting, film, bloom },
    };
    fx.shape(acidRock, {
      ...surface, name: 'rock', color: 'secondary', color2: 'accent', color3: 'primary',
      p: { ...surface.p, tint: fx.recoloured('rock') ? 0.92 : 0.24 },
    });
    fx.shape(acidRock, {
      ...surface, name: 'acid', color: 'primary', color2: 'secondary', color3: 'accent', glow: 0.65,
      p: { ...surface.p, wet: 1 },
    });
    // Emit in short batches along the advancing meniscus, not from a fixed point in empty space.
    for (let i = 0; i < 8; i++) {
      const at = burnTime * (0.055 + i * 0.113);
      const depth = advance(at);
      const x = fx.rand.range(-0.57, 0.57) * Math.min(1, depth * spread * 1.25);
      const y = 0.59 - Math.sqrt(Math.max(0, depth * depth - (x / spread) ** 2)) / 0.83;
      const origin: [number, number] = [r * (x - 0.105), r * y];
      const bead = i % 2 === 0;
      const size = fizz * (bead ? 0.67 : 1) / Math.sqrt(fx.look.chunk);
      fx.sprites({
        name: 'bubbles', sprite: bead ? 'disc' : 'ring', at, emit: 0.15, count: bubbles * fx.intensity / 8,
        from: { shape: 'line', from: [origin[0] - r * 0.14, origin[1]], to: [origin[0] + r * 0.14, origin[1]] }, life: [0.34, 0.59],
        dir: Math.PI / 2, spread: 1.85, speed: [0.42, 1.02], gravity: -3.4, drag: 1.1,
        size: [0.52 * size, 1.45 * size], sizeOver: keys([0, 0.24], [0.52, 1], [0.84, 1.14], [1, 0]),
        color: bead ? ['primary', 'secondary', 'accent'] : ['accent', 'primary', 'core'], glow: 0.54,
      });
      fx.sprites({
        name: 'grit', sprite: 'shard', at: at + 0.025, emit: 0.095, count: fx.p.grit * fx.intensity / 8,
        from: { shape: 'disc', at: origin, r: r * 0.06 }, life: [0.25, 0.49],
        dir: Math.PI / 2, spread: 2.75, speed: [0.65, 1.65], gravity: 6.4, drag: 1.35,
        size: [0.027 * r, 0.061 * r], sizeOver: keys([0, 0.5], [0.22, 1], [1, 0]),
        color: ['core', 'secondary', 'accent'],
      });
    }
    fx.sound('pop', { volume: 0.48, pitch: 1.28 });
    fx.sound('rain', { at: 0.09, volume: 0.38, pitch: 1.48 });
    fx.sound('pop', { at: burnTime * 0.53, volume: 0.35, pitch: 1.7 });
    fx.sound('hit', { at: burnTime * 0.82, volume: 0.28, pitch: 0.76 });
    fx.feel({ at: burnTime * 0.82, shake: 0.055 });
  },
});
