import { defineShape } from '../core/define.ts';

/** The kneeling figure's silhouette, in effect units with the base of the pose at (0, 0). Shared by the
 * upright cards and by the broken reflection it casts in the stream. */
const FIGURE = `
float limb(vec2 q, vec2 a, vec2 b, float r0, float r1) {
  vec2 ba = b - a;
  float h = clamp(dot(q - a, ba) / max(dot(ba, ba), 1e-5), 0.0, 1.0);
  return length(q - a - ba * h) - mix(r0, r1, h);
}
vec2 shoulderAt(float lean) {
  vec2 hip = vec2(0.04, 0.52);
  float a = 0.24 + 0.36 * lean;
  return hip + 0.50 * vec2(sin(a), cos(a));
}
vec2 handAt(float lean) {
  return vec2(0.40 + 0.16 * lean, 0.17 - 0.03 * (lean - 1.0));
}
float kneelBody(vec2 q, float lean) {
  vec2 hip = vec2(0.04, 0.52);
  vec2 shoulder = shoulderAt(lean);
  float a = 0.24 + 0.36 * lean;
  vec2 axis = vec2(sin(a), cos(a));
  // back leg folded on the ground, shin and foot trailing behind
  float leg = limb(q, hip, vec2(0.02, 0.13), 0.17, 0.13);
  leg = min(leg, limb(q, vec2(0.02, 0.11), vec2(-0.36, 0.065), 0.13, 0.085));
  leg = min(leg, limb(q, vec2(-0.36, 0.065), vec2(-0.50, 0.045), 0.085, 0.05));
  // front knee raised, shin down to a planted foot
  leg = min(leg, limb(q, hip, vec2(0.32, 0.47), 0.175, 0.125));
  leg = min(leg, limb(q, vec2(0.32, 0.47), vec2(0.27, 0.07), 0.12, 0.075));
  leg = min(leg, limb(q, vec2(0.27, 0.065), vec2(0.45, 0.05), 0.07, 0.045));
  // leaning torso and a cloak draped down the back to the bank
  float torso = limb(q, hip, shoulder, 0.19, 0.22);
  torso = min(torso, limb(q, shoulder + vec2(-0.04, 0.0), vec2(-0.07, 0.27), 0.20, 0.24));
  torso = min(torso, limb(q, vec2(-0.07, 0.27), vec2(-0.38, 0.05), 0.23, 0.085));
  // bowed hooded head looking down toward the water
  vec2 neck = shoulder + 0.17 * axis;
  vec2 head = neck + vec2(0.08 + 0.05 * lean, 0.13 - 0.07 * lean);
  float skull = length((q - head) * vec2(1.0, 0.86)) - 0.155;
  skull = min(skull, limb(q, shoulder, neck, 0.105, 0.09));
  skull = min(skull, limb(q, head + vec2(-0.02, 0.03), head + vec2(0.12, -0.10), 0.095, 0.05));
  skull = min(skull, limb(q, head + vec2(-0.07, 0.05), head + vec2(-0.17, -0.12), 0.095, 0.05));
  return min(leg, min(torso, skull));
}
float kneelArm(vec2 q, float lean) {
  vec2 shoulder = shoulderAt(lean);
  vec2 hand = handAt(lean);
  vec2 elbow = mix(shoulder, hand, 0.52) + vec2(-0.05, 0.10);
  float arm = limb(q, shoulder, elbow, 0.115, 0.095);
  arm = min(arm, limb(q, elbow, hand, 0.092, 0.07));
  arm = min(arm, length(q - hand - vec2(0.015, -0.03)) - 0.07);
  arm = min(arm, length(q - shoulder) - 0.13);
  return arm;
}
`;

/** A flowing stream band lying on the ground: meandering banks, travelling wavelets, crests, shore foam. */
export const streamWater = defineShape({
  name: 'stream-water',
  about: 'A ground stream band with a wet shore fringe, flowing wavelets and bright crests.',
  params: { flow: 1, wave: 1, phase: 0 },
  glsl: `
vec4 shape(vec2 uv) {
  vec2 q = uv * SIZE;
  float lp = T * 1.5707963;
  float seed = PLAY * 9.0 + p_phase;
  // meandering bank line in uv units (the quad is 2 high and 2 wide)
  float wander = vnoise(vec2(q.x * 0.9 + seed, 2.3)) - 0.5;
  float wander2 = vnoise(vec2(q.x * 2.3 - seed, 5.1)) - 0.5;
  float taper = 1.0 - smoothstep(0.80, 0.975, abs(uv.x));
  float band = (0.66 + 0.38 * wander + 0.16 * wander2) * taper - (1.0 - taper) * 0.06;
  float ed = abs(uv.y) - band;
  float t = clamp(abs(uv.y) / max(band, 1e-4), 0.0, 1.0);
  vec3 col = mix(c1, c0, smoothstep(0.10, 0.92, t));
  // flowing noise: periodic in the loop through sin/cos of the loop angle
  vec2 nq = vec2(q.x * 1.2 + 0.4 * sin(lp + p_phase), uv.y * 2.4 + 0.3 * cos(lp) + seed);
  float n = fbm(nq);
  float flow = clamp(p_flow, 0.3, 2.2);
  float w1 = sin(q.x * 4.6 - lp * 1.0 + n * 2.8 + uv.y * 3.4 + p_phase);
  float w2 = sin(q.x * 8.2 - lp * 2.0 + n * 2.2 - uv.y * 4.2 + p_phase * 2.0);
  float w3 = sin(q.x * 13.0 - lp * 3.0 + uv.y * 5.0 + n * 1.8);
  float slow = clamp(1.65 - flow * 0.55, 0.15, 1.3);
  float fast = clamp(flow - 0.55, 0.0, 1.5) * 0.62;
  float crest = smoothstep(0.55, 0.93, w1) * 0.70 * slow
    + smoothstep(0.60, 0.95, w2) * 0.60 * fast
    + smoothstep(0.68, 0.96, w3) * 0.50 * fast;
  float lane = sin(uv.y * 10.0 + 0.9 * sin(q.x * 1.7 - lp * 1.0 + n * 2.0) + lp * 1.0 + p_phase);
  float streak = smoothstep(0.84, 0.99, lane) * 0.65 * slow;
  crest = max(crest, streak);
  crest = clamp(crest * p_wave, 0.0, 1.0);
  float trough = smoothstep(0.45, 0.92, -w1) * 0.40 * slow;
  col = mix(col, c1, clamp(trough, 0.0, 0.55));
  float sp = vnoise(vec2(q.x * 3.6 - lp * 2.0 + seed, q.y * 6.5 + n * 2.4));
  float spark = smoothstep(0.82, 0.985, sp) * 0.85 * p_wave;
  float shore = stroke(ed + 0.06, 0.022);
  float fringe = smoothstep(-0.14, 0.0, ed);
  col = mix(col, c2, clamp(crest + spark, 0.0, 1.0) * 0.85);
  col = mix(col, c1, fringe * 0.35);
  col = mix(col, c2, shore * 0.95);
  return vec4(inked(col, ed), fillw(ed, 0.5));
}`,
});

/** The broken, wavering reflection of the kneeling figure in the stream. */
export const figureReflection = defineShape({
  name: 'figure-reflection',
  about: 'The dark kneeling silhouette mirrored in water, sliced by travelling ripples.',
  params: { lean: 1, ox: -0.32, oy: -0.42, figX: -0.42, scale: 1, k: 1.6, body: 1, open: 1 },
  glsl: `
${FIGURE}
vec4 shape(vec2 uv) {
  vec2 qg = uv * SIZE;
  float lp = T * 1.5707963;
  float s = max(p_open, 0.0001);
  float wx = (qg.x + p_ox - p_figX) / s + p_figX;
  float fy = (qg.y + p_oy + 0.34) / s - 0.34;
  // mirrored height: the bank edge (fy = 0) is the mirror line
  float h = (0.02 - fy) * p_k;
  float wob = 0.034 * sin(fy * 24.0 + lp * 2.0 + vnoise(vec2(wx * 3.5, fy * 7.0 + lp)) * 3.4) * (0.45 + 0.55 * clamp(-fy * 2.0, 0.0, 1.0));
  vec2 q = vec2(wx - p_figX + wob, h) / max(p_scale, 0.1);
  float d = min(kneelBody(q, p_lean), kneelArm(q, p_lean));
  // travelling wavelets cut gaps through the mirrored shape
  float cut = sin(fy * 31.0 - lp * 3.0 + vnoise(vec2(wx * 4.5 + lp * 0.3, fy * 6.0)) * 3.0);
  d += smoothstep(0.48, 0.96, cut) * 0.034;
  float fringe = 0.020 * vnoise(vec2(wx * 6.0, fy * 9.0 - lp * 0.4));
  d += fringe;
  float duv = d * s * 0.78;
  float rimEdge = (1.0 - smoothstep(0.0, 0.085, -duv));
  vec3 col = mix(c0, c1, rimEdge * 0.8);
  float soft = step(0.2, EDGE);
  float a = fillw(duv, 0.35) * mix(1.0, 0.94, soft) * step(0.5, p_body);
  return vec4(col, a);
}`,
});

/** Expanding rings on the water surface, from the figure's hand and around a stream stone. */
export const streamRings = defineShape({
  name: 'stream-rings',
  about: 'Concentric ripple rings spreading on water.',
  params: { reach: 0.62, thick: 0.025, phase: 0, gain: 1 },
  glsl: `
vec4 shape(vec2 uv) {
  float a = 0.0;
  vec3 col = c0;
  for (int i = 0; i < 3; i++) {
    float fi = float(i);
    float ph = fract(T * 0.5 + fi / 3.0 + p_phase);
    float r = (0.10 + 0.90 * ph) * p_reach;
    float w = (0.060 + p_thick) * (1.0 - ph);
    float d = abs(length(uv) - r) - w;
    float fade = (1.0 - ph) * (1.0 - ph);
    float soft = step(0.2, EDGE);
    float cov = fillw(d, 0.3) * mix(1.0, fade, soft) * step(0.5, p_gain);
    if (cov > a) { a = cov; col = mix(c1, c0, ph); }
  }
  return vec4(col, a);
}`,
});

/** A soft contact shadow lying on the bank beneath the kneeling figure. */
export const groundShadow = defineShape({
  name: 'ground-shadow',
  about: 'A soft dark contact shadow stretched on the ground under a kneeling figure.',
  params: { seed: 0 },
  glsl: `
vec4 shape(vec2 uv) {
  float n = vnoise(uv * 2.7 + p_seed * 5.0);
  float d = length(uv * vec2(0.94, 1.24)) - 0.74 + 0.15 * (n - 0.5);
  vec3 col = mix(c0, c1, smoothstep(-0.5, 0.0, d));
  float soft = step(0.2, EDGE);
  return vec4(inked(col, d), fill(d) * mix(1.0, 0.88, soft));
}`,
});

/** The upright kneeling figure: its dark hooded body, cut as an upright card in space. */
export const kneelingBody = defineShape({
  name: 'kneeling-body',
  about: 'The dark hooded body of a kneeling figure in profile.',
  params: { lean: 1, scale: 1, cx: 0.11, cy: 0.62, open: 1 },
  glsl: `
${FIGURE}
vec4 shape(vec2 uv) {
  vec2 q = uv * (SIZE / max(p_scale, 0.1)) + vec2(p_cx, p_cy);
  float s = max(p_open, 0.0001);
  float d = kneelBody(q / s, p_lean) * s;
  float duv = d * p_scale / max(SIZE.y, 0.05);
  float edge = (1.0 - smoothstep(0.0, 0.085, -duv));
  float lit = clamp(0.35 + 0.70 * (q.x / 0.8 - q.y / 1.6), 0.0, 1.0);
  vec3 col = mix(c0, c1, 0.12 + edge * 0.80);
  col = mix(col, c2, edge * edge * lit * 0.9);
  return vec4(inked(col, duv), fillw(duv, 0.25));
}`,
});

/** The reaching arm and shoulder of the kneeling figure, on a second card nearer the viewer. */
export const kneelingArm = defineShape({
  name: 'kneeling-arm',
  about: 'The reaching arm and shoulder of the kneeling figure.',
  params: { lean: 1, scale: 1, cx: 0.11, cy: 0.62, open: 1 },
  glsl: `
${FIGURE}
vec4 shape(vec2 uv) {
  vec2 q = uv * (SIZE / max(p_scale, 0.1)) + vec2(p_cx, p_cy);
  float s = max(p_open, 0.0001);
  float d = kneelArm(q / s, p_lean) * s;
  float duv = d * p_scale / max(SIZE.y, 0.05);
  float edge = (1.0 - smoothstep(0.0, 0.085, -duv));
  float lit = clamp(0.35 + 0.70 * (q.x / 0.8 - q.y / 1.6), 0.0, 1.0);
  vec3 col = mix(c0, c1, 0.12 + edge * 0.80);
  col = mix(col, c2, edge * edge * lit * 0.9);
  return vec4(inked(col, duv), fillw(duv, 0.25));
}`,
});

/** A clump of bank reeds with slender swaying blades and seed heads. */
export const bankReeds = defineShape({
  name: 'bank-reeds',
  about: 'A clump of slender reeds swaying at the water edge.',
  params: { sway: 0.14, spread: 1, blades: 5, seed: 0 },
  glsl: `
float blade(vec2 q, vec2 a, vec2 b, float r0, float r1) {
  vec2 ba = b - a;
  float h = clamp(dot(q - a, ba) / max(dot(ba, ba), 1e-5), 0.0, 1.0);
  return length(q - a - ba * h) - mix(r0, r1, h);
}
vec4 shape(vec2 uv) {
  float lp = T * 1.5707963;
  float d = 1e3;
  float head = 1e3;
  float tone = 0.4;
  for (int i = 0; i < 6; i++) {
    float fi = float(i);
    if (fi < p_blades) {
      float hsh = hash21(vec2(fi * 7.3 + p_seed * 11.0, p_seed * 3.7 + 1.0));
      float hsh2 = hash21(vec2(fi * 3.1 + 2.0, p_seed * 5.3 + 7.0));
      float bx = (fi - 2.5) * 0.18 * p_spread + (hsh - 0.5) * 0.15 * p_spread;
      vec2 root = vec2(bx, -0.84);
      float tall = mix(1.18, 1.66, hsh);
      float swing = p_sway * (0.55 + 0.45 * hsh2) * (0.6 + 0.5 * sin(lp + fi * 1.7 + PLAY * 6.283));
      float leanX = clamp((fi - 2.5) * 0.05 * p_spread + (hsh2 - 0.35) * 0.28 * p_spread + swing, -0.30, 0.30);
      vec2 mid = root + vec2(leanX * 0.32, tall * 0.54);
      vec2 tip = root + vec2(leanX, tall * 0.94);
      float r = 0.078;
      float bd = min(blade(uv, root, mid, r, r * 0.62), blade(uv, mid, tip, r * 0.62, r * 0.22));
      if (bd < d) { d = bd; tone = hsh; }
      if (mod(fi, 2.0) < 0.5) {
        vec2 hp = tip + vec2(0.0, 0.045);
        float hd = length((uv - hp) * vec2(1.08, 0.58)) - 0.075;
        if (hd < head) head = hd;
      }
    }
  }
  float dd = min(d, head);
  vec3 col = mix(c1, c0, clamp(tone * 0.8 + (uv.y + 1.0) * 0.22, 0.0, 1.0));
  col = mix(col, c2, step(head, d) * step(head, 0.0));
  return vec4(inked(col, dd), fillw(dd, 0.35));
}`,
});
