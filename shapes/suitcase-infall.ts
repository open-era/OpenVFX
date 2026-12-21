import { defineShape } from '../core/define.ts';

/** The projected lid changes sides of the hinge as the viewer sees past its edge. */
export const travelCase = defineShape({
  name: 'travel-case',
  about: 'A hinged travel case with edge piping, stitched lining, two clasps and a bowed grip.',
  params: { breadth: 0.78, lid: 0.52, depth: 0.26 },
  glsl: `float caseBox(vec2 q, vec2 halfSide, float r) {
  vec2 v = abs(q) - halfSide + r;
  return length(max(v, vec2(0.0))) + min(max(v.x, v.y), 0.0) - r;
}
vec4 shape(vec2 uv) {
  float x = abs(uv.x);
  float w = p_breadth;
  float y = uv.y + 0.52;
  float z = clamp(y / 0.37, 0.0, 1.0);
  float tray = caseBox(vec2(uv.x, y - 0.18), vec2(w - 0.09*z, 0.19), 0.055);
  float front = caseBox(vec2(uv.x, y + p_depth*0.5), vec2(w, p_depth*0.5 + 0.025), 0.052);
  float d = min(tray, front);
  vec3 paint = mix(c0 * 0.22, c0 * 0.55, z);
  paint = mix(paint, c1, fillw(tray + 0.042, 0.06) * 0.26);
  paint = mix(paint, c2, stroke(tray + 0.025, 0.014));
  float stripe = abs(x - 0.61*w);
  float band = fillw(stripe - 0.044, 0.07);
  vec3 face = mix(c0 * 0.52, c1 * 0.66, 0.38 + 0.36*y/p_depth);
  face = mix(face, c1, band * 0.74);
  face = mix(face, c2, stroke(front + 0.026, 0.012) * 0.78);
  float cap = length(vec2(x-w+0.012,y+p_depth)) - 0.104;
  face = mix(face, c2 * 0.85, fillw(cap, 0.1));
  face = mix(face, c0*0.3, fillw(length(vec2(x-w+0.054,y+p_depth-0.04))-0.012, 0.02));
  paint = mix(paint, face, fillw(front, 0.09));

  // At edge-on the shell is still a thick rail, never a vanishing plane.
  float h = p_lid;
  float t = clamp((uv.y+0.15)*sign(h)/max(abs(h),0.001), 0.0, 1.0);
  float lidW = w - 0.09 - 0.072*h*t/0.37;
  float lid = caseBox(vec2(uv.x, uv.y+0.15-h*0.5), vec2(lidW, abs(h)*0.5+0.034), 0.033);
  vec3 lining = mix(c0*0.63, c1*0.68, 0.16 + 0.31*t);
  float welt = abs(uv.y+0.15 - 0.42*h) - 0.012;
  lining = mix(lining, c1, 0.68*fillw(welt,0.04));
  lining = mix(lining, c0*0.46, 0.55*band);
  vec3 shell = mix(c0*0.76, c1*0.83, 0.4 + 0.34*t + 0.23*band);
  vec3 panel = mix(shell, lining, smoothstep(-0.025, 0.025, h));
  panel = mix(panel, c1, fillw(lid+0.062,0.08)*0.11);
  panel = mix(panel, c2, stroke(lid+0.025,0.016));
  panel = mix(panel, c1, stroke(lid+0.064,0.009)*step(0.13,abs(h)));
  paint = mix(paint, panel, fillw(lid,0.08));
  d = min(d,lid);

  float clasp = caseBox(vec2(stripe,y+0.057),vec2(0.071,0.079),0.018);
  float stud = caseBox(vec2(stripe,y+0.054),vec2(0.042,0.034),0.008);
  vec3 metal = mix(c2, c0*0.45, fillw(stud,0.05));
  metal = mix(metal,c1,fillw(stud+0.012,0.028));
  paint = mix(paint,metal,fillw(clasp,0.06));
  float gripY = y + p_depth*0.43;
  float handle = max(abs(caseBox(vec2(uv.x,gripY+0.067),vec2(0.194,0.09),0.066))-0.028,gripY);
  float socket = caseBox(vec2(x-0.194,gripY),vec2(0.038,0.032),0.014);
  paint = mix(paint,c0*0.23,fillw(handle-0.014,0.05));
  paint = mix(paint,c2,fillw(min(handle,socket),0.04));
  d = min(d,min(clasp,handle));
  return vec4(inked(paint,d*2.8),fillw(d,0.1));
}`,
});

export const fallingShaft = defineShape({
  name: 'falling-shaft',
  about: 'A fan of raking daylight advancing from the high end down to the receiving surface.',
  params: { slant: 0.68, fan: 0.36, reach: 1, shift: 0.04, panes: 4, phase: 0.5 },
  glsl: `vec4 shape(vec2 uv) {
  float v = (0.92-uv.y)/1.28;
  float a = clamp(v,0.0,1.0);
  float span = p_fan*(0.34+0.66*a);
  float dx = uv.x-p_shift+p_slant*(1.0-a);
  float lateral = dx/max(span,0.001);
  float along = fract((lateral*0.5+0.5)*p_panes+p_phase);
  float ray = 1.0-smoothstep(0.05,0.19,abs(along-0.26));
  float flash = 1.0-smoothstep(0.02,0.14,abs(v-p_reach));
  float wave = 1.0-smoothstep(0.01,0.12,abs(fract(v-2.1*U+0.08*lateral)-0.5));
  float end = min(1.0,p_reach);
  float d = max(abs(dx)-span, max(-v,v-end));
  float mask = fillw(d,0.13)*smoothstep(0.001,0.024,p_fan);
  vec3 light = mix(c0,c1,0.12+0.32*ray+0.24*wave);
  light = mix(light,c2,0.17*a+0.28*flash);
  float opacity = (0.38+0.32*ray+0.16*wave+0.12*flash)*(1.0-0.22*a);
  opacity *= smoothstep(0.0,0.19,v);
  if (EDGE >= 0.2) {
    light = mix(light, c2*1.35, 0.63*ray);
    light *= 1.24;
  }
  if (EDGE < 0.2) {
    float split = max(0.0,0.105-0.1*wave);
    mask *= step(split,along)*step(0.08+0.16*abs(lateral),v+0.12*ray);
    opacity = 1.0;
  }
  return vec4(light,mask*opacity);
}`,
});

export const litLining = defineShape({
  name: 'lit-lining',
  about: 'A slanted patch of reflected light spreading across the inside of the case.',
  params: { fan: 0.36, shift: 0.04, slant: 0.68 },
  glsl: `vec4 shape(vec2 uv) {
  float y = uv.y+0.365;
  float x = uv.x-p_shift+0.78*y*p_slant;
  float edge = abs(x) - p_fan*(1.0-y*1.6);
  float d = max(edge,abs(y)-0.115);
  float rim = stroke(y+0.095,0.026);
  vec3 paint = mix(c0,c1,clamp(0.31-1.65*y,0.0,1.0));
  paint = mix(paint,c2,rim*0.85) * (1.0 + 0.48*EDGE);
  float mask = max(fillw(d,0.13),EDGE*0.52*halo(max(d,0.0),0.055));
  return vec4(paint,mask*smoothstep(0.001,0.026,p_fan));
}`,
});

// ---- 3D case: split artwork on the real faces plus solid base and hinged lid -------------------------------
// The original drawing is one illustration of the open case seen from the front: the front wall at the bottom,
// the tray opening above it and the raised lid on top. In 3D those three bands live on three real surfaces, so
// the same artwork is drawn by three shapes, each mapped to its own band of the drawing and placed on its
// surface: the front decal on the front wall, the tray lining on the floor of the open tray, and the lid lining
// on the inside of the hinged lid. Each shape recomputes the complete illustration so overlapping edges and
// colours match the original exactly, and keeps only the pixels of its own part.

const CASE_BODY_GLSL = `float caseBox(vec2 q, vec2 halfSide, float r) {
  vec2 v = abs(q) - halfSide + r;
  return length(max(v, vec2(0.0))) + min(max(v.x, v.y), 0.0) - r;
}
vec4 shape(vec2 uv) {
  vec2 o = vec2(p_mx + uv.x * p_sx, p_my + uv.y * p_sy);
  float x = abs(o.x);
  float w = p_breadth;
  float y = o.y + 0.52;
  float z = clamp(y / 0.37, 0.0, 1.0);
  float tray = caseBox(vec2(o.x, y - 0.18), vec2(w - 0.09*z, 0.19), 0.055);
  float front = caseBox(vec2(o.x, y + p_depth*0.5), vec2(w, p_depth*0.5 + 0.025), 0.052);
  float d = min(tray, front);
  vec3 paint = mix(c0 * 0.22, c0 * 0.55, z);
  paint = mix(paint, c1, fillw(tray + 0.042, 0.06) * 0.26);
  paint = mix(paint, c2, stroke(tray + 0.025, 0.014));
  float stripe = abs(x - 0.61*w);
  float band = fillw(stripe - 0.044, 0.07);
  vec3 face = mix(c0 * 0.52, c1 * 0.66, 0.38 + 0.36*y/p_depth);
  face = mix(face, c1, band * 0.74);
  face = mix(face, c2, stroke(front + 0.026, 0.012) * 0.78);
  float cap = length(vec2(x-w+0.012,y+p_depth)) - 0.104;
  face = mix(face, c2 * 0.85, fillw(cap, 0.1));
  face = mix(face, c0*0.3, fillw(length(vec2(x-w+0.054,y+p_depth-0.04))-0.012, 0.02));
  paint = mix(paint, face, fillw(front, 0.09));
  float h = p_lid;
  float t = clamp((o.y+0.15)*sign(h)/max(abs(h),0.001), 0.0, 1.0);
  float lidW = w - 0.09 - 0.072*h*t/0.37;
  float lid = caseBox(vec2(o.x, o.y+0.15-h*0.5), vec2(lidW, abs(h)*0.5+0.034), 0.033);
  vec3 lining = mix(c0*0.63, c1*0.68, 0.16 + 0.31*t);
  float welt = abs(o.y+0.15 - 0.42*h) - 0.012;
  lining = mix(lining, c1, 0.68*fillw(welt,0.04));
  lining = mix(lining, c0*0.46, 0.55*band);
  vec3 shell = mix(c0*0.76, c1*0.83, 0.4 + 0.34*t + 0.23*band);
  vec3 panel = mix(shell, lining, smoothstep(-0.025, 0.025, h));
  panel = mix(panel, c1, fillw(lid+0.062,0.08)*0.11);
  panel = mix(panel, c2, stroke(lid+0.025,0.016));
  panel = mix(panel, c1, stroke(lid+0.064,0.009)*step(0.13,abs(h)));
  paint = mix(paint, panel, fillw(lid,0.08));
  d = min(d, lid);
  float clasp = caseBox(vec2(stripe,y+0.057),vec2(0.071,0.079),0.018);
  float stud = caseBox(vec2(stripe,y+0.054),vec2(0.042,0.034),0.008);
  vec3 metal = mix(c2, c0*0.45, fillw(stud,0.05));
  metal = mix(metal,c1,fillw(stud+0.012,0.028));
  paint = mix(paint, metal, fillw(clasp,0.06));
  float gripY = y + p_depth*0.43;
  float handle = max(abs(caseBox(vec2(o.x,gripY+0.067),vec2(0.194,0.09),0.066))-0.028,gripY);
  float socket = caseBox(vec2(x-0.194,gripY),vec2(0.038,0.032),0.014);
  paint = mix(paint,c0*0.23,fillw(handle-0.014,0.05));
  paint = mix(paint,c2,fillw(min(handle,socket),0.04));
  d = min(d, min(clasp,handle));
  float part = PART;
  float keep = 1.0 - smoothstep(0.0, 0.02, part);
  return vec4(inked(paint, d*2.8), fillw(d, 0.1) * keep);
}`;

const CASE_PARAMS = { breadth: 0.79, depth: 0.28, lid: 0.55, mx: 0, my: 0, sx: 1, sy: 1 };

export const caseFront = defineShape({
  name: 'case-front',
  about: 'The case front wall: piping, twin straps, clasp studs, corner caps and bowed grip.',
  params: CASE_PARAMS,
  glsl: CASE_BODY_GLSL.replace('PART', 'min(front, min(clasp, handle))'),
});

export const caseTray = defineShape({
  name: 'case-tray',
  about: 'The open tray: stitched lining with the two strap bands and bright rim piping.',
  params: CASE_PARAMS,
  glsl: CASE_BODY_GLSL.replace('PART', 'tray'),
});

export const caseLid = defineShape({
  name: 'case-lid',
  about: 'The hinged lid: shell, lined inner panel, welt seam, strap bands and rim piping.',
  params: CASE_PARAMS,
  glsl: CASE_BODY_GLSL.replace('PART', 'lid'),
});

type V3 = [number, number, number];

/** Closed solid from rings of [height, half-width] along a box from away y0 to y1 (right, away, up). */
function loftBox(rings: readonly (readonly [number, number])[], y0: number, y1: number): { positions: number[]; indices: number[] } {
  const positions: number[] = [];
  const indices: number[] = [];
  const at = (x: number, y: number, z: number): number => { positions.push(x, y, z); return positions.length / 3 - 1; };
  const zMid = rings.reduce((s, r) => s + r[0], 0) / rings.length;
  const center: V3 = [0, (y0 + y1) / 2, zMid];
  const tri = (ia: number, ib: number, ic: number): void => {
    const a = positions.slice(ia * 3, ia * 3 + 3) as V3, b = positions.slice(ib * 3, ib * 3 + 3) as V3, c = positions.slice(ic * 3, ic * 3 + 3) as V3;
    const n: V3 = [(b[1]-a[1])*(c[2]-a[2])-(b[2]-a[2])*(c[1]-a[1]), (b[2]-a[2])*(c[0]-a[0])-(b[0]-a[0])*(c[2]-a[2]), (b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0])];
    const m: V3 = [(a[0]+b[0]+c[0])/3-center[0], (a[1]+b[1]+c[1])/3-center[1], (a[2]+b[2]+c[2])/3-center[2]];
    if (n[0]*m[0] + n[1]*m[1] + n[2]*m[2] < 0) indices.push(ia, ic, ib); else indices.push(ia, ib, ic);
  };
  const ring: number[][] = rings.map(([z, h]) => [at(-h, y0, z), at(h, y0, z), at(h, y1, z), at(-h, y1, z)]);
  for (let i = 0; i + 1 < rings.length; i += 1) {
    for (let k = 0; k < 4; k += 1) {
      const a = ring[i]![k]!, b = ring[i]![(k + 1) % 4]!, c = ring[i + 1]![(k + 1) % 4]!, e = ring[i + 1]![k]!;
      tri(a, b, c); tri(a, c, e);
    }
  }
  const bottom = ring[0]!, top = ring[rings.length - 1]!;
  tri(bottom[0]!, bottom[1]!, bottom[2]!); tri(bottom[0]!, bottom[2]!, bottom[3]!);
  tri(top[0]!, top[1]!, top[2]!); tri(top[0]!, top[2]!, top[3]!);
  return { positions, indices };
}

/** Closed axis-aligned box in [right, away, up]. */
function solidBox(x0: number, x1: number, y0: number, y1: number, z0: number, z1: number): { positions: number[]; indices: number[] } {
  const positions: number[] = [];
  const indices: number[] = [];
  const at = (x: number, y: number, z: number): number => { positions.push(x, y, z); return positions.length / 3 - 1; };
  const center: V3 = [(x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2];
  const tri = (ia: number, ib: number, ic: number): void => {
    const a = positions.slice(ia * 3, ia * 3 + 3) as V3, b = positions.slice(ib * 3, ib * 3 + 3) as V3, c = positions.slice(ic * 3, ic * 3 + 3) as V3;
    const n: V3 = [(b[1]-a[1])*(c[2]-a[2])-(b[2]-a[2])*(c[1]-a[1]), (b[2]-a[2])*(c[0]-a[0])-(b[0]-a[0])*(c[2]-a[2]), (b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0])];
    const m: V3 = [(a[0]+b[0]+c[0])/3-center[0], (a[1]+b[1]+c[1])/3-center[1], (a[2]+b[2]+c[2])/3-center[2]];
    if (n[0]*m[0] + n[1]*m[1] + n[2]*m[2] < 0) indices.push(ia, ic, ib); else indices.push(ia, ib, ic);
  };
  const v = [at(x0, y0, z0), at(x1, y0, z0), at(x1, y1, z0), at(x0, y1, z0), at(x0, y0, z1), at(x1, y0, z1), at(x1, y1, z1), at(x0, y1, z1)];
  for (const [a, b, c, d] of [[0,1,2,3],[4,5,6,7],[0,1,5,4],[2,3,7,6],[1,2,6,5],[3,0,4,7]] as const) {
    tri(v[a]!, v[b]!, v[c]!); tri(v[a]!, v[c]!, v[d]!);
  }
  return { positions, indices };
}

function merge(parts: readonly { positions: number[]; indices: number[] }[]): { kind: 'custom'; positions: number[]; indices: number[] } {
  const positions: number[] = [];
  const indices: number[] = [];
  for (const part of parts) {
    const base = positions.length / 3;
    positions.push(...part.positions);
    for (const i of part.indices) indices.push(base + i);
  }
  return { kind: 'custom', positions, indices };
}

/** Depth of the case body in drawing units (away from the viewer). */
export const CASE_DEPTH = 0.61;

/**
 * Solid travel case body in drawing units, multiplied by the effect's size curve: a slightly tapered trunk
 * from the floor (z = bottom) up to the tray floor, ringed by a low rim lip that holds the tray lining.
 */
export const caseBaseSolid = merge([
  loftBox([
    [-0.79, 0.73], [-0.78, 0.755], [-0.75, 0.768], [-0.47, 0.768], [-0.40, 0.745], [-0.32, 0.72], [-0.26, 0.70],
  ], 0, CASE_DEPTH),
  // Rim lip around the tray opening.
  solidBox(-0.71, -0.67, 0.04, CASE_DEPTH - 0.04, -0.26, -0.15),
  solidBox(0.67, 0.71, 0.04, CASE_DEPTH - 0.04, -0.26, -0.15),
  solidBox(-0.70, 0.70, 0.0, 0.04, -0.26, -0.15),
  solidBox(-0.70, 0.70, CASE_DEPTH - 0.04, CASE_DEPTH, -0.26, -0.15),
]);

/** Length of the lid in drawing units from the hinge to its top edge. */
export const CASE_LID_LENGTH = 0.585;

/**
 * Solid closed lid lying on the rim: away runs from the front (0) to the back (CASE_DEPTH), height is its
 * thickness above the rim.
 */
export const caseLidClosedSolid = merge([
  solidBox(-0.68, 0.68, 0, CASE_DEPTH, 0, 0.07),
]);

/**
 * Solid open lid standing at the back of the body, tapered a little toward the top like the drawn lid and
 * raised from the hinge (z = 0) to its top edge. Its away offset is built into the geometry so the effect's
 * position can stay at the hinge line.
 */
export const caseLidOpenSolid = merge([
  loftBox([[0, 0.70], [0.36, 0.652], [CASE_LID_LENGTH, 0.60]], CASE_DEPTH, CASE_DEPTH + 0.07),
]);
