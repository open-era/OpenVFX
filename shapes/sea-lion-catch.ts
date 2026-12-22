import { defineShape } from '../core/define.ts';

// The sea lion is drawn as separate profile parts (torso, head with jaws, near foreflipper) so they can stand
// at different depths and slide up out of the waterline. Each part clips its own bottom at p_clip (the local uv y
// of the water surface), so the body never shows below the water in a flat view either.

/** Torso: chest and hunched back of a sea lion bursting up from the surface, with the far flipper trailing out left. */
export const seaLionCatch = defineShape({
  name: 'sea-lion-catch-body',
  about: 'The chest, hunched back and trailing far flipper of a sea lion rising out of the water, clipped at a waterline.',
  params: { clip: -1.8, bend: 0 },
  glsl: `float slcEl(vec2 p, vec2 r) { return (length(p / r) - 1.0) * min(r.x, r.y); }
float slcCap(vec2 p, vec2 a, vec2 b, float ra, float rb) {
  vec2 pa = p - a, ba = b - a;
  float h = clamp(dot(pa, ba) / max(dot(ba, ba), 1e-5), 0.0, 1.0);
  return length(pa - ba * h) - mix(ra, rb, h);
}
float slcBlend(float a, float b, float k) {
  float h = clamp(0.5 + 0.5 * (b - a) / k, 0.0, 1.0);
  return mix(b, a, h) - k * h * (1.0 - h);
}
vec4 shape(vec2 uv) {
  vec2 q = uv;
  float lift = clamp(q.y * 0.5 + 0.5, 0.0, 1.0);
  q.x -= p_bend * lift * 0.30;
  float rump = slcEl(q - vec2(-0.32, -0.44), vec2(0.40, 0.46));
  float back = slcCap(q, vec2(-0.40, -0.25), vec2(-0.02, 0.62), 0.32, 0.28);
  float chest = slcCap(q, vec2(0.08, -0.25), vec2(0.28, 0.60), 0.34, 0.28);
  float neckTop = slcCap(q, vec2(0.12, 0.56), vec2(0.24, 0.70), 0.28, 0.21);
  float belly = slcEl(q - vec2(0.12, -0.04), vec2(0.26, 0.50));
  float hide = slcBlend(slcBlend(slcBlend(rump, back, 0.18), chest, 0.16), belly, 0.16);
  hide = slcBlend(hide, neckTop, 0.12);
  float farFin = slcCap(q, vec2(-0.40, 0.05), vec2(-0.64, -0.28), 0.13, 0.06);
  farFin = min(farFin, slcCap(q, vec2(-0.64, -0.28), vec2(-0.70, -0.50), 0.06, 0.028));
  float d = slcBlend(hide, farFin, 0.06);
  vec3 coat = mix(c1, c0, smoothstep(-0.50, 0.10, q.x + q.y * 0.25));
  coat = mix(coat, c0, 0.45 * smoothstep(-0.08, 0.32, q.x));
  coat = mix(coat, c2, 0.24 * fillw(slcEl(q - vec2(0.24, 0.16), vec2(0.10, 0.30)), 0.18));
  coat = mix(coat, c1 * 0.58, fillw(farFin, 0.07));
  coat = mix(coat, mix(c2, c0, 0.55), 0.42 * (1.0 - smoothstep(-0.42, 0.02, q.y)));
  for (int i = 0; i < 4; i++) {
    float f = float(i);
    vec2 a = vec2(-0.34 + 0.17 * f, 0.28 - 0.12 * f);
    float tuft = slcCap(q, a, a + vec2(0.12, -0.20), 0.026, 0.007);
    coat = mix(coat, c1 * 0.72, 0.4 * fillw(tuft, 0.06));
  }
  float cut = smoothstep(p_clip - 0.01, p_clip + 0.05, uv.y);
  return vec4(inked(coat, d), fillw(d, 0.14) * cut);
}`,
});

/** Head: a sleek sea-lion skull and blunt whiskered muzzle with a hinged lower jaw that opens for the catch. */
export const seaLionHead = defineShape({
  name: 'sea-lion-catch-head',
  about: 'A sea-lion head and blunt whiskered muzzle with hinged jaws that open wide and snap shut, clipped at the waterline.',
  params: { clip: -4.5, open: 0 },
  glsl: `float slhEl(vec2 p, vec2 r) { return (length(p / r) - 1.0) * min(r.x, r.y); }
float slhCap(vec2 p, vec2 a, vec2 b, float ra, float rb) {
  vec2 pa = p - a, ba = b - a;
  float h = clamp(dot(pa, ba) / max(dot(ba, ba), 1e-5), 0.0, 1.0);
  return length(pa - ba * h) - mix(ra, rb, h);
}
float slhBlend(float a, float b, float k) {
  float h = clamp(0.5 + 0.5 * (b - a) / k, 0.0, 1.0);
  return mix(b, a, h) - k * h * (1.0 - h);
}
vec4 shape(vec2 uv) {
  vec2 q = uv;
  float neck = slhCap(q, vec2(-0.52, -0.50), vec2(-0.14, -0.10), 0.42, 0.36);
  float skull = slhEl(q - vec2(-0.10, 0.22), vec2(0.42, 0.36));
  float cheek = slhEl(q - vec2(0.04, 0.04), vec2(0.42, 0.32));
  float muzzle = slhCap(q, vec2(0.16, 0.14), vec2(0.48, 0.15), 0.24, 0.18);
  float noseB = slhEl(q - vec2(0.58, 0.17), vec2(0.14, 0.115));
  float head = slhBlend(slhBlend(slhBlend(skull, cheek, 0.16), muzzle, 0.12), noseB, 0.08);
  head = slhBlend(head, neck, 0.14);
  float ear = slhEl(q - vec2(-0.42, 0.16), vec2(0.075, 0.125));
  head = slhBlend(head, ear, 0.04);
  vec2 pivot = vec2(0.08, 0.02);
  vec2 jp = q - pivot;
  float a = p_open * 0.52;
  float ca = cos(a), sa = sin(a);
  vec2 jq = vec2(ca * jp.x + sa * jp.y, -sa * jp.x + ca * jp.y);
  float jaw = slhCap(jq, vec2(0.0, 0.0), vec2(0.50, -0.02), 0.135, 0.08);
  jaw = slhBlend(jaw, slhEl(jq - vec2(0.28, -0.08), vec2(0.19, 0.085)), 0.07);
  float len = length(jp);
  float ang = atan(jp.y, jp.x);
  float lowA = -p_open * 0.50;
  float dAng = min(0.055 - ang, ang - (lowA - 0.055)) * len;
  float cav = max(dAng, len - 0.52);
  float open = step(0.04, p_open);
  float mouthMask = fillw(cav, 0.06) * open;
  float hide = min(head, jaw);
  float d = min(hide, cav + (1.0 - open) * 0.75);
  float wh = min(min(slhCap(q, vec2(0.59, 0.12), vec2(0.87, 0.22), 0.020, 0.009),
                     slhCap(q, vec2(0.59, 0.10), vec2(0.89, 0.11), 0.020, 0.009)),
                 min(slhCap(q, vec2(0.58, 0.08), vec2(0.87, 0.01), 0.019, 0.009),
                     slhCap(q, vec2(0.56, 0.06), vec2(0.80, -0.11), 0.018, 0.009)));
  d = min(d, wh);
  vec3 coat = mix(c1, c0, smoothstep(-0.55, 0.25, q.y * 0.9 + q.x * 0.2 + 0.35 * (1.0 - smoothstep(-0.35, 0.05, q.x))));
  coat = mix(coat, c1 * 0.84, 0.45 * fillw(slhCap(q, vec2(-0.42, -0.62), vec2(-0.16, -0.14), 0.36, 0.30), 0.2));
  coat = mix(coat, c2, 0.4 * fillw(slhCap(q, vec2(0.10, 0.40), vec2(0.46, 0.33), 0.042, 0.028), 0.07));
  coat = mix(coat, c1 * 0.55, 0.45 * fillw(ear, 0.045));
  float nose = slhEl(q - vec2(0.61, 0.20), vec2(0.070, 0.052));
  coat = mix(coat, c1 * 0.22, fillw(nose, 0.04));
  coat = mix(coat, mix(c1, c2, 0.12) * 0.32, mouthMask);
  float band = abs(jp.y - (0.075 + 0.02 * jp.x));
  float teeth = (1.0 - smoothstep(0.018, 0.03, band)) * smoothstep(0.08, 0.14, jp.x)
    * (1.0 - smoothstep(0.48, 0.56, jp.x)) * step(abs(fract(jp.x * 9.0) - 0.5), 0.28) * open;
  coat = mix(coat, c2, 0.9 * teeth * mouthMask);
  coat = mix(coat, c1, 0.5 * fillw(jaw, 0.07));
  coat = mix(coat, c2, 0.8 * fillw(wh, 0.02));
  float eye = slhEl(q - vec2(0.02, 0.31), vec2(0.064, 0.056));
  coat = mix(coat, c1 * 0.2, fillw(eye, 0.028));
  coat = mix(coat, c2, fillw(slhEl(q - vec2(0.044, 0.327), vec2(0.023, 0.021)), 0.02));
  float cut = smoothstep(p_clip - 0.01, p_clip + 0.05, uv.y);
  return vec4(inked(coat, d), fillw(d, 0.13) * cut);
}`,
});

/** Near foreflipper: a long paddle sweeping out from the shoulder, hinged at the shoulder so it can flick. */
export const seaLionFlipper = defineShape({
  name: 'sea-lion-catch-flipper',
  about: 'A long sea-lion foreflipper paddle hinged at the shoulder, clipped at the waterline.',
  params: { clip: -1.8, flap: 0 },
  glsl: `float slfEl(vec2 p, vec2 r) { return (length(p / r) - 1.0) * min(r.x, r.y); }
float slfCap(vec2 p, vec2 a, vec2 b, float ra, float rb) {
  vec2 pa = p - a, ba = b - a;
  float h = clamp(dot(pa, ba) / max(dot(ba, ba), 1e-5), 0.0, 1.0);
  return length(pa - ba * h) - mix(ra, rb, h);
}
float slfBlend(float a, float b, float k) {
  float h = clamp(0.5 + 0.5 * (b - a) / k, 0.0, 1.0);
  return mix(b, a, h) - k * h * (1.0 - h);
}
vec4 shape(vec2 uv) {
  vec2 piv = vec2(0.90, 0.36);
  vec2 q = uv - piv;
  float ca = cos(p_flap), sa = sin(p_flap);
  vec2 r = vec2(ca * q.x + sa * q.y, -sa * q.x + ca * q.y) + piv;
  float pad = slfEl(r - vec2(0.64, 0.22), vec2(0.26, 0.30));
  float blade = slfCap(r, vec2(0.72, 0.28), vec2(-0.36, -0.06), 0.22, 0.12);
  float tip1 = slfCap(r, vec2(-0.36, -0.06), vec2(-0.78, -0.12), 0.11, 0.042);
  float tip2 = slfCap(r, vec2(-0.36, -0.06), vec2(-0.72, -0.32), 0.10, 0.038);
  float tip3 = slfCap(r, vec2(-0.32, -0.08), vec2(-0.52, -0.50), 0.09, 0.034);
  float fin = min(min(tip1, tip2), tip3);
  float d = slfBlend(slfBlend(pad, blade, 0.12), fin, 0.07);
  vec3 coat = mix(c1, c0, 0.35 + 0.65 * smoothstep(-0.30, 0.42, r.y * 0.85 - r.x * 0.25));
  coat = mix(coat, c1 * 0.72, 0.5 * (1.0 - smoothstep(-0.36, 0.02, r.y - r.x * 0.26)));
  coat = mix(coat, c2, 0.4 * fillw(slfCap(r, vec2(0.56, 0.28), vec2(-0.22, -0.06), 0.042, 0.026), 0.08));
  coat = mix(coat, c1 * 0.5, 0.45 * fillw(slfCap(r, vec2(-0.40, -0.10), vec2(-0.60, -0.13), 0.015, 0.010), 0.03));
  coat = mix(coat, c1 * 0.5, 0.45 * fillw(slfCap(r, vec2(-0.40, -0.14), vec2(-0.54, -0.26), 0.015, 0.010), 0.03));
  float cut = smoothstep(p_clip - 0.01, p_clip + 0.05, uv.y);
  return vec4(inked(coat, d), fillw(d, 0.14) * cut);
}`,
});

/** The leaping fish: a slender silver fish facing left, swept fins, forked wagging tail and bright eye. */
export const leapingFish = defineShape({
  name: 'leaping-fish-catch',
  about: 'A slender fish facing left with swept fins, a forked tail that swishes and a bright flank flash.',
  params: { bend: 0, clip: -4.5, fin: 1 },
  glsl: `float lfEl(vec2 p, vec2 r) { return (length(p / r) - 1.0) * min(r.x, r.y); }
float lfCap(vec2 p, vec2 a, vec2 b, float ra, float rb) {
  vec2 pa = p - a, ba = b - a;
  float h = clamp(dot(pa, ba) / max(dot(ba, ba), 1e-5), 0.0, 1.0);
  return length(pa - ba * h) - mix(ra, rb, h);
}
float lfBlend(float a, float b, float k) {
  float h = clamp(0.5 + 0.5 * (b - a) / k, 0.0, 1.0);
  return mix(b, a, h) - k * h * (1.0 - h);
}
vec4 shape(vec2 uv) {
  vec2 q = uv;
  float body = lfEl(q - vec2(0.08, 0.0), vec2(0.54, 0.30));
  float snout = lfCap(q, vec2(-0.26, 0.02), vec2(-0.80, -0.04), 0.22, 0.05);
  float belly = lfEl(q - vec2(0.04, -0.10), vec2(0.40, 0.16));
  float trunk = lfBlend(lfBlend(body, snout, 0.10), belly, 0.10);
  vec2 piv = vec2(0.60, 0.0);
  vec2 jp = q - piv;
  float ca = cos(p_bend), sa = sin(p_bend);
  vec2 tq = vec2(ca * jp.x + sa * jp.y, -sa * jp.x + ca * jp.y) + piv;
  float root = lfCap(tq, vec2(0.56, 0.0), vec2(0.72, 0.0), 0.13, 0.075);
  float lobe1 = lfCap(tq, vec2(0.66, 0.0), vec2(0.87, 0.26 * p_fin), 0.125, 0.025);
  float lobe2 = lfCap(tq, vec2(0.66, 0.0), vec2(0.87, -0.25 * p_fin), 0.125, 0.025);
  float tail = lfBlend(root, min(lobe1, lobe2), 0.06);
  float dorsal = lfCap(q, vec2(-0.12, 0.22), vec2(0.24, 0.46 * p_fin), 0.13, 0.025);
  dorsal = min(dorsal, lfCap(q, vec2(0.10, 0.22), vec2(0.42, 0.38 * p_fin), 0.095, 0.022));
  float anal = lfCap(q, vec2(0.16, -0.24), vec2(0.40, -0.42 * p_fin), 0.095, 0.022);
  float pect = lfCap(q, vec2(-0.30, -0.14), vec2(-0.48, -0.32 * p_fin), 0.08, 0.022);
  float fins = min(min(dorsal, anal), pect);
  float d = lfBlend(trunk, tail, 0.05);
  d = lfBlend(d, fins, 0.05);
  vec3 coat = mix(mix(c2, c0, 0.55), c0, 1.0 - smoothstep(-0.06, 0.20, q.y));
  coat = mix(coat, c1, 0.85 * (1.0 - smoothstep(-0.20, 0.02, q.y)));
  coat = mix(coat, c1, 0.55 * fillw(lfCap(q, vec2(-0.42, 0.03), vec2(0.46, 0.05), 0.032, 0.018), 0.06));
  coat = mix(coat, mix(c0, c1, 0.45), fillw(fins, 0.06));
  coat = mix(coat, mix(c0, c1, 0.4), fillw(tail, 0.06));
  for (int i = 0; i < 4; i++) {
    float f = float(i);
    vec2 dot = vec2(-0.34 + 0.20 * f, 0.02 + 0.03 * sin(f * 1.7));
    float sc = abs(length((q - dot) * vec2(1.0, 1.4)) - 0.075) - 0.018;
    coat = mix(coat, c1, 0.45 * fillw(sc, 0.03) * smoothstep(-0.14, 0.10, q.y) * step(0.0, q.x + 0.45));
  }
  float gill = abs(length(q - vec2(-0.42, 0.02)) - 0.155) - 0.022;
  coat = mix(coat, c2 * 0.5, fillw(max(gill, q.x + 0.46), 0.04));
  float eye = lfEl(q - vec2(-0.60, 0.07), vec2(0.060, 0.054));
  coat = mix(coat, c2 * 0.22, fillw(eye, 0.025));
  coat = mix(coat, c1, fillw(lfEl(q - vec2(-0.582, 0.086), vec2(0.023, 0.021)), 0.02));
  coat = mix(coat, c2 * 0.45, 0.8 * fillw(lfCap(q, vec2(-0.78, -0.03), vec2(-0.58, -0.10), 0.018, 0.009), 0.03));
  float cut = smoothstep(p_clip - 0.02, p_clip + 0.05, uv.y);
  return vec4(inked(coat, d), fillw(d, 0.12) * cut);
}`,
});
