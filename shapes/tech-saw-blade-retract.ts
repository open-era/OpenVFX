// Shapes for tech.saw-blade-retract: a spinning circular saw blade and the hooded protective guard it slides behind.
import { defineShape } from '../core/define.ts';

/**
 * A spinning circular saw blade seen flat on. c0 is the tooth rim and bright details, c1 the steel body and c2 the inner
 * disc. radius, depth and hole are shares of the quad half-size; turn is the angle in whole turns.
 */
export const sawBlade = defineShape({
  name: 'retract-saw-blade',
  about: 'A circular saw blade: c0 the tooth rim and bright details, c1 the steel body, c2 the inner disc. turn is in whole turns.',
  params: { radius: 0.8, teeth: 22, depth: 0.09, hole: 0.13, turn: 0 },
  glsl: `vec4 shape(vec2 uv) {
  float r = length(uv);
  float a = atan(uv.y, uv.x) / 6.2831853 - p_turn;
  float n = max(floor(p_teeth + 0.5), 6.0);
  float t = fract(a * n);
  // One ratchet tooth: a steep shoulder that eases down to the next tooth with no jump.
  float tooth = p_depth * pow(1.0 - t, 1.6) * smoothstep(0.0, 0.1, t);
  float edge = p_radius - p_depth * 0.35 + tooth;
  float d = r - edge;
  // Three curved expansion slots cut through the body.
  float s3 = abs(fract(a * 3.0 + 0.5) - 0.5);
  float slot = max(abs(r - p_radius * 0.58) - p_radius * 0.09, s3 * 2.0943951 * r - p_radius * 0.095);
  float cover = fill(d) * fill(p_hole - r) * (1.0 - fillw(slot, 0.28));
  // Inner disc (c2), main steel body (c1) and tooth rim band (c0).
  vec3 rgb = mix(c1, c2, 1.0 - smoothstep(p_radius * 0.4, p_radius * 0.44, r));
  float rim = smoothstep(p_radius * 0.76, p_radius * 0.82, r);
  rgb = mix(rgb, c0, rim);
  // Face ring, arbor collar and five bolts on the mid ring.
  float ringA = stroke(r - p_radius * 0.44, 0.013 + 0.5 * PIXEL);
  float collar = stroke(r - p_hole * 1.75, 0.02 + 0.5 * PIXEL);
  float ba = fract(a * 5.0) - 0.5;
  float bolt = max(abs(r - p_hole * 3.1) - 0.032, abs(ba) * 1.2566371 * r - 0.032);
  rgb = mix(rgb, c0, max(max(ringA, collar), fillw(bolt, 0.28)));
  return vec4(inked(rgb, d), cover);
}`,
});

/**
 * A hooded protective saw guard: a tall rounded plate with a bevelled rim, a raised top lip and entry groove, a
 * warning stripe and four rivets. c0 is the plate, c1 the rim, lip and groove, c2 the stripe and rivets.
 */
export const guardHood = defineShape({
  name: 'retract-guard-hood',
  about: 'A protective saw guard plate: c0 the plate, c1 the bevelled rim, lip and slot groove, c2 the warning stripe and rivets.',
  params: { w: 0.8, h: 0.8, corner: 0.16, stripe: 0.12, slot: 0.3 },
  glsl: `float sdRoundBox(vec2 p, vec2 b, float r) {
  vec2 q = abs(p) - b + r;
  return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - r;
}
vec4 shape(vec2 uv) {
  float d = sdRoundBox(uv, vec2(p_w, p_h), p_corner);
  float cover = fill(d);
  // Bevelled rim just inside the edge.
  float rim = stroke(d + 0.06, 0.07 + PIXEL) * cover;
  // Raised lip bar along the top edge.
  float lip = max(abs(uv.y - (p_h - 0.2)) - 0.065, abs(uv.x) - (p_w - 0.12));
  float lipMask = fillw(lip, 0.18) * cover;
  // Entry slot at the top centre where the blade passes through.
  float groove = max(abs(uv.x) - p_w * p_slot, abs(uv.y - (p_h - 0.02)) - 0.14);
  float grooveMask = fillw(groove, 0.22) * cover;
  // Hazard chevron band across the lower part.
  float st = abs(uv.y + p_h * 0.42) - p_stripe * 0.5;
  float band = fillw(st, 0.25) * cover;
  float hz = fract((uv.x - uv.y) * 6.0);
  float chev = fill(abs(hz - 0.5) - 0.22);
  float stMask = band * (1.0 - chev);
  float chMask = band * chev;
  // Four rivets near the corners.
  float rv1 = length(vec2(abs(uv.x) - (p_w - 0.22), uv.y - (p_h - 0.44))) - 0.055;
  float rv2 = length(vec2(abs(uv.x) - (p_w - 0.22), uv.y + p_h * 0.72)) - 0.048;
  float rvMask = fillw(min(rv1, rv2), 0.3) * cover;
  vec3 rgb = c0;
  rgb = mix(rgb, c1, max(rim, lipMask));
  rgb = mix(rgb, c2, max(stMask, rvMask));
  rgb = mix(rgb, c1, chMask);
  rgb = mix(rgb, c1, grooveMask);
  return vec4(inked(rgb, d), cover);
}`,
});
