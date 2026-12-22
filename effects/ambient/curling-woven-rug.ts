import { defineEffect, keys } from '../../core/index.ts';
import type { Fx, Vec3 } from '../../core/index.ts';
import { wovenRug } from '../../shapes/woven-rug.ts';

type P = 'length' | 'width' | 'radius' | 'wraps' | 'weave' | 'fringe' | 'dust' | 'pace';

const START = 0.05;
const OPEN_AT = 0.88;
const OPEN_FOR = 0.1;
const EDGE_PAD = 0.07;
const BAND_PAD = 1.07;

const smooth = (x: number): number => {
  const t = Math.max(0, Math.min(1, x));
  return t * t * (3 - 2 * t);
};

/**
 * A tightly wound spiral solid: a simple outline of `wraps` turns whose outer end sits at the bottom
 * (touching the floor at the contact line), extruded along the depth to the rug's full width.
 */
function spiralSolid(wraps: number, ratio: number, core: number, depth: number): { kind: 'extrude'; outline: [number, number][]; depth: number } {
  const sweep = Math.PI * 2 * wraps;
  const spacing = (1 - core) / (wraps + ratio);
  const thick = ratio * spacing;
  const a = (1 - core - thick) / sweep;
  const n = Math.max(16, Math.round(20 * wraps));
  const outline: [number, number][] = [];
  for (let i = 0; i <= n; i += 1) {
    const phi = (i / n) * sweep;
    const r = 1 - a * phi;
    const th = -Math.PI / 2 + phi;
    outline.push([Math.cos(th) * r, Math.sin(th) * r]);
  }
  for (let i = n; i >= 0; i -= 1) {
    const phi = (i / n) * sweep;
    const r = 1 - a * phi - thick;
    const th = -Math.PI / 2 + phi;
    outline.push([Math.cos(th) * r, Math.sin(th) * r]);
  }
  return { kind: 'extrude', outline, depth };
}

function build(fx: Fx<P>): void {
  const { length, width, radius, wraps, weave, fringe, dust, pace } = fx.p as Record<P, number>;
  const k = Math.sqrt(fx.intensity);
  const calm = fx.reduced;
  const flat = fx.look.solid > 0;
  const dur = fx.duration;
  const L = length * 0.5 * k;
  const W = width * 0.5 * k;
  const R0 = radius * k;
  const cell = weave * k;
  const finish = Math.max(START + 0.4, Math.min(0.93, pace));

  // Rolling progress along the rug: the roll starts at the right end and rolls left over the rug.
  const prog = (u: number): number => smooth((u - START) / (finish - START));
  const open = (u: number): number => 1 - smooth((u - OPEN_AT) / OPEN_FOR);
  const grow = (u: number): number => 0.82 + 0.24 * prog(u);
  const settle = (u: number): number => (u > finish ? 1 + 0.03 * Math.sin((u - finish) * 40) * Math.exp(-(u - finish) * 14) : 1);
  const rBase = (u: number): number => R0 * grow(u) * settle(u);
  const rVis = (u: number): number => rBase(u) * open(u);
  const rollX = (u: number): number => {
    const t = prog(u);
    return (L - 0.82 * R0) + (-L + 1.06 * R0 - (L - 0.82 * R0)) * t;
  };
  const x0 = -L;
  const rugRight = (u: number): number => Math.min(L, rollX(u) + 0.62 * rBase(u));
  // The flat rug's visible rectangle, shrunk toward the roll as it vanishes at the end.
  const rugRect = (u: number): { cx: number; half: number; w: number; left: number; right: number } => {
    const o = open(u);
    const rx = rollX(u);
    const left = rx + o * (x0 - rx);
    const right = rx + o * (rugRight(u) - rx);
    return { cx: (left + right) / 2, half: (right - left) / 2, w: W * o, left, right };
  };

  // ---- Contact shadow on the floor under the rug and the roll (soft in soft themes, crisp and opaque in flat ones).
  const soft = (u: number): number => 0.2 * open(u);
  const shadowRect = (u: number): { cx: number; half: number; w: number; left: number; right: number } => {
    const r = rugRect(u);
    const rx = rollX(u);
    const rv = rVis(u);
    const left = Math.min(r.left, rx - rv);
    const right = Math.max(r.right, rx + rv);
    const pad = soft(u) * 1.15;
    return { cx: (left + right) / 2, half: (right - left) / 2 + pad, w: r.w, left: r.left, right: r.right };
  };
  fx.shape(wovenRug, {
    name: 'shadow',
    space: 'ground',
    pos: (u): [number, number, number] => [shadowRect(u).cx, 0, 0.004],
    size: [(u): number => shadowRect(u).half, (u): number => shadowRect(u).w + soft(u) * 1.15],
    color: 'secondary', color2: 'secondary', color3: 'secondary', glow: 0,
    p: {
      pass: 2, cx: (u): number => shadowRect(u).cx, L: (u): number => shadowRect(u).left,
      xr: (u): number => shadowRect(u).right, W: (u): number => shadowRect(u).w,
      roll: (u): number => rollX(u), rad: (u): number => rVis(u), soft,
      sharp: flat ? 1 : 0,
    },
  });

  // ---- The flat woven rug lying on the floor, shortening as the roll consumes it from the right end.
  fx.shape(wovenRug, {
    name: 'rug',
    space: 'ground',
    pos: (u): [number, number, number] => [rugRect(u).cx, 0, 0.012],
    size: [(u): number => rugRect(u).half + EDGE_PAD, (u): number => rugRect(u).w + EDGE_PAD],
    color: 'primary', color2: 'secondary', color3: 'accent', glow: 0,
    p: {
      pass: 0, cx: (u): number => rugRect(u).cx, L: (u): number => rugRect(u).left,
      xr: (u): number => rugRect(u).right, W: (u): number => rugRect(u).w,
      cell, fringe: fringe * k, tassels: Math.round(18 + 8 * k), rad: (u): number => rVis(u),
      sharp: flat ? 1 : 0,
    },
  });

  // ---- The tightly rolled bundle: a real spiral solid extruded from the rug's width, resting on the floor.
  // In flat hosts its painted fallback draws the same woven field wrapped round the cylinder.
  const depth = (2 * W) / Math.max(0.95 * R0, 0.05);
  const solid = spiralSolid(wraps, 0.7, 0.07, depth);
  fx.mesh({
    name: 'roll',
    geometry: solid,
    size: (u: number): number => rVis(u),
    pos: (u: number): Vec3 => [rollX(u), 0, rVis(u)],
    rot: 0, tilt: 0, variation: 0,
    color: 'primary', color2: 'secondary', color3: 'core',
    rim: 0.75, emissive: 0.22,
    fallback: {
      shape: wovenRug,
      spec: {
        space: 'ground',
        pos: (u): [number, number] => [rollX(u), 0],
        size: [(u: number): number => rVis(u) * BAND_PAD, (u: number): number => W * open(u) * BAND_PAD],
        color: 'primary', color2: 'secondary', color3: 'accent', glow: 0,
        p: {
          pass: 1, roll: (u): number => rollX(u), rad: (u): number => rVis(u),
          W: (u): number => W * open(u), cell, sharp: flat ? 1 : 0,
        },
      },
    },
  });

  // ---- Dust puffs kicked up where the roll feeds the rug in, staggered along the roll's path.
  const dustK = dust * fx.intensity * (calm ? 0.5 : 1);
  const liftK = calm ? 0.55 : 1;
  const puff = (at: number, emit: number, from: { from: [number, number]; to: [number, number] }, c3: Vec3, r3: number, base: number) => {
    const y3 = r3 + 0.03;
    fx.sprites({
      name: 'dust', sprite: 'puff', count: Math.round(base * dustK), at: at * dur, emit: emit * dur,
      life: [0.26, 0.4],
      from: { shape: 'line', from: from.from, to: from.to },
      flight: { from3d: { shape: 'sphere', at: [c3[0], y3, c3[2]], r: r3 }, tilt: 0.42, dragZ: 1.8, flowZ: 0.16 },
      dir: Math.PI / 2, spread: 2.2, speed: [0.35 * L * liftK, 0.85 * L * liftK], gravity: 1.9 * L, drag: 2.2,
      size: [0.085 * k, 0.175 * k], sizeOver: keys([0, 0.45], [0.28, 1], [1, 0.2]),
      alphaOver: keys([0, 0], [0.14, 0.78], [1, 0]), color: ['accent', 'core', 'primary'], glow: 0.12,
    });
  };
  puff(0.07, 0.3, { from: [0.92 * L, 0], to: [0.3 * L, 0] }, [0.6 * L, 0, 0], 0.5 * W, 20);
  puff(0.29, 0.34, { from: [0.4 * L, 0], to: [-0.32 * L, 0] }, [0.02 * L, 0, 0], 0.5 * W, 24);
  puff(0.54, 0.22, { from: [-0.28 * L, 0], to: [-0.7 * L, 0] }, [-0.5 * L, 0, 0], 0.5 * W, 18);

  // ---- Loose woven fibres and lint shaken out along the whole roll.
  fx.sprites({
    name: 'fibres', sprite: 'mote', count: Math.round(34 * dustK), at: 0.08 * dur, emit: 0.7 * dur,
    life: [0.18, 0.3],
    from: { shape: 'box', w: 1.78 * L, h: 1.3 * W, at: [0, 0] },
    flight: { from3d: { shape: 'sphere', at: [0, 0.5, 0], r: 0.5 * L }, tilt: 0.55, dragZ: 2.4, flowZ: 0.2 },
    dir: Math.PI / 2, spread: 2.2, speed: [0.32 * L * liftK, 0.72 * L * liftK], gravity: 1.6 * L, drag: 2.6,
    size: [0.045 * k, 0.085 * k], aspect: [1.6, 3.2], rot: 'velocity', spin: [-4, 4],
    sizeOver: keys([0, 0.5], [0.2, 1], [1, 0.15]), alphaOver: keys([0, 0], [0.12, 0.85], [1, 0]),
    color: ['core', 'accent', 'primary'], glow: 0.3,
  });

  fx.sound('sweep', { at: 0.06 * dur, volume: 0.24, pitch: 0.82 });
  fx.sound('hit', { at: finish * dur, volume: 0.15, pitch: 0.68 });
}

export default defineEffect({
  id: 'ambient.curling-woven-rug',
  title: 'Woven rug curling up tightly',
  category: 'ambient',
  use: 'Place at the centre of a woven rug on the floor when its right end rolls up tightly and winds the whole rug into a bundle.',
  find: {
    en: ['woven rug curling up tightly', 'rug rolling up from one end', 'carpet curling into a tight roll', 'kilim rolling up', 'cloth rug winding itself up'],
    zh: ['编织地毯紧紧卷起', '地毯从一端卷起', '地毯卷成筒', '地毯自动收卷', '破旧地毯卷起来'],
  },
  events: ['pickup.item', 'spell.cast'],
  timing: 'once',
  duration: 2.4,
  extent: 2.3,
  extentMax: 2.9,
  kind: 'peel',
  objects: ['rug', 'roll'],
  params: {
    length: { default: 3.3, min: 2.4, max: 4.0, about: 'Full length of the rug in units before it is rolled up.' },
    width: { default: 1.44, min: 1.0, max: 1.8, about: 'Full width of the rug in units.' },
    radius: { default: 0.48, min: 0.34, max: 0.62, about: 'Radius of the tightly rolled bundle.' },
    wraps: { default: 2.6, min: 1.7, max: 3.2, about: 'Number of tight spiral layers visible on the roll.' },
    weave: { default: 0.44, min: 0.3, max: 0.62, about: 'Spacing of the woven diamond pattern along the rug in units.' },
    fringe: { default: 0.2, min: 0, max: 0.3, about: 'Length of the loose fringe tassels at the near end; 0 for none.' },
    dust: { default: 0.8, min: 0, max: 1.5, about: 'Amount of dust and loose fibres thrown up; 0 for none.' },
    pace: { default: 0.84, min: 0.62, max: 0.92, about: 'Fraction of the play the roll takes to cross the rug.' },
  },
  variants: {
    kilimRunner: {
      about: 'A long narrow blue kilim runner winds up fast into three tight spiral wraps with little dust.',
      colors: ['#2f6fb0', '#12284a', '#f2e3c0'],
      params: { length: 4.0, width: 1.0, radius: 0.34, wraps: 3.1, weave: 0.34, fringe: 0.22, dust: 0.35, pace: 0.9 },
      speed: 1.12,
    },
    plushPile: {
      about: 'A broad crimson plush rug rolls slowly into a fat loose bundle and throws plenty of dust.',
      colors: ['#a3202b', '#4a0d16', '#f4c768'],
      params: { length: 2.6, width: 1.8, radius: 0.62, wraps: 2.0, weave: 0.5, fringe: 0.26, dust: 1.4, pace: 0.72 },
      speed: 0.9,
    },
    slowMat: {
      about: 'A medium sage-green mat rolls slowly and tightly with a long fringe and a little dust.',
      colors: ['#7fae8a', '#2f4a39', '#e9e2c4'],
      params: { length: 2.8, width: 1.2, radius: 0.42, wraps: 2.9, weave: 0.5, fringe: 0.28, dust: 0.45, pace: 0.88 },
      speed: 0.72,
    },
    bareOchre: {
      about: 'An unfringed ochre mat snaps up quickly into a plain roll without any dust or fibres.',
      colors: ['#d9a35b', '#6a3a1c', '#fff1c9'],
      params: { length: 3.6, width: 1.3, radius: 0.5, wraps: 2.4, weave: 0.56, fringe: 0, dust: 0.8, pace: 0.8 },
      parts: { dust: { off: true }, fibres: { off: true } },
      speed: 1.25,
    },
  },
  build,
});
