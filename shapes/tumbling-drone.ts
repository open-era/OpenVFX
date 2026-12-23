import { defineShape } from '../core/define.ts';

/** Shorthand for object-space positions so vector literals stay expressions, not colour values. */
const SPACE = `
vec3 V3(float x, float y, float z) { return vec3(x, y, z); }
`;

/**
 * A four-rotor quadcopter built from real 3D primitives (hull, canopy, camera pod, four swept arms, four motor hubs,
 * four blurred rotor discs, landing skids, tail antenna) and projected orthographically after a rotation by
 * p_yaw, p_pitch and p_roll. The 2D view is this 3D object seen head-on; tumbling and the pull-up come from those
 * angles. Light is evaluated in object space, so the shading turns with the airframe.
 */
export const tumbleDrone = defineShape({
  name: 'tumble-drone',
  about: 'A quadcopter airframe in true 3D projection, tumbling by its pitch, roll and yaw and with spinning rotor blur.',
  params: { pitch: 0, roll: 0, yaw: 0, rotor: 0 },
  glsl: `${SPACE}
vec3 toObj(vec3 v) {
  float cy = cos(p_yaw), sy = sin(p_yaw);
  float cp = cos(p_pitch), sp = sin(p_pitch);
  float cr = cos(p_roll), sr = sin(p_roll);
  vec3 a = vec3(cy * v.x - sy * v.z, v.y, sy * v.x + cy * v.z);
  vec3 b = vec3(cp * a.x + sp * a.y, -sp * a.x + cp * a.y, a.z);
  return vec3(b.x, cr * b.y + sr * b.z, -sr * b.y + cr * b.z);
}
vec4 hitSphere(vec3 o, vec3 d, vec3 c, float r) {
  vec3 m = o - c;
  float b = dot(m, d);
  float h = b * b - (dot(m, m) - r * r);
  if (h < 0.0) return vec4(1e9);
  float t = -b - sqrt(h);
  return t < 0.0 ? vec4(1e9) : vec4(t, normalize(m + t * d));
}
vec4 hitBox(vec3 o, vec3 d, vec3 c, vec3 h) {
  vec3 m = o - c;
  vec3 sg = vec3(d.x < 0.0 ? -1.0 : 1.0, d.y < 0.0 ? -1.0 : 1.0, d.z < 0.0 ? -1.0 : 1.0);
  vec3 dd = mix(d, sg * 1e-4, vec3(1.0) - step(vec3(1e-4), abs(d)));
  vec3 inv = 1.0 / dd;
  vec3 ta = (-h - m) * inv;
  vec3 tb = (h - m) * inv;
  vec3 lo = min(ta, tb);
  vec3 hi = max(ta, tb);
  float tN = max(max(lo.x, lo.y), lo.z);
  float tF = min(min(hi.x, hi.y), hi.z);
  if (tN > tF || tF < 0.0) return vec4(1e9);
  vec3 nrm = vec3(0.0, 2.0, 0.0);
  if (tN == lo.x) nrm = vec3(-sg.x, 0.0, 0.0);
  else if (tN == lo.y) nrm = vec3(0.0, -sg.y, 0.0);
  else nrm = vec3(0.0, 0.0, -sg.z);
  return vec4(tN > 0.0 ? tN : tF, nrm);
}
vec4 hitArm(vec3 o, vec3 d, vec3 c, vec3 h, float ang) {
  float ca = cos(ang), sa = sin(ang);
  vec3 m = o - c;
  vec3 lo = vec3(ca * m.x - sa * m.z, m.y, sa * m.x + ca * m.z);
  vec3 ld = vec3(ca * d.x - sa * d.z, d.y, sa * d.x + ca * d.z);
  vec4 hit = hitBox(lo, ld, vec3(0.0), h);
  if (hit.x > 1e8) return hit;
  vec3 ln = hit.yzw;
  return vec4(hit.x, ca * ln.x + sa * ln.z, ln.y, -sa * ln.x + ca * ln.z);
}
vec4 hitDisc(vec3 o, vec3 d, vec3 c, float r, float hh) {
  vec3 m = o - c;
  float a = d.x * d.x + d.z * d.z;
  float b = m.x * d.x + m.z * d.z;
  float cc = m.x * m.x + m.z * m.z - r * r;
  float h2 = b * b - a * cc;
  float best = 1e9;
  vec3 nrm = vec3(0.0, 2.0, 0.0);
  if (a > 1e-6 && h2 >= 0.0) {
    float t = (-b - sqrt(h2)) / a;
    float y = m.y + t * d.y;
    if (t > 0.0 && abs(y) <= hh) {
      best = t;
      nrm = normalize(vec3(m.x + t * d.x, 0.0, m.z + t * d.z));
    }
  }
  if (abs(d.y) > 1e-5) {
    float t1 = (-hh - m.y) / d.y;
    if (t1 > 0.0 && t1 < best) {
      vec2 q = vec2(m.x + t1 * d.x, m.z + t1 * d.z);
      if (dot(q, q) <= r * r) { best = t1; nrm = vec3(0.0, -2.0, 0.0); }
    }
    float t2 = (hh - m.y) / d.y;
    if (t2 > 0.0 && t2 < best) {
      vec2 q = vec2(m.x + t2 * d.x, m.z + t2 * d.z);
      if (dot(q, q) <= r * r) { best = t2; nrm = vec3(0.0, 2.0, 0.0); }
    }
  }
  return best > 1e8 ? vec4(1e9) : vec4(best, nrm);
}
vec4 shape(vec2 uv) {
  vec3 ro = toObj(V3(uv.x, uv.y, 2.4));
  vec3 rd = toObj(V3(0.0, 0.0, -1.0));
  float best = 1e9;
  vec3 nrm = vec3(0.0, 2.0, 0.0);
  float mat = 0.0;
  vec3 aux = vec3(0.0);
  vec4 h = hitBox(ro, rd, V3(0.0, 0.0, 0.0), V3(0.25, 0.095, 0.18));
  if (h.x < best) { best = h.x; nrm = h.yzw; mat = 0.0; }
  h = hitSphere(ro, rd, V3(0.05, 0.085, 0.0), 0.105);
  if (h.x < best) { best = h.x; nrm = h.yzw; mat = 0.0; }
  h = hitSphere(ro, rd, V3(0.245, -0.035, 0.0), 0.068);
  if (h.x < best) { best = h.x; nrm = h.yzw; mat = 2.0; }
  // Landing skids and struts on both sides.
  for (int i = 0; i < 2; i++) {
    float sz = i == 0 ? -1.0 : 1.0;
    h = hitBox(ro, rd, V3(0.0, -0.15, sz * 0.14), V3(0.2, 0.018, 0.016));
    if (h.x < best) { best = h.x; nrm = h.yzw; mat = 1.0; }
    h = hitBox(ro, rd, V3(0.09, -0.095, sz * 0.135), V3(0.02, 0.058, 0.014));
    if (h.x < best) { best = h.x; nrm = h.yzw; mat = 1.0; }
    h = hitBox(ro, rd, V3(-0.09, -0.095, sz * 0.135), V3(0.02, 0.058, 0.014));
    if (h.x < best) { best = h.x; nrm = h.yzw; mat = 1.0; }
  }
  // Tail mast with a small beacon.
  h = hitBox(ro, rd, V3(-0.16, 0.15, 0.0), V3(0.014, 0.09, 0.014));
  if (h.x < best) { best = h.x; nrm = h.yzw; mat = 1.0; }
  h = hitSphere(ro, rd, V3(-0.16, 0.25, 0.0), 0.028);
  if (h.x < best) { best = h.x; nrm = h.yzw; mat = 2.0; }
  // Four arms, motor hubs and blurred rotor discs.
  for (int i = 0; i < 4; i++) {
    float ang = 0.78539816 + float(i) * 1.57079633;
    vec3 dir = vec3(cos(ang), 0.0, -sin(ang));
    vec3 hub = dir * 0.43 + V3(0.0, 0.05, 0.0);
    h = hitArm(ro, rd, dir * 0.297 + V3(0.0, 0.03, 0.0), V3(0.325, 0.038, 0.038), ang);
    if (h.x < best) { best = h.x; nrm = h.yzw; mat = 1.0; }
    h = hitSphere(ro, rd, hub, 0.055);
    if (h.x < best) { best = h.x; nrm = h.yzw; mat = 1.0; }
    vec3 rc = hub + V3(0.0, 0.055, 0.0);
    h = hitDisc(ro, rd, rc, 0.195, 0.01);
    if (h.x < best) {
      best = h.x;
      nrm = h.yzw;
      mat = 3.0;
      vec3 p = ro + rd * best;
      aux = vec3(p.x - rc.x, p.z - rc.z, float(i));
    }
  }
  if (best > 1e8) return vec4(0.0);
  vec3 col;
  if (mat > 2.5) {
    float ang = atan(aux.y, aux.x);
    float rr = length(aux.xy) / 0.195;
    float streak = 0.5 + 0.5 * cos(ang * 2.0 + p_rotor + aux.z * 1.7);
    col = mix(c1, c2, 0.1 + 0.62 * streak * streak);
    col *= 0.72 + 0.28 * (1.0 - smoothstep(0.45, 1.0, rr));
  } else {
    vec3 L = normalize(toObj(V3(0.42, 0.72, 0.55)));
    vec3 V = normalize(toObj(V3(0.0, 0.0, 1.0)));
    vec3 nn = normalize(nrm);
    float diff = clamp(dot(nn, L), 0.0, 1.0);
    float rim = pow(1.0 - abs(dot(nn, V)), 2.2);
    vec3 base = mat < 0.5 ? c0 : (mat < 1.5 ? c1 : c2);
    col = base * (0.44 + 0.8 * diff) + base * 0.35 * rim;
    col += c2 * 0.28 * step(1.5, mat) * (0.4 + 0.6 * rim);
  }
  return vec4(col, 1.0);
}`,
});

/**
 * Ground rotor-wash: an expanding ring of blown dust with radial lanes and an inner echo, lying flat on the floor
 * (`space: 'ground'`). U drives the spread and thinning; spokes and swirl shape the lanes.
 */
export const dustWash = defineShape({
  name: 'drone-dust-wash',
  about: 'A spreading ground ring of rotor-wash dust with radial lanes and an inner echo.',
  params: { spokes: 16, swirl: 1.4, spread: 0.92 },
  glsl: `vec4 shape(vec2 uv) {
  float u = clamp(U, 0.0, 1.0);
  float r = length(uv);
  float a = atan(uv.y, uv.x);
  float grow = 1.0 - pow(1.0 - u, 2.4);
  float rad = mix(0.14, 0.9 * p_spread, grow);
  float wide = mix(0.26, 0.05, grow);
  float crease = 0.5 + 0.5 * cos(a * p_spokes + p_swirl * grow + sin(a * 3.0 + PLAY * 6.28) * 1.2);
  float spoke = smoothstep(0.22, 0.82, crease);
  float d = abs(r - rad) - wide * (0.4 + 0.6 * spoke) * 0.5;
  float echo = abs(r - rad * 0.6) - wide * 0.2;
  d = min(d, echo);
  float lane = max(abs(r - rad * 0.82) - wide * 0.26, (0.3 - spoke) * 0.16);
  d = min(d, lane);
  vec3 col = mix(c1, c0, smoothstep(rad - wide, rad + wide * 0.2, r));
  col = mix(col, c2, smoothstep(0.5, 0.98, spoke) * smoothstep(rad * 0.45, rad * 0.95, r) * 0.82);
  return vec4(inked(col, d), fillw(d, 0.42));
}`,
});
