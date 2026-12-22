import { defineEffect, keys, TAU, type Fx } from '../../core/index.ts';
import { chainGuides, pulleyAxle, pulleyLinks, sheave } from '../../shapes/pulley-chain.ts';

type Controls = 'radius' | 'drop' | 'count' | 'gauge' | 'rim' | 'hub' | 'surge';

const BASE_LIFT = 2.27;

const AXLE_OUTLINE: readonly [number, number][] = Array.from({ length: 12 }, (_, i): [number, number] => {
  const a = (i / 12) * TAU;
  return [0.9 * Math.cos(a), 0.9 * Math.sin(a)];
});

function build(fx: Fx<Controls>) {
  const { radius, drop, count, gauge, rim, hub, surge } = fx.p as Record<Controls, number>;
  const scale = Math.sqrt(fx.intensity);
  const r = radius * scale;
  const span = drop * scale / 0.955;
  const spokes = Math.round(count);
  const pitch = Math.PI / spokes;
  const turn = 2 * Math.PI;
  const start = fx.rand.next() * turn;
  const nut = fx.rand.next() * Math.PI / 3;
  // One pair of links advances per spoke. Ease under load, then take up the slack.
  const angle = (u: number) => start + (fx.reduced ? 0.075 * Math.sin(turn * u)
    : turn * u - surge * Math.sin(turn * u * 2) / 2);
  const close = { size: keys([0, 1], [0.12, 1], [0.5, 0.42], [0.82, 0]) };
  const lift = drop * scale;
  const flangeZ = 0.2 * r;
  const axleDepth = 0.48 / hub;
  const nutZ = 0.24 * r + 0.015;
  const wheelSize = r * (1 - 0.32 * pitch) / 0.94;
  // Twin spoked flanges frame the moving chain inside a deep 3D pulley groove standing flush on z = 0.
  fx.shape(sheave, {
    name: 'wheel', facing: 'upright', pos: [0, lift, -flangeZ], size: wheelSize, close,
    color: 'primary', color2: 'secondary', color3: 'accent', glow: 0,
    p: { phase: angle, count: spokes, rim },
  });
  fx.shape(sheave, {
    name: 'wheel', facing: 'upright', pos: [0, lift, flangeZ], size: wheelSize, close,
    color: 'primary', color2: 'secondary', color3: 'accent', glow: 0.04,
    p: { phase: angle, count: spokes, rim },
  });
  fx.mesh({
    name: 'axle', pos: [0, 0, lift], size: r * hub, close,
    geometry: { kind: 'extrude', outline: AXLE_OUTLINE, depth: axleDepth, bevel: 0.03 },
    color: 'secondary', color2: 'accent', color3: 'primary',
    rim: 0.36, emissive: 0.2, fallback: 'none',
  });
  fx.shape(pulleyAxle, {
    name: 'axle', facing: 'upright', pos: [0, lift, -nutZ], size: r * hub, close,
    color: 'accent', color2: 'secondary', color3: 'core', glow: 0, p: { tilt: nut },
  });
  fx.shape(pulleyAxle, {
    name: 'axle', facing: 'upright', pos: [0, lift, nutZ], size: r * hub, close,
    color: 'accent', color2: 'secondary', color3: 'core', glow: 0.05, p: { tilt: nut },
  });
  fx.shape(pulleyLinks, {
    name: 'chain', facing: 'upright', pos: [0, lift, -0.06 * r], size: span, close,
    color: 'primary', color2: 'accent', color3: 'core', glow: 0,
    p: { radius: r / span, pitch: pitch * r / span, gauge, mark: spokes, travel: u => angle(u) / pitch },
  });
  fx.shape(pulleyLinks, {
    name: 'chain', facing: 'upright', pos: [0, lift, 0.06 * r], size: span, close,
    color: 'primary', color2: 'accent', color3: 'core', glow: 0.12,
    p: { radius: r / span, pitch: pitch * r / span, gauge, mark: spokes, travel: u => angle(u) / pitch },
  });
  fx.shape(chainGuides, {
    name: 'guides', facing: 'upright', pos: [0, lift, -flangeZ], size: span, close,
    color: 'primary', color2: 'secondary', color3: 'accent', glow: 0,
    p: { radius: r / span, pitch: pitch * r / span },
  });
  fx.shape(chainGuides, {
    name: 'guides', facing: 'upright', pos: [0, lift, flangeZ], size: span, close,
    color: 'primary', color2: 'secondary', color3: 'accent', glow: 0.02,
    p: { radius: r / span, pitch: pitch * r / span },
  });
  fx.sound('hit', { volume: 0.24, pitch: 1.34 });
  fx.sound('hit', { when: 'stop', volume: 0.2, pitch: 0.81 });
}

export default defineEffect({
  id: 'tech.pulley-chain',
  title: 'Chain running over a pulley',
  category: 'tech',
  use: 'Place at the axle of a hoist while the chain lifts on the left and pays out on the right.',
  find: {
    en: ['chain running over pulley', 'moving hoist chain', 'chain passing over a sheave', 'turning chain wheel', 'lifting chain links'],
    zh: ['链条绕过滑轮', '起重链条传动', '链轮转动', '滑轮吊链', '铁链滑动'],
  },
  events: ['slide'],
  timing: 'loop', duration: 3, release: 0.42,
  extent: 2.9, extentMax: 3.7, center: [0, -0.5 + BASE_LIFT],
  kind: 'cord', objects: ['wheel', 'axle', 'guides'],
  params: {
    radius: { default: 1.17, min: 0.86, max: 1.42, about: 'Radius to the centre line of the moving chain.' },
    drop: { default: 2.27, min: 1.92, max: 3, about: 'Length of both straight runs below the axle.' },
    count: { default: 7, min: 5, max: 10, about: 'Spokes and pairs of links per full turn.' },
    gauge: { default: 0.115, min: 0.09, max: 0.15, about: 'Thickness of the round stock relative to link pitch.' },
    rim: { default: 0.18, min: 0.13, max: 0.28, about: 'Depth of the wheel flange as a share of the wheel size.' },
    hub: { default: 0.32, min: 0.24, max: 0.47, about: 'Bearing size relative to the chain radius.' },
    surge: { default: 0.29, min: 0, max: 0.8, about: 'Speed variation during each pull, with 0 for steady travel.' },
  },
  variants: {
    foundry: { about: 'Slow heavy lifting chain with a broad bronze wheel and thick links.', speed: 0.62,
      colors: ['#e8aa5c', '#693749', '#ff7239', '#fff4c2'], params: { gauge: 0.15, count: 5, hub: 0.42, rim: 0.26 } },
    serviceLift: { about: 'A small quick wheel with long runs of fine steel chain for a service lift.', speed: 1.3,
      colors: ['#9fc3da', '#364371', '#ffbd3a'], params: { radius: 0.91, drop: 2.83, count: 9, surge: 0.05 } },
    handPull: { about: 'Short, uneven pulls on a large open wheel with a narrow rim.',
      params: { radius: 1.36, drop: 1.94, surge: 0.79, hub: 0.25, count: 6, rim: 0.13 } },
  },
  build,
  reduced: build,
});
