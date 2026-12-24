// Shapes for trail.walking-bird-silhouettes: a striding long-legged bird in profile, and the soft oval contact
// shadow it drops on the ground. The bird is drawn facing +x in the quad's -1..1 space, feet on uv.y = -0.88.
import { defineShape } from '../core/define.ts';

const sdf = `
float wbSeg(vec2 p, vec2 a, vec2 b, float ra, float rb) {
  vec2 ab = b - a;
  float t = clamp(dot(p - a, ab) / max(1e-5, dot(ab, ab)), 0.0, 1.0);
  return length(p - a - ab * t) - mix(ra, rb, t);
}
float wbOval(vec2 p, vec2 c, vec2 r) {
  return (length((p - c) / r) - 1.0) * min(r.x, r.y);
}
float wbSmin(float a, float b, float k) {
  float h = clamp(0.5 + 0.5 * (b - a) / k, 0.0, 1.0);
  return mix(b, a, h) - k * h * (1.0 - h);
}
`;

/** A walking bird silhouette in profile. c0 is the back, c1 the belly and legs, c2 the wing, tail, beak and near leg. */
export const walkingBird = defineShape({
  name: 'walking-bird-silhouette',
  about: 'A long-necked bird in profile taking a step, with a folded wing, bobbing head and swinging legs.',
  params: { stride: 0, reach: 0.21, lift: 0.22, bob: 0, neck: 0, tail: 0, wing: 0 },
  thin: '',
  glsl: sdf + `vec4 shape(vec2 q) {
  float p = p_stride;
  float sp = sin(p);
  float cp = cos(p);
  float bob = p_bob;
  float gy = -0.85;

  // Rounded body, tilted slightly up toward the tail, with a fuller breast.
  vec2 bc = vec2(-0.015 + 0.015 * p_neck, 0.05 + bob);
  vec2 bq = q - bc;
  vec2 bl = vec2(bq.x * 0.995 + bq.y * 0.10, -bq.x * 0.10 + bq.y * 0.995);
  float body = (length(bl / vec2(0.43, 0.205)) - 1.0) * 0.205;
  float chest = wbOval(q, vec2(0.255 + 0.02 * p_neck, -0.015 + bob), vec2(0.195, 0.178));
  float dBody = wbSmin(body, chest, 0.06);

  // S-curved neck and a small head that bobs with each step.
  float hbx = 0.05 * cp;
  vec2 nbase = vec2(0.24 + 0.02 * p_neck, 0.135 + bob);
  vec2 nmid = vec2(0.375 + 0.06 * p_neck + 0.4 * hbx, 0.335 + 0.03 * p_neck + 0.5 * bob);
  vec2 hc = vec2(0.475 + 0.10 * p_neck + hbx, 0.505 + 0.05 * p_neck + 0.45 * bob + 0.018 * sin(2.0 * p));
  float dNeck = wbSmin(wbSeg(q, nbase, nmid, 0.132, 0.088), wbSeg(q, nmid, hc, 0.088, 0.076), 0.04);
  float dHead = wbOval(q, hc, vec2(0.135, 0.118));
  float dBeak = wbSeg(q, vec2(hc.x + 0.07, hc.y + 0.012), vec2(hc.x + 0.335, hc.y - 0.05), 0.062, 0.010);
  float dUp = wbSmin(wbSmin(dBody, dNeck, 0.055), wbSmin(dHead, dBeak, 0.02), 0.035);

  // Forked tail that sways as the bird walks.
  vec2 tb = vec2(-0.31, 0.085 + bob);
  float sway = 0.025 * cos(2.0 * p);
  vec2 tt = vec2(-0.88, 0.12 + bob + 0.15 * p_tail + sway);
  float dTail = min(wbSeg(q, tb, tt, 0.108, 0.024),
                    wbSeg(q, tb + vec2(0.0, -0.042), tt + vec2(0.07, -0.09), 0.082, 0.019));

  // Near leg: planted forward, then swept back and lifted in an arc. One ankle bends backward.
  float fold1 = max(0.0, -sp);
  vec2 hip1 = vec2(0.01, -0.11 + bob);
  vec2 f1 = vec2(0.04 + p_reach * cp, gy + p_lift * fold1);
  vec2 ank1 = mix(hip1, f1, 0.48) + vec2(-0.085 - 0.075 * fold1, 0.025 + 0.05 * fold1);
  float dLeg1 = min(wbSeg(q, hip1, ank1, 0.060, 0.040), wbSeg(q, ank1, f1, 0.040, 0.026));
  float dToe1 = min(wbSeg(q, f1, f1 + vec2(0.125, 0.002), 0.028, 0.010),
                    wbSeg(q, f1, f1 + vec2(-0.062, -0.002), 0.026, 0.008));

  // Far leg: the same cycle half a stride behind, a little forward and muted in tone.
  float fold2 = max(0.0, sp);
  vec2 hip2 = vec2(0.05, -0.09 + bob);
  vec2 f2 = vec2(0.09 - p_reach * cp, gy + p_lift * fold2);
  vec2 ank2 = mix(hip2, f2, 0.48) + vec2(-0.085 - 0.075 * fold2, 0.025 + 0.05 * fold2);
  float dLeg2 = min(wbSeg(q, hip2, ank2, 0.060, 0.040), wbSeg(q, ank2, f2, 0.040, 0.026));
  float dToe2 = min(wbSeg(q, f2, f2 + vec2(0.125, 0.002), 0.028, 0.010),
                    wbSeg(q, f2, f2 + vec2(-0.062, -0.002), 0.026, 0.008));

  // Folded wing panel along the flank, its tip lifting a touch with each step.
  vec2 wb0 = vec2(0.105, 0.13 + bob);
  vec2 wt = vec2(-0.43 - 0.03 * p_wing, 0.025 + bob + 0.10 * p_wing);
  float dWing = min(wbSeg(q, wb0, wt, 0.158, 0.028),
                    wbSeg(q, wb0 + vec2(-0.02, -0.01), wt + vec2(0.07, -0.06), 0.115, 0.02));

  float d = min(min(dUp, dTail), min(min(dLeg1, dToe1), min(dLeg2, dToe2)));

  // Palette: back c0, belly c1, wing, beak, tail tip and near leg c2; far leg and eye muted.
  vec3 col = mix(c1, c0, smoothstep(-0.24, 0.20, q.y + 0.12 * (q.x + 0.05)));
  col = mix(col, c2, fillw(dTail, 0.09) * (1.0 - smoothstep(-0.52, -0.28, q.x)));
  col = mix(col, c2, fillw(dWing, 0.10));
  col = mix(col, c2, fillw(dBeak, 0.05));
  col = mix(col, c2, fillw(dLeg1, 0.05));
  col = mix(col, mix(c1, c2, 0.55), fillw(dLeg2, 0.05));
  col = mix(col, c2, fillw(dToe1, 0.035));
  col = mix(col, mix(c1, c2, 0.55), fillw(dToe2, 0.035));
  col = mix(col, c1, fillw(length(q - hc - vec2(0.050, 0.022)) - 0.026, 0.02));
  return vec4(inked(col, d * 2.2), fillw(d, 0.13));
}`,
});

/** The flat oval contact shadow the walker casts on the ground. */
export const contactShadow = defineShape({
  name: 'walking-bird-contact-shadow',
  about: 'A soft oval contact shadow lying flat on the ground beneath a standing figure.',
  params: { soft: 0.72 },
  thin: '',
  glsl: `vec4 shape(vec2 uv) {
  float d = (length(uv / vec2(1.0, 0.74)) - p_soft) * 1.4;
  return vec4(mix(c1, c0, smoothstep(-0.85, -0.05, d)), fillw(d, 1.0));
}`,
});
