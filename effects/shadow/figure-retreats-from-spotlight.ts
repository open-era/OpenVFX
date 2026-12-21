import { clamp01, defineEffect, ease, TAU } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { spotlightCone, spotlightPool } from '../../shapes/spotlight.ts';
import { castShadow, footScuff, retreatArm, retreatFigure } from '../../shapes/shadow-figure-retreats-from-spotlight.ts';

type Params = 'steps' | 'retreat' | 'poolRadius' | 'poolDepth' | 'beamHeight' | 'figureHeight' | 'shadowLength' | 'dust';

// The whole play, in seconds. A spotlight snaps on, the figure backs out of the pool in steps, dissolves into
// the dark stage, the empty pool lingers a moment, then the lamp clicks off.
const DUR = 2.4;
const ON = 0.06; // spot blooms on
const S0 = 0.12; // first backward step starts (fraction of play)
const S1 = 0.64; // last backward step ends
const V0 = 0.66; // figure starts dissolving into the dark
const V1 = 0.86; // figure gone
const OFF0 = 0.85; // lamp starts closing
const OFF1 = 0.95; // lamp closed
const Z_ARM = 0.18; // near arm sheet sits this far in front of the body in space

const phase = (u: number, a: number, b: number): number => ease.smooth(clamp01((u - a) / (b - a)));

/** Shared builder; `calm` is reduced motion: gentler stepping, no camera punch, calmer dust. */
function make(fx: Fx<Params>, calm: boolean): void {
  const { steps, retreat, poolRadius, poolDepth, beamHeight, figureHeight, shadowLength, dust } = fx.p as Record<Params, number>;
  const N = Math.max(2, Math.round(steps));
  const R = poolRadius;
  const depth = poolDepth;
  const Hb = beamHeight;
  const Hf = figureHeight;
  const cast = shadowLength;
  const soft = fx.look.edge > 0.2;
  const flat = fx.look.solid > 0;

  // ---- Timing curves (u = fraction of the play).
  const shapeOn = (u: number): number => 0.35 + 0.65 * ease.outCubic(clamp01(u / ON));
  const offK = (u: number): number => clamp01((u - OFF0) / (OFF1 - OFF0));
  const offE = (u: number): number => ease.outCubic(offK(u));
  const spotAlpha = (u: number): number => (u >= OFF1 ? 0 : 1);
  const vanish = (u: number): number => phase(u, V0, V1);

  // ---- The figure's backward walk: N smooth steps toward -x.
  const stepsT = (u: number): number => clamp01((u - S0) / (S1 - S0)) * N;
  const travel = (u: number): number => {
    const t = stepsT(u);
    if (t >= N) return 1;
    const i = Math.floor(t);
    return (i + ease.smooth(clamp01((t - i - 0.06) / 0.88))) / N;
  };
  const figX = (u: number): number => -retreat * travel(u);
  const stepScale = calm ? 0.35 : 1;
  const stride = (u: number): number => {
    const t = stepsT(u);
    return t >= N ? 0 : Math.sin(Math.PI * t) * stepScale;
  };
  const bob = (u: number): number => {
    const t = stepsT(u);
    return t >= N ? 0 : 0.026 * Hf * Math.abs(Math.sin(Math.PI * t)) * stepScale;
  };
  const lit = (u: number): number => 1 - ease.smooth(clamp01((Math.abs(figX(u)) - R * 0.76) / (R * 0.30)));
  const figPos = (u: number): [number, number, number] => [figX(u), Hf * 0.5 + bob(u), 0];
  const figAlpha = (u: number): number => {
    const v = vanish(u);
    return v >= 1 ? 0 : soft ? 1 - v : 1;
  };

  // ---- 1. Falling light cone, upright in the scene just behind the figure's plane.
  const cy = Hb * 0.5;
  const hy = Hb * 0.52 + 0.22;
  const standHx = R * 1.25;
  fx.shape(spotlightCone, {
    name: 'beam', dur: DUR, pos: [0, cy, -0.06], facing: 'upright',
    size: [standHx, hy],
    color: 'primary', color2: 'accent', glow: soft ? 0.42 : 0,
    alpha: spotAlpha,
    p: {
      baseW: R, topW: R * 0.26, baseX: 0, cx: 0, cy,
      height: (u) => Hb * (1 - offE(u)),
      narrow: (u) => (0.45 + 0.55 * ease.outCubic(clamp01(u / ON))) * (1 - offE(u)),
      rim: 1.0, fill: 0.46, topFade: 0.62,
    },
  });

  // ---- 2. Bright pool of light lying on the floor.
  const poolQuad = R / 0.8;
  const poolHalfH = poolQuad * depth;
  fx.shape(spotlightPool, {
    name: 'pool', dur: DUR, space: 'ground', pos: [0, 0],
    size: [
      (u) => poolQuad * shapeOn(u) * (1 - offE(u)),
      (u) => poolHalfH * shapeOn(u) * (1 - offE(u)),
    ],
    color: 'secondary', color2: 'core', glow: soft ? 0.45 : 0,
    alpha: spotAlpha,
    p: { radius: 0.8, rim: 1.1, fill: 0.62 },
  });

  // ---- 3. Cast shadow on the lit floor: stretches away from the lamp foot as the figure backs out,
  // and is visible only inside the pool ellipse, so it slides off the pool rim with the figure.
  const shadowLen = (u: number): number => {
    const v = vanish(u);
    return cast * Hf * (0.55 + 0.75 * travel(u)) * (1 - v * v);
  };
  fx.shape(castShadow, {
    name: 'shadow', dur: DUR, space: 'ground', pos: [0, 0, 0.012],
    size: [R * 1.03, R * depth * 1.03],
    color: fx.recoloured('shadow') ? 'secondary' : 'dark', color2: 'secondary',
    alpha: (u) => (vanish(u) >= 1 ? 0 : 1), glow: 0,
    p: {
      feet: figX, length: shadowLen, stride, height: Hf, poolR: R, poolD: depth, dir: -1,
      show: (u) => 1 - vanish(u),
    },
  });

  // ---- 4. Footfall marks on the floor: one dusty scuff ring per step, at the foot that lands.
  for (let j = 0; j < N; j += 1) {
    const land = S0 + ((S1 - S0) * (j + 1)) / N;
    const xLand = -retreat * ((j + 1) / N) + (j % 2 === 0 ? -1 : 1) * 0.060 * Hf;
    const reach = (u: number): number => (0.08 + 0.21 * ease.outCubic(u)) * Hf / 0.74;
    fx.shape(footScuff, {
      name: 'steps', at: land * DUR, dur: 0.5, space: 'ground', pos: [xLand, 0, 0.02],
      size: [(u) => reach(u), (u) => reach(u) * depth],
      color: 'core', color2: 'accent', glow: soft ? 0.2 : 0,
      alpha: (u) => (u >= 0.99 ? 0 : Math.min(1, u / 0.07) * Math.min(1, (1 - u) / 0.4)),
      p: { radius: 0.74, thick: (u) => 0.22 - 0.12 * ease.outCubic(u) },
    });
  }

  // ---- 5. The figure: main silhouette sheet and its near arm just in front of it in space.
  const figHalf = Hf * 0.52;
  fx.shape(retreatFigure, {
    name: 'figure', dur: DUR, pos: figPos, facing: 'upright', size: [figHalf, figHalf],
    rot: (u) => 0.018 * stride(u),
    color: 'secondary', color2: 'primary', color3: 'accent',
    alpha: figAlpha, glow: 0,
    p: { lit, stride, vanish },
  });
  fx.shape(retreatArm, {
    name: 'figure', dur: DUR, facing: 'upright', size: [figHalf, figHalf],
    pos: (u) => { const at = figPos(u); return [at[0], at[1], Z_ARM]; },
    rot: (u) => 0.018 * stride(u),
    color: 'primary', color2: 'secondary', color3: 'accent',
    alpha: figAlpha, glow: 0,
    p: { lit, stride, vanish },
  });

  // ---- 6. Dust motes drifting through the beam in three dimensions.
  const dustAmount = dust * fx.intensity;
  if (dustAmount > 0.5) {
    fx.field({
      name: 'motes', sprite: 'mote',
      count: Math.max(1, Math.round(dustAmount * 3)),
      emit: calm ? 0.85 : 1.0, life: [0.55, 1.05],
      from3d: { shape: 'box', at: [0, Hb * 0.5, 0], w: R * 1.25, h: Hb * 0.88, d: R * depth * 2.0 },
      from: { shape: 'box', w: R * 1.25, h: Hb * 0.88, at: [0, Hb * 0.5] },
      speed: [0.04, 0.18], drag: 0.8, gravity: 0.05,
      flow: { strength: 0.10 * (calm ? 0.4 : 1), scale: 0.55, scroll: 0.45, z: 0.12 },
      size: [0.032, 0.07],
      sizeOver: (u) => 0.75 + 0.25 * Math.sin(Math.PI * u),
      alphaOver: (u) => Math.min(clamp01(u / 0.16), 1 - clamp01((u - 0.66) / 0.34)),
      color: ['core', 'primary', 'accent'],
      glow: soft ? 0.85 : 0,
    });
  }

  // ---- 7. The spotlight itself lighting the floor; it follows the cone on and off.
  fx.light({
    name: 'pool', color: 'primary', pos: [0, 0], radius: R * 3.2 + 1.0,
    intensity: (u: number) => (1.2 + 0.08 * Math.sin(u * TAU)) * (0.35 + 0.65 * ease.outCubic(clamp01(u / ON))) * (1 - offE(u)),
  });

  if (!calm) fx.feel({ at: 0.02, zoom: 0.03 });

  fx.sound('pop', { at: 0, pitch: 0.72, volume: 0.62 });
  fx.sound('whoosh', { at: S0 * DUR, pitch: 0.7, volume: 0.22 });
  for (let j = 0; j < N; j += 1) {
    const land = S0 + ((S1 - S0) * (j + 1)) / N;
    fx.sound('step', { at: land * DUR, pitch: 0.92 + 0.05 * j, volume: 0.34 });
  }
  fx.sound('sweep', { at: V0 * DUR, pitch: 0.74, volume: 0.18 });
  fx.sound('click', { at: OFF0 * DUR, pitch: 0.6, volume: 0.5 });
}

export default defineEffect({
  id: 'shadow.figure-retreats-from-spotlight',
  title: 'Figure retreats from spotlight',
  category: 'shadow',
  use: 'Place on the floor spot under a stage spotlight when a character backs away out of the light, leaving the empty pool and a long cast shadow behind.',
  find: {
    en: ['figure retreats from spotlight', 'figure backs out of spotlight', 'silhouette leaves spotlight pool', 'person steps back out of light', 'spotlight shadow retreat'],
    zh: ['人影退出聚光灯', '人物退离聚光灯光圈', '身影离开聚光灯', '剪影从聚光灯下后退'],
  },
  events: ['enemy.lost', 'scene.change'],
  timing: 'once',
  duration: DUR,
  extent: 2.6,
  extentMax: 3.6,
  center: [-0.4, 1.3],
  kind: 'shadow',
  objects: ['figure'],
  params: {
    steps: { default: 4, min: 2, max: 6, about: 'Number of backward steps the figure takes as it leaves the light.' },
    retreat: { default: 1.9, min: 1.2, max: 2.8, about: 'Distance in units the figure backs away from the centre of the spotlight.' },
    poolRadius: { default: 1.7, min: 1.0, max: 2.2, about: 'Radius of the spotlight pool and cone base on the floor, in units.' },
    poolDepth: { default: 0.52, min: 0.32, max: 0.78, about: 'Depth of the floor pool ellipse relative to its width.' },
    beamHeight: { default: 3.4, min: 2.6, max: 4.5, about: 'Height of the spotlight cone above the floor, in units.' },
    figureHeight: { default: 1.9, min: 1.45, max: 2.2, about: 'Height of the retreating figure, in units.' },
    shadowLength: { default: 1.0, min: 0.45, max: 1.8, about: 'How far the cast shadow stretches behind the figure; 1 matches the true projection.' },
    dust: { default: 26, min: 0, max: 54, about: 'Dust motes drifting through the beam; 0 for none.' },
  },
  variants: {
    floodlight: {
      about: 'A wide, tall warm floodlight with a big bright pool, a long retreat and thick drifting dust.',
      colors: ['#ffd257', '#a34d16', '#ff9d3c'],
      params: { poolRadius: 2.05, poolDepth: 0.72, beamHeight: 4.3, figureHeight: 1.75, retreat: 2.5, steps: 6, shadowLength: 1.3, dust: 46 },
    },
    lowLamp: {
      about: 'A low hanging lamp that throws an enormous stretched shadow across the pool as the figure backs away.',
      colors: ['#ff6a4a', '#7c1c1a', '#ffd9a0'],
      params: { beamHeight: 2.7, shadowLength: 1.7, poolRadius: 1.5, poolDepth: 0.62, retreat: 2.4, steps: 3, figureHeight: 1.8, dust: 16 },
    },
    stealth: {
      about: 'A cool, small, high spotlight that the figure slips out of in two quick steps, with only a few slow motes.',
      colors: ['#8fd0ff', '#31407a', '#d6f2ff'],
      params: { steps: 2, retreat: 2.2, poolRadius: 1.05, poolDepth: 0.45, beamHeight: 4.2, figureHeight: 1.85, shadowLength: 0.8, dust: 8 },
    },
    noDust: {
      about: 'A clean clinical exit in white light with no dust in the beam and a crisp, short shadow.',
      colors: ['#eaf6ff', '#6d86a8', '#ffffff'],
      params: { poolRadius: 1.2, poolDepth: 0.5, beamHeight: 3.8, retreat: 2.1, steps: 5, shadowLength: 0.6, dust: 0 },
    },
  },
  build(fx) { make(fx, false); },
  reduced(fx) { make(fx, true); },
});
