// Petrified shapes: a dull, opaque, craggy stone crust creeping up a character's body from the feet, a matching
// fracture-line flash for when the shell breaks free, and a heavy chiseled stone base plinth under the feet.
import { defineShape } from '../core/define.ts';

// Shared analytical SDF for the rough-hewn stone statue silhouette and its branching fracture network.
// Uses only smooth math and vnoise with no loops, no reserved identifiers and no literal colours.
const BODY_GLSL = `
float petrifiedBody(vec2 uv, float rough) {
  // Grounded stone monolith from feet (y = -0.84) to crown (y = +0.82): heavy base tapering smoothly through torso to crown.
  float h = clamp((uv.y + 0.84) / 1.66, 0.0, 1.0);
  float torsoW = mix(0.66, 0.56, smoothstep(0.0, 0.65, h));
  float halfW = mix(torsoW, 0.34, smoothstep(0.66, 1.0, h));
  // Coarse angular rock chisel facets along the silhouette sides.
  float side = uv.x >= 0.0 ? 1.0 : -1.0;
  float nA = vnoise(vec2(uv.y * 3.4 + PLAY * 7.3, side * 2.1 + 1.7)) - 0.5;
  float nB = vnoise(vec2(uv.y * 7.6 + 4.1, side * 3.7 + PLAY * 5.1)) - 0.5;
  float chisel = (nA * 0.14 + nB * 0.06) * rough;
  float topNoise = (vnoise(vec2(uv.x * 5.0 + PLAY * 9.1, 2.7)) - 0.5) * 0.11 * rough;
  float dx = abs(uv.x) - (halfW + chisel);
  float dTop = uv.y - (0.78 + topNoise - 0.16 * uv.x * uv.x);
  float dBot = -0.84 - uv.y;
  float dVert = max(dTop, dBot);
  return max(dx, dVert) + 0.02 * min(max(dx, dVert), 0.0);
}

float petrifiedCrackDist(vec2 uv) {
  float jx = (vnoise(uv * 5.0 + PLAY * 11.0) - 0.5) * 0.13;
  float jy = (vnoise(uv * 5.6 + 4.7 + PLAY * 6.0) - 0.5) * 0.13;
  vec2 q = uv + vec2(jx, jy);
  // Four angular rock fault lines distributed from lower legs through torso and shoulders.
  float f1 = abs(q.x - 0.24 * q.y - 0.05);
  float f2 = abs(q.y - 0.48 * q.x - 0.22) + step(0.42, -q.x) * 0.25;
  float f3 = abs(q.y + 0.52 * q.x + 0.16) + step(0.38, q.x) * 0.25;
  float f4 = abs(q.y - 0.35 * q.x + 0.48) + step(0.44, abs(q.x)) * 0.25;
  return min(min(f1, f2), min(f3, f4));
}
`;

/**
 * The dull, opaque stone shell creeping up from the feet (progress 0..1) and hardening with dark surface cracks.
 * c0 is the main stone body, c1 the lighter chiseled rock facets, and c2 the strata/vein accent (dark in plain stone,
 * accent when recoloured).
 */
export const stoneShell = defineShape({
  name: 'stone-shell',
  about: 'A rough, dull opaque stone crust creeping up a character from the feet, hardening with matte facets and cracks.',
  params: { progress: 1, rough: 1, cracks: 1 },
  glsl: `${BODY_GLSL}
vec4 shape(vec2 uv) {
  float dShell = petrifiedBody(uv, p_rough);
  // Rough jagged advancing front creeping from y = -0.88 up past +1.04 as progress goes 0 -> 1.
  float frontY = mix(-0.88, 1.04, clamp(p_progress, 0.0, 1.0));
  float nEdge = (vnoise(vec2(uv.x * 5.5 + PLAY * 13.0, p_progress * 2.2)) - 0.5) * 0.24 * p_rough;
  float nFine = (vnoise(vec2(uv.x * 11.5 + 3.1, PLAY * 9.0)) - 0.5) * 0.09 * p_rough;
  float dCut = uv.y - (frontY + nEdge + nFine);
  float d = p_progress >= 0.99 ? dShell : max(dShell, dCut);

  // Chiseled edge: stays crisp and rock-solid even in soft-light themes instead of looking cloudy.
  float cover = fillw(d, 0.34);

  // Three carved matte rock zones: main body (c0), lighter chiseled planes (c1), and bold mineral strata bands (c2).
  // In plain stone c0=dark, c1=light, c2=dark so strata deepen the rock; when recoloured all 3 colours read clearly.
  float rock = vnoise(uv * 4.2 + vec2(PLAY * 8.0, 1.9));
  float grain = vnoise(uv * 10.5 + vec2(2.3, PLAY * 6.0));
  float sideLight = clamp(0.5 - uv.x * 0.72 + (rock - 0.5) * 0.72, 0.0, 1.0);
  float facet = smoothstep(0.38, 0.62, sideLight + (grain - 0.5) * 0.22);
  vec3 col = mix(c0, c1, 0.1 + 0.75 * facet);

  // Rough strata veins & leading crust band carry c2 (dark slate strata in plain stone; 3rd colour when recoloured).
  float strata = smoothstep(0.5, 0.62, vnoise(vec2(uv.x * 2.4 + 1.1, uv.y * 5.6 + PLAY * 5.0)));
  float edgeBand = p_progress >= 0.99 ? 0.0 : (1.0 - smoothstep(0.0, 0.22, abs(dCut)));
  col = mix(col, c2, clamp(strata * 0.88 + edgeBand * 0.85, 0.0, 0.92));

  // Hardening matte cracks running across the shell.
  float dCrack = petrifiedCrackDist(uv);
  float cw = max(0.022, PIXEL * 1.1) * clamp(0.55 + 0.45 * p_cracks, 0.35, 1.6);
  float crackLine = 1.0 - smoothstep(cw * 0.45, cw * 1.35, dCrack);
  col = mix(col, c0 * 0.36, crackLine * clamp(0.45 + 0.42 * p_cracks, 0.0, 0.9));

  return vec4(inked(col, d), cover);
}`,
});

/**
 * Bright luminous fracture lines snapping across the stone shell right when petrification stops, before chunks drop.
 */
export const stoneCracks = defineShape({
  name: 'petrified-stone-cracks',
  about: 'Bright branching fracture lines across the petrified stone silhouette right before it breaks apart.',
  params: { rough: 1, width: 0.055, bloom: 1 },
  glsl: `${BODY_GLSL}
vec4 shape(vec2 uv) {
  float dShell = petrifiedBody(uv, p_rough);
  float inside = fillw(dShell + 0.02, 0.34);
  float dCrack = petrifiedCrackDist(uv);
  float w = max(p_width, PIXEL * 1.3);
  float coreA = fillw(dCrack - w * 0.48, 0.35) * inside;
  float glowA = EDGE * p_bloom * 0.75 * halo(max(dCrack - w * 0.3, 0.0), w * 2.4 + 0.05) * inside;
  float cover = max(coreA, glowA);
  float hot = 1.0 - clamp(dCrack / max(w * 0.55, 0.001), 0.0, 1.0);
  vec3 lineCol = mix(c1, c0, hot * 0.75);
  vec3 col = mix(c2, lineCol, clamp(coreA / max(cover, 0.0001), 0.0, 1.0));
  return vec4(col, cover);
}`,
});

/**
 * Heavy low-profile chiseled stone plinth slab anchoring the petrified feet firmly to the floor.
 */
export const stoneBase = defineShape({
  name: 'stone-base',
  about: 'A low chiseled stone plinth slab anchoring petrified feet to the floor.',
  params: { rough: 1 },
  glsl: `vec4 shape(vec2 uv) {
  // Tapered trapezoidal rock plinth: wider grounded bottom, slightly narrower beveled top, craggy rock edges.
  float h = clamp((uv.y + 0.65) / 1.3, 0.0, 1.0);
  float halfW = mix(0.86, 0.72, smoothstep(0.0, 1.0, h));
  float side = uv.x >= 0.0 ? 1.0 : -1.0;
  float jagX = (vnoise(vec2(uv.y * 4.5 + PLAY * 6.0, side * 2.3)) - 0.5) * 0.14 * p_rough;
  float jagY = (vnoise(vec2(uv.x * 5.2 + PLAY * 9.0, 1.8)) - 0.5) * 0.12 * p_rough;
  float dx = abs(uv.x) - (halfW + jagX);
  float dTop = uv.y - (0.58 + jagY);
  float dBot = -0.66 - uv.y;
  float d = max(dx, max(dTop, dBot));
  float cover = fillw(d, 0.34);
  float bevel = smoothstep(0.25, 0.75, 0.52 + uv.y * 0.45 - uv.x * 0.45);
  float seam = smoothstep(0.5, 0.64, vnoise(uv * 4.4 + PLAY * 7.0));
  vec3 col = mix(c0, c1, 0.12 + 0.72 * bevel);
  col = mix(col, c2, seam * 0.85);
  return vec4(inked(col, d), cover);
}`,
});
