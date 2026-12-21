import { defineShape } from '../core/define.ts';

// Taper from the root flare to the fork, then from the fork to each twig.
export const walkingOak = defineShape({
  name: 'walking-oak',
  about: 'A forked oak with a scalloped crown, lit leaf clusters and a flexing root flare.',
  params: { lean: 0, step: 0, spread: 1, twist: 0 },
  glsl: `float oakLimb(vec2 q, vec2 a, vec2 b, float r, float tip) {
  vec2 v = b - a;
  float t = clamp(dot(q - a, v) / dot(v, v), 0.0, 1.0);
  return length(q - a - t * v) - mix(r, tip, t);
}
vec4 shape(vec2 uv) {
  vec2 q = uv;
  q.x -= p_lean * (q.y + 0.92);
  vec2 fork = vec2(-0.035 + p_twist, -0.42);
  float bark = oakLimb(q, vec2(0.0,-0.83), fork, 0.155, 0.106);
  bark = min(bark, oakLimb(q, fork, vec2(0.08,0.26), 0.108, 0.035));
  for (int i = 0; i < 2; i++) {
    float side = 2.0 * float(i) - 1.0;
    vec2 elbow = vec2(0.265 * side, -0.235 + side * 0.055);
    bark = min(bark, oakLimb(q, fork, elbow, 0.069, 0.042));
    bark = min(bark, oakLimb(q, elbow, vec2(0.38 * side, 0.19), 0.046, 0.018));
    vec2 heel = vec2(side * (0.32 + 0.092 * p_step), -0.94 + max(0.0, side * p_step) * 0.13);
    bark = min(bark, oakLimb(q, vec2(0.0,-0.74), heel, 0.092, 0.025));
  }
  float grain = sin(32.0 * q.x + 2.4 * sin(6.0 * q.y));
  vec3 wood = mix(c1, c2, 0.2 + 0.28 * smoothstep(0.1,0.8,grain) - 0.14 * q.x);
  vec2 f = vec2(q.x / p_spread, q.y - 0.018 * p_step);
  float leaves = 2.0;
  float lit = 0.0;
  for (int i = 0; i < 7; i++) {
    float n = float(i);
    float a = n * 1.0472 + p_twist * 2.0;
    vec2 centre = vec2(0.4 * cos(a), 0.365 + 0.26 * sin(a));
    float r = 0.302 + 0.043 * sin(n * 13.8 + SEED * 5.0);
    if (i == 6) { centre = vec2(-0.065,0.51); r = 0.378; }
    vec2 delta = f - centre;
    float d = length(delta) - r;
    leaves = min(leaves, d);
    float light = 0.43 + centre.y * 0.53 + dot(delta,vec2(-0.58,0.84));
    lit = mix(lit, light, smoothstep(-0.018,0.014,-d));
  }
  float fleck = vnoise(f * 15.0 + vec2(SEED * 9.0, 0.0));
  leaves += 0.065 * (fleck - 0.5);
  lit += 0.27 * (fleck - 0.5);
  vec3 crown = mix(c1, c0, smoothstep(0.25,0.66,lit));
  crown = mix(crown, c2, 0.88 * smoothstep(0.79,0.88,lit));
  float d = min(bark, leaves);
  return vec4(inked(mix(wood, crown, fillw(leaves,0.2)), 1.65 * d), fillw(d,0.22));
}`,
});

// Sample in track coordinates so the stones stay behind as the leading edge advances.
export const turnedSoil = defineShape({
  name: 'turned-soil',
  about: 'A freshly gouged channel with two broken ridges and loose grit along the edges.',
  params: { span: 1, start: 0 },
  glsl: `vec4 shape(vec2 point) {
  vec2 uv = point * 1.18;
  float x = p_start + (uv.x + 1.0) * p_span;
  float z = uv.y + 0.09 * sin(6.5 * x + SEED * 8.0);
  vec2 q = vec2(x * 7.0, z * 2.5) + SEED * 12.0;
  float rubble = vnoise(q) + 0.4 * vnoise(q * 2.7);
  float endCap = smoothstep(0.0,0.22,(1.0 - abs(uv.x)) * p_span);
  float shoulder = abs(z) - (0.39 + 0.45 * (rubble - 0.4)) * endCap;
  float d = max(shoulder, abs(uv.x) - 0.99);
  float seam = abs(z + 0.08 * sin(14.0 * x));
  float edge = smoothstep(0.2,0.41,seam + 0.33 * (rubble - 0.65));
  vec3 dirt = mix(c0 * 0.48, c0, edge);
  dirt = mix(dirt, c1, edge * smoothstep(0.56,1.04,rubble));
  dirt = mix(dirt, c2, smoothstep(1.01,1.16,rubble));
  return vec4(inked(dirt, d * 1.6), fillw(d,0.22));
}`,
});
