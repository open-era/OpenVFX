import { defineShape } from '../core/index.ts';
import type { MeshSpec } from '../core/index.ts';
type SolidSpec = Exclude<MeshSpec['geometry'], string>;

function pushTri(pos: number[], idx: number[], a: number, b: number, c: number): void {
  idx.push(a, b, c);
}

/** Turned glazed teacup bowl with recessed foot, rolled rim and pierced loop handle on +x. */
export function teacupSolid(depth: number, handle: number): SolidSpec {
  const h = Math.max(0.45, depth);
  const segs = 28;
  // Cross-section from outer foot base, up outer bowl, around rolled lip, down inside past tea level.
  const profile: readonly [number, number][] = [
    [0.31, 0],
    [0.35, 0.08],
    [0.49, 0.14],
    [0.61, 0.28],
    [0.665, 0.44],
    [0.68, h - 0.03],
    [0.665, h + 0.025],
    [0.625, h + 0.032],
    [0.595, h - 0.01],
    [0.585, Math.max(0.18, h - 0.2)],
  ];
  const positions: number[] = [];
  const normals: number[] = [];
  const indices: number[] = [];

  for (let j = 0; j < profile.length; j++) {
    const [r, z] = profile[j]!;
    const [r0, z0] = profile[Math.max(0, j - 1)]!;
    const [r1, z1] = profile[Math.min(profile.length - 1, j + 1)]!;
    const nr = z1 - z0;
    const nz = r0 - r1;
    const nlen = Math.hypot(nr, nz) || 1;
    const cr = nr / nlen;
    const cz = nz / nlen;
    for (let i = 0; i < segs; i++) {
      const a = (i / segs) * Math.PI * 2;
      const ca = Math.cos(a);
      const sa = Math.sin(a);
      positions.push(r * ca, r * sa, z);
      normals.push(cr * ca, cr * sa, cz);
    }
  }
  for (let j = 0; j < profile.length - 1; j++) {
    for (let i = 0; i < segs; i++) {
      const k = (i + 1) % segs;
      const a = j * segs + i;
      const b = j * segs + k;
      const c = (j + 1) * segs + k;
      const d = (j + 1) * segs + i;
      pushTri(positions, indices, a, b, c);
      pushTri(positions, indices, a, c, d);
    }
  }
  const footCenter = positions.length / 3;
  positions.push(0, 0, 0);
  normals.push(0, 0, -1);
  for (let i = 0; i < segs; i++) {
    const k = (i + 1) % segs;
    pushTri(positions, indices, footCenter, k, i);
  }
  const innerCenter = positions.length / 3;
  positions.push(0, 0, Math.max(0.18, h - 0.2));
  normals.push(0, 0, 1);
  const lastRing = (profile.length - 1) * segs;
  for (let i = 0; i < segs; i++) {
    const k = (i + 1) % segs;
    pushTri(positions, indices, innerCenter, lastRing + i, lastRing + k);
  }

  // Pierced loop handle tucked into the outer bowl wall on +x.
  const arcSegs = 12;
  const tubeSegs = 8;
  const tubeR = 0.046;
  const baseIdx = positions.length / 3;
  const pts: [number, number][] = [];
  for (let i = 0; i <= arcSegs; i++) {
    const phi = -Math.PI * 0.54 + (i / arcSegs) * Math.PI * 1.08;
    const gx = 0.88 * Math.cos(phi);
    const gy = 0.88 * Math.sin(phi) + 0.34 * gx;
    pts.push([0.55 + handle * gx, h - 0.145 + 0.185 * gy]);
  }
  for (let i = 0; i <= arcSegs; i++) {
    const [px, pz] = pts[i]!;
    const [px0, pz0] = pts[Math.max(0, i - 1)]!;
    const [px1, pz1] = pts[Math.min(arcSegs, i + 1)]!;
    const tx = px1 - px0;
    const tz = pz1 - pz0;
    const tlen = Math.hypot(tx, tz) || 1;
    // B = (0, 1, 0), N = B x T = (tz, 0, -tx)
    const nx = tz / tlen;
    const nz = -tx / tlen;
    for (let j = 0; j < tubeSegs; j++) {
      const a = (j / tubeSegs) * Math.PI * 2;
      const ca = Math.cos(a);
      const sa = Math.sin(a);
      positions.push(px + tubeR * ca * nx, tubeR * sa, pz + tubeR * ca * nz);
      normals.push(ca * nx, sa, ca * nz);
    }
  }
  for (let i = 0; i < arcSegs; i++) {
    for (let j = 0; j < tubeSegs; j++) {
      const jn = (j + 1) % tubeSegs;
      const a = baseIdx + i * tubeSegs + j;
      const b = baseIdx + i * tubeSegs + jn;
      const c = baseIdx + (i + 1) * tubeSegs + jn;
      const d = baseIdx + (i + 1) * tubeSegs + j;
      pushTri(positions, indices, a, b, c);
      pushTri(positions, indices, a, c, d);
    }
  }
  return { kind: 'custom', positions, indices, normals };
}

/** Liquid disc nestled inside the teacup bowl at height z. */
export function infusionSolid(z: number): SolidSpec {
  const h = Math.max(0.18, z);
  return {
    kind: 'lathe',
    segments: 28,
    profile: [[0, h], [0.604, h], [0.604, h + 0.025], [0, h + 0.025]],
  };
}

/** Hollow raised six-sided ripple crest ring, unit flat-to-flat half-width. */
export function teaWaveSolid(relBreadth: number): SolidSpec {
  const half = Math.max(0.04, Math.min(0.24, relBreadth));
  const inner = Math.max(0.55, 1 - half);
  const outer = 1 + half;
  const h = Math.max(0.025, half * 0.45);
  const k = 2 / Math.sqrt(3);
  const ringProfile: readonly [number, number][] = [
    [outer, 0],
    [1, h],
    [inner, 0],
  ];
  const positions: number[] = [];
  const indices: number[] = [];
  for (let j = 0; j < ringProfile.length; j++) {
    const [r, z] = ringProfile[j]!;
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      positions.push(r * k * Math.cos(a), r * k * Math.sin(a), z);
    }
  }
  for (let j = 0; j < ringProfile.length; j++) {
    const jn = (j + 1) % ringProfile.length;
    for (let i = 0; i < 6; i++) {
      const inxt = (i + 1) % 6;
      const a = j * 6 + i;
      const b = j * 6 + inxt;
      const c = jn * 6 + inxt;
      const d = jn * 6 + i;
      pushTri(positions, indices, a, b, c);
      pushTri(positions, indices, a, c, d);
    }
  }
  return { kind: 'custom', positions, indices };
}

export const teacup = defineShape({
  name: 'hex-teacup',
  about: 'Glazed bowl with a foot, a rolled lip and a pierced loop handle.',
  params: { depth: 0.55, tilt: 0.63, handle: 0.25 },
  glsl: `vec4 shape(vec2 uv) {
    float h = p_depth;
    vec2 q = vec2(uv.x, uv.y / p_tilt);
    float rim = length(q) - 0.67;
    vec2 grip = (uv - vec2(0.59, -0.115)) / vec2(p_handle, 0.205);
    grip.y -= 0.34 * grip.x;
    float ear = abs(length(grip) - 0.88) * 0.21 - 0.049;
    float t = clamp(-uv.y / h, 0.0, 1.0);
    float side = abs(uv.x) - (0.67 - 0.18 * t * t);
    float bottom = length(vec2(uv.x, min(0.0, uv.y + 0.62*h) / (0.67 * h))) - 0.50;
    float bowl = max(uv.y, mix(side, bottom, smoothstep(0.34, 0.85, t)));
    float foot = length(vec2(uv.x, (uv.y + 0.91*h) / 0.34)) - 0.345;
    float body = min(bowl, foot);
    float d = min(min(ear, body), rim);
    float key = 1.0 - smoothstep(-0.43, 0.54, uv.x + 0.28 * t);
    vec3 glaze = mix(c1, c0, 0.15 + 0.83 * key);
    float stripe = uv.y + 0.15*h + p_tilt * sqrt(max(0.0, 0.45 - uv.x*uv.x));
    glaze = mix(glaze, c2, stroke(stripe, 0.026) * 0.76);
    glaze = mix(glaze, c2, fillw(abs(uv.x + 0.42 - 0.14*t*t) - 0.035, 0.07) * 0.42);
    glaze *= 1.0 - 0.37 * smoothstep(0.75, 1.0, t);
    vec3 porcelain = mix(mix(c1, c0, smoothstep(-0.27, 0.02, uv.y)), glaze, fillw(body, 0.3));
    vec3 lip = mix(c0, c2, 0.58 + 0.41 * cos(3.0 * uv.x + 4.0 * uv.y));
    porcelain = mix(porcelain, lip, fillw(rim, 0.15));
    return vec4(inked(porcelain, d), fillw(d, 0.24));
  }`,
});

export const infusion = defineShape({
  name: 'hex-infusion',
  about: 'Dark tea with an elliptical meniscus and scallops of foam on one side.',
  params: { tilt: 0.63 },
  glsl: `vec4 shape(vec2 uv) {
    vec2 p = vec2(uv.x, uv.y / p_tilt);
    float r = length(p);
    float d = r - 0.604;
    float light = smoothstep(-0.5, 0.68, -p.x - p.y);
    vec3 tea = mix(c0, c1, light * 0.46) * (0.42 + 0.34 * light);
    tea *= 1.0 - 0.47 * smoothstep(0.51, 0.602, r);
    float gleam = stroke(r - 0.564, 0.019) * smoothstep(0.16, 0.52, abs(p.x + 0.37*p.y));
    tea = mix(tea, c2, gleam * 0.85);
    float foam = 1.0;
    for (int i = 0; i < 7; i++) {
      float f = float(i);
      float a = 1.76 + 0.135*f + 0.32*PLAY;
      vec2 spot = (0.527 + 0.019*cos(4.0*f)) * vec2(cos(a),sin(a));
      foam = min(foam, length(p - spot) - (0.024 + 0.011*sin(2.4*f)));
    }
    return vec4(mix(tea, c2, fillw(foam, 0.065) * 0.76), fillw(d, 0.15));
  }`,
});

export const teaWave = defineShape({
  name: 'tea-hex-wave',
  about: 'Six reflecting facets with a dark trough just behind each advancing crest.',
  params: { tilt: 0.63, radius: 0.3, breadth: 0.028, angle: 0.0 },
  glsl: `vec4 shape(vec2 uv) {
    vec2 p = rot2(p_angle) * vec2(uv.x, uv.y / p_tilt);
    vec2 a = abs(p);
    float ridge = max(a.y, dot(a, vec2(0.8660254, 0.5)));
    float d = ridge - p_radius;
    float crest = fillw(abs(d) - max(0.52*PIXEL, 0.56*p_breadth), 0.055);
    float wake = stroke(d + 1.18*p_breadth, 1.42*p_breadth);
    float spec = smoothstep(-0.28, 0.35, p.y - p.x);
    float corner = smoothstep(1.05, 1.15, length(p) / max(0.018, ridge));
    float shine = max(spec, corner);
    vec3 top = mix(c0, c2, shine * smoothstep(0.38, 1.05, length(c2)));
    top *= 1.08 + 0.38 * shine;
    return vec4(mix(c1 * 0.27, top, crest), max(crest, wake));
  }`,
});

export const teaVapour = defineShape({
  name: 'tea-vapour',
  about: 'Tapered steam curls drifting above the back edge of the cup.',
  params: { height: 0.63, curl: 0.07, phase: 0.0, tilt: 0.63 },
  glsl: `vec4 shape(vec2 uv) {
    float d = 1.0;
    float y = uv.y - 0.33*p_tilt;
    for (int i = 0; i < 3; i++) {
      float f = float(i) - 1.0;
      float t = y / (p_height * (1.0 - 0.21*abs(f) + 0.05*f));
      float wave = sin(7.6*t - p_phase + f*1.8 + PLAY*5.0);
      float x = f*0.207 + p_curl * (wave + 0.43*sin(3.7*t + f)) * (0.46 + 0.68*t);
      float band = max(0.0, sin(3.14159*clamp(t,0.0,1.0)));
      float w = (0.036 + 0.012*wave) * band;
      d = min(d, max(abs(uv.x - x) - w, max(-t, t - 1.0)));
    }
    float shade = smoothstep(0.0, p_height, y);
    vec3 smoke = mix(c0, c1, shade);
    return vec4(smoke, fillw(d, 0.12));
  }`,
});
