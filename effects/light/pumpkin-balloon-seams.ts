import { defineEffect, ease, keys, TAU } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { pumpkinBalloon, pumpkinGroundPool } from '../../shapes/pumpkin-balloon-seams.ts';

type Params = 'radius' | 'ribs' | 'line' | 'halo' | 'swell' | 'sway' | 'pulse' | 'flow' | 'motes' | 'rise';

const PERIOD = 2;
const RELEASE = 0.6;
const OPEN = 0.45;

/** Closes standing shapes and particles smoothly to zero before the release ends, so no flat theme keeps a ghost. */
function closeShut(e: number): number {
  if (e > 0.68) return 0;
  return 1 - ease.in(e / 0.68);
}

/** Shared builder for the normal and reduced-motion plays so both keep the same parts, parameters and sounds. */
function make(fx: Fx<Params>, calm: boolean): void {
  const { radius, ribs, line, halo, swell, sway, pulse, flow, motes, rise } = fx.p as Record<Params, number>;
  const k = Math.sqrt(fx.intensity);
  const R = radius * k;
  const quad = R / 0.75;
  const centerY = 0.34 + 1.175 * R;
  const soft = fx.look.edge > 0.2;
  const bobAmp = calm ? 0 : 0.075 * R * sway;
  const swing = calm ? 0 : 1.15 * sway;
  const basePhase = fx.rand.range(0, TAU);

  // Every held motion is periodic in the layer's own cycle u, so period boundaries keep no seam.
  const bobY = (u: number): number => centerY + bobAmp * Math.sin(TAU * u);
  const rock = (u: number): number => basePhase + swing * Math.sin(TAU * u);
  const swellScale = (u: number): number => quad * (1 + 0.014 * Math.sin(TAU * u));
  const bob: (u: number) => [number, number] = (u) => [0, bobY(u)];
  const introSize = (u: number): number => quad * (0.58 + 0.42 * ease.outCubic(u));

  const poolW = R * (1.35 + 1.2 * halo);
  const poolH = poolW * 0.3;
  const poolSpread = 0.4 + 1.6 * halo;

  // ---- 1. Warm pool of ribbed light on the floor beneath the floating balloon (space: 'ground').
  fx.shape(pumpkinGroundPool, {
    name: 'groundGlow', loop: false, dur: OPEN, space: 'ground', pos: [0, -0.02],
    size: [(u) => poolW * (0.5 + 0.5 * ease.outCubic(u)), (u) => poolH * (0.5 + 0.5 * ease.outCubic(u))],
    color: 'secondary', color2: 'primary', color3: 'accent', glow: soft ? 0.2 : 0,
    p: { spread: (u) => poolSpread * (0.5 + 0.5 * ease.outCubic(u)), pulse: 0.2, phase: 0, glow: soft ? 0.85 : 0 },
    close: { size: closeShut },
  });
  fx.shape(pumpkinGroundPool, {
    name: 'groundGlow', at: OPEN, space: 'ground', pos: [0, -0.02],
    size: [(u) => poolW * (1 + 0.025 * Math.sin(TAU * u)), (u) => poolH * (1 + 0.025 * Math.sin(TAU * u))],
    color: 'secondary', color2: 'primary', color3: 'accent', glow: soft ? 0.22 : 0,
    p: { spread: poolSpread, pulse: (u) => 0.5 + 0.5 * Math.cos(TAU * u), phase: (u) => u, glow: soft ? 0.85 : 0 },
    close: { size: closeShut },
  });

  // ---- 2. Soft back halo behind the balloon; a crisp ring in the flat themes.
  const haloColors = { color: 'secondary' as const, color2: 'primary' as const, color3: 'accent' as const };
  const pair = (f: (u: number) => number): [(u: number) => number, (u: number) => number] => [
    (u) => f(u) * 1.05,
    (u) => f(u) * 0.96,
  ];
  const introShape = pair(introSize);
  const holdShape = pair(swellScale);
  fx.shape(pumpkinBalloon, {
    ...haloColors, name: 'halo', loop: false, dur: OPEN, pos: [0, centerY], size: introShape,
    glow: soft ? 0.2 : 0, p: { layer: 2, boost: 1.15 }, close: { size: closeShut },
  });
  fx.shape(pumpkinBalloon, {
    ...haloColors, name: 'halo', at: OPEN, pos: bob, size: holdShape, glow: soft ? 0.2 : 0,
    p: { layer: 2, boost: (u) => 0.88 + 0.22 * (0.5 + 0.5 * Math.cos(TAU * u)) }, close: { size: closeShut },
  });

  // ---- 3. The ribbed pumpkin balloon body and tied knot (object part: draws nothing with objects: false).
  const bodyColors = { color: 'primary' as const, color2: 'secondary' as const, color3: 'accent' as const };
  fx.shape(pumpkinBalloon, {
    ...bodyColors, name: 'balloon', loop: false, dur: OPEN, pos: [0, centerY], size: introShape,
    glow: soft ? 0.06 : 0, p: { layer: 0, ribs, phase: basePhase, swell }, close: { size: closeShut },
  });
  fx.shape(pumpkinBalloon, {
    ...bodyColors, name: 'balloon', at: OPEN, pos: bob, size: holdShape, glow: soft ? 0.07 : 0,
    p: { layer: 0, ribs, phase: rock, swell }, close: { size: closeShut },
  });

  // ---- 4. Glowing curved seams tracing the meridians from the knot up to the crown, then breathing and pulsing.
  const seamColors = { color: 'primary' as const, color2: 'core' as const, color3: 'accent' as const };
  fx.shape(pumpkinBalloon, {
    ...seamColors, name: 'seams', loop: false, dur: OPEN, pos: [0, centerY], size: introShape,
    glow: soft ? 0.32 : 0.08,
    p: { layer: 1, ribs, phase: basePhase, swell, line, halo, pulse, flow, trace: 0.15, reveal: (u) => u, boost: 1.25 },
    close: { size: closeShut },
  });
  fx.shape(pumpkinBalloon, {
    ...seamColors, name: 'seams', at: OPEN, pos: bob, size: holdShape, glow: soft ? 0.32 : 0.1,
    p: { layer: 1, ribs, phase: rock, swell, line, halo, pulse, flow, trace: (u) => u, reveal: 1, boost: 1 },
    close: { size: closeShut },
  });

  // ---- 5. Warm motes lifting off the balloon in three dimensions.
  fx.field({
    name: 'motes', sprite: 'mote', rate: motes * fx.intensity, life: [0.5, 1],
    from3d: { shape: 'sphere', at: [0, centerY, 0], r: 0.98 * R },
    dir: Math.PI / 2, spread: 1.05, tilt: 0.35, speed: [0.1 * k, 0.45 * k],
    gravity: -0.7 * rise, drag: 0.65, dragZ: 0.5,
    size: [0.05 * k, 0.1 * k], sizeOver: keys([0, 0.35], [0.22, 1], [0.8, 0.75], [1, 0]),
    color: ['core', 'primary', 'accent'],
    alphaOver: keys([0, 0], [0.12, 1], [0.66, 0.85], [1, 0]), glow: 0.85,
    flow: { strength: 0.24, scale: 0.55, scroll: 1.2, z: 0.16 },
    close: { size: closeShut },
  });

  // ---- 6. A warm point light at the balloon for hosts that have lighting.
  fx.light({
    name: 'halo', pos: [0, centerY], radius: 2.6 * R, color: 'primary',
    intensity: (u) => (soft ? 0.85 : 0.7) * (0.75 + 0.25 * Math.cos(TAU * u)) * k,
    close: { alpha: (e) => (e > 0.68 ? 0 : 1 - e / 0.68) },
  });

  fx.sound('shimmer', { at: 0.05, volume: 0.24, pitch: 0.9 });
  fx.sound('hum', { loop: true, volume: 0.16, pitch: 0.82 });
  fx.sound('pop', { when: 'stop', volume: 0.42, pitch: 1.05 });
}

export default defineEffect({
  id: 'light.pumpkin-balloon-seams',
  title: 'Pumpkin balloon seam glow',
  category: 'light',
  use: 'Float above a floor prop or pickup to mark it with a glowing orange pumpkin balloon whose curved seams pulse and shed warm motes.',
  find: {
    en: ['pumpkin balloon seams glow orange', 'glowing pumpkin balloon', 'orange balloon seam light', 'curved rib seams glowing', 'lobed balloon glow'],
    zh: ['南瓜气球接缝发橙光', '发光南瓜气球', '橙色气球接缝光', '曲面接缝发光', '南瓜灯气球'],
  },
  events: ['buff.luck', 'ambient.fireflies'],
  timing: 'sustained',
  duration: PERIOD,
  release: RELEASE,
  extent: 1.45,
  extentMax: 2.6,
  center: [0, 1.05],
  kind: 'rim',
  objects: ['balloon'],
  elemental: true,
  params: {
    radius: { default: 0.8, min: 0.58, max: 1.02, about: 'Radius of the floating pumpkin balloon.' },
    ribs: { default: 8, min: 5, max: 12, about: 'Number of curved seams around the balloon.' },
    line: { default: 0.018, min: 0.011, max: 0.032, about: 'Half-width of each glowing seam line.' },
    halo: { default: 0.05, min: 0.02, max: 0.1, about: 'Spread of the warm glow around each seam and the floor pool.' },
    swell: { default: 0.55, min: 0.15, max: 0.95, about: 'Depth of the lobed rib grooves in the balloon skin.' },
    sway: { default: 0.45, min: 0, max: 1, about: 'How far the balloon rocks and turns each cycle; 0 keeps it still.' },
    pulse: { default: 0.45, min: 0, max: 0.9, about: 'How much the seam light breathes brighter and dimmer; 0 holds it steady.' },
    flow: { default: 0.6, min: 0, max: 1, about: 'Strength of the bright pulses travelling up the seams; 0 for steady seams.' },
    motes: { default: 24, min: 8, max: 48, about: 'Warm motes lifting off the balloon each second.' },
    rise: { default: 0.6, min: 0.25, max: 1, about: 'How fast the warm motes drift upward.' },
  },
  variants: {
    emberPumpkin: {
      about: 'A bigger charred-orange pumpkin balloon with thick seams and a slow, deep throb.',
      colors: ['#ff5a1f', '#7a1e09', '#ffb347', '#fff2cc'],
      speed: 0.85,
      params: { radius: 0.93, line: 0.024, halo: 0.085, swell: 0.85, pulse: 0.72, flow: 0.35, motes: 34 },
    },
    tinyLantern: {
      about: 'A small quick amber balloon with thin seams for a handheld glow.',
      colors: ['#ffb52e', '#8c4a06', '#ffe38a', '#fffbe6'],
      scale: 0.62,
      speed: 1.15,
      params: { radius: 0.64, ribs: 6, line: 0.012, halo: 0.028, swell: 0.35, sway: 0.8, pulse: 0.3, flow: 0.85, motes: 14, rise: 0.45 },
    },
    coldGlass: {
      about: 'A pale cyan glass balloon with ten narrow seams and fast travelling pulses.',
      colors: ['#54dcff', '#1d3f8f', '#b8fff2', '#f4ffff'],
      params: { ribs: 10, line: 0.014, halo: 0.09, swell: 0.38, sway: 0.6, pulse: 0.8, flow: 0.95, motes: 18, rise: 0.75 },
    },
    wideGlow: {
      about: 'A low steady balloon with a broad warm halo and a dense cloud of drifting embers.',
      colors: ['#ff7a3c', '#6f2a12', '#ffd37a', '#fff5d6'],
      scale: 1.06,
      params: { halo: 0.1, line: 0.022, swell: 0.45, sway: 0.15, pulse: 0.2, flow: 0.25, motes: 46, rise: 0.45 },
    },
  },
  build(fx) { make(fx, false); },
  reduced(fx) { make(fx, true); },
});
