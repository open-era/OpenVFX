import { clamp01, defineEffect, ease, keys, lerp } from '../../core/index.ts';
import type { Fx, Vec2 } from '../../core/index.ts';
import { heatFront, heatPool, heatWisp, metalBar } from '../../shapes/metal-heat-front.ts';

type Params = 'length' | 'thickness' | 'sweep' | 'heat' | 'tremor' | 'glow' | 'embers' | 'sparks' | 'vapour';

const DURATION = 1.8;
const UP = Math.PI / 2;

/** Shared by the full and reduced-motion builds so parts, parameters and sounds stay aligned. */
function make(fx: Fx<Params>, calm: boolean): void {
  const { length: L, thickness: T, sweep, heat, tremor, glow, embers, sparks, vapour } = fx.p as Record<Params, number>;
  const k = fx.intensity;
  const soft = fx.look.edge > 0.2;
  const onLight = fx.look.backdrop === 'light';
  const halfL = L * 0.5;
  const phase0 = fx.rand.angle();
  const trem = tremor * (calm ? 0.18 : 1);

  // The heat front sweeps the bar from its left end to its right end; the hot metal shivers around it.
  const baseFront = (t: number): number => lerp(-halfL - 0.06, halfL + 0.06, ease.smooth(clamp01(t / sweep)));
  const frontAt = (t: number): number => {
    const inSweep = clamp01(t / sweep);
    const shake = calm ? 0 : 0.028 * tremor * Math.sin(t * 62) * Math.sin(Math.PI * inSweep);
    return baseFront(t) + shake;
  };
  const coolEnv = keys([0, 0], [0.72, 0], [0.86, 0.55], [0.975, 1]);

  // ---- 1. floorGlow: heat spilling onto the floor beneath the bar, reaching only as far as the front has passed.
  const poolEw = halfL + 0.2 + 0.3 * glow;
  const poolEh = 0.16 + 0.12 * glow;
  const poolW = poolEw / 0.68;
  const poolH = poolEh / 0.56;
  fx.shape(heatPool, {
    name: 'floorGlow', space: 'ground', dur: DURATION,
    pos: [0, 0],
    size: [poolW, poolH],
    color: 'primary', color2: 'secondary',
    glow: soft ? (onLight ? 0.15 : 0.45) : 0,
    alpha: keys([0, 1], [0.07, 1], [0.68, 0.95], [0.86, 0.36], [0.965, 0], [1, 0]),
    p: {
      front: (u) => frontAt(u * DURATION),
      half: poolW,
      w: 0.68,
      h: 0.56,
      heat,
      bloom: 0.28,
    },
  });

  // ---- 2. bar: brushed steel ahead of the front, glowing and trembling orange behind it.
  const pad = 0.26 + 0.34 * glow;
  const Hq = T * 0.5 + pad;
  const Wq = halfL + pad;
  const trailLen = Math.max(0.25, L * 0.55);
  fx.shape(metalBar, {
    name: 'bar', dur: DURATION,
    pos: [0, T * 0.5],
    size: [Wq, Hq],
    color: 'primary', color2: 'secondary', color3: 'accent',
    glow: soft ? (onLight ? 0.25 : 0.55) : 0,
    alpha: keys([0, 1], [0.86, 1], [0.975, 0], [1, 0]),
    p: {
      hlen: halfL / Hq,
      hh: (T * 0.5) / Hq,
      front: (u) => frontAt(u * DURATION) / Hq,
      heat,
      cool: (u) => coolEnv(u),
      trail: trailLen / Hq,
      shiver: trem,
      phase: (u) => phase0 + u * DURATION * 12,
      glowR: (pad - 0.05) / Hq,
    },
  });

  // ---- 3. heatEdge: the white-hot head riding the leading edge of the front.
  const edgeDur = Math.min(DURATION, sweep + 0.24);
  const H2 = T * 0.5 + 0.26 + 0.3 * glow;
  const W2 = 0.36 + 0.34 * glow;
  fx.shape(heatFront, {
    name: 'heatEdge', dur: edgeDur,
    pos: (u): Vec2 => [frontAt(u * edgeDur), T * 0.5],
    size: [W2, H2],
    color: 'core', color2: 'primary', color3: 'secondary',
    glow: soft ? (onLight ? 0.42 : 0.98) : 0,
    alpha: keys([0, 1], [0.84, 1], [0.97, 0], [1, 0]),
    p: {
      rx: (0.07 + 0.035 * glow) / H2,
      ry: (T * 0.5 + 0.05 + 0.03 * glow) / H2,
      bloom: 0.62,
      phase: (u) => phase0 + u * edgeDur * 11,
      jitter: calm ? 0.15 : tremor,
    },
  });

  // ---- 4. vapour: heat vapour rising off the hot metal, a ray-marched plume plus 3D puffs sharing the part.
  const vapW = 0.34 + 0.2 * vapour;
  const vapH = 0.66 + 0.28 * vapour;
  const vapAt = 0.16;
  const vapDur = Math.min(DURATION - vapAt - 0.12, 1.4);
  const vapX = (u: number): number => (frontAt(u * vapDur - 0.1) - halfL) * 0.5;
  const vapSizeX = (u: number): number => vapW * (0.45 + 0.55 * ease.out(u));
  const vapSizeY = (u: number): number => vapH * 0.5 * (0.5 + 0.5 * ease.out(u));
  fx.volume({
    name: 'vapour', material: 'fire', fallback: heatWisp,
    at: vapAt, dur: vapDur,
    pos: (u): Vec2 => [vapX(u), T + 0.12 + 0.32 * u],
    size: [vapSizeX, vapSizeY],
    thickness: 0.8,
    density: (u) => Math.max(0, vapour) * 0.85 * keys([0, 0.45], [0.16, 1], [0.58, 0.8], [0.84, 0], [1, 0])(u),
    turbulence: 0.9 * (calm ? 0.45 : 1),
    flow: 0.55,
    color: 'core', color2: 'primary', color3: 'secondary',
    glow: soft ? (onLight ? 0.25 : 0.75) : 0,
    alpha: keys([0, 0.55], [0.14, 0.9], [0.55, 0.82], [0.82, 0.3], [0.96, 0], [1, 0]),
    p: {
      width: 0.36 + 0.1 * vapour,
      phase: (u) => phase0 + u * 9,
      bloom: 0.7,
      curl: calm ? 0.55 : 1,
    },
  });

  const puffRate = 7 * vapour * k * (calm ? 0.55 : 1);
  if (puffRate > 0) {
    fx.field({
      name: 'vapour', sprite: 'puff',
      rate: puffRate, at: 0.1, dur: 0.82,
      life: [0.55, 0.85],
      from3d: { shape: 'box', w: L * 0.8, h: T * 0.5, d: T * 0.8, at: [0, T * 0.85, 0] },
      dir: UP, spread: 0.42,
      speed: [0.45, 0.95], gravity: -0.55, drag: 1.1, gravityZ: -0.15, dragZ: 1.1,
      size: [0.09, 0.16],
      sizeOver: keys([0, 0.3], [0.35, 1], [0.72, 1.05], [1, 0]),
      alpha: soft ? 0.36 : 1,
      alphaOver: keys([0, 0], [0.15, 1], [0.72, 0.8], [1, 0]),
      flow: { strength: 0.22 * (calm ? 0.4 : 1), scale: 0.6, scroll: 0.8, z: 0.12 },
      color: ['core', 'primary', 'secondary'],
      glow: soft ? (onLight ? 0.15 : 0.4) : 0,
    });
  }

  // ---- 5. embers: glowing motes lifting off the hot metal in 3D under buoyant gravity.
  const emberRate = Math.max(0, embers) * k * (calm ? 0.55 : 1);
  if (emberRate > 0) {
    fx.field({
      name: 'embers', sprite: 'mote',
      rate: emberRate, at: 0.02, dur: 0.86,
      life: [0.55, 0.86],
      from3d: { shape: 'box', w: L * 0.86, h: T * 0.55, d: T * 0.9, at: [0, T * 0.7, 0] },
      dir: UP, spread: 0.6,
      speed: [0.22, 0.75],
      gravity: -0.8, drag: 0.95, gravityZ: -0.2, dragZ: 0.95,
      size: [0.038, 0.072],
      sizeOver: keys([0, 0.18], [0.2, 1], [0.72, 0.8], [1, 0]),
      alpha: soft ? 0.95 : 1,
      alphaOver: keys([0, 0.08], [0.1, 1], [0.7, 0.85], [1, 0]),
      flow: { strength: 0.26 * (calm ? 0.35 : 1), scale: 0.5, scroll: 0.9, z: 0.14 },
      color: ['core', 'primary', 'secondary'],
      glow: soft ? (onLight ? 0.45 : 0.95) : 0,
    });
  }

  // ---- 6. sparks: bright streaks snapping off the leading edge as it passes, launched in 3D.
  const sparkCount = Math.round(Math.max(0, sparks) * k);
  if (sparkCount > 0 && !calm) {
    const batches = 3;
    for (let b = 0; b < batches; b++) {
      const t0 = 0.06 + sweep * 0.8 * (b / (batches - 1));
      const x0 = frontAt(t0);
      const cnt = Math.max(1, Math.round(sparkCount / batches));
      fx.sprites({
        name: 'sparks', sprite: 'spark',
        at: t0, count: cnt, emit: 0.24,
        life: [0.2, 0.42],
        from: { shape: 'point', at: [x0, T * 0.7] },
        flight: { from3d: { shape: 'sphere', at: [x0, T * 0.7, 0], r: 0.07 }, tilt: 0.35, dragZ: 1.2, flowZ: 0.12 },
        dir: UP, spread: 1.25,
        speed: [0.9, 2.3],
        gravity: 4.4, drag: 1.6,
        size: [0.05, 0.085],
        aspect: [2.0, 3.4],
        velocityStretch: 0.4,
        sizeOver: keys([0, 0.22], [0.2, 1], [0.72, 0.6], [1, 0]),
        alphaOver: keys([0, 0.08], [0.1, 1], [0.68, 0.8], [1, 0]),
        color: ['core', 'primary', 'secondary'],
        glow: soft ? (onLight ? 0.5 : 0.98) : 0,
      });
    }
  }

  // ---- 7. A warm light on the hot metal for hosts with lighting.
  fx.light({
    name: 'bar', dur: DURATION,
    pos: [0, T * 0.6],
    color: 'primary',
    intensity: (u) => keys([0, 0.6], [0.08, 1], [0.68, 1.1], [0.86, 0.4], [0.95, 0], [1, 0])(u) * Math.min(1.5, heat) * 1.1,
    radius: Math.max(1.8, L * 0.8),
  });

  fx.sound('sweep', { at: 0, volume: 0.5, pitch: 1.15 });
  fx.sound('hiss', { at: 0.08, volume: 0.42, pitch: 1.1 });
  fx.sound('fire', { at: 0.14, volume: 0.32, pitch: 1.2 });
}

export default defineEffect({
  id: 'fire.metal-heat-front',
  title: 'Metal heat front',
  category: 'fire',
  kind: 'sweep',
  objects: ['bar'],
  use: 'Place on a metal bar or rail when heat sweeps along it: a glowing orange front travels the steel, leaving it hot, trembling, steaming and sparking.',
  find: {
    en: [
      'orange heat spreading along metal',
      'heat front travelling along a metal bar',
      'hot metal bar glowing orange',
      'heat sweep across steel bar',
      'metal heating up glowing front',
      'glowing orange bar heat travelling',
      'hot steel rail heat wave',
    ],
    zh: ['橙色热量沿金属蔓延', '金属热量前缘推进', '灼热金属条发光颤动', '钢条受热发光'],
  },
  events: ['spell.cast', 'hit.light'],
  timing: 'once',
  duration: DURATION,
  extent: 2.35,
  extentMax: 3.32,
  center: [0, 0.55],
  elemental: true,
  params: {
    length: { default: 2.8, min: 1.5, max: 4.4, about: 'Length of the metal bar in units.' },
    thickness: { default: 0.52, min: 0.32, max: 0.86, about: 'Thickness of the metal bar in units.' },
    sweep: { default: 0.85, min: 0.35, max: 1.3, about: 'Seconds the heat front takes to travel the whole bar.' },
    heat: { default: 1, min: 0.4, max: 1.5, about: 'How hot and bright the glowing metal behind the front gets.' },
    tremor: { default: 1, min: 0.2, max: 2, about: 'How strongly the heated metal trembles and ripples.' },
    glow: { default: 1, min: 0.35, max: 1.6, about: 'Size of the heat bloom around the bar, front and floor pool.' },
    embers: { default: 28, min: 0, max: 56, about: 'Glowing embers lifting off the hot metal per second; 0 for none.' },
    sparks: { default: 21, min: 0, max: 48, about: 'Sparks snapping off the leading heat front; 0 for none.' },
    vapour: { default: 1, min: 0, max: 1.6, about: 'Density and size of the heat vapour rising off the bar; 0 for none.' },
  },
  variants: {
    forge: {
      about: 'A warm orange forged-steel front sweeping a billet with heavier sparks and more vapour.',
      colors: ['#ff7a18', '#732912', '#93a6bd', '#fff6da'],
      params: { heat: 1.25, embers: 36, sparks: 30, vapour: 1.25, tremor: 1.15 },
    },
    quick: {
      about: 'A quick flash of heat that races along the bar and leaves it glowing.',
      speed: 1.35,
      params: { sweep: 0.55, heat: 1.15, tremor: 1.35, embers: 16, sparks: 32, vapour: 0.8 },
    },
    soak: {
      about: 'A slow, gentle warm soak that creeps along the metal with soft vapour and no sparks.',
      speed: 0.8,
      params: { sweep: 1.25, heat: 0.72, tremor: 0.5, embers: 16, sparks: 0, vapour: 1.1 },
    },
    whiteHot: {
      about: 'A fierce white-hot surge with violent tremble, dense embers and sparks.',
      colors: ['#ffb43c', '#8a3420', '#b9c8dd', '#ffffff'],
      params: { sweep: 0.7, heat: 1.5, tremor: 1.8, embers: 46, sparks: 42, vapour: 1.35 },
    },
  },
  build(fx) { make(fx, false); },
  reduced(fx) { make(fx, true); },
});
