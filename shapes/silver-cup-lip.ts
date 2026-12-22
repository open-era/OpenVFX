import { defineShape } from '../core/define.ts';

type GobletSolid = { kind: 'custom'; positions: readonly number[]; indices: readonly number[]; normals: readonly number[] };

const RX = 0.78;
const TOP = 0.45;

function bowlRadius(z: number, waist: number): number {
  const h = Math.max(0, Math.min(1, (TOP - z) / (TOP + waist)));
  return RX * Math.sqrt(Math.max(0, 1 - h * h));
}

function revolveProfile(profile: ReadonlyArray<readonly [number, number]>, segs: number, fluteCount = 0): GobletSolid {
  const rings = profile.length;
  const tangents: Array<[number, number]> = [];
  for (let j = 0; j < rings - 1; j++) {
    const [r0, z0] = profile[j]!;
    const [r1, z1] = profile[j + 1]!;
    const dr = r1 - r0, dz = z1 - z0;
    const d = Math.hypot(dr, dz) || 1;
    tangents.push([dz / d, -dr / d]);
  }
  const positions: number[] = [];
  const normals: number[] = [];
  const indices: number[] = [];
  for (let j = 0; j < rings; j++) {
    const [r, z] = profile[j]!;
    const a = tangents[Math.max(0, j - 1)]!;
    const b = tangents[Math.min(rings - 2, j)]!;
    let nr = a[0] + b[0], nz = a[1] + b[1];
    const nl = Math.hypot(nr, nz) || 1;
    nr /= nl; nz /= nl;
    if (r === 0) { nr = 0; nz = j === 0 ? -1 : 1; }
    const isOuterBowl = j >= 9 && j <= 11 && fluteCount > 0;
    for (let i = 0; i < segs; i++) {
      const th = (i / segs) * Math.PI * 2;
      const flute = isOuterBowl ? 1 + 0.005 * Math.cos(Math.min(fluteCount, 8) * th) : 1;
      const rr = r * flute;
      const ct = Math.cos(th), st = Math.sin(th);
      positions.push(rr * ct, rr * st, z);
      normals.push(nr * ct, nr * st, nz);
    }
  }
  // Emit inner wall rings before outer rings so depthWrite:false meshes never paint the cavity over the front wall.
  const order: number[] = [];
  for (let j = 15; j < rings - 1; j++) order.push(j);
  for (let j = 0; j < Math.min(15, rings - 1); j++) order.push(j);
  for (const j of order) {
    const r0 = profile[j]![0], r1 = profile[j + 1]![0];
    const o0 = j * segs, o1 = (j + 1) * segs;
    for (let i = 0; i < segs; i++) {
      const k = (i + 1) % segs;
      if (r0 > 0) indices.push(o0 + i, o0 + k, o1 + k);
      if (r1 > 0) indices.push(o0 + i, o1 + k, o1 + i);
    }
  }
  return { kind: 'custom', positions, indices, normals };
}

/** Build the hollow spun silver goblet with rolled lip, bowl, knob, stem and foot. */
export function buildGobletMesh(waist: number, roll: number, flutes: number): GobletSolid {
  const span = TOP + waist;
  const profile: Array<[number, number]> = [
    [0, -0.868],
    [0.34, -0.868],
    [0.365, -0.785],
    [0.24, -0.725],
    [0.108, -0.68],
    [0.068, -0.63],
    [0.134, -0.54],
    [0.068, -0.45],
    [0.092, -waist],
    [RX * 0.55, TOP - span * 0.835],
    [RX * 0.82, TOP - span * 0.57],
    [RX * 0.96, TOP - span * 0.28],
    [RX, TOP - roll * 0.6],
    [RX + roll, TOP],
    [RX, TOP + roll * 0.85],
    [Math.max(0.1, RX - roll), TOP],
    [RX * 0.86, TOP - span * 0.28],
    [RX * 0.62, TOP - span * 0.66],
    [0, -waist + 0.08],
  ];
  return revolveProfile(profile, 18, flutes);
}

/** Build a curved flame tongue sitting just outside the goblet's front meridian (-y). */
export function buildGobletFlameMesh(waist: number, roll: number, breadth: number): GobletSolid {
  const rows = 5;
  const zTop = TOP - roll * 1.1;
  const zBot = Math.max(-waist + 0.06, TOP - roll - 0.52);
  const positions: number[] = [];
  const normals: number[] = [];
  const indices: number[] = [];
  for (let j = 0; j <= rows; j++) {
    const t = j / rows; // 0 = top, 1 = bottom tip
    const z = zTop + (zBot - zTop) * t;
    const r = bowlRadius(z, waist) + 0.022;
    const halfAng = Math.max(0.018, breadth * 0.92 * (1 - t * 0.94));
    const sway = 0.08 * Math.sin(t * Math.PI * 1.6);
    for (const side of [-1, 1] as const) {
      const phi = sway + side * halfAng;
      const vx = r * Math.sin(phi);
      const vy = -r * Math.cos(phi);
      positions.push(vx, vy, z);
      normals.push(Math.sin(phi), -Math.cos(phi), 0.12);
    }
  }
  for (let j = 0; j < rows; j++) {
    const k = j * 2;
    indices.push(k, k + 2, k + 3, k, k + 3, k + 1);
  }
  // Thin back side so the flame remains visible at grazing angles.
  const backStart = positions.length / 3;
  for (let j = 0; j <= rows; j++) {
    const k = j * 2;
    for (const c of [0, 1]) {
      const i3 = (k + c) * 3;
      positions.push(positions[i3]! * 0.985, positions[i3 + 1]! * 0.985, positions[i3 + 2]!);
      normals.push(-normals[i3]!, -normals[i3 + 1]!, 0.1);
    }
  }
  for (let j = 0; j < rows; j++) {
    const k = backStart + j * 2;
    indices.push(k, k + 3, k + 2, k, k + 1, k + 3);
  }
  return { kind: 'custom', positions, indices, normals };
}

/** Build the curved specular arc sweeping along the rolled lip. */
export function buildGobletRimSweepMesh(roll: number, breadth: number): GobletSolid {
  const segs = 10;
  const rMid = RX + roll * 1.18;
  const zMid = TOP + roll * 0.3;
  const span = Math.min(1.1, breadth * 2.1);
  const tubeR = roll * 0.88;
  const sides = 4;
  const positions: number[] = [];
  const normals: number[] = [];
  const indices: number[] = [];
  for (let i = 0; i <= segs; i++) {
    const s = i / segs;
    const phi = (s * 2 - 1) * span;
    const taper = Math.max(0.18, Math.sin(s * Math.PI));
    const sp = Math.sin(phi), cp = Math.cos(phi);
    const rr = tubeR * taper;
    for (let k = 0; k < sides; k++) {
      const a = (k / sides) * Math.PI * 2;
      const ca = Math.cos(a), sa = Math.sin(a);
      const rad = rMid + rr * ca;
      positions.push(rad * sp, -rad * cp, zMid + rr * sa);
      normals.push(sp * ca, -cp * ca, sa);
    }
  }
  for (let i = 0; i < segs; i++) {
    const o0 = i * sides, o1 = (i + 1) * sides;
    for (let k = 0; k < sides; k++) {
      const n = (k + 1) % sides;
      indices.push(o0 + k, o1 + n, o0 + n, o0 + k, o1 + k, o1 + n);
    }
  }
  return { kind: 'custom', positions, indices, normals };
}

/** Build a crisp 3D 4-point star glint riding just ahead of the rolled lip crest. */
export function buildGobletGlintMesh(roll: number, ray: number): GobletSolid {
  const r = ray * 0.56;
  const y0 = -(RX + roll * 1.85);
  const z0 = TOP + roll * 0.3;
  const positions: number[] = [
    0, y0 - r * 0.25, z0,
    -r * 0.82, y0, z0,
    0, y0, z0 + r,
    r * 0.82, y0, z0,
    0, y0, z0 - r,
    0, y0 + r * 0.25, z0,
  ];
  const normals: number[] = [
    0, -1, 0,
    -0.5, -0.7, 0,
    0, -0.7, 0.5,
    0.5, -0.7, 0,
    0, -0.7, -0.5,
    0, 1, 0,
  ];
  const indices: number[] = [
    0, 2, 1, 0, 3, 2, 0, 4, 3, 0, 1, 4,
    5, 1, 2, 5, 2, 3, 5, 3, 4, 5, 4, 1,
  ];
  return { kind: 'custom', positions, indices, normals };
}

// The lip and its reflections use the same ellipse. The moving hot spot is
// parameterised by angle, so it slows at the two sides of the bowl.
export const silverLip = defineShape({
  name: 'silver-cup-lip',
  about: 'A spun silver goblet, its reflected flame, a chased rim and a sharp travelling glint.',
  params: { layer: 0, depth: 0.19, roll: 0.045, waist: 0.38, count: 9, silver: 1,
    angle: 0, breadth: 0.25, heat: 1, ray: 0.23, facet: 0 },
  glsl: `vec4 shape(vec2 uv) {
  float x = uv.x;
  float y = uv.y;
  float rx = 0.78;
  float top = 0.45;
  float depth = p_depth;
  float roll = p_roll;
  vec2 mouth = vec2(x / rx, (y - top) / depth);
  float rho = length(mouth);
  // Convert radial error to distance along the local ellipse normal.
  float edge = (rho - 1.0) * rho / max(length(mouth / vec2(rx, depth)), 0.001);
  if (rho < 0.1) { edge = -depth; }
  float arc = sqrt(max(0.0, 1.0 - mouth.x * mouth.x));
  float front = top - depth * arc;
  float along = x - rx * sin(p_angle);
  float below = front - y;
  float h = clamp((top - y) / (top + p_waist), 0.0, 1.0);
  float span = rx * sqrt(max(0.0, 1.0 - h * h));
  float bowl = max(max(abs(x) - span, y - top), -y - p_waist);
  float wall = x / max(span, 0.001);
  float phi = asin(clamp(wall, -1.0, 1.0));
  float stripe = phi - p_angle;
  float distanceToLip = abs(edge) - roll;
  if (p_layer < 0.5) {
    float shaftWidth = 0.066 + 0.32 * pow(abs(y + 0.54) * 3.6, 2.0);
    float stem = max(abs(x) - shaftWidth, max(y + p_waist - 0.025, -0.76 - y));
    float knob = length(vec2(x, (y + 0.54) * 1.56)) - 0.134;
    float foot = length(vec2(x * 0.26, y + 0.773)) - 0.095;
    float base = min(min(stem, foot), knob);
    float d = min(min(base, bowl), edge - roll);
    // Bands of sky, shadow and a narrow window wrap around the polished metal.
    float axis = phi + 0.22 * h + p_facet;
    if (y < -p_waist) { axis = x / max(0.08, shaftWidth); }
    float shine = 0.5 + 0.5 * cos(7.6 * axis + 0.85);
    float flutes = 0.5 + 0.5 * cos(2.0 * p_count * phi);
    float value = 0.16 + 0.52 * shine + 0.12 * flutes - 0.1 * h;
    value += 0.36 * (1.0 - smoothstep(0.0, 0.095, abs(axis + 0.23)));
    value += 0.24 * smoothstep(0.76, 1.0, abs(wall));
    if (base < bowl && y < -p_waist) {
      value = 0.18 + 0.62 * shine + 0.15 * sin(72.0 * y);
      if (foot < stem) { value = 0.22 + 0.5 * smoothstep(-0.858, -0.73, y) + 0.2 * cos(18.0 * x); }
    }
    if (edge < 0.0) { value = 0.055 + 0.22 * rho + 0.12 * (1.0 - shine) - 0.11 * mouth.y; }
    if (abs(below - roll - 0.048) < 0.014 && bowl < 0.0) { value *= 0.35; }
    if (distanceToLip < 0.0) { value = 0.54 + 0.24 * shine - 0.21 * edge / roll; }
    vec3 metal = mix(c1 * mix(0.86, 0.27, p_silver), c0, smoothstep(0.18, 0.68, value));
    metal = mix(metal, c2, smoothstep(0.65, 1.0, value));
    float grey = dot(metal, vec3(0.3333));
    metal = mix(metal, vec3(grey), p_silver * 0.96);
    return vec4(inked(metal, d * 1.8), fillw(d, 0.13));
  }
  if (p_heat < 0.001) { return vec4(c0, 0.0); }
  if (p_layer < 1.5) {
    // An inverted tongue of fire on the wall, broken by the chased line.
    float falloff = clamp(1.0 - (below - roll) / (0.26 + p_heat * 0.29), 0.0, 1.0);
    float bend = stripe + 0.1 * sin(14.0 * below + p_facet * 12.0) * (1.0 - falloff);
    float w = p_breadth * falloff * p_heat;
    float tongue = max(abs(bend) - w, max(roll - below, below - roll - 0.26 - p_heat * 0.29));
    float cut = max(max(tongue, bowl), 0.013 - abs(below - roll - 0.048));
    float coal = abs(bend) / max(w, 0.001);
    vec3 fire = mix(c0, c1 * 0.45, smoothstep(0.22, 1.0, coal));
    fire = mix(fire, c2, smoothstep(0.35, 0.94, falloff) * (1.0 - smoothstep(0.06, 0.28, coal)));
    return vec4(fire, fillw(cut, 0.11));
  }
  if (p_layer < 2.5) {
    float reach = p_breadth * (1.5 + p_heat);
    float t = abs(asin(clamp(mouth.x, -1.0, 1.0)) - p_angle) / reach;
    float band = max(abs(edge) - roll * (1.45 - t) * p_heat, max(y - top, (t - 1.0) * 0.25));
    float echo = max(abs(edge) - roll * 0.52 * p_heat, max(top - y, abs(along + 0.12) - reach * 0.32));
    float d = min(band, echo);
    vec3 streak = mix(c0, c1, smoothstep(0.15, 0.98, t));
    streak = mix(streak, c2, 1.0 - smoothstep(0.0, 0.72, abs(edge) / roll + t));
    return vec4(streak, max(fillw(d, 0.06), EDGE * 0.52 * halo(max(0.0, d), 0.09 * p_heat)));
  }
  vec2 q = vec2(along, y - top + depth * cos(p_angle));
  q = abs(vec2(q.x + 0.18 * q.y, q.y - 0.18 * q.x));
  float r = p_ray * p_heat;
  float star = (sqrt(q.x * 1.35) + sqrt(q.y)) * (sqrt(q.x * 1.35) + sqrt(q.y)) - r;
  float d = min(star * 0.5, length(q) - 0.18 * r);
  vec3 hot = mix(c0, c1, smoothstep(0.02, 0.77, length(q) / max(r, 0.001)));
  return vec4(hot, max(fillw(d, 0.075), EDGE * halo(length(q), r * 0.74)));
}`,
});
