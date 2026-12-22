import { defineEffect, fade, keys, TAU } from '../../core/index.ts';
import type { MeshSpec, Vec2 } from '../../core/index.ts';
import { woodenBall, woodenRosette, woodenBoss, ballRim, floorGlow, ballShadow } from '../../shapes/wooden-ball-rim.ts';

type Params = 'radius' | 'tilt' | 'rings' | 'thickness' | 'halo' | 'pulse' | 'beats' | 'reach' | 'motes';

const COLLAR_HALF = 0.085;
const COLLAR_BULGE = 0.055;
const GROOVE_HALF = 0.038;
const GROOVE_DEPTH = 0.1;

/** Closed circle outline of `n` points for an extruded solid. */
function circleOutline(n: number, radius: number): Vec2[] {
  const pts: Vec2[] = [];
  for (let i = 0; i < n; i += 1) {
    const a = (i / n) * TAU;
    pts.push([Number((Math.cos(a) * radius).toFixed(4)), Number((Math.sin(a) * radius).toFixed(4))]);
  }
  return pts;
}

/** Scalloped outline of `petals` rounded lobes for the carved medallion. */
function rosetteOutline(n: number, base: number, lobe: number, petals: number): Vec2[] {
  const pts: Vec2[] = [];
  for (let i = 0; i < n; i += 1) {
    const a = (i / n) * TAU;
    const rr = base + lobe * Math.cos(a * petals);
    pts.push([Number((Math.cos(a) * rr).toFixed(4)), Number((Math.sin(a) * rr).toFixed(4))]);
  }
  return pts;
}

const ROSETTE_BASE = 0.38;
const ROSETTE_LOBE = 0.035;
const ROSETTE_PETALS = 8;
const ROSETTE: MeshSpec['geometry'] = {
  kind: 'extrude', outline: rosetteOutline(40, ROSETTE_BASE, ROSETTE_LOBE, ROSETTE_PETALS), depth: 0.22, bevel: 0.045,
};
const BOSS_RADIUS = 0.165;
const BOSS: MeshSpec['geometry'] = { kind: 'extrude', outline: circleOutline(20, BOSS_RADIUS), depth: 0.3, bevel: 0.03 };

/** Latitudes of the incised turned rings on the unit ball: `rings` grooves on each side of the collar. */
function grooveLatitudes(rings: number): number[] {
  const n = Math.max(1, Math.min(4, Math.round(rings)));
  const out: number[] = [];
  for (let k = 0; k < n; k += 1) {
    const h = 0.28 + (0.5 * (k + 0.5)) / n;
    out.push(-h, h);
  }
  return out;
}

/**
 * A turned wooden ball as a lathe solid of unit radius: a sphere cut with paired incised rings and a raised
 * equatorial collar. Heights run 0 (bottom, radius 0) to 2 (top, radius 0), so the ball rests on the local origin.
 */
function ballSolid(rings: number): MeshSpec['geometry'] {
  const lat = grooveLatitudes(rings);
  const near = (z: number): boolean => {
    if (Math.abs(z - 1) < COLLAR_HALF + 0.015) return true;
    for (const g of lat) if (Math.abs(z - (1 + g)) < GROOVE_HALF * 1.35) return true;
    return false;
  };
  const zs: number[] = [];
  for (let i = 0; i <= 10; i += 1) {
    const z = i / 5;
    if (z <= 0 || z >= 2 || !near(z)) zs.push(z);
  }
  for (const f of [-1, -0.5, 0, 0.5, 1]) zs.push(1 + f * COLLAR_HALF);
  for (const g of lat) {
    const z = 1 + g;
    zs.push(z - GROOVE_HALF, z, z + GROOVE_HALF);
  }
  zs.sort((a, b) => a - b);
  const out: Vec2[] = [];
  for (const raw of zs) {
    const z = Math.max(0, Math.min(2, raw));
    const last = out[out.length - 1];
    if (!last || z - last[1] >= 0.004) {
      let r = Math.sqrt(Math.max(0, 1 - (z - 1) * (z - 1)));
      const c = Math.abs(z - 1) / COLLAR_HALF;
      if (c < 1) r *= 1 + COLLAR_BULGE * (1 - c * c);
      for (const g of lat) {
        const dz = Math.abs(z - (1 + g));
        if (dz < GROOVE_HALF) r *= 1 - GROOVE_DEPTH * (1 - dz / GROOVE_HALF);
      }
      if (z <= 0 || z >= 2) r = 0;
      out.push([Number(r.toFixed(4)), Number(z.toFixed(4))]);
    }
  }
  return { kind: 'lathe', profile: out, segments: 20 };
}

export default defineEffect({
  id: 'light.wooden-ball-rim-pulse',
  title: 'Wooden ball pulsing rim light',
  category: 'light',
  use: 'Centre on a resting wooden ball to wrap its circular silhouette in a pulsing rim light, then stop when it dims.',
  find: {
    en: ['wooden ball pulsing rim light', 'glowing wooden sphere rim', 'pulsing rim light on wooden orb', 'warm halo around wooden ball'],
    zh: ['木球脉动边缘光', '木质圆球轮廓脉冲光', '木球轮廓发光', '木球暖色光环脉冲'],
  },
  events: ['objective', 'ui.target'],
  timing: 'loop',
  duration: 2,
  release: 0.6,
  extent: 2.0,
  extentMax: 2.55,
  center: [0, 0.32],
  kind: 'rim',
  objects: ['ball'],
  params: {
    radius: { default: 0.72, min: 0.5, max: 0.9, about: 'Radius of the wooden ball in units.' },
    tilt: { default: 0.42, min: 0.12, max: 0.78, about: 'Lean of the ball turned axis in radians.' },
    rings: { default: 2, min: 1, max: 4, about: 'Number of turned grooves cut into each half of the ball.' },
    thickness: { default: 0.085, min: 0.045, max: 0.15, about: 'Thickness of the bright rim band as a share of the ball radius.' },
    halo: { default: 0.55, min: 0.28, max: 0.95, about: 'Reach of the soft glow beyond the silhouette in units.' },
    pulse: { default: 0.78, min: 0.25, max: 0.95, about: 'How far the rim dims between beats; 0 is a steady light.' },
    beats: { default: 1, min: 1, max: 3, about: 'Whole pulses of the rim light per two second cycle.' },
    reach: { default: 1.5, min: 1.05, max: 2.0, about: 'Radius of the warm light pool on the floor in units.' },
    motes: { default: 10, min: 3, max: 22, about: 'Warm motes drifting off the rim per second.' },
  },
  variants: {
    amberEmber: {
      about: 'Deep amber wood with quick warm pulses and a thick glowing rim.',
      colors: ['#ffa43a', '#b4531c', '#ffe39a', '#fffbe8'],
      params: { beats: 2, pulse: 0.9, thickness: 0.115, halo: 0.7, motes: 16 },
    },
    moonSilver: {
      about: 'A calm silvery-blue halo breathes slowly around a pale wooden ball.',
      colors: ['#9cc4ff', '#31448f', '#d9edff', '#f7fcff'],
      params: { pulse: 0.4, thickness: 0.06, halo: 0.9, motes: 5, tilt: 0.26, reach: 1.85 },
      speed: 0.8,
    },
    bareAura: {
      about: 'Only the pulsing rim and its floor light, to wrap your own wooden ball.',
      objects: false,
      params: { halo: 0.85, thickness: 0.1, reach: 1.8, motes: 8, pulse: 0.7 },
    },
    feverBeat: {
      about: 'A big fast red-orange flare hammering three pulses per cycle.',
      colors: ['#ff4a2c', '#7d1936', '#ffb345', '#fff1c4'],
      params: { radius: 0.86, tilt: 0.68, rings: 3, beats: 3, pulse: 0.94, thickness: 0.14, halo: 0.8, reach: 1.9, motes: 20 },
    },
  },
  build(fx) {
    const { radius: R, tilt, rings, thickness, halo, pulse: depth, beats, reach, motes } = fx.p as Record<Params, number>;
    const calm = fx.reduced;
    const cycles = calm ? 1 : Math.round(beats);
    const swing = calm ? depth * 0.32 : depth;
    const phase = fx.rand.angle();
    const grain = fx.rand.next() * 9;
    const ringCount = Math.max(1, Math.min(4, Math.round(rings)));
    // Pulse envelope over the loop: 1 at the peak (u = 0), dimming by `swing` at the trough.
    const beat = (u: number): number => 1 - swing * (0.5 - 0.5 * Math.cos(TAU * cycles * u));
    const waveAt = (u: number): number => {
      const p = cycles * u;
      return p - Math.floor(p);
    };
    const lobe = (u: number): number => phase + 0.38 * Math.sin(TAU * cycles * u);
    const rimWave = (u: number): number => {
      const w = waveAt(u);
      return (1 - w) * (0.3 + 0.7 * beat(u));
    };
    const poolRing = (u: number): number => 0.44 + 0.44 * waveAt(u);
    const poolRingA = (u: number): number => {
      const w = waveAt(u);
      return (1 - w) * (0.45 + 0.55 * beat(u));
    };
    // 3D-first: the wooden ball is a lathe solid resting on the floor at the origin, its turned axis leaned by
    // `tilt`; the rim is a camera-facing band on the sphere's own silhouette plane, the warm pool and contact
    // shadow lie on the floor, and the motes peel off the ball's surface in space.

    // ---- contact shadow and warm pool on the floor, under and around the ball's foot
    fx.shape(ballShadow, {
      name: 'ball', space: 'ground', size: R * 1.24, color: 'dark', alpha: 0.62, p: { radius: 0.86 },
    });
    fx.shape(floorGlow, {
      name: 'pool', space: 'ground', size: reach / 0.9,
      color: 'accent', color2: 'primary', color3: 'secondary', glow: 0.35,
      p: { radius: 0.9, ring: poolRing, width: 0.07, pulse: beat, ringA: poolRingA },
      close: {
        size: keys([0, 1], [0.7, 0.45], [1, 0]),
        p: { pulse: keys([0, 1], [0.6, 1], [1, 0.1]), ringA: keys([0, 1], [0.65, 0], [1, 0]) },
      },
    });

    // ---- the wooden ball: a lathe solid leaning on the floor; flat hosts draw the painted projection instead
    const b = tilt;
    const leanX = -R * Math.sin(b);
    const leanY = R * (1 - Math.cos(b));
    fx.mesh({
      name: 'ball', geometry: ballSolid(ringCount), size: R, pos: [leanX, 0, leanY], tilt: b, rot: 0, variation: 0,
      color: 'primary', color2: 'secondary', color3: 'accent', rim: 0.38, emissive: 0.02,
      fallback: {
        shape: woodenBall,
        spec: {
          pos: [0, R], size: R / 0.9,
          color: 'primary', color2: 'secondary', color3: 'accent', glow: 0,
          p: { radius: 0.9, tilt: b, rings: ringCount, pulse: beat, phase: lobe, grain },
        },
      },
    });
    // ---- the carved rosette and its centre knob on the ball's front side: asymmetric relief that turns with
    // the camera, so the sphere reads as a solid wooden prop from any side
    fx.mesh({
      name: 'ball', geometry: ROSETTE, size: R, pos: [0, -R * 0.9, R], rot: Math.PI, tilt: 0, variation: 0,
      color: 'primary', color2: 'secondary', color3: 'accent', rim: 0.45, emissive: 0.02,
      fallback: {
        shape: woodenRosette,
        spec: {
          pos: [0, R], size: R * 0.44,
          color: 'primary', color2: 'secondary', glow: 0,
          p: { radius: ROSETTE_BASE / 0.44, lobe: ROSETTE_LOBE / 0.44, petals: ROSETTE_PETALS, phase: lobe, grain },
        },
      },
    });
    fx.mesh({
      name: 'ball', geometry: BOSS, size: R, pos: [0, -R * 0.95, R], rot: Math.PI, tilt: 0, variation: 0,
      color: 'primary', color2: 'secondary', color3: 'accent', rim: 0.5, emissive: 0.03,
      fallback: {
        shape: woodenBoss,
        spec: {
          pos: [0, R], size: (R * BOSS_RADIUS) / 0.82,
          color: 'primary', color2: 'secondary', glow: 0,
          p: { radius: 0.82, phase: lobe, grain },
        },
      },
    });

    // ---- the pulsing rim light hugging the ball's circular silhouette, on the sphere's centre plane
    fx.shape(ballRim, {
      name: 'rim', pos: [0, R, 0], size: R + halo,
      color: 'core', color2: 'accent', color3: 'secondary', glow: 0.55,
      p: {
        radius: R / (R + halo), thickness, pulse: beat, phase: lobe, wobble: 0.24,
        wave: waveAt, ringA: rimWave, glow: 1,
      },
      close: {
        size: keys([0, 1], [0.72, 0.35], [1, 0]),
        p: { pulse: keys([0, 1], [0.65, 1], [1, 0.1]), ringA: keys([0, 1], [0.6, 0], [1, 0]) },
      },
    });
    fx.light({
      name: 'rim', color: 'accent', radius: reach * 1.05, pos: [0, R, 0.25],
      intensity: (u: number) => fx.intensity * (0.28 + 0.45 * beat(u)),
    });

    // ---- warm motes peeling off the ball's surface in space and drifting upward
    fx.field({
      name: 'motes', sprite: 'mote', rate: motes * fx.intensity, life: [0.55, 0.95],
      from3d: { shape: 'sphere', at: [0, R, 0], r: R * 1.04 },
      speed: [0.18, 0.55], drag: 1.3, gravity: -0.4,
      size: [0.05, 0.095], sizeOver: keys([0, 0.5], [0.18, 1], [0.78, 0.85], [1, 0]),
      alphaOver: fade(0.1, 0.5),
      color: ['core', 'primary', 'secondary'], glow: 0.8,
    });

    fx.sound('chime', { volume: 0.16, pitch: 0.66 });
  },
});
