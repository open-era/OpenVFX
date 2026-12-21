import { defineEffect, keys, type Fx } from '../../core/index.ts';
import { woodPolish } from '../../shapes/wood-polish-wipe.ts';

type Control = 'length' | 'height' | 'grain' | 'knot' | 'band' | 'gloss' | 'travel';

function stroke(quiet: boolean) {
  return function build(fx: Fx<Control>) {
    const { length, height, grain, knot, band, gloss, travel } = fx.p as Record<Control, number>;
    const k = Math.sqrt(fx.intensity);
    const phase = fx.rand.range(0, 6.28);
    const eye = fx.rand.range(-0.44, 0.22);
    const open = keys([0, 0], [0.055, 0.86], [0.11, 1], [0.77, 1], [0.86, 0.72], [0.95, 0]);
    const front = (u: number) => {
      const t = Math.min(1, Math.max(0, (u - 0.085) / travel));
      return quiet ? 0.32 + 0.38 * t : -1.21 + 2.94 * t * t * (2.8 - 1.8 * t);
    };
    const thickness = height * 0.13;
    const scale = (u: number) => k * open(u);
    // A low plank with a chamfer following the rounded grain artwork.
    const outline = [[-0.89, -0.866], [0.89, -0.866], [0.947, -0.81], [0.947, 0.81],
      [0.89, 0.866], [-0.89, 0.866], [-0.947, 0.81], [-0.947, -0.81]] as const;
    const positions: number[] = [], indices: number[] = [];
    for (const [inset, rise] of [[0.98, 0], [1, 0.17], [1, 0.83], [0.98, 1]] as const) {
      const base = positions.length / 3;
      for (const [x, y] of outline) positions.push(x * length * inset, y * height * inset, thickness * rise);
      if (base > 0) for (let i = 0; i < 8; i++) {
        const a = base + i, b = base + (i + 1) % 8;
        indices.push(a - 8, b - 8, b, a - 8, b, a);
      }
    }
    for (let i = 1; i < 7; i++) indices.push(0, i + 1, i, 24, 24 + i, 25 + i);
    fx.mesh({ name: 'timber', geometry: { kind: 'custom', positions, indices }, size: scale,
      color: 'secondary', color2: 'secondary', color3: 'accent', rim: 0.08, fallback: 'none' });
    for (const [pass, name] of ['timber', 'polish', 'sheen', 'cloth'].entries()) {
      const highlight = fx.recoloured(name, true) ? 'primary' : 'core';
      fx.shape(woodPolish, {
        name, dur: fx.duration, space: 'ground',
        pos: u => [0, 0, thickness * scale(u) * (pass === 3 ? 1.14 : 1.01 + pass * 0.015)],
        size: [u => length * scale(u), u => height * scale(u)],
        color: pass < 2 ? 'secondary' : pass === 2 ? 'accent' : highlight,
        color2: pass < 2 ? 'primary' : pass === 2 ? highlight : 'secondary', color3: 'accent',
        glow: pass === 2 ? 0.24 : 0,
        p: { pass, front, grain, knot, band, phase, eye, gloss, quiet: quiet ? 1 : 0 },
      });
    }
    fx.sound('sparkle', { at: fx.duration * (0.085 + travel * 0.76), volume: 0.11, pitch: 0.83 });
  };
}

export default defineEffect({
  id: 'ambient.wood-polish-wipe',
  title: 'Wood grain brightens under a cloth',
  category: 'ambient',
  use: 'Centre on a wooden surface as a cloth wipes along the grain and leaves a glossy streak.',
  find: {
    en: ['wood grain brightening when wiped', 'polishing a wooden table', 'cloth wiping timber', 'buffed wood sheen', 'furniture polish'],
    zh: ['擦拭后木纹变亮', '抹布擦木桌', '木材抛光', '家具打蜡', '木纹光泽'],
  },
  events: ['ui.confirm'],
  timing: 'once', duration: 2.4,
  extent: 2.35, extentMax: 2.9,
  kind: 'sweep', objects: ['timber', 'cloth'],
  params: {
    length: { default: 2.28, min: 1.65, max: 2.85, about: 'Half the length of the wooden surface along its grain.' },
    height: { default: 1.39, min: 1, max: 1.78, about: 'Half the height of the panel across its grain.' },
    grain: { default: 5.5, min: 3, max: 9, about: 'Growth lines per half height of the wood.' },
    knot: { default: 0.26, min: 0.14, max: 0.39, about: 'Radius of the knot that bends the nearby fibres.' },
    band: { default: 0.59, min: 0.32, max: 0.77, about: 'Half the width of the cloth and its polished track relative to the panel.' },
    gloss: { default: 0.8, min: 0.4, max: 1, about: 'Strength and spread of the reflection on the fresh finish.' },
    travel: { default: 0.56, min: 0.33, max: 0.68, about: 'Fraction of the play taken by the wiping stroke.' },
  },
  variants: {
    walnut: {
      about: 'A slow broad buff brings out the dark rings of walnut furniture.',
      colors: ['#c57a46', '#512720', '#ffce87', '#fff1c8'],
      params: { grain: 4, knot: 0.37, travel: 0.68, band: 0.75 },
    },
    maple: {
      about: 'A quick narrow pass leaves a bright stripe across fine maple grain.',
      colors: ['#e9ad60', '#9d542c', '#ffdb8e', '#fffae3'],
      params: { grain: 8, knot: 0.16, band: 0.36, travel: 0.37, gloss: 1 },
    },
    whitewash: {
      about: 'A pale satin finish spreads over weathered driftwood without a visible cloth.',
      colors: ['#a6b8b5', '#4f6472', '#f5ebd8', '#ffffff'],
      params: { height: 1.72, grain: 3.5, gloss: 0.52, band: 0.7 },
      parts: { cloth: { off: true } },
    },
    woodenBlade: {
      about: 'A narrow pale wooden blade is rubbed along its length by a small linen rag.',
      colors: ['#d6b883', '#8a6337', '#ffeab3', '#f1ead8'],
      params: { length: 2.85, height: 1, grain: 6.5, knot: 0.14, band: 0.32, gloss: 0.95, travel: 0.62 },
      parts: { cloth: { colors: ['#8fa8b8', '#465c6d', '#e6d3ac', '#f2f4f1'], size: 1.12 } },
    },
  },
  build: stroke(false), reduced: stroke(true),
});
