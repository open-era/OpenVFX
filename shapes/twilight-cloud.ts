import { defineShape } from '../core/index.ts';

// The three passes share a silhouette so that the light also works without the cloud.
export const twilightCloud = defineShape({
  name: 'twilight-cloud',
  about: 'A bank of overlapping billows with a moving backlight on its upper edge.',
  params: { paint: 0, pass: 0, breadth: 0.8, height: 1, thickness: 0.04, reach: 0.14, phase: 0.5, drift: 0.02, folds: 0.02 },
  glsl: `vec4 shape(vec2 uv) {
    vec2 q = vec2(uv.x / p_breadth, uv.y / p_height);
    float breeze = sin(PLAY * 6.283 + U * 3.2);
    q.x -= p_drift * breeze;
    float h = p_folds * sin(17.0*q.x + 3.0*q.y + 4.0*PLAY + U*2.0);
    q.y += h * (0.55 + 0.45*cos(9.0*q.x - U*3.0));
    float crown = length(q - vec2(-0.14,0.065 + 0.018*breeze)) - 0.365;
    float shoulder = length(q - vec2(0.29,0.008)) - 0.28;
    float left = length(q - vec2(-0.52,-0.055)) - 0.235;
    float right = length(q - vec2(0.60,-0.095)) - 0.185;
    float tips = min(length(q - vec2(-0.76,-0.17))-0.14, length(q - vec2(0.79,-0.185))-0.118);
    float bank = length((q - vec2(0.0,-0.195))*vec2(0.23,1.0))-0.175;
    float d = min(min(min(crown,shoulder),min(left,right)),min(tips,bank));
    float top = smoothstep(-0.25,-0.04,q.y);
    float front = smoothstep(-0.19,0.19, p_phase*2.6 - 1.30 - q.x);
    vec3 ray = mix(c0,c1,front);
    float arc = 0.66 + 0.34*cos(9.0*q.x - U*5.3 + 3.0*PLAY);
    float band = p_thickness * (0.62 + 0.72*arc) * top;
    if (p_pass < 0.5) {
      float mist = halo(max(0.0,d),p_reach) * top * (0.42+0.48*arc);
      float beam = 0.5 + 0.5*cos(22.0*atan(q.x,q.y+0.45) + U*2.8 + PLAY*4.0);
      mist *= (0.60 + 0.40*beam) * (1.0 - smoothstep(0.77,0.98,abs(q.x)));
      float outside = smoothstep(-0.018,0.01,d);
      if (EDGE < 0.2) mist = step(0.32,mist);
      return vec4(ray, mist * outside);
    }
    if (p_pass < 1.5) {
      float apron = min(length(q-vec2(-0.39,-0.23))-0.24, length(q-vec2(0.02,-0.29))-0.33);
      apron = min(apron,length(q-vec2(0.39,-0.23))-0.20);
      float shade = 0.20 + 0.36*smoothstep(-0.25,0.39,q.y) + 0.30*smoothstep(-0.03,0.09,apron);
      shade += 0.12*halo(abs(apron),0.04) + 0.06*cos(14.0*q.x + 4.0*q.y);
      if (EDGE < 0.2) shade = floor(shade*4.0+0.5)*0.25;
      vec3 vapor = mix(c0,c1,shade*0.76) * (0.22+0.32*shade);
      vapor = mix(vapor,c2,0.16*top*halo(abs(d),0.10));
      if (p_paint > 0.5) {
        vec3 crest = mix(c1,c2,front);
        vapor = mix(c0,crest,smoothstep(0.38,0.85,shade)) * (0.52+0.28*shade);
      }
      return vec4(inked(vapor,d),fillw(d,0.2));
    }
    float line = abs(d+0.18*band)-0.54*band;
    float hot = halo(abs(d),max(0.005,band*0.33)) * arc;
    float edge = fillw(line,0.055)*smoothstep(0.02,0.24,top);
    return vec4(mix(ray,c2,hot*0.65),edge);
  }`,
});

export interface CloudCustomSolid {
  readonly kind: 'custom';
  readonly positions: readonly number[];
  readonly indices: readonly number[];
}

type P3 = readonly [number, number, number];

/** Watertight 3D cumulus cloud bank of 6 rounded puffs matching twilightCloud's billow centres in [right, away, height]. */
export function buildCloudBankSolid(breadth = 0.83, height = 1, segsU = 8, segsV = 5): CloudCustomSolid {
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
  // [cx, cy, awayCenter, radius, depthScale] inset slightly so 2D silhouettes stay tucked behind the rim.
  const puffs: readonly (readonly [number, number, number, number, number])[] = [
    [-0.14, 0.055, 0.24, 0.31, 0.92],
    [0.29, 0.004, 0.22, 0.24, 0.88],
    [-0.51, -0.055, 0.20, 0.20, 0.82],
    [0.58, -0.095, 0.19, 0.155, 0.78],
    [-0.73, -0.165, 0.16, 0.115, 0.72],
    [0.75, -0.178, 0.16, 0.095, 0.72],
    [0.0, -0.205, 0.21, 0.145, 0.84],
  ];
  for (const [cx, cz, cy, r, depthScale] of puffs) {
    const rx = r * breadth;
    const rz = r * height;
    const ry = r * depthScale;
    const mx = cx * breadth;
    const mz = cz * height;
    const south = add([mx, cy, mz - rz]);
    const north = add([mx, cy, mz + rz]);
    const rings: number[][] = [];
    for (let v = 1; v < segsV; v++) {
      const phi = -Math.PI / 2 + (v / segsV) * Math.PI;
      const cp = Math.cos(phi), sp = Math.sin(phi);
      const row: number[] = [];
      for (let u = 0; u < segsU; u++) {
        const theta = (u / segsU) * Math.PI * 2;
        row.push(add([mx + rx * cp * Math.cos(theta), cy + ry * cp * Math.sin(theta), mz + rz * sp]));
      }
      rings.push(row);
    }
    const rFirst = rings[0]!;
    const rLast = rings[rings.length - 1]!;
    for (let u = 0; u < segsU; u++) {
      const k = (u + 1) % segsU;
      const tm = ((u + 0.5) / segsU) * Math.PI * 2;
      tri(south, rFirst[k]!, rFirst[u]!, [Math.cos(tm) * 0.4, Math.sin(tm) * 0.4, -0.9]);
      tri(north, rLast[u]!, rLast[k]!, [Math.cos(tm) * 0.4, Math.sin(tm) * 0.4, 0.9]);
      for (let v = 0; v < rings.length - 1; v++) {
        const pm = -Math.PI / 2 + ((v + 1.5) / segsV) * Math.PI;
        const ref: P3 = [Math.cos(pm) * Math.cos(tm), Math.cos(pm) * Math.sin(tm), Math.sin(pm)];
        const r0 = rings[v]!, r1 = rings[v + 1]!;
        tri(r0[u]!, r0[k]!, r1[k]!, ref);
        tri(r0[u]!, r1[k]!, r1[u]!, ref);
      }
    }
  }
  return { kind: 'custom', positions, indices };
}
