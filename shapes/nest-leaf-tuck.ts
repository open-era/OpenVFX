import { defineShape } from '../core/define.ts';

export const liningLeaf = defineShape({
  name: 'nest-lining-leaf',
  about: 'A folded leaf with a trailing stalk, midrib and paired side veins.',
  params: { curl: 0.12 },
  glsl: `vec4 shape(vec2 uv) {
  float x = uv.x * 1.12;
  float y = uv.y * 1.3 - p_curl * (1.0 - x*x);
  float t = clamp((x + 0.61) / 1.52, 0.0, 1.0);
  float wide = pow(max(0.0, sin(3.14159*t)), 0.84) * (0.9 - 0.31*t);
  float blade = max(abs(y) - wide, max(-0.61-x, x-0.91));
  float stalk = max(abs(y) - 0.044, max(-0.95-x, x+0.51));
  float d = min(blade, stalk);
  float ribs = abs(fract((x - abs(y)*0.52 + 0.07)*2.72) - 0.5);
  float veins = fillw(max(ribs-0.089, max(abs(y)-wide*0.86, abs(x-0.05)-0.54)), 0.065);
  vec3 skin = mix(c1, c0, 0.12 + 0.88*smoothstep(-0.03,0.03,y));
  skin = mix(skin, c2, 0.68*veins);
  float spine = max(abs(y)-0.085*(1.0-t*0.68), x-0.78);
  skin = mix(skin, c2, fillw(spine,0.05));
  return vec4(inked(skin, 1.55*d), fillw(d,0.26));
}`,
});

export const twigCup = defineShape({
  name: 'nest-twig-cup',
  about: 'A hollow oval nest with a raised back lip and a rounded underside.',
  params: { rough: 0.02 },
  glsl: `vec4 shape(vec2 uv) {
  float x = uv.x;
  float y = uv.y + p_rough * (sin(17.0*x + PLAY*6.28) + 0.5*sin(31.0*x));
  float bowl = length(vec2(x/0.91, y/(y > 0.0 ? 0.42 : 0.78))) - 1.0;
  float hollow = length(vec2(x/0.77, (y-0.018)/0.284));
  vec3 lining = mix(c0*0.32, c0*0.75, smoothstep(0.32,1.0,hollow));
  vec3 shell = mix(c0*0.64, c1, smoothstep(-0.74,0.43,y));
  shell = mix(shell, c2, 0.56*fillw(abs(hollow-1.13)-0.052,0.07));
  vec3 rgb = mix(lining, shell, smoothstep(0.95,1.03,hollow));
  return vec4(inked(rgb,bowl), fillw(bowl,0.29));
}`,
});

export interface NestCustomSolid {
  readonly kind: 'custom';
  readonly positions: readonly number[];
  readonly indices: readonly number[];
}

type P3 = readonly [number, number, number];

/** Watertight hollow oval bird's nest bowl in local [right, away, height] axes, centered near its rim. */
export function buildNestCupSolid(radius = 1.36, depth = 1, rough = 0.02, segs = 16): NestCustomSolid {
  const positions: number[] = [];
  const indices: number[] = [];
  const add = (p: P3): number => {
    const idx = positions.length / 3;
    positions.push(p[0], p[1], p[2]);
    return idx;
  };
  const tri = (ia: number, ib: number, ic: number, ref: P3): void => {
    const ax = positions[ia * 3] ?? 0, ay = positions[ia * 3 + 1] ?? 0, az = positions[ia * 3 + 2] ?? 0;
    const ux = (positions[ib * 3] ?? 0) - ax, uy = (positions[ib * 3 + 1] ?? 0) - ay, uz = (positions[ib * 3 + 2] ?? 0) - az;
    const vx = (positions[ic * 3] ?? 0) - ax, vy = (positions[ic * 3 + 1] ?? 0) - ay, vz = (positions[ic * 3 + 2] ?? 0) - az;
    const nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
    if (nx * ref[0] + ny * ref[1] + nz * ref[2] >= 0) indices.push(ia, ib, ic);
    else indices.push(ia, ic, ib);
  };

  const rx = radius * 0.88;
  const ry = radius * 0.62;
  // Profile rings: [rScale, zOffset, normalR, normalZ] going from outer bottom up to rim and into hollow floor.
  const profile: readonly (readonly [number, number, number, number])[] = [
    [0.36, -0.74 * depth, 0.2, -1],
    [0.74, -0.54 * depth, 0.72, -0.68],
    [0.98, -0.22 * depth, 0.96, -0.26],
    [1.0, 0.06 * depth, 0.55, 0.83],
    [0.82, 0.06 * depth, -0.6, 0.8],
    [0.64, -0.3 * depth, -0.88, 0.45],
    [0.24, -0.48 * depth, -0.2, 0.98],
  ];
  const rings: number[][] = [];
  for (let r = 0; r < profile.length; r++) {
    const prof = profile[r]!;
    const ids: number[] = [];
    const isRim = r === 3 || r === 4;
    for (let i = 0; i < segs; i++) {
      const a = (i / segs) * Math.PI * 2;
      const ruff = isRim ? rough * 2.2 * (Math.sin(a * 5) + 0.5 * Math.cos(a * 9)) : 0;
      const wob = 1 + (isRim ? 0.03 * Math.sin(a * 7) : 0);
      ids.push(add([Math.cos(a) * rx * prof[0] * wob, Math.sin(a) * ry * prof[0] * wob, prof[1] + ruff]));
    }
    rings.push(ids);
  }
  const outerBottom = add([0, 0, -0.78 * depth]);
  const innerFloor = add([0, 0, -0.48 * depth]);
  const firstRing = rings[0]!;
  const lastRing = rings[rings.length - 1]!;
  for (let i = 0; i < segs; i++) {
    const k = (i + 1) % segs;
    const aMid = ((i + 0.5) / segs) * Math.PI * 2;
    const ca = Math.cos(aMid), sa = Math.sin(aMid);
    tri(outerBottom, firstRing[k]!, firstRing[i]!, [0, 0, -1]);
    for (let r = 0; r < profile.length - 1; r++) {
      const p0 = profile[r]!, p1 = profile[r + 1]!;
      const nr = (p0[2] + p1[2]) * 0.5;
      const nz = (p0[3] + p1[3]) * 0.5;
      const ref: P3 = [ca * nr, sa * nr, nz];
      const r0 = rings[r]!, r1 = rings[r + 1]!;
      tri(r0[i]!, r0[k]!, r1[k]!, ref);
      tri(r0[i]!, r1[k]!, r1[i]!, ref);
    }
    tri(innerFloor, lastRing[i]!, lastRing[k]!, [0, 0, 1]);
  }
  return { kind: 'custom', positions, indices };
}
