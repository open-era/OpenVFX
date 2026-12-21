import { defineShape } from '../core/define.ts';

/** A cut piece of backing with a lifted corner. Roughness trades the cut edges for broken stone. */
export const vinylBacking = defineShape({
  name: 'vinyl-backing',
  about: 'A slanted film with a turned corner and reflections bent by local tension, or a rough mineral face.',
  params: { rough: 0, tension: 1, drift: 0, grain: 0 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 q = vec2(uv.x - uv.y * 0.135, uv.y + uv.x * 0.105);
  vec2 v = abs(q) - vec2(0.745, 0.698);
  float cut = q.x - 0.59 * q.y;
  float sheet = max(length(max(v, vec2(0.0))) + min(max(v.x,v.y),0.0) - 0.046, (cut-0.99)*0.86);
  vec2 st = q + p_grain;
  float chips = vnoise(st * 13.0);
  float stone = max(abs(q.x) * 0.92 + abs(q.y+0.04) * 0.45 - 0.89, max(abs(q.y+0.04) - 0.7,abs(q.x) - 0.81));
  stone += 0.105 * (chips-0.5) + 0.09*sin(q.x*8.0+q.y*5.0);
  float d = mix(sheet, stone, p_rough);
  float crease = exp(-7.0 * dot(q,q)) * p_tension;
  float band = q.x - 0.36*q.y + p_drift + 0.36*crease;
  float reflection = 0.75*fillw(abs(band+0.48)-0.108,0.25) + 0.94*fillw(abs(band+0.32)-0.014,0.08)
                   + 0.53*fillw(abs(band-0.52)-0.14,0.24);
  vec3 film = mix(c0,c1,clamp(0.25 + 0.21*q.y + 0.22*reflection,0.0,1.0));
  film = mix(film,c2,reflection);
  film = mix(film,c2,0.56*fillw(abs(q.y+0.678)-0.013,0.06));
  film = mix(film,c0,0.6*fillw(0.872-cut,0.09));
  film = mix(film,mix(c1,c2,smoothstep(0.89,0.99,cut)),fillw(0.9-cut,0.09));
  float facet = floor(5.0*vnoise(st*4.5))*0.2;
  vec3 rock = mix(c0,c1,clamp(0.15 + 0.24*q.y + 0.48*facet + 0.22*step(0.73,chips),0.0,1.0));
  rock = mix(rock,c2,0.43*step(0.82,vnoise(st*24.0)));
  vec3 paint = mix(film,rock,p_rough);
  paint = mix(paint,c0,0.72*fillw(-d-0.063-0.042*q.y,0.12));
  return vec4(inked(paint,d),fillw(d,0.25));
}`,
});

export const vinylPocket = defineShape({
  name: 'vinyl-pocket',
  about: 'An air dome pinned at its footprint with a collapsing crown and a curved window reflection.',
  params: { pinch: 0, gleam: 0, lean: 0 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 q = vec2(uv.x + uv.y*p_lean, uv.y);
  q.y += p_pinch * 0.69 * exp(-10.0*(q.x-0.22)*(q.x-0.22)) * max(0.0,q.y+0.16);
  q.y /= mix(0.43,1.0,smoothstep(-0.12,0.0,q.y));
  float r = length(q);
  float d = r-0.876;
  float key = clamp(0.51 + 0.38*q.y - 0.32*q.x - 0.43*r*r, 0.0,1.0);
  vec3 skin = mix(c1,c0,key);
  float edge = smoothstep(0.66,0.81,r);
  skin = mix(skin,c0,edge*clamp(0.55+0.42*q.x-0.54*q.y,0.0,1.0));
  vec2 h = vec2(q.x+p_gleam,q.y);
  float arc = max(abs(length(h)-0.647)-0.081, max(h.x-0.035,0.215-h.y));
  float glint = length((h-vec2(0.184,0.631))*vec2(1.0,1.2))-0.072;
  float lip = max(abs(r-0.777)-0.038,max(q.y+0.24,0.045-q.x));
  skin = mix(skin,c2,fillw(min(arc,glint),0.19));
  skin = mix(skin,c2,0.79*fillw(lip,0.12));
  return vec4(inked(skin,d),fillw(d,0.27));
}`,
});

/**
 * A solid air pocket pinned to the sheet: a low dome leaning to one side with a dented crown,
 * flat underside and smooth normals for the rim light. Local axes are right, away and up.
 */
function clean(v: number): number {
  return Number.isFinite(v) ? v : 0;
}
function buildPocketSolid(height = 0.95) {
  const NS = 20, NR = 6;
  const RX = 1.12, RY = 1.04, H = height, LEAN = 0.34, DENT = 0.38;
  function surface(v: number, t: number): [number, number, number] {
    const phi = v * Math.PI / 2;
    const rr = Math.cos(phi), zz = Math.sin(phi);
    const bx = Math.cos(t) * rr * RX, by = Math.sin(t) * rr * RY;
    const dx = bx - 0.45, dy = by - 0.35;
    const dent = Math.exp(-(dx * dx) / 0.14 - (dy * dy) / 0.25);
    const z = H * zz * (1 - DENT * dent);
    return [bx + LEAN * z, by, z];
  }
  const positions: number[] = [], indices: number[] = [];
  const ring = (k: number, i: number): number => k * NS + ((i + NS) % NS);
  for (let k = 0; k < NR; k++) {
    for (let i = 0; i < NS; i++) positions.push(...surface(k / NR, i * 2 * Math.PI / NS));
  }
  const apex = positions.length / 3;
  positions.push(...surface(1, 0));
  for (let k = 0; k < NR - 1; k++) for (let i = 0; i < NS; i++) {
    const a = ring(k, i), b = ring(k, i + 1), c = ring(k + 1, i + 1), d = ring(k + 1, i);
    indices.push(a, b, c, a, c, d);
  }
  for (let i = 0; i < NS; i++) indices.push(ring(NR - 1, i), ring(NR - 1, i + 1), apex);
  const normals = new Array<number>(positions.length).fill(0);
  for (let i = 0; i < indices.length; i += 3) {
    const a = indices[i]!, b = indices[i + 1]!, c = indices[i + 2]!;
    const ax = positions[a * 3]!, ay = positions[a * 3 + 1]!, az = positions[a * 3 + 2]!;
    const ux = positions[b * 3]! - ax, uy = positions[b * 3 + 1]! - ay, uz = positions[b * 3 + 2]! - az;
    const vx = positions[c * 3]! - ax, vy = positions[c * 3 + 1]! - ay, vz = positions[c * 3 + 2]! - az;
    const nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
    for (const j of [a, b, c]) {
      const k = j * 3;
      normals[k] = (normals[k] ?? 0) + nx;
      normals[k + 1] = (normals[k + 1] ?? 0) + ny;
      normals[k + 2] = (normals[k + 2] ?? 0) + nz;
    }
  }
  for (let i = 0; i < normals.length; i += 3) {
    const d = Math.hypot(clean(normals[i]!), clean(normals[i + 1]!), clean(normals[i + 2]!)) || 1;
    normals[i] = clean(normals[i]!) / d; normals[i + 1] = clean(normals[i + 1]!) / d; normals[i + 2] = clean(normals[i + 2]!) / d;
  }
  const edge = positions.length / 3;
  const base: number[] = [];
  for (let i = 0; i < NS; i++) {
    const [x, y] = surface(0, i * 2 * Math.PI / NS);
    positions.push(x, y, 0);
    normals.push(0, 0, -1);
    base.push(edge + i);
  }
  const center = positions.length / 3;
  positions.push(0, 0, 0);
  normals.push(0, 0, -1);
  for (let i = 0; i < NS; i++) indices.push(base[i]!, center, base[(i + 1) % NS]!);
  return { kind: 'custom' as const, positions, indices, normals };
}

/** One leaning, pinched pocket solid shared by every play; its base sits on the sheet. */
export const vinylPocketSolid = buildPocketSolid();
