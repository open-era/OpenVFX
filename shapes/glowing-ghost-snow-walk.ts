import { defineShape } from '../core/define.ts';

// A hooded spirit striding in side view: planted stance and eased swing for both legs, counter-swinging sleeves,
// a wind-dragged robe with a ragged hem and torn tatters, a pointed cowl with a dark face and bright eyes.
// Coordinates are in half-heights; the sole line is q.y = -0.95. `solid` (theme.solid) makes the figure rise out
// of its own foot line and sink back instead of fading.
export const snowGhostWalker = defineShape({
  name: 'snow-ghost-walker',
  about: 'Side view of a hooded luminous walker with alternating strides, swinging sleeves, a torn trailing robe and glowing eyes.',
  params: { cycle: 0, stride: 0.32, trail: 1, gust: 1, fade: 1, solid: 0 },
  glsl: `float wLimb(vec2 p, vec2 a, vec2 b, float ra, float rb) {
  vec2 pa = p - a;
  vec2 ba = b - a;
  float h = clamp(dot(pa, ba) / max(dot(ba, ba), 1e-5), 0.0, 1.0);
  return length(pa - ba * h) - mix(ra, rb, h);
}
float wLeg(vec2 p, vec2 hip, float t, float reach) {
  float sw = fract(t);
  float st = clamp(sw * 2.0, 0.0, 1.0);
  float wg = clamp((sw - 0.5) * 2.0, 0.0, 1.0);
  float k = wg * wg * (3.0 - 2.0 * wg);
  float planted = mix(reach, -reach, st);
  float lifted = mix(-reach, reach, k);
  float footX = mix(planted, lifted, step(0.5, sw));
  float lift = 0.21 * sin(3.14159 * wg) * step(0.5, sw);
  vec2 ankle = vec2(footX, -0.87 + lift);
  vec2 knee = mix(hip, ankle, 0.5) + vec2(0.115 + 0.075 * lift, -0.005);
  vec2 toe = ankle + vec2(0.125, -0.045 + 0.035 * lift);
  float d = min(wLimb(p, hip, knee, 0.087, 0.064), wLimb(p, knee, ankle, 0.062, 0.048));
  return min(d, wLimb(p, ankle + vec2(-0.012, -0.019), toe, 0.056, 0.04));
}
float wArm(vec2 p, vec2 sh, float swing, float drape, float ph) {
  vec2 elbow = sh + vec2(0.055 + 0.095 * swing, -0.20);
  vec2 hand = elbow + vec2(0.085 + 0.20 * swing, -0.205 + 0.04 * swing);
  vec2 tip = hand + vec2(-0.05 - 0.05 * drape - 0.03 * sin(ph * 0.25), -0.10 - 0.07 * drape);
  float d = min(wLimb(p, sh, elbow, 0.085, 0.064), wLimb(p, elbow, hand, 0.062, 0.044));
  return min(d, wLimb(p, hand, tip, 0.044, 0.012));
}
vec4 shape(vec2 uv) {
  vec2 q = uv * vec2(ASPECT, 1.0);
  float solid = clamp(p_solid, 0.0, 1.0);
  float F = clamp(p_fade, 0.0, 1.0);
  if (F <= 0.002) return vec4(0.0);
  if (solid > 0.0) {
    float rise = mix(1.0, pow(F, 0.62), solid);
    q = (q + vec2(0.0, 0.95)) / max(rise, 0.02) - vec2(0.0, 0.95);
  }
  float ph = p_cycle * 6.2831853;
  float bob = -0.03 * cos(2.0 * ph);
  float low = 1.0 - smoothstep(-0.5, 0.25, q.y);
  float back = p_trail * (0.06 + 0.22 * low);
  float wave = 0.05 * p_trail * low * sin(q.y * 6.5 - ph * 0.35 + 0.7);
  vec2 g = q + vec2(back + wave, -bob);
  float sway = 0.07 * p_gust * sin(ph * 0.25 + 1.1);

  vec2 hip = vec2(-0.01, -0.06 + bob);
  float dNear = wLeg(q, hip, p_cycle, p_stride);
  float dFar = wLeg(q, hip + vec2(0.03, 0.016), p_cycle + 0.5, p_stride * 0.94);
  float dLegs = min(dNear, dFar);

  // Robe: torso, flaring skirt and a ragged hem, dragged behind the walker.
  float hem = -0.5 + 0.07 * sin(g.x * 13.0 + ph * 0.25 + 0.4) + 0.045 * sin(g.x * 26.0 - ph * 0.5 + 1.2)
    - 0.1 * p_trail * smoothstep(0.15, 0.55, -g.x);
  float dTorso = wLimb(g, vec2(0.04, 0.38), vec2(0.0, -0.1), 0.125, 0.175);
  float dSkirt = wLimb(g, vec2(0.0, -0.1), vec2(-0.04 - 0.05 * p_trail, -0.43), 0.19, 0.295);
  float dRobe = max(min(dTorso, dSkirt), hem - q.y);

  // Torn tatters hanging from the hem at the back, lifted and curled by the wind.
  float dTatter = wLimb(q, vec2(-0.25, -0.47), vec2(-0.42 - 0.15 * p_trail + 0.05 * sin(ph * 0.25 + sway * 9.0), -0.80 + 0.07 * sin(ph * 0.25)), 0.085, 0.012);
  dTatter = min(dTatter, wLimb(q, vec2(-0.12, -0.5), vec2(-0.22 - 0.1 * p_trail - 0.04 * sin(ph * 0.25 + 0.9), -0.78 + 0.05 * cos(ph * 0.25)), 0.075, 0.01));
  dTatter = min(dTatter, wLimb(q, vec2(0.02, -0.52), vec2(0.0 - 0.05 * p_trail, -0.72 + 0.04 * sin(ph * 0.25 + 1.8)), 0.06, 0.01));

  // Long wisps streaming off the back of the hood and shoulders.
  float dWisp = wLimb(q, vec2(-0.05, 0.6), vec2(-0.34 - 0.26 * p_trail, 0.72 + 0.1 * sway), 0.06, 0.008);
  dWisp = min(dWisp, wLimb(q, vec2(-0.12, 0.3), vec2(-0.4 - 0.24 * p_trail, 0.36 - 0.08 * sin(ph * 0.25 + 0.6) - sway), 0.07, 0.008));

  // Pointed cowl, face recess and bright eyes.
  float dHood = length((g - vec2(0.06, 0.63)) * vec2(0.92, 1.0)) - 0.185;
  dHood = min(dHood, wLimb(g, vec2(0.03, 0.66), vec2(-0.2 - 0.07 * p_trail, 0.9 + 0.015 * sin(ph * 0.25)), 0.135, 0.015));
  dHood = min(dHood, wLimb(g, vec2(0.02, 0.5), vec2(-0.16, 0.62), 0.11, 0.06));
  float dNeck = wLimb(g, vec2(0.05, 0.43), vec2(0.05, 0.52), 0.1, 0.11);

  // Sleeves swinging against the legs.
  float sw = cos(ph);
  float dArmNear = wArm(g, vec2(0.06, 0.345), -sw, p_trail, ph);
  float dArmFar = wArm(g + vec2(-0.02, 0.0), vec2(0.09, 0.36), sw, p_trail, ph + 2.0);
  float dCloak = min(dRobe, min(dHood, dNeck));
  float dArms = min(dArmNear, dArmFar);
  float dWd = min(dWisp, dTatter);
  float d = min(min(dCloak, dArms), min(dLegs, dWd));

  float fold = 0.5 + 0.5 * cos(g.x * 19.0 + q.y * 5.0 - ph * 0.4);
  vec3 paint = mix(c1, c0, clamp(0.34 + 0.4 * q.y + 0.26 * fold * low, 0.0, 1.0));
  if (dLegs < dCloak && dLegs < dArms) paint = mix(c1, c0, clamp(0.2 + 0.38 * (q.y + 1.0), 0.0, 1.0));
  if (dArms < dCloak) paint = mix(paint, c0, 0.42);
  if (dWd <= d) paint = mix(paint, c2, 0.45 + 0.3 * (0.5 + 0.5 * sin(q.x * 11.0 - ph * 0.3)));
  float rim = 1.0 - smoothstep(0.0, 0.07, abs(d));
  paint = mix(paint, c2, 0.8 * rim);
  float chest = 1.0 - smoothstep(0.03, 0.18, length((g - vec2(0.05, 0.17)) * vec2(1.0, 0.8)));
  paint = mix(paint, c2, 0.55 * chest);

  // Face: a recessed oval in the cowl with two bright eye lights.
  vec2 fp = g - vec2(0.115, 0.625);
  float dFace = length(fp * vec2(1.0, 1.12)) - 0.105;
  paint = mix(paint, mix(c1, c2, 0.45), fillw(dFace, 0.12));
  float eyeA = length((fp - vec2(0.03, 0.035)) * vec2(1.25, 0.8)) - 0.032;
  float eyeB = length((fp - vec2(-0.045, 0.04)) * vec2(1.25, 0.8)) - 0.028;
  float eyes = min(eyeA, eyeB);
  paint = mix(paint, c0, fillw(eyes, 0.045));

  float a = fillw(d, 0.26);
  if (EDGE > 0.2) {
    float glow = halo(max(d, 0.0), 0.2) * (0.58 + 0.42 * smoothstep(-0.95, 0.75, q.y));
    a = max(a, 0.46 * glow * F);
    a *= F;
  }
  a *= 1.0 - smoothstep(0.9, 0.995, max(abs(uv.x), abs(uv.y)));
  return vec4(inked(paint, d * 1.5), clamp(a, 0.0, 1.0));
}`,
});

// Alternating footprints along a trail in world units (the quad's half-height is SIZE.y): each is planted under
// the landing foot (left to right), cools from the hot core through the primary colour to the deeper secondary, and
// vanishes at the end of its cooling window. In flat themes a cooling print shrinks shut instead of fading, so no
// half-transparent paint is ever drawn.
export const snowPrintTrail = defineShape({
  name: 'snow-print-trail',
  about: 'A trail of alternating glowing footprints pressed in snow, each cooling and vanishing behind the walker.',
  params: { count: 5, front: 0, cool: 1, gap: 1, lateral: 0.15, foot: 0.2, fade: 1, solid: 0 },
  glsl: `float pEll(vec2 p, vec2 c, vec2 r) {
  vec2 q = (p - c) / r;
  return (length(q) - 1.0) * min(r.x, r.y);
}
float pSmin(float a, float b, float k) {
  float h = clamp(0.5 + 0.5 * (b - a) / k, 0.0, 1.0);
  return mix(b, a, h) - k * h * (1.0 - h);
}
float printShape(vec2 p) {
  // Elongated right-pointing foot: rounded heel, narrow arch, broad ball and five separated toe pads.
  float sole = pSmin(pSmin(pEll(p, vec2(-0.40, 0.0), vec2(0.18, 0.15)),
                           pEll(p, vec2(-0.17, -0.04), vec2(0.20, 0.11)), 0.09),
                     pEll(p, vec2(0.16, 0.02), vec2(0.27, 0.21)), 0.09);
  float toes = pEll(p, vec2(0.44, 0.25), vec2(0.085, 0.075));
  toes = min(toes, pEll(p, vec2(0.55, 0.12), vec2(0.10, 0.078)));
  toes = min(toes, pEll(p, vec2(0.60, -0.03), vec2(0.10, 0.076)));
  toes = min(toes, pEll(p, vec2(0.54, -0.18), vec2(0.09, 0.07)));
  toes = min(toes, pEll(p, vec2(0.43, -0.30), vec2(0.075, 0.062)));
  return min(sole, toes);
}
vec4 shape(vec2 uv) {
  vec2 w = uv * vec2(ASPECT, 1.0) * SIZE.y;
  float solid = clamp(p_solid, 0.0, 1.0);
  float F = clamp(p_fade, 0.0, 1.0);
  float d = 9.0 * p_foot;
  float fresh = 0.0;
  float aPick = 0.0;
  for (int i = 0; i < 8; i++) {
    float fi = float(i);
    float inCount = step(fi + 0.5, p_count);
    float raw = (p_front - 1.0 - fi) / max(p_cool, 0.001);
    float age = clamp(raw, 0.0, 1.0);
    float heat = 1.0 - age;
    float shrink = mix(1.0, pow(max(heat, 0.0), 0.7), solid) * mix(1.0, pow(F, 0.6), solid);
    float softA = (1.0 - solid) * (0.05 + 0.95 * pow(heat, 0.8)) * F;
    float on = inCount * step(0.0, raw) * step(raw, 1.0) * smoothstep(0.02, 0.1, shrink);
    float x = (fi - (p_count - 1.0) * 0.5) * p_gap;
    float side = mod(fi, 2.0) < 0.5 ? 1.0 : -1.0;
    vec2 lp = (w - vec2(x, side * p_lateral)) / p_foot;
    float rot = side * 0.16;
    vec2 rp = vec2(cos(rot) * lp.x + sin(rot) * lp.y, -sin(rot) * lp.x + cos(rot) * lp.y);
    float sc = max(shrink, 0.02);
    float dp = (printShape(rp / sc) * sc) * p_foot;
    float pick = on * step(dp, d);
    d = mix(d, dp, pick);
    fresh = mix(fresh, heat, pick);
    aPick = mix(aPick, on * softA, pick);
  }
  if (d > 4.0 * p_foot) return vec4(0.0);
  float dn = d / p_foot;
  float cov = fillw(d, 0.32 * p_foot);
  float inner = clamp(-dn / 0.6, 0.0, 1.0);
  vec3 col = mix(c1, c0, smoothstep(0.05, 0.8, fresh * (0.35 + 0.65 * inner)));
  float rimLine = 1.0 - smoothstep(0.0, 0.07, abs(dn + 0.16));
  col = mix(col, c2, clamp(0.9 * (1.0 - fresh) * (1.0 - fresh) + 0.7 * fresh * rimLine + 0.3 * fresh * (1.0 - inner), 0.0, 1.0));
  float a = cov * mix(aPick, 1.0, solid);
  if (EDGE > 0.2) {
    float glow = halo(max(dn, 0.0), 0.9) * (0.06 + 0.94 * pow(fresh, 1.2)) * F;
    a = max(a, 0.45 * glow);
  }
  a *= 1.0 - smoothstep(0.92, 0.995, max(abs(uv.x), abs(uv.y)));
  return vec4(inked(col, dn * 3.0), clamp(a, 0.0, 1.0));
}`,
});
