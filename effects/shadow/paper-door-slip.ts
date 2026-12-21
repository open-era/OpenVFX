import { defineEffect, fade } from '../../core/index.ts';
import { slipLattice, slipPaper, slipShadow } from '../../shapes/paper-door-slip.ts';

export default defineEffect({
  id: 'shadow.paper-door-slip',
  title: 'Shadow slipping through a paper door',
  category: 'shadow',
  use: 'Centre on a paper doorway to hint at an unseen intruder as a shadow passes between the sliding panels.',
  find: {
    en: ['shadow slipping through paper door', 'silhouette behind shoji screen', 'intruder passing a backlit partition', 'shadow crossing sliding doors'],
    zh: ['人影穿过纸门', '障子门后的黑影', '纸屏风后的剪影', '拉门间闪过的人影'],
  },
  events: ['enemy.alert'],
  timing: 'once',
  duration: 2.4,
  extent: 2.25,
  extentMax: 2.8,
  kind: 'shadow',
  objects: ['paper', 'lattice'],
  params: {
    radius: { default: 2.2, min: 1.5, max: 2.75, about: 'Half-width of the doorway in scene units.' },
    rows: { default: 6, min: 3, max: 9, about: 'Number of paper panes up each column.' },
    rail: { default: 0.011, min: 0.006, max: 0.021, about: 'Half-thickness of the lattice strips relative to the door radius.' },
    opening: { default: 0.19, min: 0.06, max: 0.34, about: 'How far each panel slides aside for the passing figure.' },
    height: { default: 1, min: 0.74, max: 1.09, about: 'Height of the shadow measured from the sill.' },
    breadth: { default: 1, min: 0.71, max: 1.36, about: 'Width of the projected figure and the sweep of its coat.' },
    crossing: { default: 0.74, min: 0.5, max: 0.89, about: 'Fraction of the play occupied by the crossing.' },
    steps: { default: 4, min: 2, max: 7, about: 'Number of strides the figure takes across the doorway.' },
  },
  variants: {
    moonlit: { about: 'A slim figure takes a long quiet walk across a cool blue screen.',
      colors: ['#8dbde6', '#383e77', '#eafafc'], speed: 0.83, params: { crossing: 0.88, rows: 4, breadth: 0.77 } },
    lantern: { about: 'A broad visitor pushes the panels wide in the light of an amber lantern.',
      colors: ['#ffb552', '#823747', '#fff1bb'], params: { breadth: 1.32, opening: 0.33, rail: 0.017, steps: 3 } },
    sneak: { about: 'A small hunched shadow darts past a barely open door with fine latticework.',
      speed: 1.23, params: { crossing: 0.53, height: 0.77, opening: 0.07, rows: 8, steps: 6 } },
  },
  build(fx) {
    const { radius, rows, rail, opening, height, breadth, crossing, steps } = fx.p as
      Record<'radius' | 'rows' | 'rail' | 'opening' | 'height' | 'breadth' | 'crossing' | 'steps', number>;
    const calm = fx.reduced;
    const phase = fx.rand.angle();
    const lean = fx.rand.range(0.075, 0.145);
    const lamp = fx.rand.range(-0.19, 0.19);
    const envelope = fade(0.14, 0.19);
    const size = (u: number) => radius * Math.sqrt(fx.intensity) * Math.pow(envelope(u), 1.35);
    const walk = (u: number) => Math.max(-1, Math.min(1, (u - 0.49) * 2 / crossing));
    const x = (u: number) => walk(u) * (calm ? 0.31 : 1.55);
    const gap = (u: number) => opening * (calm ? 0.44 : 1) * Math.pow(Math.max(0, 1 - (walk(u) + 0.035) ** 2 * 3.6), 2);
    const gait = (u: number) => phase + walk(u) * Math.PI * (calm ? 0.36 : steps / 2);
    const layer = { dur: fx.duration, size, glow: 0 };

    fx.shape(slipPaper, {
      ...layer, name: 'paper', color: 'primary', color2: 'secondary', color3: 'accent',
      p: { gap, lamp: u => lamp - 0.18 * x(u), grain: fx.rand.range(0, 6) },
    });
    fx.shape(slipShadow, {
      ...layer, name: 'shadow', color: fx.recoloured('shadow', true) ? 'primary' : 'dark', color2: 'secondary',
      p: { x, height, breadth, tilt: lean, focus: u => 0.026 + 0.056 * Math.abs(walk(u)),
        stride: u => Math.cos(gait(u)), swing: u => Math.sin(gait(u)) },
    });
    fx.shape(slipLattice, {
      ...layer, name: 'lattice', color: 'ink', color2: 'secondary', color3: 'accent',
      p: { gap, rows: Math.round(rows), bar: rail },
    });
    fx.sound('sweep', { at: fx.duration * (0.49 - 0.18 * crossing), volume: 0.24, pitch: 0.72 });
    fx.sound('hit', { at: fx.duration * (0.49 + 0.23 * crossing), volume: 0.09, pitch: 0.63 });
  },
});
