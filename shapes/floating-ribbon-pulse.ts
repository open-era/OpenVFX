import { defineShape } from '../core/define.ts';

// A levitating humanoid body, front view, in body units: pointed toes at y = -0.84, crown at y = 0.79, hands out
// to x = +/-0.47. uv (-1..1) maps onto body space with a margin (1.45) so the outer aura fades inside the quad.
const BODY_SD = `
float fbSmin(float a, float b, float k) {
  float h = clamp(0.5 + 0.5 * (b - a) / k, 0.0, 1.0);
  return mix(b, a, h) - k * h * (1.0 - h);
}
float fbSeg(vec2 p, vec2 a, vec2 b, float r) {
  vec2 pa = p - a;
  vec2 ba = b - a;
  float h = clamp(dot(pa, ba) / max(dot(ba, ba), 1e-5), 0.0, 1.0);
  return length(pa - ba * h) - r;
}
float fbBox(vec2 p, vec2 b, float r) {
  vec2 q = abs(p) - b + r;
  return length(max(q, vec2(0.0))) + min(max(q.x, q.y), 0.0) - r;
}
float fbBody(vec2 p) {
  vec2 q = vec2(abs(p.x), p.y);
  float head = length((p - vec2(0.0, 0.60)) * vec2(1.0, 0.93)) - 0.145;
  float neck = fbSeg(q, vec2(0.0, 0.44), vec2(0.0, 0.50), 0.048);
  float chest = fbBox(p - vec2(0.0, 0.31), vec2(0.20, 0.14), 0.075);
  float waist = fbBox(p - vec2(0.0, 0.11), vec2(0.14, 0.10), 0.055);
  float hips = fbBox(p - vec2(0.0, -0.04), vec2(0.165, 0.10), 0.06);
  float torso = fbSmin(fbSmin(chest, waist, 0.055), hips, 0.05);
  float upper = fbSeg(q, vec2(0.225, 0.36), vec2(0.33, 0.16), 0.055);
  float fore = fbSeg(q, vec2(0.33, 0.16), vec2(0.41, -0.04), 0.046);
  float hand = length(q - vec2(0.425, -0.095)) - 0.052;
  float arm = fbSmin(fbSmin(upper, fore, 0.03), hand, 0.025);
  float thigh = fbSeg(q, vec2(0.085, -0.07), vec2(0.105, -0.40), 0.070);
  float shin = fbSeg(q, vec2(0.105, -0.40), vec2(0.088, -0.70), 0.055);
  float foot = fbSeg(q, vec2(0.088, -0.72), vec2(0.072, -0.83), 0.042);
  float leg = fbSmin(fbSmin(thigh, shin, 0.032), foot, 0.026);
  float d = fbSmin(fbSmin(head, neck, 0.028), torso, 0.036);
  d = fbSmin(d, arm, 0.028);
  d = fbSmin(d, leg, 0.034);
  return d;
}
`;

export const floatingBody = defineShape({
  name: 'floating-body',
  about: 'A hovering humanoid body silhouette with a bright pulse band climbing it and a soft outer aura.',
  params: { beat: 0.5, sweep: 0.5, girth: 1, spread: 0.34 },
  glsl: `${BODY_SD}
vec4 shape(vec2 uv) {
  vec2 b = uv * 1.45;
  float pg = max(p_girth, 0.5);
  float dU = fbBody(vec2(b.x / pg, b.y)) * min(1.0, pg) / 1.45;
  float beat = clamp(p_beat, 0.0, 1.0);
  // A bright band climbing the body from below the feet to above the crown on every pulse.
  float crest = mix(-1.15, 1.2, p_sweep);
  float cw = clamp(1.0 - abs(b.y - crest) / 0.32, 0.0, 1.0);
  cw = cw * cw * (3.0 - 2.0 * cw) * cw;
  float isFlat = step(EDGE, 0.2);
  if (isFlat > 0.5) {
    // Flat themes have no see-through paint: a solid luminous silhouette, graded from the feet to the crown.
    float insideF = fillw(dU, 0.4);
    vec3 colF = mix(c1, c0, smoothstep(-0.85, -0.2, b.y));
    colF = mix(colF, c0, clamp(cw * 0.8 + beat * 0.22, 0.0, 1.0));
    return vec4(inked(colF, dU), insideF);
  }
  float inside = fillw(dU, 0.12);
  float rimW = 0.026 * (0.65 + 0.5 * beat);
  float rim = stroke(dU, rimW);
  float reach = p_spread * (0.8 + 0.35 * beat);
  float hD = max(dU, 0.0);
  float aura = halo(hD, max(reach, 0.02)) * (0.55 + 0.35 * beat);
  vec3 fillCol = mix(c1, c0, smoothstep(-0.85, -0.25, b.y));
  fillCol = mix(fillCol, c0, clamp(cw * 0.75 + beat * 0.3, 0.0, 1.0));
  vec3 rimCol = mix(c0, c2, clamp(0.2 + 0.3 * (1.0 - beat) + 0.25 * cw, 0.0, 1.0));
  vec3 auraCol = mix(c2, c1, clamp(1.0 - hD / max(reach, 0.02), 0.0, 1.0));
  float aFill = inside * (0.82 + 0.14 * beat);
  float a = max(max(aFill, rim), aura * (1.0 - inside));
  vec3 col = mix(auraCol, fillCol, inside);
  col = mix(col, rimCol, clamp(rim, 0.0, 1.0));
  return vec4(col, clamp(a, 0.0, 1.0));
}`,
});

export const floatingAura = defineShape({
  name: 'floating-aura',
  about: 'A breathing elliptical aura behind a floating body with a pulse ring expanding out of it.',
  params: { beat: 0.5, ring: 0, spread: 1 },
  glsl: `vec4 shape(vec2 uv) {
  float beat = clamp(p_beat, 0.0, 1.0);
  float ring = clamp(p_ring, 0.0, 1.0);
  float sp = max(p_spread, 0.2);
  float isFlat = step(EDGE, 0.2);
  // Elliptical radius around the body, about 1 at the quad's edge.
  vec2 q = vec2(uv.x / 0.68, uv.y / 0.92);
  float r = length(q);
  float ringRad = (0.34 + 0.5 * ring) * (0.62 + 0.38 * sp);
  float ringW = 0.04 * (1.0 - ring) + 0.004;
  float rr = r - ringRad;
  if (isFlat > 0.5) {
    float px = max(PIXEL, 0.7071 * length(fwidth(uv)));
    float wOut = ringW * (0.85 + 0.3 * beat);
    float aOut = stroke(rr, max(wOut, 0.75 * PIXEL)) * step(0.7 * px, wOut);
    float wIn = 0.036 * (0.65 + 0.4 * beat);
    float aIn = stroke(r - 0.72, max(wIn, 0.75 * PIXEL)) * step(0.7 * px, wIn);
    vec3 col = mix(c0, c1, clamp(aIn * 0.25, 0.0, 1.0));
    col = mix(col, c2, clamp(aOut * (0.4 + 0.5 * beat), 0.0, 1.0));
    return vec4(col, max(aOut, aIn));
  }
  float reachE = min(0.9 * sp + 0.1, 0.98);
  float g = clamp(1.0 - r / reachE, 0.0, 1.0);
  float glowA = pow(g, 1.8) * (0.32 + 0.3 * beat);
  float ringA = stroke(rr, ringW) * (1.0 - ring) * (1.0 - ring) * (0.75 + 0.25 * beat);
  float a = clamp(max(glowA, ringA), 0.0, 1.0);
  vec3 gCol = mix(c1, c0, g);
  vec3 rCol = mix(c0, c2, clamp(0.35 + 0.55 * beat, 0.0, 1.0));
  vec3 col = mix(gCol, rCol, clamp(ringA / max(a, 1e-4), 0.0, 1.0));
  return vec4(col, a);
}`,
});
