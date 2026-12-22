import { defineEffect, keys, TAU } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { darkNode, reedShadows } from '../../shapes/reed-shadows-cross-node.ts';

type Param = 'radius' | 'length' | 'reeds' | 'thickness' | 'sway' | 'curl' | 'lean' | 'pulse' | 'dust';

// 4 s: a whole number of drawings in both stepped themes (60 at 15 fps, 48 at 12 fps), and divisible by the motes'
// longest life (2 s), so the loop and its ending close without a jump.
const PERIOD = 4;
const RELEASE = 0.65;

/**
 * A slender tapered reed blade as a low solid: a diamond section from its rooted base to a sharp tip, curving over
 * toward +away as it rises. Local axes are [right, away, up], standing on the ground, one unit tall.
 */
function reedBlade() {
  const rings = [
    { h: 0, w: 0.042, d: 0.036, c: 0 },
    { h: 0.34, w: 0.048, d: 0.040, c: 0.03 },
    { h: 0.68, w: 0.035, d: 0.029, c: 0.09 },
    { h: 0.90, w: 0.017, d: 0.014, c: 0.17 },
    { h: 1.00, w: 0.002, d: 0.002, c: 0.24 },
  ];
  const positions: number[] = [];
  const indices: number[] = [];
  for (const ring of rings) {
    // Four corners: +right, +away, -right, -away around the up axis.
    positions.push(
      ring.w, ring.c, ring.h,
      0, ring.c + ring.d, ring.h,
      -ring.w, ring.c, ring.h,
      0, ring.c - ring.d, ring.h,
    );
  }
  for (let j = 0; j < rings.length - 1; j += 1) {
    const a = j * 4;
    const b = (j + 1) * 4;
    for (let i = 0; i < 4; i += 1) {
      const i2 = (i + 1) % 4;
      indices.push(a + i, a + i2, b + i2, a + i, b + i2, b + i);
    }
  }
  // Bottom cap faces down, top cap faces up.
  indices.push(0, 3, 2, 0, 2, 1);
  const t = (rings.length - 1) * 4;
  indices.push(t, t + 1, t + 2, t, t + 2, t + 3);
  return { kind: 'custom' as const, positions, indices };
}

const REED_BLADE = reedBlade();

function make(fx: Fx<Param>, calm: boolean): void {
  const { radius, length, reeds, thickness, sway, curl, lean, pulse, dust } = fx.p as Record<Param, number>;
  const k = Math.sqrt(fx.intensity);
  const soft = fx.look.edge > 0.2;
  const motion = calm ? 0.22 : 1;
  const motion3 = calm ? 0.3 : 1;
  const phase = fx.rand.range(0, TAU);
  const rot0 = fx.rand.range(0, TAU);
  const nodePhase = fx.rand.range(0, 1);

  // Layout of the shadow fan and the reed stand that casts it, so the two stay together in space.
  const fan = 0.62 * radius + 0.08 * length;
  const gap = (2 * fan) / Math.max(reeds, 1);
  const along = 0.69 * length + 0.06;
  const across = fan + 0.15 * gap + 1.22 * sway + curl + 0.5 * thickness * 1.35 + 0.04;
  const cs = Math.abs(Math.cos(lean));
  const sn = Math.abs(Math.sin(lean));
  // Half-size of the square floor sheet that holds the rotated fan (plus a small margin), in effect units.
  const reach = Math.max(along * cs + across * sn, along * sn + across * cs, radius * 1.18) * 1.02 + 0.02;

  const closeEarly = { size: keys([0, 1], [0.36, 0], [1, 0]) };
  const closeLate = { size: keys([0, 1], [0.42, 0], [1, 0]) };

  // 1. The dark focal node inlaid flat in the floor at the origin.
  fx.shape(darkNode, {
    name: 'node', space: 'ground',
    size: radius * 1.18 * k,
    color: 'secondary', color2: 'primary', color3: 'accent',
    glow: soft ? 0.15 : 0,
    p: { spokes: 12, pulse, phase: nodePhase, calm: calm ? 1 : 0 },
    close: closeEarly,
  });

  // 2. Thin reed shadows lying flat on the floor, rooted off one side and swaying across the node.
  fx.shape(reedShadows, {
    name: 'shadows', space: 'ground',
    size: reach * k,
    color: 'accent', color2: 'secondary', color3: 'primary',
    glow: 0,
    p: {
      len: length / reach, fan: fan / reach, reeds, width: thickness / reach,
      sway: sway / reach, curl: curl / reach, lean, phase, calm: calm ? 1 : 0,
    },
    close: closeEarly,
  });

  // 3. The upright stand of reeds on the floor where the shadows begin, rocking with the same wind.
  const rootX = -0.5 * length * Math.cos(lean) * k;
  const rootY = -0.5 * length * Math.sin(lean) * k;
  fx.mesh({
    name: 'reeds', geometry: REED_BLADE, count: Math.round(reeds),
    size: (0.18 * length + 0.78) * k,
    pos: [rootX, rootY, 0],
    radius: 0.30 * length * k,
    rot: (u: number) => rot0 + 0.16 * motion * Math.sin(TAU * u + phase),
    tilt: (u: number) => 0.13 + 0.13 * motion * Math.sin(TAU * u + phase * 1.4 + 0.6),
    variation: 0.5,
    color: 'primary', color2: 'secondary', color3: 'accent',
    rim: 0.6, emissive: 0.06,
    close: closeLate,
    fallback: 'none',
  });

  // 4. Dust motes drifting through the air above the node (planar disc projection in flat views).
  fx.sprites({
    name: 'motes', sprite: 'mote', rate: dust * fx.intensity * 1.5, life: [1, 2],
    from: { shape: 'disc', r: Math.min(radius, 1.4) * k },
    flight: { from3d: { shape: 'sphere', at: [0, 0.85 * k, 0], r: 0.95 * k }, tilt: 0.3, dragZ: 0.8, flowZ: 0.1 * motion3 },
    speed: [0.02, 0.16], gravity: -0.09, drag: 0.6,
    wobble: { amp: 0.05 * motion3, freq: 1.4 },
    size: [0.05, 0.10],
    sizeOver: keys([0, 0.7], [0.45, 1], [1, 0.3]),
    alphaOver: keys([0, 0.25], [0.16, 1], [0.7, 0.9], [1, 0]),
    color: ['core', 'primary', 'accent'], glow: 0.9,
    close: closeLate,
  });

  fx.sound('wind', { loop: true, volume: 0.12, pitch: 0.82 });
}

export default defineEffect({
  id: 'shadow.reed-shadows-cross-node',
  title: 'Reed shadows crossing a dark node',
  category: 'shadow',
  use: 'Place on the floor at a dark focal point to throw thin swaying reed shadows across it as a stand of reeds rocks in the wind.',
  find: {
    en: ['reed shadows crossing dark node', 'thin swaying reed shadows', 'reed shadows over a dark node', 'dark focal node with swaying reeds', 'quiet reed bed shadow'],
    zh: ['芦苇影掠过暗色节点', '摇曳的芦苇影子', '暗色焦点上的芦影', '穿过暗节点的细长芦影'],
  },
  events: ['objective'],
  timing: 'loop', duration: PERIOD, release: RELEASE,
  extent: 3.2, extentMax: 4.5,
  kind: 'shadow', objects: ['node', 'reeds'],
  params: {
    radius: { default: 1.5, min: 0.95, max: 2.0, about: 'Radius of the dark node inlaid in the floor.' },
    length: { default: 2.6, min: 1.5, max: 3.3, about: 'Length of each reed shadow across the floor.' },
    reeds: { default: 7, min: 4, max: 16, about: 'Number of thin reed shadows and upright stalks.' },
    thickness: { default: 0.16, min: 0.06, max: 0.28, about: 'Width of each shadow blade.' },
    sway: { default: 0.55, min: 0.12, max: 0.85, about: 'How far the shadow tips swing in the wind.' },
    curl: { default: 0.45, min: 0.08, max: 0.8, about: 'How strongly the blades bow over across the node.' },
    lean: { default: 0.55, min: -0.8, max: 0.8, about: 'Angle at which the reed shadows cross the node, in radians.' },
    pulse: { default: 0.55, min: 0, max: 1, about: 'Strength of the ring pulsing out through the node; 0 for none.' },
    dust: { default: 8, min: 2, max: 18, about: 'Dust motes drifting in the light above the node.' },
  },
  variants: {
    gale: {
      about: 'A brisk gust bends a dense stand of reeds and sweeps long shadows quickly across the node.',
      params: { reeds: 15, sway: 0.85, length: 3.2, curl: 0.7, thickness: 0.1 }, speed: 1.45,
    },
    moonHush: {
      about: 'A still, silver-blue night with a small dark node, sparse short shadows and a slow breath of wind.',
      colors: ['#a9c8ff', '#35406e', '#e8f0ff', '#ffffff'],
      params: { reeds: 5, radius: 1.05, length: 1.7, sway: 0.25, curl: 0.2, pulse: 0.25 }, speed: 0.6,
    },
    emberWell: {
      about: 'A smouldering ember node with broad hot rim rings and fewer, heavier shadows.',
      colors: ['#ff8a3d', '#5a1f2e', '#ffd27a', '#fff2d0'],
      params: { radius: 1.95, reeds: 6, thickness: 0.24, pulse: 1, curl: 0.75, sway: 0.45 }, speed: 0.85,
    },
    hardAngle: {
      about: 'Short, thick blades scissor across a large node from a steep angle.',
      params: { lean: -0.75, length: 3.25, thickness: 0.22, curl: 0.8, sway: 0.8, reeds: 6 }, speed: 1.2,
    },
  },
  build(fx) { make(fx, false); },
  reduced(fx) { make(fx, true); },
});
