import { defineShape } from '../core/define.ts';

export const ashImpression = defineShape({
  name: 'ash-impression',
  about: 'A broken palm impression with joint gaps and streaks of dragged powder.',
  params: { slip: 0, slant: 0.24, press: 1, wear: 0, grain: 1, residue: 0 },
  glsl: `
float ashFinger(vec2 q, vec2 root, vec2 tip, float radius) {
  vec2 axis = tip - root;
  float t = clamp(dot(q - root, axis) / dot(axis, axis), 0.0, 1.0);
  float joint = min(abs(t - 0.37), abs(t - 0.72));
  float pad = 1.0 - 0.19 * t + 0.14 * smoothstep(0.78, 1.0, t);
  float d = length(q - root - axis * t) - radius * pad * p_press;
  return max(d, (0.024 - joint) * length(axis));
}
float ashTrack(vec2 uv, vec2 tip, vec2 pull, float radius) {
  float t = clamp(dot(uv - tip, pull) / max(dot(pull, pull), 0.000001), 0.0, 1.0);
  return length(uv - tip - t * pull) - radius * p_press * (0.72 + 0.28 * t);
}
float ashPalm(vec2 q) {
  vec2 v = q - vec2(0.02, 0.04);
  float palm = (length(vec2(v.x, v.y * 1.58)) - 0.365);
  vec2 ball = q - vec2(-0.18, -0.13);
  float thumb = length(vec2(ball.x + 0.44 * ball.y, ball.y * 0.72)) - 0.173;
  vec2 heel = q - vec2(0.152, -0.146);
  float base = length(vec2(heel.x - 0.29 * heel.y, heel.y * 0.82)) - 0.19;
  float d = min(palm, min(thumb, base)) - 0.10 * (p_press - 1.0);
  float hollow = length((q - vec2(0.005 + 0.35 * q.y, -0.092)) * vec2(1.0, 0.56)) - 0.047;
  float crease = abs(q.y - 0.074 + 0.16 * q.x + 0.75 * q.x * q.x) - 0.009;
  d = max(d, -min(hollow, max(crease, abs(q.x - 0.07) - 0.202)));
  d = min(d, ashFinger(q, vec2(-0.299,-0.056), vec2(-0.619,0.232), 0.103));
  d = min(d, ashFinger(q, vec2(-0.223,0.249), vec2(-0.344,0.739), 0.086));
  d = min(d, ashFinger(q, vec2(-0.031,0.282), vec2(-0.051,0.838), 0.089));
  d = min(d, ashFinger(q, vec2(0.155,0.254), vec2(0.247,0.746), 0.081));
  return min(d, ashFinger(q, vec2(0.31,0.197), vec2(0.482,0.551), 0.071));
}
vec4 shape(vec2 uv) {
  vec2 seed = vec2(PLAY * 12.0, PLAY * 33.0);
  float across = uv.x + p_slant * uv.y;
  float rake = vnoise(vec2(across * 86.0, uv.y * 2.3) + seed);
  float streak = vnoise(vec2(across * 25.0, uv.y * 1.8) - seed);
  float travel = p_slip * mix(0.94 + 0.12 * streak, 0.02 + 0.85 * rake, p_residue);
  vec2 q = uv + vec2(-p_slant, 1.0) * travel;
  vec2 paper = uv * (81.0 / p_grain) + seed;
  float grit = hash21(floor(paper));
  float tooth = vnoise(paper * 0.51);
  float mottle = vnoise(uv * 11.0 + seed);
  float d = ashPalm(q) + 0.039 * (tooth - 0.5) + 0.026 * (grit - 0.5);
  float deposit = 0.36 * mottle + 0.24 * tooth + 0.40 * grit;
  deposit += 0.14 * smoothstep(0.0, 0.056, -d) - 0.14 * q.y;
  if (p_residue > 0.5 && p_slip > 0.001) {
    // Each pad combs out a track along the slip, not another copy of the hand.
    vec2 pull = vec2(p_slant, -1.0) * p_slip;
    float tracks = ashTrack(uv, vec2(-0.619, 0.232), pull, 0.078);
    tracks = min(tracks, ashTrack(uv, vec2(-0.344, 0.739), pull, 0.070));
    tracks = min(tracks, ashTrack(uv, vec2(-0.051, 0.838), pull, 0.073));
    tracks = min(tracks, ashTrack(uv, vec2(0.247, 0.746), pull, 0.065));
    tracks = min(tracks, ashTrack(uv, vec2(0.482, 0.551), pull, 0.058));
    d = min(d, tracks + 0.024 * (tooth - 0.5));
    deposit += 0.49 * streak + 0.57 * rake - 0.56 + 0.21 * uv.y;
    deposit -= 1.5 * (1.0 - smoothstep(0.0, 0.10, p_slip));
  }
  if (p_residue > 0.5 && p_slip <= 0.001) deposit = -1.0;
  float edge = max(d, (p_wear - deposit) * 0.16);
  vec3 pigment = mix(c2, c1, smoothstep(0.24, 0.64, mottle * 0.6 + tooth * 0.4));
  pigment = mix(pigment, c0, smoothstep(0.56, 0.92, 0.56 * grit + 0.44 * mottle));
  float opacity = EDGE > 0.2 ? mix(0.62, 1.0, grit) * (1.0 - 0.40 * p_residue) : 1.0;
  return vec4(inked(pigment, edge * 4.0), fillw(edge, 0.083) * opacity);
}`,
});
