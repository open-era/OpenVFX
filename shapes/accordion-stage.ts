// Shapes for the accordion stage: the pleated riser face, the round stage deck and the dancers it lifts.
// Every shape is drawn in the quad's own uv square, so the layer's size and pos curves carry the motion.
import { defineShape } from '../core/index.ts';

/**
 * The front face of the pleated bellows riser: stacked folds that pinch in at each valley and swell to a
 * bright crest, lit around the cylinder. c0 is the lit panel, c1 the shaded valley, c2 the crest highlight.
 */
export const accordionBellows = defineShape({
  name: 'accordion-bellows',
  about: 'A pleated drum face: stacked folds shading from c1 in the valleys to c0 on the ridges, with c2 crest lines.',
  params: { pleats: 5 },
  glsl: `vec4 shape(vec2 uv) {
  float n = max(floor(p_pleats + 0.5), 2.0);
  float v = clamp(uv.y * 0.5 + 0.5, 0.0, 1.0);
  float phase = v * n;
  float crest = 0.5 + 0.5 * cos(6.2831853 * phase);
  // Rounded silhouette: widest at each ridge, pinched at each valley.
  float side = mix(0.74, 0.985, crest);
  float d = abs(uv.x) - side;
  float nx = clamp(uv.x / max(side, 1e-3), -1.0, 1.0);
  float round = sqrt(max(1.0 - nx * nx, 0.0));
  vec3 col = mix(c1, c0, smoothstep(0.04, 0.56, crest));
  col = mix(col, c2, smoothstep(0.72, 0.98, crest) * 0.8);
  col *= 0.56 + 0.44 * round;
  col *= 0.6 + 0.4 * smoothstep(0.0, 0.4, crest);
  return vec4(inked(col, d), fill(d));
}`,
});

/**
 * The flat stage deck seen from slightly above: an oval plate lit from the upper left (c0 top face, c1 side band
 * and rim shade, c2 sheen and bright rim highlight). Its quad aspect sets the ellipse.
 */
export const stageDeck = defineShape({
  name: 'stage-deck',
  about: 'A round stage plate seen at an angle: c0 lit top, c1 rim band, c2 sheen crescent and edge glint.',
  params: { sheen: 0.55 },
  glsl: `vec4 shape(vec2 uv) {
  float r = length(uv);
  float d = r - 0.92;
  float band = smoothstep(0.74, 0.8, r) * (1.0 - smoothstep(0.9, 0.94, r));
  float lit = smoothstep(-0.85, 0.75, uv.y * 0.62 - uv.x * 0.55 + 0.2);
  vec3 face = mix(c1, c0, 0.22 + 0.78 * lit);
  float sheen = (1.0 - smoothstep(0.0, 0.58, length(uv - vec2(-0.34, 0.30))));
  face = mix(face, c2, sheen * p_sheen);
  vec3 rim = mix(c1, c2, smoothstep(0.82, 0.92, r));
  vec3 col = mix(face, rim, band);
  return vec4(inked(col, d), fill(d));
}`,
});

/**
 * A front-facing dancer on the stage: a pleated flared skirt, torso, head with a bright headpiece, pointed
 * shoes and two arms raised into a V as `arms` goes to 1. c0 dresses her, c1 is skin and limbs, c2 the trims.
 */
export const stageDancer = defineShape({
  name: 'stage-dancer',
  about: 'A front-facing dancer with a pleated skirt, pointed shoes and arms rising into a V; c0 dress, c1 limbs, c2 trims.',
  params: { arms: 0.4, sway: 0, fan: 1 },
  glsl: `float limbDist(vec2 p, vec2 a, vec2 b, float ra, float rb) {
  vec2 pa = p - a, ba = b - a;
  float t = clamp(dot(pa, ba) / max(dot(ba, ba), 1e-5), 0.0, 1.0);
  return length(pa - ba * t) - mix(ra, rb, t);
}
vec4 shape(vec2 uv) {
  // Lean the upper body about the planted feet.
  vec2 q = vec2(uv.x - p_sway * 0.2 * clamp(uv.y * 0.5 + 0.5, 0.0, 1.0), uv.y);
  float a01 = clamp(p_arms, 0.0, 1.0);
  float fan = max(p_fan, 0.4);

  // Head, bright headpiece, neck and torso.
  float dHead = length(q - vec2(0.0, 0.72)) - 0.17;
  float dBun = length(q - vec2(0.025, 0.915)) - 0.075;
  float dNeck = limbDist(q, vec2(0.0, 0.52), vec2(0.0, 0.6), 0.055, 0.055);
  float dTorso = limbDist(q, vec2(0.0, 0.1), vec2(0.0, 0.5), 0.12, 0.19);

  // Broad pleated skirt, flared from the waist to a scalloped hem.
  float hemHalf = 0.3 + 0.16 * fan;
  float t = clamp((0.14 - q.y) / 0.48, 0.0, 1.0);
  float side = mix(0.115, hemHalf, t);
  float hemY = -0.34 - 0.045 * abs(sin(q.x * (3.14159265 * 2.4) / max(hemHalf, 1e-3)));
  float dSkirt = max(abs(q.x) - side, max(q.y - 0.135, hemY - q.y));
  float ridge = 0.5 + 0.5 * cos(q.x * 44.0);
  float pleat = 0.62 + 0.38 * ridge;
  float trim = (1.0 - smoothstep(0.0, 0.06, q.y - hemY));

  // Legs and pointed shoes.
  float legL = limbDist(q, vec2(-0.075, -0.3), vec2(-0.1, -0.86), 0.075, 0.045);
  float legR = limbDist(q, vec2(0.075, -0.3), vec2(0.1, -0.86), 0.075, 0.045);
  float shoeL = limbDist(q, vec2(-0.1, -0.87), vec2(-0.155, -0.96), 0.055, 0.036);
  float shoeR = limbDist(q, vec2(0.1, -0.87), vec2(0.155, -0.96), 0.055, 0.036);
  float dLegs = min(min(legL, legR), min(shoeL, shoeR));

  // Arms swing up past the shoulders into a V.
  float ang1 = mix(-1.12, 1.02, a01);
  float ang2 = mix(-0.92, 1.32, a01);
  vec2 shR = vec2(0.185, 0.49);
  vec2 elR = shR + 0.22 * vec2(cos(ang1), sin(ang1));
  vec2 haR = elR + 0.24 * vec2(cos(ang2), sin(ang2));
  vec2 shL = vec2(-shR.x, shR.y);
  vec2 elL = vec2(-elR.x, elR.y);
  vec2 haL = vec2(-haR.x, haR.y);
  float armR = min(limbDist(q, shR, elR, 0.068, 0.052), limbDist(q, elR, haR, 0.052, 0.04));
  float armL = min(limbDist(q, shL, elL, 0.068, 0.052), limbDist(q, elL, haL, 0.052, 0.04));
  float handR = length(q - haR) - 0.07;
  float handL = length(q - haL) - 0.07;
  float dArms = min(min(armR, armL), min(handR, handL));

  // Nearest part wins, with one ink outline around the whole figure.
  float d = dSkirt;
  vec3 col = mix(c0 * pleat, c2, trim * 0.85);
  if (dTorso < d) { d = dTorso; col = c0; }
  if (dLegs < d) { d = dLegs; col = c1; }
  if (dNeck < d) { d = dNeck; col = c1; }
  if (dHead < d) { d = dHead; col = c1; }
  if (dBun < d) { d = dBun; col = c2; }
  if (dArms < d) { d = dArms; col = c1; }
  float belt = max(abs(q.y - 0.135) - 0.03, abs(q.x) - 0.13);
  if (belt < d) { d = belt; col = c2; }
  return vec4(inked(col, d), fill(d));
}`,
});
