import { defineShape } from '../core/define.ts';

type RollerSolid = { kind: 'custom'; positions: readonly number[]; indices: readonly number[]; normals: readonly number[] };

/** Build the horizontal turned steel roller along X with bevelled collars and recessed end hubs. */
export function buildRollerMesh(halfLen: number, radius: number, grooves: number): RollerSolid {
  const segs = 20;
  const L = halfLen;
  const R = radius;
  const profile: Array<[number, number, boolean]> = [
    [-L, 0, false],
    [-L * 0.99, R * 0.25, false],
    [-L * 0.9, R * 0.34, false],
    [-L * 0.9, R * 0.72, false],
    [-L, R * 0.78, false],
    [-L, R * 1.04, false],
    [-L * 0.96, R * 1.09, false],
    [-L * 0.8, R * 1.09, false],
    [-L * 0.77, R, true],
    [0, R, true],
    [L * 0.77, R, true],
    [L * 0.8, R * 1.09, false],
    [L * 0.96, R * 1.09, false],
    [L, R * 1.04, false],
    [L, R * 0.78, false],
    [L * 0.9, R * 0.72, false],
    [L * 0.9, R * 0.34, false],
    [L * 0.99, R * 0.25, false],
    [L, 0, false],
  ];
  const rings = profile.length;
  const tangents: Array<[number, number]> = [];
  for (let j = 0; j < rings - 1; j++) {
    const [x0, r0] = profile[j]!;
    const [x1, r1] = profile[j + 1]!;
    const dx = x1 - x0, dr = r1 - r0;
    const d = Math.hypot(dx, dr) || 1;
    tangents.push([-dr / d, dx / d]);
  }
  const positions: number[] = [];
  const normals: number[] = [];
  const indices: number[] = [];
  for (let j = 0; j < rings; j++) {
    const [x, r, isBarrel] = profile[j]!;
    const a = tangents[Math.max(0, j - 1)]!;
    const b = tangents[Math.min(rings - 2, j)]!;
    let nx = a[0] + b[0], nr = a[1] + b[1];
    const nl = Math.hypot(nx, nr) || 1;
    nx /= nl; nr /= nl;
    if (r === 0) { nx = j === 0 ? -1 : 1; nr = 0; }
    for (let i = 0; i < segs; i++) {
      const th = (i / segs) * Math.PI * 2;
      const flute = isBarrel ? 1 - 0.014 * Math.pow(Math.max(0, Math.cos(grooves * th)), 4) : 1;
      const rr = r * flute;
      const ct = Math.cos(th), st = Math.sin(th);
      // Cylinder runs along X; y = -rr*cos(th) faces viewer at th=0, z = rr*sin(th) is up.
      positions.push(x, -rr * ct, rr * st);
      normals.push(nx, -nr * ct, nr * st);
    }
  }
  for (let j = 0; j < rings - 1; j++) {
    const r0 = profile[j]![1], r1 = profile[j + 1]![1];
    const o0 = j * segs, o1 = (j + 1) * segs;
    for (let i = 0; i < segs; i++) {
      const k = (i + 1) % segs;
      if (r0 > 0) indices.push(o0 + i, o1 + k, o0 + k);
      if (r1 > 0) indices.push(o0 + i, o1 + i, o1 + k);
    }
  }
  return { kind: 'custom', positions, indices, normals };
}

/** Build a slim slanted specular sheen bar that rolls across the front face of the cylinder. */
export function buildRollerSheenMesh(halfLen: number, radius: number, skew: number, spread: number): RollerSolid {
  const segs = 8;
  const sides = 4;
  const spanX = halfLen * 0.76;
  const bandHalf = Math.max(0.032, radius * spread * 0.72);
  const thick = bandHalf * 0.45;
  const positions: number[] = [];
  const normals: number[] = [];
  const indices: number[] = [];
  for (let i = 0; i <= segs; i++) {
    const s = (i / segs) * 2 - 1;
    const x = s * spanX;
    const theta = skew * (x / Math.max(0.01, halfLen)) * 0.52;
    const dzSlant = radius * Math.sin(theta);
    for (let k = 0; k < sides; k++) {
      const a = (k / sides) * Math.PI * 2;
      const ca = Math.cos(a), sa = Math.sin(a);
      positions.push(x, -thick * ca, dzSlant + bandHalf * sa);
      normals.push(0, -ca, sa);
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

/** Build a crisp unit-radius 3D 4-point star flare riding on the roller surface. */
export function buildRollerGlintMesh(): RollerSolid {
  const w = 0.16;
  const positions: number[] = [
    0, -0.22, 0,
    -0.95, 0, 0,
    -w, 0, w,
    0, 0, 0.95,
    w, 0, w,
    0.95, 0, 0,
    w, 0, -w,
    0, 0, -0.95,
    -w, 0, -w,
    0, 0.22, 0,
  ];
  const normals: number[] = [
    0, -1, 0,
    -0.5, -0.8, 0,
    -0.3, -0.9, 0.3,
    0, -0.8, 0.5,
    0.3, -0.9, 0.3,
    0.5, -0.8, 0,
    0.3, -0.9, -0.3,
    0, -0.8, -0.5,
    -0.3, -0.9, -0.3,
    0, 1, 0,
  ];
  const indices: number[] = [];
  for (let i = 0; i < 8; i++) {
    const a = 1 + i, b = 1 + ((i + 1) % 8);
    indices.push(0, b, a, 9, a, b);
  }
  return { kind: 'custom', positions, indices, normals };
}

// The visible half of the barrel projects toward the left of its axis. The right
// cap is seen face-on in (endX,y) coordinates, so its marks turn with the grooves.
export const turnedRoller = defineShape({
  name: 'turned-roller',
  about: 'Polished cylinder with turned collars and a recessed hub rotating with its flutes.',
  params: { cap: 0.18, spin: 0, grooves: 6 },
  glsl: `vec4 shape(vec2 uv) {
  uv.x *= 1.08;
  float y = uv.y / 0.82;
  float z = sqrt(max(0.0, 1.0 - y*y));
  float endX = (uv.x - 0.67) / p_cap;
  float endR = length(vec2(endX,y));
  float d = length(vec2(max(abs(uv.x)-0.67,0.0)/p_cap,y)) - 1.0;
  float s = uv.x + p_cap*z;
  float ang = asin(clamp(y,-1.0,1.0));
  float key = smoothstep(-0.74,0.39,y)*(1.0-smoothstep(0.44,1.0,y));
  float rim = smoothstep(0.76,0.97,-y);
  float polish = 1.0-smoothstep(0.03,0.26,abs(y-0.48));
  float tone = 0.26 + 0.65*key + 0.35*rim;
  if (EDGE < 0.2) tone = floor(tone*5.0+0.5)/5.0;
  vec3 metal = mix(c1,c0,tone) * (0.51+0.43*key+0.36*rim);
  metal = mix(metal,c2,0.27*polish);
  float flute = cos(p_grooves*(ang-p_spin));
  float score = smoothstep(0.94,0.99,flute)*smoothstep(0.04,0.4,z);
  metal *= 1.0-0.32*score;
  float collar = smoothstep(0.515,0.525,abs(s));
  metal = mix(metal,mix(c1,c2,0.23+0.68*key),collar*0.88);
  metal *= 1.0-0.6*stroke(abs(abs(s)-0.535),0.024);
  metal = mix(metal,c0,0.8*stroke(abs(abs(s)-0.62),0.027));
  if (endR < 1.0) {
    float turn = atan(y,endX+0.00001)-p_spin;
    float bevel = 0.5+0.5*(0.46*endX+0.85*y);
    vec3 face = mix(c1,c0,bevel)*0.57;
    face = mix(face,c2,0.77*smoothstep(0.8,0.86,endR));
    face *= 1.0-0.6*stroke(abs(endR-0.74),0.055);
    float slot = smoothstep(0.64,0.76,cos(turn*3.0))*(1.0-smoothstep(0.08,0.12,abs(endR-0.55)));
    face = mix(face,c0,slot);
    face = mix(face,mix(c2,c0,bevel),1.0-smoothstep(0.32,0.37,endR));
    face *= 0.32+0.68*smoothstep(0.15,0.2,endR);
    metal = face;
  }
  return vec4(inked(metal,d),fillw(d,0.25));
}`,
});

export const rollerSheen = defineShape({
  name: 'roller-sheen',
  about: 'A narrow reflection and its trailing line, foreshortened at the roller silhouette.',
  params: { cap: 0.18, angle: 0, skew: 0.34, spread: 0.12 },
  glsl: `vec4 shape(vec2 uv) {
  uv.x *= 1.08;
  float y = uv.y/0.82;
  float s = uv.x+p_cap*sqrt(max(0.0,1.0-y*y));
  float a = asin(clamp(y,-1.0,1.0))-p_angle-p_skew*s;
  float bound = max(abs(s)-0.646,abs(y)-0.98);
  float edge = abs(a)-p_spread;
  float echo = abs(a-1.95*p_spread)-0.25*p_spread;
  float d = max(bound,min(edge,echo));
  vec3 sheen = mix(c0,c1,smoothstep(0.05,1.0,abs(a)/p_spread));
  sheen = mix(sheen,c2,smoothstep(1.2,1.7,a/p_spread));
  float bloom = 0.47*EDGE*halo(max(edge,0.0),1.8*p_spread)*fillw(bound,0.15);
  return vec4(sheen,max(fillw(d,0.09),bloom));
}`,
});

export const rollerFlare = defineShape({
  name: 'roller-flare',
  about: 'A four-point glint with a sharp centre and long tapered rays.',
  params: { waist: 0.19, x: 0, y: 0, radius: 0.5, turn: 0 },
  glsl: `vec4 shape(vec2 uv) {
  if (p_radius <= 0.0) return vec4(c0,0.0);
  vec2 delta = uv - vec2(p_x,p_y);
  vec2 axis = vec2(cos(p_turn),sin(p_turn));
  vec2 q = abs(vec2(dot(delta,axis),dot(delta,vec2(-axis.y,axis.x)))) / max(0.0001,p_radius);
  float r = length(q);
  float d = min(q.x,q.y) - 0.021 - p_waist*pow(max(0.0,1.0-max(q.x,q.y)),3.0);
  d = max(d,r-0.91);
  float fog = EDGE*0.66*halo(r,0.55);
  vec3 rays = mix(c0,c1,smoothstep(0.1,0.66,r));
  return vec4(mix(rays,c2,1.0-smoothstep(0.09,0.19,r)),max(fillw(d,0.14),fog));
}`,
});
