import { defineEffect, keys, TAU } from '../../core/index.ts';
import type { Fx, Particle } from '../../core/index.ts';
import { disc, ring } from '../../shapes/basic.ts';
import { sleepingFace, sleepingHair } from '../../shapes/sleeping-pillows.ts';

type Params = 'count' | 'radius' | 'cushionSize' | 'slant' | 'turns' | 'bob' | 'headSize' | 'glow' | 'breath' | 'sparkles';

type Solid = { kind: 'custom'; positions: readonly number[]; indices: readonly number[]; normals: readonly number[] };

/**
 * A plump cushion solid: local X - right, local Y - away (thickness), local Z - up.
 * Three radial rings on each face, a puffed superellipse outline with soft corner tips, a pinched rim.
 */
function cushionSolid(segments: number): Solid {
  const positions: number[] = [];
  const indices: number[] = [];
  const rho = [0.42, 0.76, 1] as const;
  const thick = 0.5;
  const wideX = 1.18;
  const wideZ = 0.9;
  const push = (x: number, y: number, z: number): number => {
    positions.push(x, y, z);
    return positions.length / 3 - 1;
  };
  const puff = (r: number): number => thick * Math.pow(Math.max(0, 1 - r * r), 0.62);
  // A soft tufted dimple in the middle of each face, so the cushion reads as a pillow.
  const frontCentre = push(0, thick * 0.74, 0);
  const backCentre = push(0, -thick * 0.74, 0);
  const front: number[][] = [];
  const back: number[][] = [];
  for (const r of rho) {
    const fr: number[] = [];
    const br: number[] = [];
    const h = puff(r);
    for (let i = 0; i < segments; i += 1) {
      const t = (i / segments) * TAU;
      const c = Math.cos(t);
      const s = Math.sin(t);
      const base = 1 / Math.pow(Math.pow(Math.abs(c), 2.4) + Math.pow(Math.abs(s), 2.4), 1 / 2.4);
      const edge = base * (1 - 0.06 * Math.cos(4 * t));
      const x = edge * c * wideX * r;
      const z = edge * s * wideZ * r;
      fr.push(push(x, h, z));
      br.push(push(x, -h, z));
    }
    front.push(fr);
    back.push(br);
  }
  const tri = (a: number, b: number, c: number, wantY: number): void => {
    const ax = positions[a * 3]!, ay = positions[a * 3 + 1]!, az = positions[a * 3 + 2]!;
    const bx = positions[b * 3]!, by = positions[b * 3 + 1]!, bz = positions[b * 3 + 2]!;
    const cx = positions[c * 3]!, cy = positions[c * 3 + 1]!, cz = positions[c * 3 + 2]!;
    const ny = (bz - az) * (cx - ax) - (bx - ax) * (cz - az);
    if (ny * wantY < 0) indices.push(a, c, b);
    else indices.push(a, b, c);
  };
  const f0 = front[0]!, b0 = back[0]!;
  for (let i = 0; i < segments; i += 1) {
    const j = (i + 1) % segments;
    tri(frontCentre, f0[i]!, f0[j]!, 1);
    tri(backCentre, b0[i]!, b0[j]!, -1);
  }
  for (let r = 0; r < rho.length - 1; r += 1) {
    const fa = front[r]!, fb = front[r + 1]!;
    const ba = back[r]!, bb = back[r + 1]!;
    for (let i = 0; i < segments; i += 1) {
      const j = (i + 1) % segments;
      tri(fa[i]!, fa[j]!, fb[j]!, 1);
      tri(fa[i]!, fb[j]!, fb[i]!, 1);
      tri(ba[i]!, ba[j]!, bb[j]!, -1);
      tri(ba[i]!, bb[j]!, bb[i]!, -1);
    }
  }
  // Smooth normals: sum each vertex's adjacent face normals.
  const sum = new Array<number>(positions.length).fill(0);
  for (let t = 0; t < indices.length; t += 3) {
    const ia = indices[t]!, ib = indices[t + 1]!, ic = indices[t + 2]!;
    const ax = positions[ia * 3]!, ay = positions[ia * 3 + 1]!, az = positions[ia * 3 + 2]!;
    const bx = positions[ib * 3]!, by = positions[ib * 3 + 1]!, bz = positions[ib * 3 + 2]!;
    const cx = positions[ic * 3]!, cy = positions[ic * 3 + 1]!, cz = positions[ic * 3 + 2]!;
    const nx = (by - ay) * (cz - az) - (bz - az) * (cy - ay);
    const ny = (bz - az) * (cx - ax) - (bx - ax) * (cz - az);
    const nz = (bx - ax) * (cy - ay) - (by - ay) * (cx - ax);
    for (const k of [ia, ib, ic]) {
      sum[k * 3] = (sum[k * 3] ?? 0) + nx;
      sum[k * 3 + 1] = (sum[k * 3 + 1] ?? 0) + ny;
      sum[k * 3 + 2] = (sum[k * 3 + 2] ?? 0) + nz;
    }
  }
  const normals = new Array<number>(positions.length).fill(0);
  for (let v = 0; v < positions.length / 3; v += 1) {
    const x = sum[v * 3]!, y = sum[v * 3 + 1]!, z = sum[v * 3 + 2]!;
    const len = Math.hypot(x, y, z) || 1;
    normals[v * 3] = x / len;
    normals[v * 3 + 1] = y / len;
    normals[v * 3 + 2] = z / len;
  }
  return { kind: 'custom', positions, indices, normals };
}

const CUSHION = cushionSolid(12);
const TONES = ['primary', 'accent', 'secondary', 'accent'] as const;
const PERIOD = 4;
// Height of the sleeping head in effect units (origin on the floor under the sleeper).
const HEAD_REST = 1.04;
// Flat hosts draw ground meshes foreshortened by cos(30 deg); this ring height puts the orbit ring on the head in 2D too.
const FLOOR = 0.866;
const RING_REST = HEAD_REST / FLOOR;

/** Shared builder for the normal and reduced-motion plays; calm holds the orbit still in a gentle sway. */
function draw(fx: Fx<Params>, calm: boolean): void {
  const p = fx.p as Record<Params, number>;
  const k = Math.sqrt(fx.intensity);
  const flat = fx.look.solid > 0;
  const n = Math.max(3, Math.min(6, Math.round(p.count)));
  const R = p.radius * k;
  const ringY = RING_REST * k;
  const headY = HEAD_REST * k;
  const headSize = p.headSize * k;
  const sizeBase = p.cushionSize * k;
  const slant = p.slant;
  const cosS = Math.cos(slant);
  const sinS = Math.sin(slant);
  const turns = Math.max(1, Math.round(p.turns));
  const motion = calm ? 1 : 0;
  const phase0 = fx.rand.next() * TAU;
  const closeShape = { size: keys([0, 1], [0.22, 1.02], [0.86, 0], [1, 0]) };
  const closeMesh = { size: keys([0, 1], [0.28, 1.04], [0.86, 0], [1, 0]) };

  // The sleeper breathes slowly: two soft breaths per loop.
  const breathWave = (u: number): number => Math.sin(TAU * 2 * u);
  const breathAmp = p.breath * (calm ? 0.7 : 1);
  const breathAt = (u: number): number => 1 + breathAmp * breathWave(u);
  const headLift = (u: number): number => headY + 0.22 * breathAmp * k * breathWave(u);

  // ---- Floor contact: a soft shadow under the sleeper and its orbit.
  fx.shape(disc, {
    name: 'shadow', space: 'ground', pos: [0, 0, 0.012],
    size: [R * 0.94 + 0.2 * headSize, R * 0.64 + 0.14 * headSize],
    color: 'dark', color2: 'dark', alpha: 0.34, glow: 0,
    p: { radius: 0.86, hole: -0.1, bloom: 0.5 },
    close: closeShape,
  });

  // ---- A dream halo ring standing behind the sleeper.
  fx.shape(ring, {
    name: 'halo', pos: [0, headY, -0.48] as [number, number, number], facing: 'upright',
    size: p.glow * k, color: 'accent', color2: 'primary', color3: 'secondary',
    alpha: 0.82, glow: flat ? 0.2 : 0.72,
    p: { radius: 0.74, width: (u: number) => 0.075 + 0.02 * Math.sin(TAU * 2 * u + 0.7), bloom: 0.9 },
    close: closeShape,
  });

  // ---- The sleeping head (object): back hair at a distance, the face just in front, both standing upright.
  fx.shape(sleepingHair, {
    name: 'sleeper', pos: (u: number): [number, number, number] => [0, headLift(u) + 0.05 * headSize, -0.22], facing: 'upright',
    size: (u: number) => headSize * 1.26 * breathAt(u),
    color: 'secondary', color2: 'primary', color3: 'accent', glow: flat ? 0.04 : 0.1, alpha: 1,
    p: { curl: 1 },
    close: closeShape,
  });
  fx.shape(sleepingFace, {
    name: 'sleeper', pos: (u: number): [number, number, number] => [0, headLift(u), 0], facing: 'upright',
    size: (u: number) => headSize * breathAt(u),
    color: 'primary', color2: 'secondary', color3: 'accent', glow: flat ? 0 : 0.05, alpha: 1,
    p: { blush: 0.45, smile: 1 },
    close: closeShape,
  });

  // ---- The glowing pillows: solid puffed cushions orbiting the sleeper on a slanted ring in space.
  for (let i = 0; i < n; i += 1) {
    const phase = phase0 + (TAU * i) / n + fx.rand.range(-0.22, 0.22);
    const sizeJ = 0.84 + 0.28 * fx.rand.next();
    const wobblePhase = fx.rand.next() * TAU;
    const sizeI = sizeBase * sizeJ;
    const tone = TONES[i % TONES.length]!;
    const angleAt = (u: number): number => phase
      + (calm ? 0.2 * Math.sin(TAU * u + phase) : TAU * turns * u)
      + 0.055 * Math.sin(TAU * 2 * u + phase);
    const posAt = (u: number): [number, number, number] => {
      const a = angleAt(u);
      const bob = p.bob * k * Math.sin(TAU * 2 * u + wobblePhase) * (calm ? 0.35 : 1);
      return [R * Math.cos(a), R * Math.sin(a) * cosS, ringY + R * Math.sin(a) * sinS + bob];
    };
    const yawAt = (u: number): number => {
      const a = angleAt(u);
      return (calm ? 0.25 : 1) * (0.34 * Math.sin(a + wobblePhase) + 0.1 * Math.cos(2 * a + wobblePhase));
    };
    const rollAt = (u: number): number => {
      const a = angleAt(u);
      return (calm ? 0.22 : 1) * (0.24 * Math.cos(a + wobblePhase) + 0.06 * Math.sin(2 * a + wobblePhase * 0.5));
    };
    fx.mesh({
      name: 'pillows', geometry: CUSHION, count: 1, variation: 0,
      pos: posAt, size: sizeI, rot: yawAt, tilt: rollAt,
      color: tone, color2: 'secondary', color3: 'core',
      emissive: flat ? 0.34 : 0.6, rim: 0.85, alpha: 1,
      close: closeMesh,
      fallback: 'none',
    });
  }

  // ---- Sleep motes drifting up around the ring, fanned through space with depthOffset.
  if (p.sparkles > 0) {
    fx.sprites({
      name: 'sparkles', sprite: 'mote',
      rate: p.sparkles * fx.intensity * (calm ? 0.55 : 1),
      life: [1, 2],
      from: { shape: 'ring', r: R * 0.78, at: [0, headY] },
      speed: [0.02, 0.14], gravity: -0.07, drag: 0.7,
      size: [0.048 * k, 0.095 * k],
      sizeOver: flat
        ? keys([0, 0.42], [0.16, 1], [0.74, 0.74], [1, 0])
        : keys([0, 0.18], [0.2, 1], [1, 0.2]),
      alphaOver: flat ? undefined : keys([0, 0.12], [0.12, 1], [0.68, 0.9], [1, 0]),
      wobble: calm ? undefined : { amp: 0.07, freq: 1.25 },
      depthOffset: (pt: Readonly<Particle>) => (pt.r[3] - 0.5) * 1.7 + 0.3 * Math.sin(pt.age * 2.2 + pt.r[1] * TAU),
      color: ['core', 'accent', 'primary'], glow: 0.95,
      close: { size: keys([0, 1], [0.35, 1], [0.9, 0]) },
    });
  }

  fx.light({
    name: 'halo', color: 'primary', radius: R * 1.9,
    intensity: (u: number) => (0.5 + 0.16 * breathWave(u)) * (calm ? 0.85 : 1),
    pos: [0, headY, 0] as [number, number, number],
    close: { alpha: keys([0, 1], [0.25, 1], [0.85, 0], [1, 0]) },
  });
  fx.sound('shimmer', { loop: true, volume: calm ? 0.1 : 0.18, pitch: 1.16 });
}

export default defineEffect({
  id: 'ambient.pillow-orbit',
  title: 'Glowing pillows orbit a sleeping head',
  category: 'ambient',
  use: 'Play at a sleeping character to ring their head with glowing cushions that circle slowly while they breathe.',
  find: {
    en: ['glowing pillows orbiting sleeping head', 'glowing cushions circle sleeping head', 'pillows orbit sleeper', 'dream pillow halo', 'sleeping head cushion orbit'],
    zh: ['发光枕头绕着睡着的头转', '枕头环绕睡眠', '梦境枕环', '睡着的头与发光抱枕'],
  },
  events: ['debuff.sleep'],
  timing: 'loop', duration: PERIOD, release: 0.65, attack: 0.25,
  extent: 1.75, extentMax: 2.15, center: [0, 1],
  kind: 'orbit', objects: ['pillows', 'sleeper'],
  params: {
    count: { default: 4, min: 3, max: 6, about: 'Number of glowing pillows orbiting the sleeper.' },
    radius: { default: 1.18, min: 0.9, max: 1.4, about: 'Radius of the orbit around the head in units.' },
    cushionSize: { default: 0.4, min: 0.28, max: 0.52, about: 'Half-width of each glowing pillow in units.' },
    slant: { default: 0.3, min: 0.06, max: 0.36, about: 'Tilt of the orbit plane out of the horizontal in radians; higher tilts lift the far pillows.' },
    turns: { default: 1, min: 1, max: 2, about: 'Whole laps the pillows make around the head per loop.' },
    bob: { default: 0.08, min: 0, max: 0.12, about: 'How far each pillow bobs up and down in units; 0 for a steady ring.' },
    headSize: { default: 0.68, min: 0.54, max: 0.82, about: 'Size of the sleeping head in units.' },
    glow: { default: 1.25, min: 0.85, max: 1.6, about: 'Reach of the halo ring behind the sleeper.' },
    breath: { default: 0.04, min: 0, max: 0.08, about: 'How much the sleeper swells with each slow breath; 0 for still.' },
    sparkles: { default: 16, min: 0, max: 34, about: 'Sleep motes drifting up around the head per second; 0 for none.' },
  },
  variants: {
    lullaby: {
      about: 'A slow rose-gold ring of three soft pillows drifting close around the sleeper.',
      colors: ['#ffd1a8', '#b45a7a', '#fff2d6'], speed: 0.72,
      params: { count: 3, radius: 0.98, cushionSize: 0.44, slant: 0.2, bob: 0.06, glow: 1.12, sparkles: 10 },
    },
    nightlight: {
      about: 'A warm amber nightlight of five larger pillows glowing wide around the sleeper.',
      colors: ['#ffd27a', '#a85a22', '#fff6c8'],
      params: { count: 5, radius: 1.3, cushionSize: 0.44, glow: 1.55, sparkles: 22 },
    },
    starlit: {
      about: 'A cool star-blue halo that makes two quick turns per loop, shedding a thick drift of motes.',
      colors: ['#9fe6ff', '#3d4fb8', '#eaf7ff'],
      params: { turns: 2, slant: 0.36, sparkles: 32, glow: 1.4, bob: 0.11 },
    },
    mini: {
      about: 'A small compact version for a tiny sleeping creature.',
      scale: 0.72,
      params: { count: 3, radius: 0.92, cushionSize: 0.32, headSize: 0.58, glow: 0.95, bob: 0.05 },
    },
  },
  build(fx) { draw(fx, false); },
  reduced(fx) { draw(fx, true); },
});
