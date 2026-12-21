import { defineShape } from '../core/index.ts';

// Ragged ring of shade hugging the outside of the sunlit pool.
export const poolShade = defineShape({
  name: 'pool-shade',
  about: 'A ragged darker ring of ground shading around the sunlit pool.',
  params: { patch: 0.8475, mottle: 1, phase: 0, width: 0.06 },
  glsl: `vec4 shape(vec2 uv) {
  float ang = atan(uv.y, uv.x);
  float r = length(uv);
  float rag = 0.045 * (abs(sin(ang * 4.0 + 1.3 + p_phase)) - 0.5)
            + 0.030 * (abs(sin(ang * 7.0 - 0.7 + p_phase * 0.6)) - 0.5)
            + 0.020 * sin(ang * 13.0 + 2.1 - p_phase * 0.4);
  float edge = p_patch * (1.0 + rag * (0.6 + 0.4 * p_mottle));
  float outer = edge + p_width;
  float cover = fillw(r - outer, 0.09) * fillw(edge - r, 0.09);
  float ray = 0.5 + 0.5 * sin(ang * 11.0 + p_phase * 3.0 + r * 9.0);
  vec3 paint = mix(c0, c1, smoothstep(edge, outer, r) * 0.25);
  paint = mix(paint, c2, smoothstep(outer - 0.034, outer, r) * ray * 0.68);
  return vec4(paint, cover);
}`,
});

// Ragged sunlit pool on the floor. The same edge formula is repeated in crabShadow so the cast shadow
// only falls where the light is.
export const sunlitFloor = defineShape({
  name: 'sunlit-floor',
  about: 'A ragged pool of sunlight on the ground with soft dappled patches.',
  params: { patch: 0.8475, mottle: 1, phase: 0 },
  glsl: `vec4 shape(vec2 uv) {
  float ang = atan(uv.y, uv.x);
  float r = length(uv);
  float rag = 0.045 * (abs(sin(ang * 4.0 + 1.3 + p_phase)) - 0.5)
            + 0.030 * (abs(sin(ang * 7.0 - 0.7 + p_phase * 0.6)) - 0.5)
            + 0.020 * sin(ang * 13.0 + 2.1 - p_phase * 0.4);
  float edge = p_patch * (1.0 + rag * (0.6 + 0.4 * p_mottle));
  float d = r - edge;
  float cover = fill(d);
  float pool = smoothstep(edge, edge * 0.05, r);
  float n1 = vnoise(uv * 3.4 + vec2(p_phase, 1.7));
  float n2 = vnoise(uv * 8.0 + vec2(-2.3, p_phase * 1.3));
  float dapple = max(smoothstep(0.42, 0.72, n1) * 0.80, smoothstep(0.52, 0.76, n2) * 0.60);
  vec3 paint = mix(c0, c1, 0.18 + 0.42 * pool + 0.30 * dapple);
  paint = mix(paint, c2, dapple * 0.32 * pool);
  float band = smoothstep(0.68, 0.99, r / max(edge, 1e-3));
  paint = mix(paint, c2, band * 0.85);
  float ripple = 0.5 + 0.5 * sin(r * 15.0 + ang * 3.0 - 3.0 * p_phase);
  paint = mix(paint, c1, ripple * pool * 0.15);
  return vec4(paint, cover);
}`,
});

// The crab silhouette seen from above: serrated carapace, eight pointed legs, two snapping pincers and
// stalked eyes. Drawn only inside the sunlit pool (same ragged edge as sunlitFloor).
export const crabShadow = defineShape({
  name: 'crab-shadow',
  about: 'Top-down jagged crab silhouette with stepping legs, snapping pincers and a serrated shell.',
  params: { scale: 0.25, travel: 0, drift: 0, gait: 0, snap: 0.6, jag: 1, gap: 1, patch: 0.8475, mottle: 1, phase: 0 },
  glsl: `float crabSeg(vec2 p, vec2 a, vec2 b, float wa, float wb) {
  vec2 v = b - a;
  float t = clamp(dot(p - a, v) / max(dot(v, v), 1e-5), 0.0, 1.0);
  return length(p - a - v * t) - mix(wa, wb, t);
}
vec4 shape(vec2 uv) {
  float ang = atan(uv.y, uv.x);
  float r = length(uv);
  float rag = 0.045 * (abs(sin(ang * 4.0 + 1.3 + p_phase)) - 0.5)
            + 0.030 * (abs(sin(ang * 7.0 - 0.7 + p_phase * 0.6)) - 0.5)
            + 0.020 * sin(ang * 13.0 + 2.1 - p_phase * 0.4);
  float edge = p_patch * (1.0 + rag * (0.6 + 0.4 * p_mottle));
  float mask = fill(r - edge);
  if (mask <= 0.001) return vec4(0.0);
  vec2 c = (uv - vec2(p_travel, p_drift)) / max(p_scale, 1e-4);
  if (dot(c, c) > 2.25) return vec4(0.0);
  float rock = 0.07 * sin(p_gait + 0.6);
  vec2 q = vec2(c.x * cos(rock) + c.y * sin(rock), -c.x * sin(rock) + c.y * cos(rock));
  q.y -= 0.02 * sin(2.0 * p_gait + 0.4);
  // serrated carapace rim
  vec2 e = q * vec2(1.0 / 0.50, 1.0 / 0.34);
  float er = length(e);
  float ea = atan(e.y, e.x);
  float tooth = abs(fract(ea * 1.7507 + 0.5) - 0.5) * 2.0;
  float shellD = (er - 1.0 - p_jag * 0.13 * tooth) * 0.34;
  // eight pointed legs stepping in a scuttle wave
  float legsD = 1.0e3;
  for (int i = 0; i < 8; i++) {
    float fi = float(i);
    float side = fi < 3.5 ? -1.0 : 1.0;
    float f = mod(fi, 4.0) / 3.0;
    float fan = 0.21 - 0.42 * f;
    float ph = p_gait + mod(fi, 4.0) * 1.35 + (side > 0.0 ? 0.0 : 3.14159265);
    float stp = sin(ph);
    float cph = cos(ph);
    vec2 a = vec2(side * 0.36, fan * 0.62);
    vec2 k = vec2(side * (0.52 + 0.07 * stp), fan * 1.00 + 0.05 * cph);
    vec2 b = vec2(side * (0.76 + 0.09 * stp), fan * 1.62 + 0.03 * stp);
    legsD = min(legsD, crabSeg(q, a, k, 0.068, 0.052));
    legsD = min(legsD, crabSeg(q, k, b, 0.050, 0.014));
  }
  // two pincers held out in front, snapping open and shut
  float clawsD = 1.0e3;
  float clawTip = 0.0;
  for (int s = 0; s < 2; s++) {
    float side = s == 0 ? -1.0 : 1.0;
    float sway = 0.04 * sin(p_gait + (side > 0.0 ? 0.4 : 2.2));
    float lift = 0.03 * cos(p_gait * 2.0 + (side > 0.0 ? 0.0 : 1.6));
    vec2 sh = vec2(side * 0.22, 0.24);
    vec2 el = vec2(side * (0.42 + sway), 0.44 + lift);
    vec2 hd = vec2(side * (0.44 + sway * 1.5), 0.60 + lift);
    float armD = min(crabSeg(q, sh, el, 0.062, 0.052), crabSeg(q, el, hd, 0.052, 0.058));
    vec2 lc = q - hd;
    float ca = cos(side * 0.18);
    float sa = sin(side * 0.18);
    vec2 w = vec2(ca * lc.x + sa * lc.y, -sa * lc.x + ca * lc.y) / 0.21;
    float palmD = (length(w * vec2(1.0 / 0.42, 1.0 / 0.46)) - 1.0) * 0.40;
    float open = 0.05 + 0.50 * clamp(p_gap, 0.1, 2.0) * clamp(p_snap, 0.0, 1.0);
    float jawA = crabSeg(w, vec2(0.0, 0.10), vec2(open, 0.95), 0.21, 0.022);
    float jawB = crabSeg(w, vec2(0.0, 0.10), vec2(-open, 0.95), 0.21, 0.022);
    float pincerD = min(palmD, min(jawA, jawB)) * 0.21;
    float cd = min(armD, pincerD);
    clawsD = min(clawsD, cd);
    clawTip = max(clawTip, cd < 0.0 ? smoothstep(0.30, 0.85, w.y) : 0.0);
  }
  // stalked eyes on the front of the shell
  float eyesD = 1.0e3;
  for (int s = 0; s < 2; s++) {
    float side = s == 0 ? -1.0 : 1.0;
    vec2 base = vec2(side * 0.13, 0.30);
    vec2 tip = vec2(side * 0.18, 0.47 + 0.008 * sin(p_gait * 2.0));
    eyesD = min(eyesD, crabSeg(q, base, tip, 0.040, 0.034));
    eyesD = min(eyesD, length(q - tip) - 0.062);
  }
  float d = min(shellD, min(legsD, min(clawsD, eyesD)));
  // palette: deep body, lit plate, bright saw-tooth fringe
  vec3 paint = c0;
  if (shellD < 0.0) {
    float plate = smoothstep(-0.30, 0.18, q.y);
    paint = mix(c0, c1, 0.05 + 0.22 * plate);
    float seam = abs(q.y - 0.02 + 0.06 * sin(q.x * 16.0)) - 0.016;
    paint = mix(paint, c2, (1.0 - smoothstep(-0.03, 0.03, seam)) * 0.45);
    paint = mix(paint, c2, smoothstep(0.55, 1.0, tooth) * min(p_jag, 1.6) * 0.50);
  }
  if (legsD < 0.0) paint = mix(c0, c1, 0.10);
  if (eyesD < 0.0) paint = mix(c1, c2, 0.40);
  if (clawsD < 0.0) paint = mix(mix(c0, c1, 0.15), c2, clawTip * 0.75);
  float rim = smoothstep(-0.026, -0.004, d);
  paint = mix(paint, c2, rim * 0.90);
  float cover = fillw(d, 0.14) * mask;
  return vec4(paint, cover);
}`,
});
