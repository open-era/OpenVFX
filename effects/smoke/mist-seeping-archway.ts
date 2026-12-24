import { clamp01, defineEffect, ease, keys, TAU } from '../../core/index.ts';
import type { Fx, MeshSpec } from '../../core/index.ts';
import { archBillow, floorSeep } from '../../shapes/stone-archway-mist.ts';

type P = 'archScale' | 'density' | 'flow' | 'spill' | 'billow' | 'puffs' | 'wisps' | 'motes';

/** Whole play, seconds: a whole number of drawings in both stepped themes. */
const DURATION = 5;
/** Stone archway model in effect units at archScale 1 (right, up). */
const OPEN_R = 0.8;
const SPRING = 1.18;
const WALL = 0.36;
const ROUT = OPEN_R + WALL;
const DEPTH = 0.44;

/** Simple outline of the whole masonry block: two jambs joined by a round arch, with the doorway open to the floor. */
function archOutline(): readonly [number, number][] {
  const pts: [number, number][] = [];
  pts.push([-ROUT, 0], [-ROUT, SPRING]);
  for (let i = 1; i < 16; i++) {
    const a = Math.PI - (Math.PI * i) / 16;
    pts.push([Math.cos(a) * ROUT, SPRING + Math.sin(a) * ROUT]);
  }
  pts.push([ROUT, SPRING], [ROUT, 0], [OPEN_R, 0], [OPEN_R, SPRING]);
  for (let i = 1; i < 14; i++) {
    const a = (Math.PI * i) / 14;
    pts.push([Math.cos(a) * OPEN_R, SPRING + Math.sin(a) * OPEN_R]);
  }
  pts.push([-OPEN_R, SPRING], [-OPEN_R, 0]);
  return pts;
}

const ARCH_OUTLINE = archOutline();
const MAIN_SOLID: MeshSpec['geometry'] = { kind: 'extrude', outline: ARCH_OUTLINE, depth: DEPTH, bevel: 0.035 };
const KEY_SOLID: MeshSpec['geometry'] = {
  kind: 'extrude',
  outline: [[-0.16, 1.86], [0.16, 1.86], [0.245, 2.44], [-0.245, 2.44]],
  depth: 0.56,
  bevel: 0.04,
};
const FOOT_L_SOLID: MeshSpec['geometry'] = {
  kind: 'extrude',
  outline: [[-1.32, 0], [-0.76, 0], [-0.76, 0.24], [-1.32, 0.24]],
  depth: 0.58,
  bevel: 0.035,
};
const FOOT_R_SOLID: MeshSpec['geometry'] = {
  kind: 'extrude',
  outline: [[0.76, 0], [1.32, 0], [1.32, 0.24], [0.76, 0.24]],
  depth: 0.58,
  bevel: 0.035,
};

function build(fx: Fx<P>): void {
  const { archScale, density, flow: flowParam, spill, billow, puffs, wisps, motes } = fx.p as Record<P, number>;
  const k = archScale * Math.sqrt(fx.intensity);
  const calm = fx.reduced ? 0.45 : 1;
  const flow = flowParam * calm;
  const soft = fx.look.edge > 0.2;
  const flat = fx.look.solid > 0;
  const phase = fx.rand.next();
  const phase2 = fx.rand.next();

  // ---- 1. The stone archway: masonry block with an open doorway, a proud keystone and two base plinths.
  // All four solids share one part name so a game can restyle or switch off the whole prop, and they settle
  // into the ground over the last moment so nothing stands after the mist has gone.
  const stoneGone = (u: number): number => 1 - ease.inCubic(clamp01((u - 0.8) / 0.17));
  const stoneSize = (u: number): number => k * stoneGone(u);
  fx.mesh({
    name: 'archway', geometry: MAIN_SOLID, size: stoneSize, pos: [0, 0, 0],
    color: 'primary', color2: 'secondary', color3: 'accent', rim: 0.55, emissive: 0.05, fallback: 'none',
  });
  fx.mesh({
    name: 'archway', geometry: KEY_SOLID, size: stoneSize, pos: [0, 0, 0],
    color: 'accent', color2: 'primary', color3: 'core', rim: 0.7, emissive: 0.1, fallback: 'none',
  });
  fx.mesh({
    name: 'archway', geometry: FOOT_L_SOLID, size: stoneSize, pos: [0, 0, 0],
    color: 'secondary', color2: 'primary', color3: 'accent', rim: 0.5, emissive: 0.04, fallback: 'none',
  });
  fx.mesh({
    name: 'archway', geometry: FOOT_R_SOLID, size: stoneSize, pos: [0, 0, 0],
    color: 'secondary', color2: 'primary', color3: 'accent', rim: 0.5, emissive: 0.04, fallback: 'none',
  });

  // ---- 2. The body of the mist: a ray-marched box of steam standing in the arch opening (an ordinary shape
  // wherever boxes are unavailable), swelling out and shifting toward the viewer as it pushes through.
  const volGrow = (u: number): number => ease.outCubic(clamp01((u - 0.02) / 0.5));
  const volGone = (u: number): number => 1 - ease.inCubic(clamp01((u - 0.74) / 0.26));
  const volThin = keys([0, 0], [0.1, 1], [0.68, 1], [0.9, 0.3], [0.97, 0], [1, 0]);
  const volFlow = (u: number): number => (0.25 + 1.35 * ease.out(u)) * flow;
  fx.volume({
    name: 'mist', material: 'steam', fallback: archBillow,
    color: 'primary', color2: 'accent', color3: 'core',
    pos: (u): [number, number, number] => [
      0.03 * k * Math.sin(TAU * (0.35 * u + phase)),
      (0.95 + 0.04 * Math.sin(TAU * (0.6 * u + phase2))) * k,
      (-0.08 + 0.4 * volGrow(u) * volGone(u)) * k,
    ],
    size: [
      (u: number): number => OPEN_R * 1.02 * k * (0.46 + 0.54 * volGrow(u)) * volGone(u),
      (u: number): number => OPEN_R * 1.28 * k * (0.5 + 0.5 * volGrow(u)) * volGone(u),
    ],
    thickness: 0.68,
    density: (0.9 + 1.05 * density) * (calm < 1 ? 0.9 : 1),
    turbulence: (0.7 + 0.6 * billow) * (calm < 1 ? 0.72 : 1),
    flow: 0.35 * flow,
    alpha: flat ? 1 : keys([0, 0], [0.08, 1], [0.66, 0.95], [0.88, 0.5], [1, 0]),
    glow: soft ? 0.18 : 0,
    p: { phase, flow: volFlow, billow, density: 0.7 + 0.5 * density, thin: volThin },
  });

  // ---- 3. Low mist seeping out onto the floor in front of the arch: the main tongue rolling toward the viewer
  // and two side banks creeping around the plinths, all lying on the ground.
  const adv = (u: number): number => ease.outCubic(clamp01((u - 0.02) / 0.56));
  const seepGone = (u: number): number => 1 - ease.inCubic(clamp01((u - 0.8) / 0.2));
  const seepThin = keys([0, 0], [0.1, 1], [0.74, 1], [0.92, 0.15], [0.97, 0], [1, 0]);
  fx.shape(floorSeep, {
    name: 'seep', at: 0.1, dur: 4.55, space: 'ground',
    pos: (u): [number, number] => [
      0.03 * k * Math.sin(TAU * (phase2 + u * 0.8)) * adv(u),
      -(0.14 * k + 0.68 * spill * k * adv(u)),
    ],
    size: [
      (u: number): number => k * (0.5 + 0.5 * adv(u)) * (0.78 + 0.26 * spill) * seepGone(u),
      (u: number): number => k * (0.4 + 0.6 * spill * adv(u)) * (0.55 + 0.45 * adv(u)) * seepGone(u),
    ],
    color: 'primary', color2: 'secondary', color3: 'core',
    alpha: flat ? 1 : keys([0, 0], [0.07, 0.88], [0.66, 0.84], [0.84, 0.42], [1, 0]),
    glow: soft ? 0.06 : 0,
    p: { phase: phase * 3.1 + 0.2, flow: (u): number => (0.35 + 1.25 * u) * flow, curl: billow, density: 0.7 + 0.5 * density, thin: seepThin },
  });

  for (let i = 0; i < 2; i++) {
    const side = i === 0 ? -1 : 1;
    const jit = fx.rand.range(-0.1, 0.1);
    const ph = fx.rand.next();
    const bAdv = (u: number): number => ease.outCubic(clamp01((u - 0.03) / 0.66));
    const bGone = (u: number): number => 1 - ease.inCubic(clamp01((u - 0.78) / 0.22));
    const bThin = keys([0, 0], [0.1, 1], [0.72, 1], [0.92, 0.15], [0.97, 0], [1, 0]);
    fx.shape(floorSeep, {
      name: 'banks', at: 0.18 + i * 0.14, dur: 3.9 - i * 0.1, space: 'ground',
      pos: (u): [number, number] => [
        side * (0.6 + 0.34 * spill * bAdv(u) + jit) * k,
        -(0.08 * k + 0.34 * spill * k * bAdv(u)),
      ],
      size: [
        (u: number): number => k * (0.36 + 0.3 * spill * bAdv(u)) * bGone(u),
        (u: number): number => k * (0.26 + 0.28 * spill * bAdv(u)) * bGone(u),
      ],
      color: 'secondary', color2: i === 0 ? 'primary' : 'accent', color3: 'core',
      alpha: flat ? 1 : keys([0, 0], [0.1, 0.85], [0.64, 0.82], [0.84, 0.4], [1, 0]),
      glow: soft ? 0.05 : 0,
      p: { phase: ph, flow: (u): number => (0.25 + 0.9 * u) * flow, curl: billow * 1.1, density: 0.7 + 0.5 * density, thin: bThin },
    });
  }

  // ---- 4. Billowing puffs pouring out of the opening through the wall depth into the space in front. Born in
  // a box behind the opening in space (and across the opening on the 2D plane), they fan out and settle.
  const puffLife: [number, number] = [1.15, 2.35];
  fx.field({
    name: 'puffs', sprite: 'puff',
    at: 0.06, dur: 2.35, rate: puffs * k * (flat ? 0.45 : 1), life: puffLife,
    from: { shape: 'box', at: [0, 0.96 * k], w: 1.2 * k, h: 1.2 * k },
    from3d: { shape: 'box', at: [0, 1.05 * k, -0.38 * k], w: 1.1 * k, h: 0.86 * k, d: 0.22 * k },
    dir: -Math.PI / 2, spread: 1.12, tilt: 1.28,
    speed: [0.45 * k * flow, 1.3 * k * flow],
    gravity: 0.1, gravityZ: 0.05, drag: 1.35, dragZ: 1.25,
    flow: { strength: 0.24 * billow * k, scale: 0.52 * k, scroll: 0.55, z: 0.12 * billow * k },
    size: [(flat ? 0.26 : 0.19) * k, (flat ? 0.46 : 0.34) * k],
    sizeOver: keys([0, 0.42], [0.14, 0.86], [0.56, 1.08], [1, 1.22]),
    alpha: flat ? 1 : 0.55,
    alphaOver: keys([0, 0], [0.12, 1], [0.58, 0.85], [1, 0]),
    color: ['secondary', 'primary', 'accent', 'core'],
    glow: soft ? 0.14 : 0,
  });

  // ---- 5. Curling wisps threaded through the opening: spatial ribbons that start behind the wall, pass
  // through the doorway and unfurl into the air in front, one after another.
  const wispCount = Math.max(1, Math.round(wisps));
  for (let i = 0; i < wispCount; i++) {
    const ph = fx.rand.next();
    const bx = fx.rand.range(-0.26, 0.26) * k;
    const side = fx.rand.next() < 0.5 ? -1 : 1;
    const reachW = (0.62 + 0.42 * fx.rand.next()) * k;
    const liftW = (0.35 + 0.25 * fx.rand.next()) * k;
    const path = (s: number, u: number): [number, number, number] => {
      const curl = Math.sin(Math.PI * s);
      const out = Math.pow(clamp01((s - 0.5) / 0.5), 1.5);
      const x = bx * (1 - 0.5 * out) + side * reachW * out
        + k * 0.12 * Math.sin(TAU * (s * 0.85 + u * 0.5 + ph)) * (0.3 + 0.7 * s);
      const y = k * (0.84 + 0.42 * Math.sin(Math.PI * Math.min(1, s * 1.08)) - 0.62 * Math.pow(s, 2.1))
        + liftW * 0.5 * curl * Math.sin(TAU * (s * 0.9 - u * 0.6 + ph))
        + k * 0.08 * Math.sin(TAU * (s * 1.1 + u * 0.9 + ph * 2));
      const z = k * (-0.62 + 1.32 * s + 0.45 * s * s + 0.24 * u * s)
        + k * 0.13 * Math.sin(TAU * (s * 0.95 + u + ph));
      return [x, y, z];
    };
    fx.ribbon({
      name: 'wisps', at: 0.22 + i * 0.42, dur: 2.75, segments: 26,
      path,
      head: keys([0, 0], [0.42, 1], [1, 1]),
      tail: keys([0, 0], [0.5, 0], [0.98, 0.94], [1, 1]),
      width: (u: number): number => k * 0.27 * Math.sin(Math.PI * clamp01(u / 0.98))
        * (0.7 + 0.3 * Math.sin(TAU * (u * 1.3 + ph))),
      taper: (s: number): number => Math.pow(Math.sin(Math.PI * s), 0.65) * (0.75 + 0.25 * Math.sin(TAU * (s * 1.5 + ph))),
      color: ['core', 'primary', 'secondary'],
      alpha: flat ? 1 : keys([0, 0], [0.12, 0.46], [0.78, 0.42], [0.98, 0]),
      glow: soft ? 0.16 : 0,
    });
  }

  // ---- 6. Tiny bright droplets drifting and glinting in the mist, spread through the depth of the opening.
  const moteLife: [number, number] = [0.95, 2.1];
  fx.field({
    name: 'motes', sprite: 'mote', at: 0.12, dur: 2.1, rate: motes * k * (flat ? 0.5 : 1), life: moteLife,
    from: { shape: 'box', at: [0, 0.98 * k], w: 1.15 * k, h: 1.15 * k },
    from3d: { shape: 'box', at: [0, 1.04 * k, -0.36 * k], w: 1.05 * k, h: 0.85 * k, d: 0.2 * k },
    dir: -Math.PI / 2, spread: 1.25, tilt: 1.22,
    speed: [0.3 * k * flow, 0.95 * k * flow],
    gravity: 0.06, gravityZ: 0.03, drag: 1.25, dragZ: 1.15,
    flow: { strength: 0.2 * billow * k, scale: 0.4 * k, scroll: 0.65, z: 0.1 * billow * k },
    size: [(flat ? 0.028 : 0.016) * k, (flat ? 0.065 : 0.042) * k],
    sizeOver: keys([0, 0.6], [0.2, 1], [0.7, 0.9], [1, 0.5]),
    alpha: flat ? 1 : 0.85,
    alphaOver: keys([0, 0], [0.14, 1], [0.58, 0.8], [1, 0]),
    color: ['core', 'accent', 'primary'],
    glow: soft ? 0.7 : 0,
  });

  fx.sound('whoosh', { at: 0.1, volume: 0.16, pitch: 0.58 });
  fx.sound('hiss', { at: 0.28, volume: 0.12, pitch: 0.62 });
}

export default defineEffect({
  id: 'smoke.mist-seeping-archway',
  title: 'Mist seeping through stone archway',
  category: 'smoke',
  use: 'Place on the ground at the threshold of a stone archway when cold mist seeps out through the opening and pools in front.',
  find: {
    en: ['mist seeping through stone archway', 'fog pouring through archway', 'vapour through stone arch', 'low mist from stone gate', 'creeping archway fog'],
    zh: ['雾气从石拱门渗出', '石拱门漏雾', '雾漫石拱', '拱门渗出的薄雾'],
  },
  events: ['teleport.in'],
  timing: 'once', duration: DURATION,
  extent: 2.2, extentMax: 3.6, center: [0, 0.3],
  kind: 'fog', objects: ['archway'],
  params: {
    archScale: { default: 1, min: 0.82, max: 1.25, about: 'Overall size of the stone archway and the opening the mist pours through.' },
    density: { default: 1, min: 0.55, max: 1.6, about: 'Thickness and opacity of the seeping mist.' },
    flow: { default: 1, min: 0.5, max: 1.65, about: 'How fast the mist pours through the archway and spreads.' },
    spill: { default: 1, min: 0.45, max: 1.55, about: 'How far the low mist pools and spreads out in front of the archway.' },
    billow: { default: 1, min: 0.4, max: 1.7, about: 'Turbulence and curling eddies inside the mist.' },
    puffs: { default: 14, min: 6, max: 26, about: 'Billowing mist puffs emerging through the opening per second.' },
    wisps: { default: 3, min: 1, max: 5, about: 'Number of curling wisps drawn out through the archway.' },
    motes: { default: 12, min: 4, max: 24, about: 'Tiny glinting droplets drifting in the mist per second.' },
  },
  variants: {
    heavyRoll: {
      about: 'A dense cold bank rolls out fast and floods the floor in front of the archway.',
      colors: ['#cfe4ef', '#7ea3b8', '#f3fbff'],
      params: { density: 1.45, billow: 1.4, flow: 1.35, spill: 1.4, puffs: 22 },
    },
    thinOoze: {
      about: 'A thin slow tendril of mist oozes through the archway and barely spreads.',
      colors: ['#e6eef5', '#95a8b8', '#ffffff'],
      params: { density: 0.65, flow: 0.58, spill: 0.5, billow: 0.55, puffs: 7, wisps: 1, motes: 5 },
    },
    bogMiasma: {
      about: 'A sickly green bog mist curls heavily out of the archway.',
      colors: ['#b9e36b', '#476b3f', '#f2ffc2'],
      params: { density: 1.35, billow: 1.55, flow: 1.2, puffs: 20, wisps: 4 },
    },
    bareMist: {
      about: 'Mist pours through an empty gap with no stone archway, for places that already have their own gate.',
      parts: { archway: { off: true } },
      params: { density: 1.1, spill: 1.15 },
    },
  },
  build,
});
