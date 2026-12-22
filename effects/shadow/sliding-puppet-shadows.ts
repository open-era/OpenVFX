import { clamp01, defineEffect, ease, keys } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { birdPuppet, lampHeart, litFloorPool, reedFronds, walkingPuppet } from '../../shapes/sliding-puppet-shadows.ts';

type Param = 'floorSize' | 'depth' | 'travel' | 'stride' | 'steps' | 'gesture' | 'fronds' | 'softness' | 'shade' | 'dust';
const tau = Math.PI * 2;

function show(fx: Fx<Param>, calm: boolean): void {
  const { floorSize, depth, travel, stride, steps, gesture, fronds, softness, shade, dust } = fx.p as Record<Param, number>;
  const k = Math.sqrt(fx.intensity);
  // Half-width of the lit floor pool and its half-depth on the ground plane.
  const R = floorSize * k;
  const poolY = R * 0.62;
  // Spacing of the shadow layers along the floor depth: far puppet at the back, reeds in front.
  const D = depth * k;
  // Half-sizes of the three silhouette quads.
  const Wm = 1.8 * k;
  const Wf = 1.15 * k, Hf = 1.05 * k;
  const Wn = 1.45 * k, Hn = 1.7 * k;
  const seed = fx.rand.range(0.1, 8.9);
  const moon = calm ? 0.35 : 1;
  // The walk slide is cut right down in reduced motion, so the shadows drift gently.
  const amp = R * travel * (calm ? 0.3 : 1);
  const farY = D * 0.72;
  const midY = D * 0.02;
  const nearY = -D * 0.62;
  const farX = (u: number) => amp * 0.45 * (u - 0.5) * 2;
  const midX = (u: number) => amp * 0.78 * (u - 0.5) * 2;
  const nearX = (u: number) => amp * 1.0 * (u - 0.5) * 2;
  // Fade in at the start and close before the end so nothing ghosts in flat themes.
  const reveal = (u: number) => ease.out(clamp01(u / 0.1)) * ease.out(clamp01((0.96 - u) / 0.16));
  const ph = (u: number) => u * steps * tau;
  const sway = (u: number) => 0.26 * Math.sin(u * 2.2 * tau + 1.0) * moon;

  // The lit floor the shadows fall across: a ragged pool of lamplight with a hot heart.
  fx.shape(litFloorPool, {
    name: 'floorLight', space: 'ground', dur: fx.duration,
    pos: [0, 0, 0], size: [R, poolY],
    color: 'primary', color2: 'secondary', color3: 'accent',
    alpha: reveal, glow: 0.1,
    p: { seed, grain: 0.6, rays: 0.7 },
  });
  fx.shape(lampHeart, {
    name: 'floorLight', space: 'ground', dur: fx.duration,
    pos: [0, 0, 0], size: [R * 0.34, poolY * 0.34],
    color: 'core', color2: 'accent', color3: 'primary',
    alpha: reveal, glow: 0.25,
    p: { seed },
  });

  // Far puppet: the slow small bird shadow drifting along the back of the pool.
  fx.shape(birdPuppet, {
    name: 'farPuppet', space: 'ground', dur: fx.duration,
    pos: (u) => [farX(u), farY, 0], size: [Wf, Hf],
    color: 'secondary', color2: 'primary', color3: 'accent',
    alpha: reveal, glow: 0,
    p: {
      seed, soft: softness, shade,
      qx: (u) => -farX(u) / Wf, qy: -farY / Hf, prx: R / Wf, pry: poolY / Hf,
      step: (u) => 0.9 * Math.sin(ph(u) * 1.6 + 0.8) * moon,
      sway: (u) => 0.6 * Math.sin(ph(u) * 1.6 + 2.0) * moon,
      lean: (u) => 0.04 * Math.sin(ph(u) * 0.8) * moon,
    },
  });

  // Main puppet: the jointed walking paper figure sliding across the middle of the pool.
  fx.shape(walkingPuppet, {
    name: 'walkingPuppet', space: 'ground', dur: fx.duration,
    pos: (u) => [midX(u), midY, 0], size: [Wm, Wm],
    color: 'secondary', color2: 'primary', color3: 'accent',
    alpha: reveal, glow: 0,
    p: {
      seed, soft: softness, shade,
      qx: (u) => -midX(u) / Wm, qy: -midY / Wm, prx: R / Wm, pry: poolY / Wm,
      stride: (u) => stride * Math.sin(ph(u)) * moon,
      arm: (u) => gesture * Math.sin(ph(u) + 1.1) * moon,
      lean: (u) => 0.045 * Math.sin(ph(u) + 0.6) * moon,
    },
  });

  // Near layer: tall foreground reed shadows sweeping fast across the front of the light.
  fx.shape(reedFronds, {
    name: 'nearReeds', space: 'ground', dur: fx.duration,
    pos: (u) => [nearX(u), nearY, 0], size: [Wn, Hn],
    color: 'secondary', color2: 'accent', color3: 'primary',
    alpha: reveal, glow: 0,
    p: {
      seed, soft: softness, shade,
      qx: (u) => -nearX(u) / Wn, qy: -nearY / Hn, prx: R / Wn, pry: poolY / Hn,
      count: Math.round(fronds),
      sway: sway,
    },
  });

  // Dust motes hanging in the lamplight above the floor, spread in three dimensions.
  if (dust > 0) {
    fx.field({
      name: 'dust', sprite: 'mote', space: 'ground',
      rate: dust * fx.intensity, at: 0.08, dur: Math.max(0.6, fx.duration - 1.85),
      life: [0.8, 1.3],
      from3d: { shape: 'box', w: 1.5 * R, h: 0.95 * R, d: 0.42 * D, at: [0, 0, 0.62 * D + 0.12] },
      dir: 0.05, spread: 0.8, speed: [0.08 * k, 0.38 * k], drag: 1.1,
      size: [0.05, 0.095],
      sizeOver: keys([0, 0.25], [0.22, 1], [1, 0.3]),
      alphaOver: keys([0, 0], [0.18, 1], [0.72, 0.85], [1, 0]),
      color: ['core', 'accent', 'primary'], glow: 0.6,
      flow: { strength: 0.1, z: 0.14, scale: 0.5, scroll: 0.5 },
    });
  }

  fx.sound('whoosh', { at: 0.25, pitch: 0.6, volume: 0.16 });
  fx.sound('wind', { at: 0.8, pitch: 0.75, volume: 0.1 });
}

export default defineEffect({
  id: 'shadow.sliding-puppet-shadows',
  title: 'Sliding puppet shadows',
  category: 'shadow',
  use: 'Play on a lit patch of floor when a shadow-puppet show sweeps past, with layered puppet silhouettes sliding at different speeds across the light.',
  find: {
    en: ['sliding puppet shadows with parallax', 'shadow puppet show', 'layered shadow puppets sliding', 'parallax puppet shadows', 'shadow play on floor'],
    zh: ['皮影视差滑动', '傀儡影子滑过', '多层影偶视差', '影子戏', '滑动皮影'],
  },
  events: ['checkpoint'],
  timing: 'once',
  duration: 4,
  extent: 4.2,
  extentMax: 5.5,
  kind: 'shadow',
  objects: [],
  params: {
    floorSize: { default: 2.6, min: 1.9, max: 3.2, about: 'Half-width of the lit floor pool in units.' },
    depth: { default: 0.72, min: 0.35, max: 1.05, about: 'Spacing of the shadow layers along the floor depth.' },
    travel: { default: 1, min: 0.65, max: 1.25, about: 'How far each shadow slides across the light.' },
    stride: { default: 0.85, min: 0.15, max: 1.35, about: 'Leg swing of the walking puppet in radians.' },
    steps: { default: 2.2, min: 1, max: 4, about: 'Walking cycles during the play.' },
    gesture: { default: 0.9, min: 0.2, max: 1.4, about: 'Arm swing of the walking puppet.' },
    fronds: { default: 5, min: 3, max: 8, about: 'Number of foreground reed blades.' },
    softness: { default: 0.55, min: 0.1, max: 1, about: 'Softness of the shadow penumbra.' },
    shade: { default: 0.8, min: 0.45, max: 0.96, about: 'Darkness of the shadow silhouettes.' },
    dust: { default: 14, min: 0, max: 26, about: 'Dust motes drifting in the lamplight per second; 0 for none.' },
  },
  variants: {
    dusk: {
      about: 'Warm low-sun colours and a wider shadow spread give a slow evening show.',
      colors: ['#ffb347', '#4b2350', '#ffd98a'],
      params: { depth: 1, softness: 0.8, shade: 0.85, travel: 0.85 },
      speed: 0.85,
    },
    giant: {
      about: 'A big close puppet strides across a broader pool with more reeds along the front.',
      params: { floorSize: 3.15, fronds: 7, stride: 1.25, gesture: 1.2 },
      scale: 1.25,
    },
    skitter: {
      about: 'A quick skittering show with fast little steps, a bobbing bird and more dust.',
      params: { steps: 3.6, stride: 0.55, travel: 1.2, depth: 0.55, dust: 22 },
      speed: 1.45,
    },
    hush: {
      about: 'Just the two puppet shadows on a quiet pool, with no foreground reeds or dust.',
      params: { softness: 0.9, shade: 0.7, travel: 0.8 },
      parts: { nearReeds: { off: true }, dust: { off: true } },
      speed: 0.8,
    },
  },
  build(fx) {
    show(fx, false);
  },
  reduced(fx) {
    show(fx, true);
  },
});
