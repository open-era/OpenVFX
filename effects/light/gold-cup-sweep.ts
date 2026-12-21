import { clamp01, defineEffect, keys, lerp, type Fx, type Role, type Vec2, type Vec3 } from '../../core/index.ts';
import { goldCupSweep, cupGlint } from '../../shapes/gold-cup-sweep.ts';

type Params = 'radius' | 'width' | 'tilt' | 'handles' | 'duration' | 'glint' | 'static';

// Monotonic bottom-to-top profile of the trophy cup (foot, fluted stem, knot, bowl, rolled lip).
const CUP_PROFILE: readonly Vec2[] = [
  [0, -0.745],
  [0.37, -0.745],
  [0.29, -0.565],
  [0.145, -0.49],
  [0.08, -0.34],
  [0.078, -0.28],
  [0.142, -0.235],
  [0.078, -0.19],
  [0.078, -0.09],
  [0.24, -0.02],
  [0.39, 0.12],
  [0.468, 0.28],
  [0.492, 0.44],
  [0.502, 0.54],
  [0.545, 0.585],
  [0.545, 0.635],
  [0.49, 0.655],
  [0, 0.655],
];
const CUP_GEOMETRY = { kind: 'lathe' as const, profile: CUP_PROFILE, segments: 14 };
// Thin dark recessed mouth cap sitting at the top of the lip (invisible edge-on in 2D, hollow bowl interior in 3D).
const MOUTH_CAP_GEOMETRY = {
  kind: 'lathe' as const,
  profile: [[0, 0.656], [0.44, 0.656], [0.44, 0.66], [0, 0.66]] as readonly Vec2[],
  segments: 14,
};

function handleOutline(h: number, side: -1 | 1): readonly Vec2[] {
  const out: Vec2[] = [];
  const steps = 8;
  const thick = 0.042;
  const yScale = 0.2 / h;
  const rOut = h + thick;
  const rIn = Math.max(0.035, h - thick);
  // Slightly lifted so gl2's 0.866x silhouette squash keeps the mesh tucked inside the painted handle.
  for (let i = 0; i <= steps; i += 1) {
    const a = lerp(1.72, -1.72, i / steps);
    out.push([side * (0.48 + rOut * Math.cos(a)), 0.34 + rOut * yScale * Math.sin(a)]);
  }
  for (let i = steps; i >= 0; i -= 1) {
    const a = lerp(1.72, -1.72, i / steps);
    out.push([side * (0.48 + rIn * Math.cos(a)), 0.34 + rIn * yScale * Math.sin(a)]);
  }
  return out;
}

function trophy(fx: Fx<Params>, calm: boolean) {
  const p = fx.p as Record<Params, number>;
  const radius = p.radius * Math.sqrt(fx.intensity);
  const jitter = fx.rand.range(-0.08, 0.08);
  const grow = keys([0, 0], [0.13, calm ? 1 : 1.07], [0.22, 1], [0.75, 1], [0.94, 0]);
  const size = (u: number) => radius * grow(u);
  // Lift the cup so its base foot rests cleanly on the floor plane (z = 0 in three.js).
  const baseY = 0.745 * radius;
  const noise = keys([0, p.static], [0.13, p.static], [0.39, 0]);
  const start = 0.39 + 0.14 * p.static;
  const geometry = { handles: p.handles, noise };
  const cupColor2: Role = fx.recoloured('cup') ? 'secondary' : 'core';
  const cupColor3: Role = fx.recoloured('cup') ? 'accent' : 'light';
  const meshBase = {
    name: 'cup', dur: 1.8, variation: 0, rot: 0, size,
    color: 'gold' as const, color2: cupColor2, color3: cupColor3,
    fallback: 'none' as const,
  };

  // Sculpted 3D lathe chalice + two solid extruded C-handles + recessed mouth + proud star emblem.
  fx.mesh({
    ...meshBase, pos: [0, 0, baseY], geometry: CUP_GEOMETRY,
    rim: 0.85, emissive: 0.24,
  });
  for (const side of [-1, 1] as const) {
    fx.mesh({
      ...meshBase, pos: [0, 0, baseY],
      geometry: { kind: 'extrude', outline: handleOutline(p.handles, side), depth: 0.09 },
      rim: 0.8, emissive: 0.2,
    });
  }
  fx.mesh({
    name: 'cup', dur: 1.8, variation: 0, rot: 0, pos: [0, 0, baseY], size,
    geometry: MOUTH_CAP_GEOMETRY,
    color: 'secondary', color2: 'dark', color3: 'gold',
    rim: 0.2, emissive: 0.05, fallback: 'none',
  });
  // Detailed 2D face sits at z = 0 (inside the solid bowl in three.js, full painted shading in 2D).
  fx.shape(goldCupSweep, {
    name: 'cup', dur: 1.8, facing: 'upright', pos: [0, baseY, 0], size, color: 'gold',
    color2: cupColor2, color3: cupColor3, glow: 0, p: geometry,
  });
  if (p.static > 0) {
    fx.shape(goldCupSweep, {
      name: 'static', dur: 1.8, facing: 'upright', pos: [0, baseY, 0.56 * radius], size, color: 'secondary', color2: 'accent',
      glow: 0, p: { ...geometry, pass: 2 },
    });
  }
  fx.shape(goldCupSweep, {
    name: 'sheen', dur: 1.8, facing: 'upright', pos: [0, baseY, 0.02], size, color: 'core', color2: 'secondary', glow: 0.85,
    alpha: calm ? 0.42 : 1,
    p: { ...geometry, pass: 1, band: p.width, tilt: p.tilt,
      sweep: u => (u * 1.8 - start) * 2.4 / p.duration - 1.2 },
  });
  // Curved specular reflection ribbon hugging the front wall of the 3D gold bowl.
  const sweepAt = (u: number): number => (u * 1.8 - start) * 2.4 / p.duration - 1.2;
  fx.ribbon({
    name: 'sheen', dur: 1.8, segments: 14,
    path: (s, u): Vec3 => {
      const sc = size(u);
      const y = lerp(-0.04, 0.62, s);
      const rBowl = Math.max(0.18, 0.49 - 0.19 * (0.36 - Math.min(y, 0.36)) ** 2);
      const x = Math.max(-rBowl * 0.92, Math.min(rBowl * 0.92, sweepAt(u) + y * p.tilt));
      const z = Math.sqrt(Math.max(0.01, rBowl * rBowl - x * x)) + 0.03;
      return [x * sc, baseY + y * sc, z * sc];
    },
    width: u => {
      const sw = sweepAt(u);
      const inCup = clamp01(1 - Math.abs(sw) / 0.62);
      return p.width * 0.48 * size(u) * inCup;
    },
    taper: s => Math.sin(Math.PI * s) ** 0.5,
    color: ['secondary', 'core', 'core'],
    alpha: u => (calm ? 0.36 : 0.88) * keys([0, 1], [0.8, 1], [0.92, 0], [1, 0])(u),
    glow: 0.85,
  });
  for (const side of [-1, 1]) {
    const x = side * 0.46;
    const at = start + (1.2 + x - p.tilt * 0.6) * p.duration / 2.4;
    fx.shape(cupGlint, {
      name: 'glints', at: at - 0.11, dur: 0.39,
      pos: u => {
        const scale = size((at - 0.11 + 0.39 * u) / 1.8);
        return [x * scale, baseY + 0.6 * scale, 0.14 * scale];
      }, color: 'accent', glow: 1,
      size: keys([0, 0], [0.28, radius * p.glint * (calm ? 0.45 : 1)], [1, 0]),
      rot: u => calm ? jitter : side * (u - 0.28) + jitter,
    });
  }
  fx.sound('sweep', { at: start, volume: 0.28 });
  fx.sound('sparkle', { at: start + 0.48 * p.duration, volume: 0.5 });
  if (!calm) fx.feel({ at: 0.19, zoom: 0.025 });
}

export default defineEffect({
  id: 'light.gold-cup-sweep',
  title: 'Gold cup light sweep',
  category: 'light',
  use: 'Play at the centre of a victory panel to sweep a gleam over a gold trophy.',
  find: {
    en: ['gold cup light sweep', 'winner trophy shine', 'championship award gleam'],
    zh: ['金杯扫光', '冠军奖杯闪光', '获胜奖励'],
  },
  events: ['victory', 'achievement', 'reward.big'],
  timing: 'once', duration: 1.8, extent: 1.75, center: [0, 1.25], extentMax: 2.65,
  kind: 'sweep', objects: ['cup'],
  params: {
    radius: { default: 1.75, min: 1.1, max: 2.1, about: 'Overall size of the trophy and glints.' },
    width: { default: 0.2, min: 0.11, max: 0.39, about: 'Width of the polished stripe.' },
    tilt: { default: 0.4, min: -0.65, max: 0.65, about: 'Lean of the travelling light.' },
    handles: { default: 0.21, min: 0.14, max: 0.31, about: 'Width of each curved handle.' },
    duration: { default: 0.72, min: 0.42, max: 0.95, about: 'Seconds for the stripe to cross the trophy.' },
    glint: { default: 0.31, min: 0.16, max: 0.46, about: 'Size of the sparkles on the lip.' },
    static: { default: 0, min: 0, max: 1, about: 'Amount of static covering the opening reveal, 0 for none.' },
  },
  variants: {
    staticReveal: { about: 'A gold cup emerges from television static for a surprise win.', params: { static: 1, width: 0.32 } },
    silver: { about: 'A wide silver trophy with a reversed slant for second place.', colors: ['#b2c4da', '#86adf3', '#f2ffff'], params: { handles: 0.31, tilt: -0.6 } },
    miniature: { about: 'A quick small cup for a minor milestone.', speed: 1.3, params: { radius: 1.12, glint: 0.42, width: 0.34 } },
  },
  build(fx) { trophy(fx, false); },
  reduced(fx) { trophy(fx, true); },
});
