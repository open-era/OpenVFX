import { defineEffect, keys } from '../../core/index.ts';
import type { Vec3 } from '../../core/index.ts';
import { swingingHook } from '../../shapes/swinging-hooks.ts';

type Builder = Parameters<typeof defineEffect>[0]['build'];

const hang = (fx: Parameters<Builder>[0], calm: boolean) => {
  const { count, length, size, gauge, arc, spacing, flare, stagger } = fx.p as Record<'count' | 'length' | 'size' | 'gauge' | 'arc' | 'spacing' | 'flare' | 'stagger', number>;
  const n = Math.round(count);
  const phase = fx.rand.range(0, Math.PI * 2);
  const strength = Math.sqrt(fx.intensity);
  const close = { p: { retract: keys([0, 1], [0.76, 0], [1, 0]) }, size: keys([0, 1], [0.76, 1], [0.94, 0]) };
  for (let i = 0; i < n; i++) {
    const lane = i - (n-1)/2;
    const side = lane > 0 ? -1 : 1;
    // 3D-first: the hooks hang in a receding crane rack. Each hook's plane is turned about the vertical toward
    // the middle of the rack (the outer pins face inward) and sits at its own depth; its chain hangs just behind
    // that plane and its glint flash sits just in front of the polished bend. The 2D view is the front
    // projection of this design: pos z and facing are ignored by 2D hosts, so every hook keeps its exact place,
    // size, colour and timing.
    const yaw = -lane * 0.28;
    const rack = lane * 0.36;
    const facing: Vec3 = [Math.sin(yaw), 0, Math.cos(yaw)];
    const depth = 1 - 0.21*Math.abs(lane);
    const angle = (u: number) => 2*Math.PI*u + phase + lane*stagger;
    const swing = (u: number) => arc * (calm ? 0.12 : 1) * Math.sin(angle(u));
    const shine = (u: number) => calm ? 0.26 : 0.15 + 0.85*Math.pow(Math.cos(angle(u)-0.18), 12);
    const drop = length * depth;
    const heft = size * depth;
    // Include both the swinging horn and the flare at the bottom of the arc.
    const frame = Math.max(1.8, drop + 1.45*heft - 1.55,
      Math.abs(lane)*spacing + Math.sin(arc)*(drop + 1.35*heft) + 0.62*heft);
    const p = {
      frame, anchor: lane*spacing, side, drop, gauge, heft,
      swing, shine, reach: flare*strength,
    };
    fx.shape(swingingHook, {
      name: 'chains', size: frame, dur: 3, color: 'primary', color2: 'secondary', color3: 'accent',
      glow: 0, pos: [0, 0, rack - 0.11], facing, p: { ...p, part: 0 }, close,
    });
    fx.shape(swingingHook, {
      name: 'hooks', size: frame, dur: 3, color: 'primary', color2: 'secondary', color3: 'accent',
      glow: 0, pos: [0, 0, rack], facing, p: { ...p, part: 1 }, close,
    });
    fx.shape(swingingHook, {
      name: 'flashes', size: frame, dur: 3, color: 'core', color2: 'primary', color3: 'accent',
      glow: 0.6, pos: [0, 0, rack + 0.10], facing, p: { ...p, part: 2 }, close,
    });
  }
  fx.sound('chime' as Parameters<typeof fx.sound>[0], { pitch: 0.55 });
};

export default defineEffect({
  id: 'light.swinging-hooks',
  title: 'Swinging metal hooks',
  category: 'light',
  use: 'Place at the centre of a crane bay or hanging trap for chain-slung hooks that flash as they pass through the light.',
  find: {
    en: ['swinging metal hooks flashing light', 'swaying chain hooks', 'glinting crane hook', 'pendulum hook trap', 'steel hook reflection'],
    zh: ['摆动的金属吊钩闪光', '摇晃的铁链', '起重机吊钩', '钢钩反光'],
  },
  events: ['hit.heavy'],
  timing: 'loop', duration: 3, release: 0.48,
  kind: 'glints', objects: ['chains', 'hooks'],
  extent: 2.4, extentMax: 3.25,
  params: {
    count: { default: 3, min: 1, max: 3, about: 'Number of suspended hooks.' },
    length: { default: 1.65, min: 1.05, max: 1.91, about: 'Drop from pivot to swivel eye.' },
    size: { default: 1.07, min: 0.78, max: 1.38, about: 'Size of each forged hook below its chain.' },
    gauge: { default: 1, min: 0.75, max: 1.25, about: 'Thickness of the metal stock in the chain and hook.' },
    arc: { default: 0.31, min: 0.13, max: 0.41, about: 'Angle in radians to each side of vertical.' },
    spacing: { default: 1.18, min: 1, max: 1.36, about: 'Distance between neighbouring pivot pins.' },
    flare: { default: 1, min: 0.4, max: 1.5, about: 'Reach of the star reflection at the bend.' },
    stagger: { default: 0.38, min: 0.12, max: 0.53, about: 'Phase lag in radians between adjacent hooks.' },
  },
  variants: {
    heavy: { about: 'A single heavy steel crane hook makes a long, slow pass.', speed: 0.52,
      colors: ['#829bb0', '#26344a', '#d6e5ed'], params: { count: 1, gauge: 1.24, size: 1.38, arc: 0.4, flare: 0.57 } },
    brassPair: { about: 'Two short brass hooks catch warm light in a ship’s hold.',
      colors: ['#e29537', '#653421', '#ffed99'], params: { count: 2, length: 1.18, spacing: 1.35, stagger: 0.24 } },
    iceRack: { about: 'Small icy hooks sway together with bright, broad reflections.', speed: 1.24,
      colors: ['#4ac1eb', '#305db5', '#c9fffe'], params: { size: 0.81, arc: 0.18, flare: 1.48, stagger: 0.14, length: 1.88 } },
    tautLoad: { about: 'One thick rusted hook barely sways on a taut line, flashing bright at its bend while the load holds.', speed: 0.62,
      colors: ['#d9603b', '#4a1e16', '#ffd9a0'], glow: 1.2, intensity: 1.15,
      params: { count: 1, length: 1.91, size: 1.38, gauge: 1.25, arc: 0.13, flare: 1.5 } },
  },
  build(fx) { hang(fx, false); },
  reduced(fx) { hang(fx, true); },
});
