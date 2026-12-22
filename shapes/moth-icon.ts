import { defineShape } from '../core/index.ts';

export const moth = defineShape({
  name: 'moth-icon',
  about: 'A moth seen from above: two pairs of wings around a plump body, an eyespot and curved antennae. Animate flap from folded to spread.',
  params: { flap: 0.84 },
  glsl: `float segDist(vec2 p, vec2 a, vec2 b) {
  vec2 pa = p - a;
  vec2 ba = b - a;
  float h = clamp(dot(pa, ba) / max(dot(ba, ba), 1e-5), 0.0, 1.0);
  return length(pa - ba * h);
}
float ellDist(vec2 p, vec2 c, vec2 r) {
  vec2 d = (p - c) / r;
  return (length(d) - 1.0) * min(r.x, r.y);
}
vec4 shape(vec2 uv) {
  vec2 q = uv;
  float f = clamp(p_flap, 0.0, 1.0);
  vec2 m = vec2(abs(q.x), q.y);
  // Upper wings hinge near the shoulders and sweep up when folded.
  float a = mix(1.16, 0.26, f);
  vec2 ua = vec2(cos(a), sin(a));
  vec2 v = m - vec2(0.03, 0.10);
  vec2 wu = vec2(dot(v, ua), dot(v, vec2(-ua.y, ua.x)));
  float upper = ellDist(wu, vec2(0.40, 0.0), vec2(0.42, 0.25));
  // Lower wings hang below the hinge and swing out with the beat.
  float b = mix(-0.95, -0.30, f);
  vec2 ub = vec2(cos(b), sin(b));
  vec2 v2 = m - vec2(0.03, 0.02);
  vec2 wl = vec2(dot(v2, ub), dot(v2, vec2(-ub.y, ub.x)));
  float lower = ellDist(wl, vec2(0.34, 0.0), vec2(0.34, 0.20));
  // Plump body, round head and two feathery antennae.
  float body = ellDist(q, vec2(0.0, -0.02), vec2(0.135, 0.42));
  float head = length(q - vec2(0.0, 0.48)) - 0.12;
  float ant = min(segDist(m, vec2(0.05, 0.58), vec2(0.19, 0.80)), segDist(m, vec2(0.19, 0.80), vec2(0.37, 0.78))) - 0.04;
  float wings = min(upper, lower);
  float d = min(min(wings, body), head);
  // Upper wings run from deeper secondary at the root to primary, with an accent eyespot.
  vec3 upCol = mix(c1, c0, smoothstep(0.05, 0.34, wu.x));
  float eye = length(wu - vec2(0.44, 0.0)) - 0.118;
  float eyeDot = length(wu - vec2(0.44, 0.0)) - 0.05;
  upCol = mix(upCol, c2, fillw(eye, 0.12));
  upCol = mix(upCol, c1, fillw(eyeDot, 0.07));
  vec3 loCol = mix(c1, c0, 0.22 + 0.32 * smoothstep(0.15, 0.42, wl.x));
  vec3 col = mix(upCol, loCol, step(lower, upper));
  col = mix(col, mix(c2, c0, 0.15), step(body, wings));
  col = mix(col, c2, step(head, min(body, wings)));
  vec3 rgb = inked(col, d * 1.22);
  // Antennae are thin: colour them directly so an ink outline never swallows them.
  float antCov = fillw(ant, 0.24);
  rgb = mix(rgb, c2, antCov);
  float cov = max(fill(d), antCov);
  return vec4(rgb, cov);
}`,
});
