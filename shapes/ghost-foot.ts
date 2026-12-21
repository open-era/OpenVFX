import { defineShape } from '../core/define.ts';

// Side profile in ankle space. The same distance field clips the luminous outline
// and the translucent inner planes, so neither can outlive the receding heel.
export const ghostFoot = defineShape({
  name: 'ghost-foot',
  about: 'A pointed kicking foot with a streaming ankle and a ragged heel-to-toe wipe.',
  params: { front: -1, edge: 0.04, fray: 0.08, phase: 0, outline: 0, arch: 0.12 },
  glsl: `float limb(vec2 q, vec2 a, vec2 b, float ra, float rb) {
  vec2 ab = b - a;
  float t = clamp(dot(q - a, ab) / dot(ab, ab), 0.0, 1.0);
  return length(q - a - t * ab) - mix(ra, rb, t);
}
float joinFoot(float a, float b, float r) {
  float h = max(r - abs(a - b), 0.0);
  return min(a, b) - h * h / (4.0 * r);
}
vec4 shape(vec2 uv) {
  vec2 q = uv;
  float flow = p_phase + 4.0 * U;
  float calf = limb(q, vec2(-0.47, 0.02), vec2(-0.65, 0.72), 0.193, 0.264);
  float plume = 0.585 + 0.122 * sin(23.0 * q.x + flow) + 0.052 * sin(47.0 * q.x - flow);
  calf = max(calf, q.y - plume);
  float heel = limb(q, vec2(-0.527, -0.215), vec2(-0.436, 0.017), 0.217, 0.185);
  float ankle = joinFoot(calf, heel, 0.092);
  float instep = limb(q, vec2(-0.35, -0.065), vec2(0.319, -0.234), 0.237, 0.165);
  float ball = limb(q, vec2(0.30, -0.245), vec2(0.50, -0.256), 0.176, 0.146);
  float toe = limb(q, vec2(0.49, -0.244), vec2(0.741, -0.203), 0.126, 0.108);
  float smallToe = limb(q, vec2(0.493, -0.303), vec2(0.682, -0.31), 0.084, 0.071);
  toe = joinFoot(toe, smallToe, 0.018);
  float sole = joinFoot(joinFoot(ankle, instep, 0.16), joinFoot(ball, toe, 0.072), 0.098);
  float hollow = (q.x + 0.123) * (q.x + 0.123);
  sole = max(sole, -0.431 + p_arch * exp(-11.0 * hollow) - q.y);
  float curl = 0.65 * sin(q.y * 21.0 - flow) + 0.35 * sin(q.y * 47.0 + flow);
  float tears = vnoise(q * vec2(12.0, 19.0) + vec2(flow, p_phase));
  // Delay the trailing ankle just enough for the underside of the heel to go first.
  float heelLead = 0.20 * max(q.y + 0.18, 0.0) + 0.12 * smoothstep(-0.24, 0.05, q.y);
  float cut = p_front - q.x + p_fray * (curl + 1.45 * (tears - 0.5)) - heelLead;
  float d = max(sole, cut);
  if (p_outline > 0.5) {
    float band = p_edge * (1.0 - 0.32 * smoothstep(0.47, 0.82, q.x));
    float line = stroke(d + band * 0.27, band);
    float aura = halo(abs(d), 3.5 * band) * EDGE * 0.43
      * (1.0 - smoothstep(p_edge, p_edge * 2.5, max(sole, cut)));
    float heat = max(fillw(-cut - 0.068, 0.1), smoothstep(0.2, 0.8, q.x));
    return vec4(mix(c0, c1, heat), max(line, aura));
  }
  // A sweep of light follows the instep, with two turns of binding at the ankle.
  float plane = q.y + 0.135 + 0.078 * sin(q.x * 3.4 + 0.55);
  float shade = smoothstep(-0.065, 0.065, plane);
  float seam = q.y - 0.32 * (q.x + 0.49);
  float wrap = min(abs(seam - 0.19), abs(seam - 0.29));
  float ridge = limb(q, vec2(-0.287, 0.073), vec2(0.384, -0.175), 0.034, 0.011);
  float bone = length((q - vec2(-0.486, -0.041)) * vec2(1.0, 0.82)) - 0.076;
  float toeFold = limb(q, vec2(0.625, -0.243), vec2(0.777, -0.283), 0.007, 0.018);
  float marks = min(min(ridge, bone), min(wrap - 0.026, toeFold));
  vec3 col = mix(c1, c0, shade);
  col = mix(col, c2, max(fillw(marks, 0.08), fillw(-cut - 0.087, 0.12)));
  float mist = 0.46 + 0.27 * shade + 0.24 * fillw(marks, 0.08);
  return vec4(inked(col, d), fillw(d, 0.32) * mix(1.0, mist, EDGE));
}`,
});
