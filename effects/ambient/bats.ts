import { defineEffect, ease, keys } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { glow } from '../../shapes/basic.ts';
import { bat, fig } from '../../shapes/ambient-fig.ts';

type Param = 'juice' | 'jet' | 'fan' | 'tearTime' | 'give' | 'seeds' | 'figSize' | 'batSize' | 'swing';

// The bat has clamped the fruit by this second; the skin starts to tear then.
const TEAR_AT = 0.25;
const DURATION = 1.7;

/**
 * One play: a bat swoops onto a ripe fig, clamps it and tears it open along one seam. Juice jets out of the tear in a
 * fan while the fruit swings on its stalk and sheds seeds in a short arc; the bat lets go and flies off and the torn
 * fig goes. The reduced-motion version keeps the tear and the juice but not the swing, the beating wings or the jets.
 */
function feast(fx: Fx<Param>, calm: boolean): void {
  const n = fx.intensity;
  const F = fx.p.figSize;
  // Half-size of the fig's quad, in units. The fig hangs from the top of it.
  const Q = 1.5 * F;
  const B = 1.0 * fx.p.batSize * F;
  const tearTime = fx.p.tearTime;
  const done = TEAR_AT + tearTime;
  const give = fx.p.give;
  const pix = fx.look.theme.pixel > 0;
  const soft = fx.look.edge > 0.2;

  // The fruit's swing about its stalk: a kick as the skin gives way that rings down.
  const swing = (t: number): number => {
    const s = t - TEAR_AT;
    if (s <= 0) return 0;
    return (calm ? 0 : 0.34) * fx.p.swing * give * Math.exp(-3.2 * s) * Math.sin(13 * s);
  };
  const fall = (u: number): number => (u > 0.88 ? Math.max(0, 1 - (u - 0.88) / 0.12) : 1);
  const fruitAt = (u: number): readonly [number, number] => {
    const th = swing(u * DURATION);
    return [Q * Math.sin(th), Q - Q * Math.cos(th)];
  };

  // ---- the fig, whole, then torn open along its seam: three stacked upright slices give the fruit its body.
  // The back slices only show while the front one is opaque, so a fade never doubles up.
  for (const dz of [-0.09, -0.045, 0]) {
    const front = dz === 0;
    fx.shape(fig, {
      name: 'fig', dur: DURATION, size: (u) => Q * fall(u), rot: (u) => swing(u * DURATION), facing: 'upright',
      pos: (u) => { const [x, y] = fruitAt(u); return [x, y, dz * Q * fall(u)]; },
      color: 'primary', color2: 'secondary', color3: 'core',
      alpha: front ? keys([0, 0], [0.05, 1], [0.82, 1], [1, 0]) : (u: number) => (u >= 0.05 && u <= 0.82 ? 1 : 0),
      glow: front ? 0.15 : 0,
      p: {
        tear: (u) => ease.outCubic(Math.min(1, Math.max(0, (u * DURATION - TEAR_AT) / tearTime))),
        gap: 0.1 + 0.15 * give,
      },
    });
  }

  // ---- the bat: drops in from above, clamps the fruit, tears, lets go and flies off
  const leaveAt = done + 0.05;
  const batDur = 1.15;
  fx.shape(bat, {
    name: 'bat', dur: batDur, facing: 'upright',
    pos: (u) => {
      const t = u * batDur;
      const th = swing(t);
      // Where it holds the fruit: the top left of the fig, tilted with it.
      const hx = Q * Math.sin(th) - 0.12 * Q * Math.cos(th);
      const hy = Q - Q * Math.cos(th) + 0.5 * Q * Math.cos(th);
      const come = 1 - ease.outCubic(Math.min(1, t / (TEAR_AT - 0.02)));
      const go = ease.in(Math.min(1, Math.max(0, (t - leaveAt) / (batDur - leaveAt))));
      const tug = t > TEAR_AT && t < done ? 0.1 * Q * ease.out((t - TEAR_AT) / tearTime) : 0;
      return [hx - 0.45 * B - tug + (-1.6 * B) * come - 1.4 * B * go, hy - 0.05 * B + 2.2 * B * come + 1.4 * B * go,
        0.14 * Q - 1.5 * B * come + 1.3 * B * go];
    },
    size: (u) => B * (u * batDur > leaveAt ? Math.max(0, 1 - (u * batDur - leaveAt) / (batDur - leaveAt) * 0.9) * (u > 0.97 ? 0 : 1) : 1),
    rot: (u) => {
      const t = u * batDur;
      return -0.35 * (1 - ease.outCubic(Math.min(1, t / TEAR_AT))) + (t > TEAR_AT && t < done ? 0.12 : 0);
    },
    color: 'accent', color2: 'secondary', color3: 'core', alpha: keys([0, 0], [0.06, 1], [0.9, 1], [1, 0]), glow: 0.1,
    p: {
      flap: (u) => {
        const t = u * batDur;
        const holding = t > TEAR_AT - 0.02 && t < leaveAt ? 0.45 : 1;
        return calm ? 0.2 : holding * Math.sin(t * 26);
      },
    },
  });

  // ---- the juice: a fan of jets out of the tear, and droplets that fall back
  const jet = fx.p.jet * F;
  const seam: { shape: 'line'; from: readonly [number, number]; to: readonly [number, number] } = {
    shape: 'line', from: [0.02 * Q, 0.1 * Q], to: [0.05 * Q, 0.62 * Q],
  };
  if (!calm) {
    fx.sprites({
      name: 'juice', sprite: 'spark', at: TEAR_AT, count: fx.p.juice * n, emit: tearTime * 0.9, life: [0.35, 0.7], from: seam,
      dir: Math.PI / 2, spread: fx.p.fan, speed: [0.55 * jet, jet], drag: 1.2, gravity: 6.5 * F,
      depthOffset: p => (p.r[3] - 0.5) * fx.p.fan * 0.9 * F * (0.25 + 0.75 * p.u),
      size: [0.09, 0.15], aspect: [2, 3.5], sizeOver: keys([0, 1], [0.7, 0.8], [1, 0.1]),
      alphaOver: pix ? undefined : keys([0, 1], [0.7, 0.8], [1, 0]), color: ['accent', 'accent', 'secondary', 'core'], glow: 0.8,
    });
  }
  fx.sprites({
    name: 'juice', sprite: 'mote', at: TEAR_AT + 0.03, count: fx.p.juice * 0.7 * n, emit: tearTime, life: [0.45, 0.95], from: seam,
    dir: Math.PI / 2, spread: fx.p.fan * 1.3, speed: [0.25 * jet, 0.7 * jet], drag: 0.8, gravity: 8 * F,
    depthOffset: p => (p.r[3] - 0.45) * fx.p.fan * 1.1 * F * (0.3 + 0.7 * p.u),
    size: [0.08, 0.15], sizeOver: keys([0, 0.6], [0.2, 1], [0.8, 0.85], [1, 0.1]),
    alphaOver: pix ? undefined : keys([0, 1], [0.75, 0.9], [1, 0]), color: ['secondary', 'accent'], glow: 0.5,
  });

  // ---- the seeds: a short arc out of the open fruit
  if (fx.p.seeds >= 1) {
    fx.sprites({
      name: 'seeds', sprite: 'mote', at: TEAR_AT + 0.08, count: fx.p.seeds * n, emit: tearTime, life: [0.6, 1.0], from: seam,
      dir: 0.75, spread: 1.3, speed: [1.2 * F, 2.8 * F], drag: 0.5, gravity: 7 * F,
      depthOffset: p => (p.r[3] - 0.3) * 1.2 * F * p.u,
      size: [0.07, 0.1], sizeOver: keys([0, 1], [0.8, 0.9], [1, 0.1]), alphaOver: pix ? undefined : keys([0, 1], [0.8, 0.9], [1, 0]),
      color: ['core', 'core', 'accent'], glow: 0.3,
    });
  }

  // ---- the glint on the wet flesh as the seam gives
  if (soft && !calm) {
    fx.shape(glow, {
      name: 'wet', at: TEAR_AT, dur: tearTime + 0.3, pos: [0.04 * Q, 0.35 * Q, 0.03 * Q], facing: 'upright', size: [0.3 * Q, 0.55 * Q], color: 'accent', color2: 'core', glow: 1,
      alpha: keys([0, 0], [0.3, 0.45], [1, 0]), p: { power: 1.8 },
    });
  }

  fx.light({ name: 'light', at: TEAR_AT, dur: 0.6, pos: [0, 0.3 * Q], color: 'accent', intensity: keys([0, 0], [0.25, 0.8], [1, 0]), radius: 3.5 * F });
  fx.sound('whoosh', { volume: 0.6 });
  fx.sound('slash', { at: TEAR_AT, volume: 0.6 });
  fx.sound('pop', { at: TEAR_AT + tearTime * 0.5, volume: 0.7, pitch: 0.9 });
}

export default defineEffect({
  id: 'ambient.bats',
  title: 'Bats',
  category: 'ambient',
  kind: 'spray',
  objects: ['fig', 'bat'],
  use: 'A fruit bat tears into a ripe fig and juice sprays out. Play it on a fruit tree, a night orchard or a jungle snack.',
  find: {
    en: ['bat', 'fruit bat', 'fig', 'ripe fruit', 'juice spray', 'fruit tear', 'orchard night', 'feeding bat'],
    zh: ['蝙蝠', '无花果', '果汁', '撕开', '夜晚果园'],
  },
  source: 'bats/fig-tear-burst',
  events: ['pickup.item', 'spawn'],
  timing: 'once',
  duration: DURATION,
  // The fig hangs about two units tall; the bat drops in from the upper left and the juice rises and falls to the sides.
  extent: 3.2,
  extentMax: 8,
  params: {
    juice: { default: 28, min: 8, max: 60, about: 'How much juice jets out of the tear: streaks and droplets.' },
    jet: { default: 4.5, min: 2, max: 8, about: 'How fast the juice leaves the tear, in units per second at fig size 1: how high it flies.' },
    fan: { default: 1.3, min: 0.5, max: 2.4, about: 'How wide the juice fans out, in radians: narrow is a squirt, wide a burst.' },
    tearTime: { default: 0.35, min: 0.18, max: 0.8, about: 'Seconds the skin takes to tear open: quick is a rip, slow a reluctant split.' },
    give: { default: 1, min: 0.4, max: 1.5, about: 'How much the skin gives: how wide the tear gapes and how hard the fruit swings.' },
    seeds: { default: 10, min: 0, max: 24, about: 'How many seeds the open fruit sheds; 0 for none.' },
    figSize: { default: 1, min: 0.7, max: 1.5, about: 'Size of the whole scene, fig and bat, as a share of the usual size.' },
    batSize: { default: 1, min: 0.6, max: 1.5, about: 'Size of the bat against the fig.' },
    swing: { default: 1, min: 0, max: 2, about: 'How far the fruit swings on its stalk after the tear; 0 for none.' },
  },
  variants: {
    silverDew: {
      about: 'A silver glint catches the wet seam of a purple fig as it opens and sheds bright droplets.',
      colors: { primary: '#59275a', secondary: '#a88c9c', accent: '#b4cee6', core: '#f8fcff' },
      scale: 1.35,
      params: { juice: 16, jet: 2, fan: 2.1, tearTime: 0.75, give: 0.4, seeds: 0, swing: 0, figSize: 1.3 },
      parts: { bat: { off: true }, seeds: { off: true }, wet: { size: 1.35 }, juice: { size: 0.48 } },
    },
    pomegranate: {
      about: 'A ruby fruit: deep red skin and flesh, a tall narrow spray and plenty of seeds.',
      colors: { primary: '#b3202f', secondary: '#e03a4d', accent: '#ff6b7a', core: '#ffe6d0' },
      params: { juice: 44, fan: 0.8, seeds: 22, jet: 6 },
    },
    rotten: {
      about: 'A rotten, slow fruit: sickly green juice that oozes rather than sprays, with a slow tear.',
      colors: { primary: '#6b7a2a', secondary: '#9bb23a', accent: '#d4e86a', core: '#f6ffd0' },
      params: { juice: 14, jet: 2.5, fan: 1.8, tearTime: 0.7, swing: 0.4, seeds: 4 },
    },
    colossus: {
      about: 'A giant bat and a giant fruit, a wide burst of juice and a heavy swing.',
      params: { figSize: 1.5, batSize: 1.4, juice: 56, fan: 2, give: 1.5, swing: 1.6 },
    },
    quick: {
      about: 'A quick snatch: a fast rip, a small spray and no seeds.',
      params: { tearTime: 0.2, juice: 12, seeds: 0, swing: 0.3 }, speed: 1.3, parts: { seeds: { off: true } },
    },
  },
  build(fx) {
    feast(fx, false);
  },
  reduced(fx) {
    feast(fx, true);
  },
});
