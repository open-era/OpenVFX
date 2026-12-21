import { defineShape } from '../core/define.ts';

export const swapSquare = defineShape({
  name: 'swap-square',
  about: 'A bevelled playing square with a recessed seat and four corner studs.',
  params: { seat: 0.58 },
  glsl: `vec4 shape(vec2 uv) {
    vec2 q = abs(uv);
    float edge = max(max(q.x,q.y)-0.91,(q.x+q.y-1.64)*0.7071);
    float r = length(uv);
    vec3 tile = mix(c0,c1,0.24+0.12*uv.y);
    tile = mix(tile,c1,0.48*stroke(edge+0.105,0.035));
    tile = mix(tile,c0*0.43,fill(r-p_seat));
    tile = mix(tile,c2,0.65*stroke(r-p_seat,0.04));
    tile = mix(tile,c2,fillw(length(q-vec2(0.68))-0.052,0.08));
    return vec4(inked(tile,edge),fill(edge));
  }`,
});

export const swapCounter = defineShape({
  name: 'swap-counter',
  about: 'A thick game counter with a raised lip and a rotating diamond or cross inlay.',
  params: { badge: 0, angle: 0, stamp: 0.36, tilt: 0.75 },
  glsl: `vec4 shape(vec2 uv) {
    vec2 top = vec2(uv.x,(uv.y-0.09)/p_tilt);
    float r = length(top);
    float d = length(vec2(uv.x,(uv.y-clamp(uv.y,-0.09,0.09))/p_tilt))-0.86;
    vec3 side = mix(c1,c0,0.32+0.18*uv.x);
    vec3 face = mix(c0,c2,0.11+0.12*top.y);
    face = mix(face,c1,0.78*stroke(r-0.64,0.068));
    face = mix(face,c2,stroke(r-0.765,0.046)*smoothstep(-0.2,0.6,top.y-top.x));
    float ca = cos(p_angle), sa = sin(p_angle);
    vec2 p = abs(vec2(ca*top.x-sa*top.y, sa*top.x+ca*top.y));
    float gem = (p.x+p.y-p_stamp*1.2)*0.7071;
    float crossMark = max(min(p.x,p.y)-p_stamp*0.34,max(p.x,p.y)-p_stamp);
    float symbol = mix(gem,crossMark,p_badge);
    face = mix(face,c1*0.52,fillw(symbol-0.074,0.28));
    face = mix(face,c2,fillw(symbol,0.28));
    vec3 paint = mix(side,face,fillw(r-0.85,0.45));
    return vec4(inked(paint,d),fill(d));
  }`,
});

/**
 * A bevelled playing-square solid lying in the ground plane: local X right, Y away, Z up. Its footprint fits
 * inside the opaque core of the flat swap-square drawing (local X 0.62, Y 0.70) so the soft neon rim of the
 * painted face hides it in flat 2D hosts, and its top face sits at local Z 0. 20 triangles.
 */
export const tileSolid = ((): { kind: 'custom'; positions: number[]; indices: number[] } => {
  const w = 0.62, d = 0.70;
  const wall = -0.10, bottom = -0.62;
  const tw = 0.55, td = 0.63;
  const positions: number[] = [];
  const vertex = (x: number, y: number, z: number): number => {
    positions.push(x, y, z);
    return positions.length / 3 - 1;
  };
  const r0 = [vertex(-w, -d, bottom), vertex(w, -d, bottom), vertex(w, d, bottom), vertex(-w, d, bottom)];
  const r1 = [vertex(-w, -d, wall), vertex(w, -d, wall), vertex(w, d, wall), vertex(-w, d, wall)];
  const r2 = [vertex(-tw, -td, 0), vertex(tw, -td, 0), vertex(tw, td, 0), vertex(-tw, td, 0)];
  const faces: [number, number, number][] = [];
  const quad = (a: number, b: number, c: number, e: number): void => { faces.push([a, b, c], [a, c, e]); };
  quad(r0[0]!, r0[1]!, r0[2]!, r0[3]!);
  for (let i = 0; i < 4; i++) {
    const j = (i + 1) % 4;
    quad(r0[i]!, r0[j]!, r1[j]!, r1[i]!);
    quad(r1[i]!, r1[j]!, r2[j]!, r2[i]!);
  }
  quad(r2[0]!, r2[1]!, r2[2]!, r2[3]!);
  const indices: number[] = [];
  for (const [a, b, c] of faces) {
    const ax = positions[a * 3]!, ay = positions[a * 3 + 1]!, az = positions[a * 3 + 2]!;
    const bx = positions[b * 3]!, by = positions[b * 3 + 1]!, bz = positions[b * 3 + 2]!;
    const cx = positions[c * 3]!, cy = positions[c * 3 + 1]!, cz = positions[c * 3 + 2]!;
    const ux = bx - ax, uy = by - ay, uz = bz - az;
    const vx = cx - ax, vy = cy - ay, vz = cz - az;
    const nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
    const mx = (ax + bx + cx) / 3, my = (ay + by + cy) / 3, mz = (az + bz + cz) / 3 + 0.31;
    if (nx * mx + ny * my + nz * mz >= 0) indices.push(a, b, c);
    else indices.push(a, c, b);
  }
  return { kind: 'custom', positions, indices };
})();

/**
 * A thick round counter solid turned about the vertical axis, with a rounded rim and a domed face. Its radius
 * fits inside the opaque core of the flat swap-counter drawing so the painted face hides it in flat 2D hosts.
 * Radially symmetric, so it can spin without changing its face. 128 triangles at 16 segments.
 */
export const counterSolid: { kind: 'lathe'; profile: [number, number][]; segments: number } = {
  kind: 'lathe',
  profile: [[0.53, 0], [0.53, 0.030], [0.50, 0.050], [0.38, 0.060], [0, 0.060]],
  segments: 16,
};
