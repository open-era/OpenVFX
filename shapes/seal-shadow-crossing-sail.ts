// Shapes for shadow.seal-shadow-crossing-sail: a billowing square sail, the mast, yard and ropes standing in
// front of it, the swimming seal silhouette cast across the cloth, the plank deck lying on the ground and the
// long rigging shadows that fall across those planks.
import { defineShape } from '../core/define.ts';

// Signed-distance helpers shared by every part, plus the sail's billowing outline and fold shading so the cloth
// and the seal shadow projected on it use the same canvas coordinates.
const SDF = `
float ovoid(vec2 p, vec2 r) {
  return (length(p / r) - 1.0) * min(r.x, r.y);
}
float limb(vec2 p, vec2 a, vec2 b, float r0, float r1) {
  vec2 v = b - a;
  float t = clamp(dot(p - a, v) / dot(v, v), 0.0, 1.0);
  return length(p - a - v * t) - mix(r0, r1, t);
}
float roundBox(vec2 p, vec2 b, float r) {
  vec2 d = abs(p) - b + vec2(r);
  return length(max(d, 0.0)) + min(max(d.x, d.y), 0.0) - r;
}
float smin(float a, float b, float k) {
  float h = clamp(0.5 + 0.5 * (b - a) / k, 0.0, 1.0);
  return mix(b, a, h) - k * h * (1.0 - h);
}
`;

const SAIL = `
float sailEdge(vec2 uv) {
  float bulge = 0.25 * p_billow * sin(p_phase * 0.8 + 2.2 * uv.y + 1.3 * uv.x);
  float hw = 0.88 - 0.04 * uv.y * uv.y + bulge;
  float top = 0.85 - 0.02 * uv.x * uv.x;
  float foot = -0.875 + 0.055 * uv.x * uv.x + 0.45 * p_billow * sin(p_phase + 2.4 * uv.x);
  return max(abs(uv.x) - hw, max(uv.y - top, foot - uv.y));
}
float sailShade(vec2 uv) {
  float ex = (uv.x + 1.0) * 0.5;
  float fold = sin(3.14159 * p_panels * ex + 1.9 * (uv.y + 1.0) + p_phase);
  float ripple = sin(2.6 * (uv.x + 1.0) + 2.1 * (uv.y + 1.0) + p_phase * 1.4);
  return clamp(0.52 + 0.17 * fold + 0.1 * ripple + 0.16 * (0.5 - 0.5 * uv.x) + 0.1 * (0.5 + 0.5 * uv.y), 0.0, 1.0);
}
float sailSeam(vec2 uv) {
  return abs(fract((uv.x + 1.0) * 0.5 * p_panels + 0.5) - 0.5) * 2.0 / p_panels;
}
`;

/** The billowing cloth of the sail, sewn in vertical panels with stitch dashes and a reinforced hem. */
export const sailCloth = defineShape({
  name: 'sail-cloth',
  about: 'A billowing square sail of sewn cloth panels with a reinforced hem.',
  params: { panels: 5, hem: 0.06, billow: 0.08, phase: 0 },
  glsl: `${SDF}${SAIL}
vec4 shape(vec2 uv) {
  float d = sailEdge(uv);
  float shade = sailShade(uv);
  float seam = sailSeam(uv);
  vec3 cloth = mix(c1, c0, smoothstep(0.08, 0.55, shade));
  cloth = mix(cloth, c2, 0.72 * smoothstep(0.56, 1.0, shade));
  cloth = mix(cloth, c1 * 0.68, 0.72 * fillw(seam - 0.012, 0.05));
  float dash = step(0.45, fract((uv.y + 1.0) * 15.0 + uv.x * 2.5));
  cloth = mix(cloth, mix(c2, c0, 0.15), 0.65 * fillw(seam - 0.027, 0.035) * dash);
  cloth *= 1.0 - 0.16 * (1.0 - smoothstep(-0.2, 0.0, d));
  float band = fillw(max(d, -d - p_hem), 0.1);
  cloth = mix(cloth, mix(c2, c1, 0.25), 0.85 * band);
  cloth = mix(cloth, c0, 0.7 * fillw(abs(d + p_hem) - 0.008, 0.04));
  return vec4(inked(cloth, d * 2.4), fillw(d, 0.14));
}`,
});

/** Mast, yard, stay and a shroud ladder with rungs, all in the sail's own coordinate frame. */
export const riggingGear = defineShape({
  name: 'sail-rigging',
  about: 'A wooden mast and yard with taut ropes and a shroud ladder standing in front of the sail.',
  params: { rungs: 5 },
  glsl: `${SDF}
vec4 shape(vec2 uv) {
  float mastHalf = mix(0.046, 0.032, clamp((uv.y + 0.9) * 0.55, 0.0, 1.0));
  float mast = max(abs(uv.x) - mastHalf, max(uv.y - 0.92, -0.9 - uv.y));
  float yardY = 0.865 + 0.015 * uv.x * uv.x;
  float yard = max(abs(uv.y - yardY) - 0.028, abs(uv.x) - 0.88);
  float stay = limb(uv, vec2(-0.86, 0.84), vec2(-0.82, -0.91), 0.016, 0.013);
  vec2 aTop = vec2(0.2, 0.83), aBot = vec2(0.17, -0.91);
  vec2 bTop = vec2(0.68, 0.84), bBot = vec2(0.74, -0.91);
  float ropes = min(stay, min(limb(uv, aTop, aBot, 0.016, 0.013), limb(uv, bTop, bBot, 0.016, 0.013)));
  float n = max(p_rungs, 1.0);
  for (int i = 0; i < 8; i++) {
    if (float(i) < n) {
      float t = (float(i) + 0.6) / (n + 0.2);
      ropes = min(ropes, limb(uv, mix(aTop, aBot, t), mix(bTop, bBot, t), 0.013, 0.013));
    }
  }
  float wood = min(mast, yard);
  float d = min(wood, ropes);
  if (d > 0.06) return vec4(0.0);
  float lit = clamp(0.55 - 0.45 * uv.x, 0.0, 1.0);
  vec3 timber = mix(c1, c0, 0.35 + 0.5 * lit);
  timber = mix(timber, c2, 0.6 * smoothstep(0.52, 0.95, lit));
  float lash = fillw(abs(uv.y - yardY) - 0.034, 0.06) * fillw(yard, 0.06);
  timber = mix(timber, c1 * 0.7, 0.55 * lash);
  vec3 cord = mix(c1 * 0.8, c2, 0.62 + 0.3 * sin(uv.x * 40.0 + uv.y * 14.0));
  vec3 col = mix(cord, timber, fillw(wood, 0.08));
  return vec4(inked(col, d * 3.0), fillw(d, 0.1));
}`,
});

/** The swimming seal silhouette, a dark projection that follows the billow of the sail cloth. */
export const sealShadow = defineShape({
  name: 'seal-shadow',
  about: 'A recognizable swimming seal silhouette with head, whiskers, flippers and tail cast on the sail.',
  params: { magnitude: 0.68, shift: 0, lift: 0, kick: 0, tail: 0, tone: 0.12, billow: 0.08, phase: 0, panels: 5 },
  glsl: `${SDF}${SAIL}
float sealBody(vec2 p) {
  // Chunky barrel body tapering to a short peduncle.
  float body = ovoid(p - vec2(-0.02, -0.03), vec2(0.38, 0.21));
  body = smin(body, ovoid(p - vec2(-0.28, -0.05), vec2(0.17, 0.125)), 0.1);
  // Thick neck rising to a round seal head, short blunt muzzle and round nose.
  body = smin(body, limb(p, vec2(0.16, 0.03), vec2(0.27, 0.12), 0.175, 0.14), 0.08);
  body = smin(body, ovoid(p - vec2(0.38, 0.18), vec2(0.17, 0.16)), 0.07);
  body = smin(body, limb(p, vec2(0.47, 0.15), vec2(0.555, 0.135), 0.095, 0.075), 0.05);
  body = smin(body, length(p - vec2(0.585, 0.14)) - 0.05, 0.035);
  // Broad front flipper paddling on the shoulder.
  vec2 fq = rot2(p_kick) * (p - vec2(0.16, -0.13));
  body = smin(body, limb(fq, vec2(0.0), vec2(-0.07, -0.27), 0.095, 0.06), 0.06);
  // Paired hind flippers fanning out behind the hips.
  vec2 hq = rot2(p_tail) * (p - vec2(-0.41, -0.05));
  float hind = limb(hq, vec2(0.0), vec2(-0.25, 0.08), 0.062, 0.04);
  hind = min(hind, limb(hq, vec2(0.0), vec2(-0.23, -0.12), 0.058, 0.038));
  body = smin(body, hind, 0.045);
  float whisk = limb(p, vec2(0.555, 0.125), vec2(0.7, 0.065), 0.013, 0.008);
  whisk = min(whisk, limb(p, vec2(0.56, 0.15), vec2(0.71, 0.155), 0.013, 0.008));
  whisk = min(whisk, limb(p, vec2(0.53, 0.1), vec2(0.66, 0.03), 0.013, 0.008));
  body = min(body, whisk);
  body = max(body, -(length(p - vec2(0.405, 0.235)) - 0.032));
  return body;
}
vec4 shape(vec2 uv) {
  float dCloth = sailEdge(uv);
  vec2 q = uv;
  q.x += 0.6 * p_billow * sin(p_phase + 2.3 * (uv.y + 1.0) + 1.5 * uv.x);
  q.y += 0.45 * p_billow * sin(p_phase * 0.8 + 2.8 * uv.x + 0.9 * uv.y);
  vec2 p = (q - vec2(p_shift, p_lift)) / p_magnitude;
  float body = sealBody(p) * p_magnitude;
  float silhouette = max(dCloth, body);
  float shade = sailShade(uv);
  float seam = sailSeam(uv);
  vec3 umbra = mix(c0, c1, 0.35 + 0.35 * shade) * p_tone;
  umbra = mix(umbra, c2 * p_tone, 0.28 * smoothstep(-0.05, 0.0, body));
  umbra *= 0.86 + 0.14 * shade;
  umbra = mix(umbra, umbra * 0.78, 0.5 * fillw(seam - 0.014, 0.05));
  return vec4(inked(umbra, silhouette * 2.8), fillw(silhouette, 0.16));
}`,
});

/** The wooden deck lying flat on the ground: staggered planks, butt joints, iron nails and dark seams. */
export const deckPlanks = defineShape({
  name: 'deck-planks',
  about: 'Weathered wooden deck planks with staggered butt joints, nails and dark seams.',
  params: { planks: 9, seed: 1, rim: 0.04 },
  glsl: `${SDF}
vec4 shape(vec2 uv) {
  float d = roundBox(uv, vec2(0.965), 0.06);
  float rows = max(p_planks, 3.0);
  float gy = (uv.y * 0.5 + 0.5) * rows;
  float row = floor(gy);
  float fy = fract(gy);
  float seamY = min(fy, 1.0 - fy) * (2.0 / rows);
  float h1 = hash21(vec2(row + 3.0, p_seed * 7.0));
  float h2 = hash21(vec2(row * 1.7 + 11.0, p_seed * 3.0 + 1.0));
  float jx1 = fract(0.33 + h1 * 0.62 + row * 0.29) * 1.7 - 0.85;
  float jx2 = fract(0.62 + h2 * 0.52 + row * 0.43) * 1.7 - 0.85;
  float jointX = min(abs(uv.x - jx1), abs(uv.x - jx2));
  float joint = fillw(jointX - 0.008, 0.03);
  float yc = ((row + 0.5) / rows) * 2.0 - 1.0;
  float grain = sin(uv.x * (8.0 + 3.0 * h1) + row * 2.3 + p_seed * 5.0 + 0.7 * sin(uv.y * 9.0 + row));
  float fine = sin(uv.x * (22.0 + 7.0 * h2) + row * 4.7 + p_seed * 2.0);
  float tone = 0.5 + 0.5 * grain + 0.16 * fine;
  vec3 wood = mix(c1, c0, clamp(0.42 + 0.34 * h1 + 0.16 * tone, 0.0, 1.0));
  wood = mix(wood, c2, 0.5 * smoothstep(0.55, 1.0, tone) * (0.5 + 0.5 * h2));
  wood *= 0.84 + 0.18 * (1.0 - smoothstep(-1.0, 1.0, uv.y));
  float seam = fillw(seamY - 0.012, 0.04);
  float groove = max(seam, joint);
  wood = mix(wood, c1 * 0.42, 0.9 * groove);
  wood = mix(wood, c2, 0.62 * fillw(seamY - 0.03, 0.04) * (1.0 - groove) * (0.3 + 0.5 * h1));
  float nail = min(length(vec2(uv.x - jx1 - 0.05, uv.y - yc)), length(vec2(uv.x - jx1 + 0.05, uv.y - yc)));
  nail = min(nail, min(length(vec2(uv.x - jx2 - 0.05, uv.y - yc)), length(vec2(uv.x - jx2 + 0.05, uv.y - yc))));
  wood = mix(wood, c2, 0.9 * fillw(nail - 0.014, 0.03));
  float rim = fillw(max(d, -d - p_rim), 0.08);
  wood = mix(wood, mix(c2, c1, 0.35), 0.8 * rim);
  return vec4(inked(wood, d * 2.0), fillw(d, 0.06));
}`,
});

/** Long cast shadows of the mast, yard, stay, shrouds and rungs lying across the deck planks. */
export const riggingShade = defineShape({
  name: 'rigging-shade',
  about: 'Long cast shadows of the mast, yard, stay, shrouds and rungs falling across the deck planks.',
  params: { slant: 0.5, reach: 1.55, rungs: 5, tone: 0.14 },
  glsl: `${SDF}
vec4 shape(vec2 uv) {
  // Floor coordinates with the deck quad's depth proportion folded in: half-height is 0.62 of half-width.
  vec2 g = vec2(uv.x, uv.y * 0.62);
  vec2 far = vec2(0.0, 0.62);
  vec2 dir = vec2(p_slant * p_reach, -0.62 * p_reach);
  float hSA = 0.915, hSB = 0.92;
  float sh = limb(g, far, far + dir * 0.96, 0.02, 0.034);
  vec2 yc = far + dir * 0.935;
  sh = min(sh, limb(g, yc + vec2(-0.528, 0.0), yc + vec2(0.528, 0.0), 0.019, 0.019));
  sh = min(sh, limb(g, far + vec2(-0.492, 0.0), far + dir * 0.92 + vec2(-0.516, 0.0), 0.011, 0.008));
  vec2 aBot = far + vec2(0.102, 0.0), aTop = far + dir * hSA + vec2(0.12, 0.0);
  vec2 bBot = far + vec2(0.444, 0.0), bTop = far + dir * hSB + vec2(0.408, 0.0);
  sh = min(sh, min(limb(g, aBot, aTop, 0.011, 0.008), limb(g, bBot, bTop, 0.011, 0.008)));
  // Rung shadows stacked between the shroud shadows, found analytically without a loop.
  float n = max(p_rungs, 1.0);
  float hStep = 0.87 / (n + 0.2);
  float hStart = 0.915 - 0.87 * 0.6 / (n + 0.2);
  float stepY = dir.y * hStep;
  float y0 = far.y + dir.y * hStart;
  float idx = clamp(floor((g.y - y0) / stepY + 0.5), 0.0, n - 1.0);
  float yr = y0 + idx * stepY;
  float h = clamp((far.y - yr) / max(-dir.y, 0.0001), 0.0, 0.95);
  float xA = mix(0.102, 0.12, h / hSA) + dir.x * h;
  float xB = mix(0.444, 0.408, h / hSB) + dir.x * h;
  vec2 rd = vec2(max(xA - g.x, g.x - xB), abs(g.y - yr));
  sh = min(sh, length(max(rd, 0.0)) + min(max(rd.x, rd.y), 0.0) - 0.0085);
  float dDeck = roundBox(uv, vec2(0.965), 0.06);
  float sil = max(dDeck, sh);
  vec3 col = mix(c0, c1, 0.35) * p_tone;
  return vec4(inked(col, sil * 2.4), fillw(sil, 0.12));
}`,
});
