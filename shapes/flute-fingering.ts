import { defineShape } from '../core/define.ts';

export const fluteTube = defineShape({
  name: 'flute-tube',
  about: 'A transverse pipe with a raised lip plate, wrapped joints and a flared foot.',
  params: { binding: 0.04, grain: 0.5 },
  glsl: `vec4 shape(vec2 uv) {
    float x = uv.x;
    float y = uv.y;
    float band = min(abs(abs(x)-0.866),abs(x+0.51));
    float wrap = abs(band-p_binding*0.81)-p_binding*0.61;
    float lip = length((uv-vec2(-0.708,0.025))*vec2(6.5,1.0))-0.71;
    float h = 0.58 + 0.14*smoothstep(0.85,0.97,x);
    h += 0.09*(1.0-smoothstep(0.0,0.012,wrap));
    float endCap = abs(x)-0.963;
    float d = min(max(endCap*5.5,abs(y)-h),lip);
    float grain = sin(39.0*y + 1.7*sin(x*8.0+p_grain*6.28));
    float shine = 1.0-smoothstep(0.025,0.105,abs(y-0.325));
    vec3 pipe = mix(c1,c0,smoothstep(-0.59,0.25,y)+grain*0.036);
    pipe = mix(pipe,c2,0.67*shine);
    vec3 binding = mix(c1,c2,0.54+0.42*cos((y-0.24)*4.0));
    pipe = mix(pipe,binding,fillw(wrap*5.5,0.08));
    pipe = mix(pipe,c2,fillw(lip,0.24));
    float breath = length((uv-vec2(-0.708,0.04))*vec2(5.1,1.0))-0.39;
    pipe = mix(pipe,c1*0.19,fillw(breath,0.18));
    pipe = mix(pipe,c1*0.28,fillw(max((0.935-x)*6.0,abs(y)-0.52),0.15));
    return vec4(inked(pipe,d),fillw(d,0.19));
  }`,
});

export const fluteWell = defineShape({
  name: 'flute-well',
  about: 'A recessed circular finger hole with a polished bevel and a deep bore.',
  params: { row: 0, holeR: 0.088, first: -0.346, gap: 0.201, split: 0.042, aspect: 1 },
  glsl: `vec4 shape(vec2 uv) {
    vec2 local = uv;
    if (p_row > 0.5) {
      float offset = uv.x - p_first;
      float hand = step(2.5 * p_gap + 0.5 * p_split, offset);
      float index = clamp(floor((offset - p_split * hand) / p_gap + 0.5), 0.0, 5.0);
      float dx = offset - index * p_gap - step(2.5, index) * p_split;
      local = vec2(dx, uv.y / max(p_aspect, 0.001)) / max(p_holeR, 0.001);
    }
    float r = length(local);
    float d = r - 0.91;
    vec3 rim = mix(c0, c1, smoothstep(-0.64, 0.63, local.y - local.x * 0.35));
    vec3 well = mix(rim, c2 * (0.16 + 0.12 * local.y), fillw(r - 0.716, 0.25));
    return vec4(inked(well, d), fillw(d, 0.28));
  }`,
});

export const fluteKey = defineShape({
  name: 'flute-key-light',
  about: 'A filled fingering light with a bright centre and a halo at the note attack.',
  params: { attack: 0 },
  glsl: `vec4 shape(vec2 uv) {
    vec2 p = uv * 1.8;
    float r = length(p);
    float d = r - 0.52;
    float flare = halo(max(0.0, d), 0.21) * p_attack * (1.0 - smoothstep(0.75, 0.98, length(uv)));
    vec3 col = mix(c0, c1, smoothstep(0.17, 0.48, r));
    float gleam = length(p - vec2(-0.105, 0.095)) - 0.195;
    return vec4(mix(col, c2, fillw(gleam, 0.18)), max(fillw(d, 0.24), flare));
  }`,
});

export const fluteTouches = defineShape({
  name: 'flute-touch-row',
  about: 'A row of small contact marks under the covered holes, split between the hands.',
  params: { last: 5, radius: 0.04, gap: 0.201, split: 0.042, first: -0.346 },
  glsl: `vec4 shape(vec2 uv) {
    float offset = uv.x-p_first;
    float hand = step(2.5*p_gap+0.5*p_split,offset);
    float localX = offset-p_split*hand;
    float index = clamp(floor(localX/p_gap+0.5),0.0,p_last);
    float dx = offset-index*p_gap-step(2.5,index)*p_split;
    float d = length(vec2(dx/p_radius,uv.y*1.7))-1.0;
    return vec4(mix(c0,c1,smoothstep(-0.6,0.6,uv.y)),fillw(d,0.13));
  }`,
});

export const fluteNote = defineShape({
  name: 'flute-quaver',
  about: 'An oval note head with a tall stem and one curled flag.',
  params: {},
  glsl: `vec4 shape(vec2 uv) {
    vec2 q = uv+vec2(0.26,0.48);
    float head = length(vec2(q.x*0.71,q.y-0.28*q.x))-0.287;
    float stem = max(abs(uv.x-0.055)-0.127,abs(uv.y-0.194)-0.628);
    float t = clamp((0.8-uv.y)/0.86,0.0,1.0);
    float sweep = 0.12+0.46*sin(t*2.08);
    float flag = max(abs(uv.x-sweep)-(0.15-0.105*t),abs(uv.y-0.37)-0.43);
    float d = min(head,min(stem,flag));
    vec3 paper = mix(c0,c1,smoothstep(-0.75,0.76,uv.y));
    return vec4(inked(paper,d),fillw(d,0.17));
  }`,
});

export interface FluteSolid {
  readonly kind: 'custom';
  readonly positions: readonly number[];
  readonly indices: readonly number[];
  readonly normals: readonly number[];
}

/** Smooth cylindrical horizontal flute pipe along +X with raised binding rings and flared foot. */
export function buildFluteSolid(span: number, tube: number, binding: number): FluteSolid {
  const b = Math.max(0.018, binding);
  const baseR = tube * 0.55;
  const ringR = tube * 0.64;
  const footR = tube * 0.68;
  // Ordered left (-0.963) to right (+0.963) matching fluteTube's bindings and flared foot.
  const xs: readonly [number, number][] = [
    [-0.963, baseR],
    [-0.866 - b * 1.4, baseR],
    [-0.866 - b * 0.8, ringR],
    [-0.866 + b * 0.8, ringR],
    [-0.866 + b * 1.4, baseR],
    [-0.51 - b * 1.4, baseR],
    [-0.51 - b * 0.8, ringR],
    [-0.51 + b * 0.8, ringR],
    [-0.51 + b * 1.4, baseR],
    [0.83, baseR],
    [0.866 - b * 0.8, ringR],
    [0.866 + b * 0.8, ringR],
    [0.963, footR],
  ];
  const segs = 14;
  const positions: number[] = [];
  const normals: number[] = [];
  const indices: number[] = [];

  for (let i = 0; i < xs.length; i += 1) {
    const [xn, r] = xs[i]!;
    const x = xn * span;
    for (let j = 0; j < segs; j += 1) {
      const a = (j / segs) * 2 * Math.PI;
      const ca = Math.cos(a), sa = Math.sin(a);
      positions.push(x, ca * r, sa * r);
      normals.push(0, ca, sa);
    }
  }
  for (let i = 0; i < xs.length - 1; i += 1) {
    const r0 = i * segs;
    const r1 = (i + 1) * segs;
    for (let j = 0; j < segs; j += 1) {
      const jn = (j + 1) % segs;
      indices.push(r0 + j, r0 + jn, r1 + jn, r0 + j, r1 + jn, r1 + j);
    }
  }
  // Left cap (-x)
  const leftC = positions.length / 3;
  const [lx0, lr0] = xs[0]!;
  positions.push(lx0 * span, 0, 0);
  normals.push(-1, 0, 0);
  const leftStart = positions.length / 3;
  for (let j = 0; j < segs; j += 1) {
    const a = (j / segs) * 2 * Math.PI;
    positions.push(lx0 * span, Math.cos(a) * lr0, Math.sin(a) * lr0);
    normals.push(-1, 0, 0);
  }
  for (let j = 0; j < segs; j += 1) {
    indices.push(leftC, leftStart + ((j + 1) % segs), leftStart + j);
  }
  // Right cap (+x)
  const rightC = positions.length / 3;
  const [rx0, rr0] = xs[xs.length - 1]!;
  positions.push(rx0 * span, 0, 0);
  normals.push(1, 0, 0);
  const rightStart = positions.length / 3;
  for (let j = 0; j < segs; j += 1) {
    const a = (j / segs) * 2 * Math.PI;
    positions.push(rx0 * span, Math.cos(a) * rr0, Math.sin(a) * rr0);
    normals.push(1, 0, 0);
  }
  for (let j = 0; j < segs; j += 1) {
    indices.push(rightC, rightStart + j, rightStart + ((j + 1) % segs));
  }
  return { kind: 'custom', positions, indices, normals };
}
