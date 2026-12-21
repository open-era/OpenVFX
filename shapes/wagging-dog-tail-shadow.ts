import { defineShape } from '../core/define.ts';

/** A warm dappled patch of sunlight lying on the floor beneath the dog's cast shadow. */
export const dogSunPatch = defineShape({
  name: 'wag-dog-sun-patch',
  about: 'A warm dappled patch of sunlight lying on the floor, soft at its edge and leaning with the light.',
  params: { slant: 0.16, softness: 0.06, dapple: 0.55 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 q = vec2(uv.x - p_slant * uv.y, uv.y);
  float wob = (vnoise(uv * 2.4 + vec2(2.3, 4.7)) - 0.5) * 0.07;
  float r = length(q * vec2(0.96, 1.16)) + wob;
  float d = r - 0.82;
  vec3 sun = mix(c0, c1, 0.42 * smoothstep(0.30, 0.80, r));
  sun = mix(sun, c2, 0.48 * smoothstep(0.66, 0.88, r));
  float dap = smoothstep(0.36, 0.72, fbm(uv * 3.3 + vec2(2.6, 5.1)));
  sun = mix(sun, mix(c0, c1, 0.45), 0.24 * p_dapple * dap);
  sun *= 0.93 + 0.14 * vnoise(uv * 5.1 + 0.7);
  float a = max(fillw(d, 0.42), EDGE * 0.36 * halo(max(d, 0.0), 0.04 + p_softness * 1.3));
  return vec4(sun, a);
}`,
});

/** The hard core of the seated dog's cast shadow: haunch, back, chest, paw, floppy ear, snout and tongue. */
export const dogBodyShadow = defineShape({
  name: 'wag-dog-body-shadow',
  about: 'The cast shadow of a seated dog in profile: rounded haunch, sloping back, floppy ear, snout and hanging tongue.',
  params: { phase: 0, bob: 0.5, slant: 0.16, softness: 0.06, tone: 0.5 },
  glsl: `float dogOval(vec2 p, vec2 r) {
  return (length(p / r) - 1.0) * min(r.x, r.y);
}
float dogLimb(vec2 p, vec2 a, vec2 b, float ra, float rb) {
  vec2 v = b - a;
  float t = clamp(dot(p - a, v) / max(dot(v, v), 0.00001), 0.0, 1.0);
  return length(p - a - v * t) - mix(ra, rb, t);
}
float dogJoin(float a, float b, float k) {
  float h = max(k - abs(a - b), 0.0) / k;
  return min(a, b) - h * h * k * 0.25;
}
vec4 shape(vec2 uv) {
  vec2 q = vec2(uv.x - p_slant * (uv.y + 0.361), uv.y) / 0.82;
  float rock = p_bob * 0.014 * sin(p_phase);
  float nod = p_bob * 0.026 * sin(p_phase + 0.7);
  float flip = p_bob * 0.024 * sin(p_phase + 1.3);
  // Haunch seated on the ground, then the back sloping up to the shoulders.
  float haunch = dogOval(q - vec2(-0.24, -0.19), vec2(0.215, 0.25));
  float back = dogLimb(q, vec2(-0.16 + rock, -0.07), vec2(0.085 + rock, 0.07 + nod * 0.3), 0.135, 0.115);
  // Upright chest, straight foreleg and paw.
  float chest = dogLimb(q, vec2(0.10 + rock, 0.10 + nod * 0.25), vec2(0.14, -0.33), 0.130, 0.085);
  float leg = dogLimb(q, vec2(0.165, -0.02), vec2(0.175, -0.37), 0.060, 0.050);
  float paw = dogOval(q - vec2(0.235, -0.395), vec2(0.115, 0.048));
  float body = dogJoin(haunch, back, 0.08);
  body = dogJoin(body, chest, 0.10);
  body = dogJoin(body, leg, 0.05);
  body = dogJoin(body, paw, 0.035);
  // Neck and head bobbing with the wag.
  vec2 hc = vec2(0.225 + 0.010 * sin(p_phase), 0.305 + nod);
  float neck = dogLimb(q, vec2(0.125 + rock, 0.16), hc + vec2(-0.02, -0.07), 0.090, 0.080);
  body = dogJoin(body, neck, 0.06);
  float head = dogOval(q - hc, vec2(0.128, 0.118));
  float snout = dogLimb(q, hc + vec2(0.065, -0.015), hc + vec2(0.225, -0.055), 0.062, 0.048);
  float jaw = dogLimb(q, hc + vec2(0.060, -0.095), hc + vec2(0.200, -0.092), 0.040, 0.028);
  head = dogJoin(head, snout, 0.035);
  head = dogJoin(head, jaw, 0.028);
  // Tongue hanging out as the dog pants.
  float tongue = dogLimb(q, hc + vec2(0.155, -0.118), hc + vec2(0.145, -0.185), 0.030, 0.034);
  tongue = dogJoin(tongue, dogOval(q - (hc + vec2(0.140, -0.205 - flip)), vec2(0.040, 0.052)), 0.02);
  // Floppy ear hanging behind the head, flicking with the wag.
  float ear = dogLimb(q, hc + vec2(-0.040, 0.085), hc + vec2(-0.165, -0.075 - flip), 0.066, 0.048);
  float d = dogJoin(body, head, 0.05);
  d = dogJoin(d, tongue, 0.022);
  d = dogJoin(d, ear, 0.028);
  // Shade the shadow body and soften its penumbra.
  float wrap = smoothstep(-0.30, 0.42, q.y + 0.05 * sin(5.5 * q.x));
  vec3 shade = mix(c0 * p_tone, c1 * min(1.0, p_tone + 0.16), 0.10 + 0.40 * wrap);
  float duv = d * 0.82;
  float edge = smoothstep(-p_softness, 0.0, duv);
  shade = mix(shade, mix(c1, c2, 0.35) * 0.80, 0.48 * edge);
  // Interior marks that keep the dog readable at thumbnail size.
  shade = mix(shade, c0 * (p_tone * 0.72), 0.55 * fillw(ear * 0.82, 0.14));
  shade = mix(shade, c0 * (p_tone * 0.78), 0.45 * fillw(tongue * 0.82, 0.07));
  float seam = dogLimb(q, vec2(0.075, 0.03), vec2(0.09, -0.34), 0.011, 0.011);
  shade = mix(shade, c0 * (p_tone * 0.80), 0.40 * fillw(seam * 0.82, 0.06));
  return vec4(shade, fillw(duv, 0.30));
}`,
});

/** The wagging tail cast as a shadow: a tapered plume sweeping side to side with a trailing ghost fan. */
export const dogTailShadow = defineShape({
  name: 'wag-dog-tail-shadow',
  about: 'A wagging dog tail cast as a shadow: a tapered plume sweeping side to side with a trailing ghost fan.',
  params: { phase: 0, wag: 0.85, curl: 0.5, length: 0.60, smear: 0.6, slant: 0.16, softness: 0.06, tone: 0.5 },
  glsl: `vec2 tailPt(float s, float ph) {
  vec2 root = vec2(-0.40, -0.24);
  float a = 2.66 + p_wag * 0.72 * sin(ph);
  float L = p_length * (0.94 + 0.06 * sin(s * 3.1415926));
  vec2 p0 = root;
  vec2 p1 = root + vec2(cos(a - 0.06), sin(a - 0.06)) * L * 0.34;
  vec2 p2 = root + vec2(cos(a - p_curl * 0.62), sin(a - p_curl * 0.62)) * L * 0.70;
  vec2 p3 = root + vec2(cos(a - p_curl * 1.20), sin(a - p_curl * 1.20)) * L;
  float u = 1.0 - s;
  return u * u * u * p0 + 3.0 * u * u * s * p1 + 3.0 * u * s * s * p2 + s * s * s * p3;
}
vec2 tailSpan(float ph, vec2 q) {
  float d = 4.0;
  float along = 0.0;
  vec2 a = tailPt(0.0, ph);
  for (int i = 0; i < 8; i++) {
    vec2 b = tailPt(float(i + 1) * 0.125, ph);
    vec2 ab = b - a;
    float t = clamp(dot(q - a, ab) / max(dot(ab, ab), 0.00001), 0.0, 1.0);
    float s = (float(i) + t) * 0.125;
    float r = mix(0.072, 0.028, s) + 0.015 * smoothstep(0.72, 0.94, s);
    float dist = length(q - a - ab * t) - r;
    if (dist < d) { d = dist; along = s; }
    a = b;
  }
  return vec2(d, along);
}
vec4 shape(vec2 uv) {
  vec2 q = vec2(uv.x - p_slant * (uv.y + 0.361), uv.y) / 0.82;
  vec2 sp = tailSpan(p_phase, q);
  float g1 = tailSpan(p_phase - p_smear * 0.80, q).x;
  float g2 = tailSpan(p_phase - p_smear * 1.60, q).x;
  float mMain = fillw(sp.x * 0.82, 0.14);
  float onGhost = step(0.02, p_smear);
  float mGhost = max(fillw(g1 * 0.82, 0.20), fillw(g2 * 0.82, 0.24)) * onGhost;
  float a = max(mMain, mGhost);
  // Main tail shading: dark shadow wrapping into a lighter tufted tip.
  float wrap = smoothstep(-0.25, 0.40, q.y + 0.06 * sin(5.0 * q.x));
  vec3 mainCol = mix(c0 * p_tone, c1 * min(1.0, p_tone + 0.16), 0.10 + 0.38 * wrap);
  float edge = smoothstep(-p_softness, 0.0, sp.x * 0.82);
  mainCol = mix(mainCol, c1 * 0.82, 0.45 * edge);
  float tuft = smoothstep(0.72, 0.94, sp.y);
  mainCol = mix(mainCol, mix(c1, c2, 0.35) * 0.90, 0.50 * tuft);
  mainCol = mix(mainCol, c2 * 0.85, 0.30 * smoothstep(0.90, 0.99, sp.y));
  // The trailing ghost tails are a lighter shade fading toward the accent, so they read solid in flat themes.
  vec3 ghostCol = mix(mix(c0, c2, 0.50) * (p_tone + 0.20), mix(c1, c2, 0.50) * 0.92, 0.35);
  float wMain = mMain;
  float wGhost = mGhost * (1.0 - mMain);
  vec3 col = (mainCol * wMain + ghostCol * wGhost) / max(wMain + wGhost, 0.0001);
  return vec4(col, a);
}`,
});
