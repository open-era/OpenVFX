import { defineShape } from '../core/index.ts';

// A warm pool of lanternlight on the flagstones under the dog and the post.
export const lanternPool = defineShape({
  name: 'dog-lantern-pool',
  about: 'An irregular pool of lanternlight on flagstones, warm at the centre and fading at the edge.',
  thin: '',
  params: { radius: 0.82, edge: 0.14, bright: 1, mottle: 0.6 },
  glsl: `vec4 shape(vec2 uv) {
  float r = length(uv);
  float n1 = vnoise(uv * vec2(3.4, 4.1) + PLAY * 7.0);
  float n2 = vnoise(uv * vec2(8.0, 9.3) + PLAY * 13.0 + 3.0);
  float rad = min(p_radius + (n1 - 0.5) * p_edge + (n2 - 0.5) * p_edge * 0.5, 0.93);
  float d = (r - rad) * 0.5;
  float fall = clamp(1.0 - r / max(rad, 0.05), 0.0, 1.0);
  // Flagstone seams and fine mottling in the light.
  float seam = 1.0 - smoothstep(0.0, 0.055, abs(vnoise(uv * vec2(4.6, 5.4) + PLAY * 3.0) - 0.5));
  float mott = 0.80 + 0.20 * vnoise(uv * vec2(11.0, 10.0) + PLAY * 5.0);
  // c0 primary hot centre, c1 secondary middle band, c2 accent outer fringe of the pool.
  vec3 lit = mix(c1, c0, smoothstep(0.40, 0.58, fall));
  lit = mix(c2, lit, smoothstep(0.05, 0.40, fall));
  lit *= mott * (1.0 - 0.18 * p_mottle * seam * smoothstep(0.10, 0.70, fall));
  lit *= p_bright;
  float soft = 1.0 - smoothstep(rad * 0.72, rad + 0.055, r);
  float a = EDGE > 0.2 ? soft : fillw(d, 0.8);
  return vec4(inked(lit, d), a);
}`,
});

// The dog's cast shadow laid flat on the floor, stretched long away from the lantern.
export const dogCastShadow = defineShape({
  name: 'dog-lantern-shadow',
  about: "A hound's cast shadow on the floor: a stretched dog silhouette with four legs, paws, a raised tail, body, neck, head, snout and ears.",
  thin: '',
  params: { reach: 0.90, width: 0.31, lean: 0.20, softness: 0.045, footU: 0.67, footV: 0.0, tail: 0.6 },
  glsl: `float dlEll(vec2 p, vec2 c, vec2 r) {
  vec2 q = (p - c) / r;
  return (length(q) - 1.0) * min(r.x, r.y);
}
float dlSeg(vec2 p, vec2 a, vec2 b, float ra, float rb) {
  vec2 pa = p - a, ba = b - a;
  float h = clamp(dot(pa, ba) / max(dot(ba, ba), 1e-5), 0.0, 1.0);
  return length(pa - ba * h) - mix(ra, rb, h);
}
vec4 shape(vec2 uv) {
  vec2 dir = normalize(vec2(-1.0, -p_lean));
  vec2 up = vec2(dir.y, -dir.x);
  vec2 v = uv - vec2(p_footU, p_footV);
  float along = dot(v, dir);
  float across = dot(v, up);
  float w = max(p_width, 0.04);
  float reach = max(p_reach, 0.08);
  float A = max(reach / w, 0.5);
  vec2 q = vec2(along, across) / w;
  // Dog profile in (X, Y): X runs 0 at the tail to 1 at the nose tip, Y runs -1 at the paws to 1 at the ear tips.
  float d = dlSeg(q, vec2(0.11 * A, 0.30), vec2(0.02 * A, 0.50 + 0.38 * p_tail), 0.10, 0.036);
  d = min(d, dlEll(q, vec2(0.24 * A, 0.10), vec2(0.13 * A, 0.50)));
  d = min(d, dlEll(q, vec2(0.46 * A, 0.02), vec2(0.24 * A, 0.52)));
  d = min(d, dlEll(q, vec2(0.66 * A, 0.06), vec2(0.12 * A, 0.50)));
  d = min(d, dlSeg(q, vec2(0.70 * A, 0.32), vec2(0.80 * A, 0.52), 0.22, 0.20));
  d = min(d, dlEll(q, vec2(0.84 * A, 0.50), vec2(0.095 * A, 0.22)));
  d = min(d, dlSeg(q, vec2(0.88 * A, 0.42), vec2(0.955 * A, 0.35), 0.15, 0.09));
  d = min(d, dlSeg(q, vec2(0.80 * A, 0.64), vec2(0.765 * A, 0.92), 0.12, 0.032));
  d = min(d, dlSeg(q, vec2(0.86 * A, 0.60), vec2(0.93 * A, 0.36), 0.10, 0.040));
  d = min(d, dlSeg(q, vec2(0.24 * A, -0.28), vec2(0.20 * A, -0.86), 0.14, 0.10));
  d = min(d, dlEll(q, vec2(0.22 * A, -0.91), vec2(0.15 * A, 0.14)));
  d = min(d, dlSeg(q, vec2(0.33 * A, -0.30), vec2(0.32 * A, -0.80), 0.12, 0.09));
  d = min(d, dlSeg(q, vec2(0.68 * A, -0.30), vec2(0.70 * A, -0.86), 0.13, 0.10));
  d = min(d, dlEll(q, vec2(0.73 * A, -0.91), vec2(0.15 * A, 0.14)));
  d = min(d, dlSeg(q, vec2(0.60 * A, -0.30), vec2(0.59 * A, -0.80), 0.11, 0.09));
  float dUv = d * w;
  float t = clamp(q.x / A, 0.0, 1.1);
  float blur = p_softness * (0.10 + 0.95 * t * t) + 0.008;
  float rim = smoothstep(-blur, blur, dUv);
  float a = EDGE > 0.2 ? 1.0 - rim : fillw(dUv, 0.10);
  vec3 shade = mix(c1, c0, 0.35 + 0.35 * t);
  shade = mix(shade, c2, clamp(0.10 + 0.55 * rim + 0.20 * t, 0.0, 0.80));
  float dark = 0.16 + 0.13 * t + 0.22 * rim;
  return vec4(inked(shade * dark, dUv * 1.7), a);
}`,
});

// The standing dog that casts the shadow, lit from the lantern on its right.
export const lanternDog = defineShape({
  name: 'dog-lantern-dog',
  about: 'A standing hound in silhouette facing the lantern, warm rim on its lit side, ears up, tail raised and a collar glint.',
  thin: '',
  params: { tail: 0.6 },
  glsl: `float dlEll(vec2 p, vec2 c, vec2 r) {
  vec2 q = (p - c) / r;
  return (length(q) - 1.0) * min(r.x, r.y);
}
float dlSeg(vec2 p, vec2 a, vec2 b, float ra, float rb) {
  vec2 pa = p - a, ba = b - a;
  float h = clamp(dot(pa, ba) / max(dot(ba, ba), 1e-5), 0.0, 1.0);
  return length(pa - ba * h) - mix(ra, rb, h);
}
vec4 shape(vec2 uv) {
  // Keep the whole dog inside its quad with a clear margin so nothing clips at the border.
  vec2 p = uv / 0.86;
  // Dog profile facing right: tail, rump, body, chest, neck, head, snout, ears and four legs.
  float d = dlSeg(p, vec2(-0.56, 0.02), vec2(-0.78, 0.20 + 0.36 * p_tail), 0.09, 0.028);
  d = min(d, dlEll(p, vec2(-0.36, -0.20), vec2(0.24, 0.36)));
  d = min(d, dlEll(p, vec2(0.02, -0.08), vec2(0.42, 0.32)));
  d = min(d, dlEll(p, vec2(0.36, -0.06), vec2(0.20, 0.31)));
  d = min(d, dlSeg(p, vec2(0.40, 0.06), vec2(0.56, 0.34), 0.16, 0.14));
  d = min(d, dlEll(p, vec2(0.62, 0.44), vec2(0.18, 0.19)));
  d = min(d, dlSeg(p, vec2(0.68, 0.40), vec2(0.90, 0.33), 0.105, 0.060));
  d = min(d, dlEll(p, vec2(0.92, 0.33), vec2(0.055, 0.050)));
  d = min(d, dlSeg(p, vec2(0.56, 0.58), vec2(0.50, 0.86), 0.085, 0.018));
  d = min(d, dlSeg(p, vec2(0.44, 0.56), vec2(0.34, 0.82), 0.075, 0.018));
  d = min(d, dlSeg(p, vec2(0.34, -0.28), vec2(0.36, -0.88), 0.10, 0.07));
  d = min(d, dlEll(p, vec2(0.43, -0.90), vec2(0.12, 0.07)));
  d = min(d, dlSeg(p, vec2(0.22, -0.26), vec2(0.21, -0.84), 0.085, 0.065));
  d = min(d, dlEll(p, vec2(0.27, -0.87), vec2(0.10, 0.06)));
  d = min(d, dlEll(p, vec2(-0.30, -0.38), vec2(0.18, 0.26)));
  d = min(d, dlSeg(p, vec2(-0.34, -0.52), vec2(-0.36, -0.86), 0.085, 0.065));
  d = min(d, dlEll(p, vec2(-0.30, -0.90), vec2(0.13, 0.07)));
  d = min(d, dlSeg(p, vec2(-0.18, -0.46), vec2(-0.14, -0.82), 0.075, 0.060));
  d = min(d, dlEll(p, vec2(-0.09, -0.86), vec2(0.10, 0.060)));
  float m = fillw(d, 0.5);
  vec3 body = mix(c1, c0, 0.26) * 0.36;
  float lit = smoothstep(-0.35, 0.85, p.x);
  float rim = smoothstep(-0.15, -0.016, d) * lit;
  body = mix(body, mix(c2, c0, 0.22), 0.90 * rim);
  body += c0 * 0.10 * lit;
  // Eye, nose and collar glint on the lantern side.
  float dEye = length(p - vec2(0.67, 0.48)) - 0.045;
  body = mix(body, mix(c2, c1, 0.25), 0.95 * fillw(dEye, 0.06));
  float dNose = length(p - vec2(0.925, 0.335)) - 0.042;
  body = mix(body, mix(c1, c0, 0.08) * 0.22, 0.85 * fillw(dNose, 0.05));
  float dCol = dlSeg(p, vec2(0.42, 0.00), vec2(0.64, 0.22), 0.045, 0.038);
  body = mix(body, mix(c2, c0, 0.45), 0.85 * fillw(dCol, 0.10));
  return vec4(inked(body, d * 1.6), m);
}`,
});
