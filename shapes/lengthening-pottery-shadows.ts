import { defineShape } from '../core/define.ts';

// The cast shadow of a stack of three clay pots, laid flat on the receiving shelf. Each pot slice smears
// along the light direction as a disc; the discs sit farther apart as the sun sinks, so the shadow stretches.
export const potteryCast = defineShape({
  name: 'pottery-cast',
  about: 'The soft cast shadow of a stack of three clay pots, stretching along the floor as a low sun descends.',
  params: { stretch: 1, height: 2.07, girth: 0.53, soft: 0.58, live: 1, shade: 1, ax: 2.45, ay: 0.84, waist: 1 },
  glsl: `float sminPot(float a, float b, float k) {
  float h = clamp(0.5 + 0.5 * (b - a) / k, 0.0, 1.0);
  return mix(b, a, h) - k * h * (1.0 - h);
}
float potDisc(vec2 p, float x, float r) {
  return length(p - vec2(x, 0.0)) - r;
}
// Radius of a pot at global stack fraction f, narrowed at its shoulder and neck by p_waist as the pots are.
float waistMul(float f) {
  float h = f < 0.4493 ? f / 0.4589 : (f < 0.7874 ? (f - 0.4493) / 0.3478 : (f - 0.7874) / 0.2126);
  return 1.0 + (p_waist - 1.0) * clamp((h - 0.55) / 0.35, 0.0, 1.0);
}
vec4 shape(vec2 uv) {
  // Local floor coordinates of the quad: along the light from its near edge, across the shadow.
  vec2 w = vec2((uv.x + 1.0) * p_ax, uv.y * p_ay);
  float live = clamp(p_live, 0.0, 1.2);
  float R = max(p_girth * live, 0.0001);
  float run = p_stretch * p_height * live;
  // The foot of the stack sits a little over one belly radius in from the near edge, so the foot disc is never cut.
  vec2 p = vec2(w.x - 1.15 * p_girth, w.y);
  float k = max(0.05 * R, 0.002);
  // Twelve discs tracing the three pots from the foot to the small top jar.
  float d = potDisc(p, 0.000 * run, 0.71 * R * waistMul(0.000));
  d = sminPot(d, potDisc(p, 0.046 * run, 0.89 * R * waistMul(0.046)), k);
  d = sminPot(d, potDisc(p, 0.128 * run, 1.00 * R), k);
  d = sminPot(d, potDisc(p, 0.211 * run, 0.98 * R), k);
  d = sminPot(d, potDisc(p, 0.294 * run, 0.87 * R * waistMul(0.294)), k);
  d = sminPot(d, potDisc(p, 0.367 * run, 0.72 * R * waistMul(0.367)), k);
  d = sminPot(d, potDisc(p, 0.445 * run, 0.68 * R * waistMul(0.445)), k);
  d = sminPot(d, potDisc(p, 0.568 * run, 0.65 * R * waistMul(0.568)), k);
  d = sminPot(d, potDisc(p, 0.700 * run, 0.47 * R * waistMul(0.700)), k);
  d = sminPot(d, potDisc(p, 0.786 * run, 0.45 * R * waistMul(0.786)), k);
  d = sminPot(d, potDisc(p, 0.872 * run, 0.45 * R * waistMul(0.872)), k);
  d = sminPot(d, potDisc(p, 0.985 * run, 0.33 * R * waistMul(0.985)), k);
  float span = max(run, 0.02);
  float t = clamp(p.x / span, 0.0, 1.0);
  float pen = p_soft * (0.02 + 0.065 * t);
  float softK = smoothstep(0.2, 0.6, EDGE);
  float hard = fillw(d, 0.4);
  float softA = (1.0 - smoothstep(-pen, pen, d)) * 0.88;
  float a = mix(hard, softA, softK);
  vec3 tone = mix(c1, c0, clamp(p_shade, 0.0, 1.0));
  return vec4(tone, a);
}`,
});

// The wooden shelf top that receives the cast shadow: planks laid across the depth, grain, a rounded lip
// and a warm wash that grows as the sun sinks.
export const shelfBoard = defineShape({
  name: 'pottery-shelf',
  about: 'A low wooden shelf board of laid planks with a rounded lip, grain and a warm sunset wash.',
  params: { planks: 5, grain: 1, warm: 0 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 q = abs(uv) - vec2(0.9, 0.88);
  float d = length(max(q, vec2(0.0))) + min(max(q.x, q.y), 0.0) - 0.04;
  float by = (uv.y * 0.5 + 0.5) * p_planks;
  float id = floor(by);
  float f = fract(by);
  float rowH = 2.0 / p_planks;
  float seam = min(f, 1.0 - f) * rowH;
  float seamLine = 1.0 - smoothstep(0.004, 0.017, seam);
  float joint = abs(fract(uv.x * 0.4 + hash21(vec2(id, 3.7)) * 0.5) - 0.5);
  float jointLine = 1.0 - smoothstep(0.01, 0.032, joint * rowH);
  float grainN = vnoise(vec2(uv.x * 16.0 + p_grain * 7.0, by * 1.8 + 4.0));
  float grainN2 = vnoise(vec2(uv.x * 42.0 + p_grain * 3.0, by * 3.4 + 1.0));
  float tone = hash21(vec2(id, p_grain));
  vec3 wood = mix(c1, c0, 0.42 + 0.4 * tone + 0.14 * grainN + 0.06 * grainN2);
  wood = mix(wood, c2, p_warm * (0.1 + 0.16 * (1.0 - smoothstep(-0.8, 0.8, uv.x))));
  wood *= 0.88 + 0.2 * grainN;
  wood = mix(wood, c1 * 0.42, 0.55 * max(seamLine, jointLine * 0.7));
  float rim = 1.0 - smoothstep(-0.1, -0.008, d);
  wood = mix(wood, c2, 0.34 * rim);
  return vec4(inked(wood, d), fillw(d, 0.2));
}`,
});
