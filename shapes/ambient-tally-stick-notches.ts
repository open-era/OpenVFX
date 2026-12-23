// Shapes for ambient.tally-stick-notches (Tally Stick Knife Bite).
// All shapes are pure SDF GLSL ES 3.00 written to convert cleanly to WGSL.
import { defineShape } from '../core/define.ts';

/**
 * A split hazel tally stick with flat pale split face, barked lower edge, existing older count notches,
 * and a fresh V-shaped notch that carves deeper into the top edge and catches warm lamplight before dulling.
 * c0: split pale hazel wood face; c1: darker bark edge & older shadowed notches; c2: fresh lamplight notch shine.
 */
export const hazelTallyStick = defineShape({
  name: 'hazel-tally-stick',
  about: 'A split hazel tally stick with older count marks and a freshly carved V-notch that catches lamplight.',
  params: { open: 1, bite: 0, depth: 1, prior: 4, shine: 0 },
  thin: '',
  glsl: `float rbox2(vec2 p, vec2 b, float r) {
  vec2 q = abs(p) - b + vec2(r);
  return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - r;
}

// Signed distance to a V-notch cutout opening upward from (nx, topY - depth):
// negative inside the carved V wedge (air), positive in the wood below the V!
float vCutout(vec2 p, float nx, float topY, float halfW, float depth) {
  float dx = abs(p.x - nx);
  float slope = depth / max(halfW, 1e-4);
  return ((topY - depth + dx * slope) - p.y) / sqrt(1.0 + slope * slope);
}

vec4 shape(vec2 uv) {
  float hard = 1.0 - smoothstep(0.1, 0.3, EDGE);
  float open = max(p_open, 0.0);
  if (open < mix(0.02, 0.14, hard)) return vec4(0.0);

  // Keep stick comfortably inside 0.76 of quad so soft glow never clips the quad border.
  float sc = open * 0.76;
  vec2 q = uv / sc;

  // Chunky horizontal split hazel stick body (tactile proportions that read clearly at 96px).
  float topY = 0.32;
  float dStick = rbox2(q, vec2(0.88, topY), 0.075);

  // Carve prior older tally count notches along the left-to-middle face (-0.64 to +0.02).
  int nPrior = int(clamp(floor(p_prior + 0.5), 1.0, 7.0));
  float dCarved = dStick;
  float oldNotchMask = 0.0;
  for (int i = 0; i < 7; i++) {
    float fi = float(i);
    float live = fi < float(nPrior) ? 1.0 : 0.0;
    float frac = (fi + 0.5) / max(float(nPrior), 1.0);
    float nx = mix(-0.66, 0.04, frac);
    float dn = vCutout(q, nx, topY + 0.015, 0.052, 0.145);
    float cut = mix(-9.0, -dn, live);
    dCarved = max(dCarved, cut);
    oldNotchMask = max(oldNotchMask, live * (1.0 - smoothstep(0.0, 0.048, abs(dn))) * step(q.y, topY + 0.02));
  }

  // Carve the NEW fresh tally notch at x = +0.36, deepening dynamically with p_bite * p_depth!
  float bite = clamp(p_bite, 0.0, 1.0);
  float freshD = (0.13 + 0.12 * clamp(p_depth, 0.3, 1.8)) * bite;
  float freshW = (0.072 + 0.040 * clamp(p_depth, 0.3, 1.8)) * (0.45 + 0.55 * bite);
  float dFresh = vCutout(q, 0.36, topY + 0.02, max(freshW, 0.01), max(freshD, 0.005));
  if (bite > 0.02) {
    dCarved = max(dCarved, -dFresh);
  }

  float dScaled = dCarved * sc;
  float bodyA = fillw(dScaled, 0.26);
  float softHalo = EDGE * 0.30 * halo(max(dScaled, 0.0), 0.10 * open);
  float a = max(bodyA, softHalo);
  if (a < 0.002) return vec4(0.0);

  // Fine lengthwise hazel wood grain lines.
  float grain = vnoise(vec2(q.x * 4.5 + SEED * 11.0, q.y * 22.0)) * 0.22 - 0.11;
  // Barked darker underside along the lower third of the split stick.
  float barkMask = (1.0 - smoothstep(-0.19, -0.04, q.y + 0.022 * sin(q.x * 6.0)));
  // Split face warm bevel highlight along the upper plane.
  float upperBevel = smoothstep(0.115, 0.265, q.y);

  // Fresh notch wall catches the lamp strongly (p_shine) then dulls gently to cream (c0)!
  float nearFresh = (1.0 - smoothstep(0.0, 0.095, abs(dFresh))) * step(q.y, topY + 0.03) * step(0.04, bite);
  float shineVal = nearFresh * clamp(p_shine, 0.0, 1.8);
  float shineBand = mix(shineVal, step(0.28, shineVal), hard);

  vec3 woodCol = mix(c0, c1, clamp(0.12 + 0.74 * barkMask + 0.58 * oldNotchMask - grain, 0.0, 1.0));
  woodCol = mix(woodCol, c2, clamp(upperBevel * 0.48 + nearFresh * 0.30 * bite, 0.0, 0.7));
  vec3 col = mix(woodCol, c2, clamp(shineBand * 0.94, 0.0, 1.0));

  float inkD = dScaled * 1.28;
  vec3 finalRgb = mix(c0, inked(col, inkD), bodyA / max(a, 1e-4));
  return vec4(finalRgb, a);
}`,
});

/**
 * A short whittling / tally carving knife with a bold tapered steel blade, gleaming bevel edge,
 * brass bolster collar, and rounded wooden handle.
 * c0: polished steel blade face; c1: wooden knife handle & blade spine; c2: keen blade glint & bolster.
 */
export const carvingKnife = defineShape({
  name: 'carving-knife',
  about: 'A short tally carving knife with a tapered gleaming steel blade and rounded wooden handle.',
  params: { open: 1, glint: 0.5 },
  thin: '',
  glsl: `float kbox(vec2 p, vec2 b, float r) {
  vec2 q = abs(p) - b + vec2(r);
  return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - r;
}

vec4 shape(vec2 uv) {
  float hard = 1.0 - smoothstep(0.1, 0.3, EDGE);
  float open = max(p_open, 0.0);
  if (open < mix(0.02, 0.14, hard)) return vec4(0.0);

  // Keep knife comfortably inside 0.76 of quad so soft glint never clips borders.
  float sc = open * 0.76;
  vec2 q = uv / sc;

  // Blade points left (-x), handle extends right (+x), origin near the bolster.
  float bt = clamp((-q.x) / 0.82, 0.0, 1.0);
  float halfBladeH = mix(0.21, 0.028, bt * bt);
  float bladeCenterY = mix(0.0, 0.06, bt * bt);
  float dBlade = kbox(vec2(q.x + 0.41, q.y - bladeCenterY), vec2(0.41, halfBladeH), 0.025);

  // Brass bolster collar at x = 0.05.
  float dBolster = kbox(q - vec2(0.05, 0.0), vec2(0.075, 0.23), 0.025);

  // Rounded ergonomic whittling handle from x = +0.10 to +0.84.
  float ht = clamp((q.x - 0.10) / 0.74, 0.0, 1.0);
  float halfHandleH = 0.21 + 0.045 * sin(ht * 3.14159);
  float dHandle = kbox(q - vec2(0.47, 0.0), vec2(0.37, halfHandleH), 0.085);

  float dAll = min(min(dBlade, dBolster), dHandle);
  float dScaled = dAll * sc;
  float bodyA = fillw(dScaled, 0.25);
  float softHalo = EDGE * 0.32 * halo(max(dScaled, 0.0), 0.10 * open);
  float a = max(bodyA, softHalo);
  if (a < 0.002) return vec4(0.0);

  float isHandle = (1.0 - smoothstep(-0.02, 0.02, dHandle - min(dBlade, dBolster)));
  float isBolster = (1.0 - smoothstep(-0.02, 0.02, dBolster - dBlade));
  float keenEdge = smoothstep(-0.02, -halfBladeH, q.y - bladeCenterY) * (1.0 - isHandle);
  float glintPos = mix(-0.1, -0.75, clamp(p_glint, 0.0, 1.0));
  float glintSpot = exp(-pow(abs((q.x - glintPos) / 0.18), 2.0)) * (1.0 - isHandle);

  vec3 bladeCol = mix(c0, c2, clamp(0.28 + 0.55 * keenEdge + 0.72 * glintSpot, 0.0, 1.0));
  vec3 handleCol = mix(c1, c0, smoothstep(-0.14, 0.18, q.y) * 0.32);
  vec3 col = mix(bladeCol, handleCol, isHandle);
  col = mix(col, c2, isBolster * 0.80);

  float inkD = dScaled * 1.32;
  vec3 finalRgb = mix(c0, inked(col, inkD), bodyA / max(a, 1e-4));
  return vec4(finalRgb, a);
}`,
});

/**
 * A crisp 4-point lamplight glint star catching the freshly carved notch edge.
 * c0: warm outer glint rays; c1: hot lamp-flash core; c2: soft outer ring shimmer.
 */
export const notchLampGlint = defineShape({
  name: 'notch-lamp-glint',
  about: 'A crisp four-point lamplight glint catching a freshly carved wood notch.',
  params: { open: 1, spin: 0 },
  thin: '',
  glsl: `vec4 shape(vec2 uv) {
  float hard = 1.0 - smoothstep(0.1, 0.3, EDGE);
  float open = max(p_open, 0.0);
  if (open < mix(0.03, 0.16, hard)) return vec4(0.0);

  vec2 q = rot2(p_spin) * (uv / max(open * 0.72, 0.02));
  vec2 a = abs(q);
  float rayH = length(vec2(a.x * 0.36, a.y * 2.2)) - 0.30;
  float rayV = length(vec2(a.x * 2.2, a.y * 0.36)) - 0.30;
  float coreD = length(q) - 0.18;
  float dStar = min(coreD, min(rayH, rayV)) * open * 0.72;

  float bodyA = fillw(dStar, 0.24);
  float softHalo = EDGE * 0.48 * halo(max(dStar, 0.0), 0.16 * open);
  float alpha = max(bodyA, softHalo);
  if (alpha < 0.002) return vec4(0.0);

  float isCore = (1.0 - smoothstep(-0.04, 0.06, coreD));
  vec3 col = mix(c2, mix(c0, c1, isCore), (1.0 - smoothstep(-0.02, 0.06, min(rayH, rayV))));
  float inkD = dStar * 1.45;
  vec3 finalRgb = mix(c0, inked(col, inkD), bodyA / max(alpha, 1e-4));
  return vec4(finalRgb, alpha);
}`,
});
