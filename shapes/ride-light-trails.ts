// Shapes for the fairground spinning-ride light trails: the ride tower and round platform silhouette that carry
// the 2D view in place of the 3D meshes, and the pool of spinning lamp light that lies on the floor.
import { defineShape } from '../core/define.ts';

/** The ride's central spire seen from the front: tapering tower, collar bands and a lantern crown. */
export const rideTower = defineShape({
  name: 'ride-tower',
  about: 'A fairground ride spire in silhouette: c0 the tapering mast, c1 its collar bands, c2 the crown lantern. Drawn upright from foot to crown.',
  params: { widen: 1 },
  glsl: `vec4 shape(vec2 uv) {
  float y = uv.y;
  // Tapering spire matched to the 3D cone tower: broad at the foot, narrow under the crown.
  float wSpire = max(0.0, 0.232 * (0.97 - y)) * p_widen;
  float dBody = max(abs(uv.x) - wSpire, max(-0.94 - y, y - 0.74));
  // Three collar bands hugging the mast at different heights.
  float b0 = abs(y + 0.46) - 0.040;
  float b1 = abs(y - 0.02) - 0.040;
  float b2 = abs(y - 0.42) - 0.040;
  float dBand = min(
    max(b0, abs(uv.x) - (0.232 * (0.97 + 0.46) + 0.07) * p_widen),
    min(max(b1, abs(uv.x) - (0.232 * (0.97 - 0.02) + 0.07) * p_widen),
        max(b2, abs(uv.x) - (0.232 * (0.97 - 0.42) + 0.07) * p_widen)));
  // Short neck and the crown lantern that tops the spire.
  float dNeck = max(abs(uv.x) - 0.055 * p_widen, max(-0.82 - y, y - 0.68));
  float dCrown = min(length(vec2(uv.x / p_widen, y - 0.80)) - 0.155, dNeck);
  float aBody = fill(dBody);
  float aBand = fillw(dBand, 0.12);
  float aCrown = fill(dCrown);
  vec3 col = inked(c0, dBody);
  col = mix(col, c1, aBand);
  col = mix(col, inked(c2, dCrown), aCrown);
  return vec4(col, max(aBody, max(aBand, aCrown)));
}`,
});

/** The round ride platform seen from above: deck, raised rim and a ring of chased bulbs. */
export const rideBase = defineShape({
  name: 'ride-base',
  about: 'A round fairground ride platform: c0 the deck, c1 the rim, c2 the bulbs around it. turn spins the bulb chase, bulbs sets the count.',
  params: { bulbs: 14, turn: 0, radius: 0.8, stud: 0.05 },
  glsl: `vec4 shape(vec2 uv) {
  float r = length(uv);
  float dDeck = r - p_radius;
  float rimR = p_radius + 0.03;
  float dRim = abs(r - rimR) - p_radius * 0.13;
  float ang = atan(uv.y, uv.x) - p_turn;
  float cell = fract(ang / 6.2831853 * p_bulbs + 0.5) - 0.5;
  float arc = abs(cell) * (6.2831853 / max(p_bulbs, 1.0)) * r;
  float dDot = length(vec2(arc, r - rimR)) - p_stud;
  float aDeck = fill(dDeck);
  float aRim = fillw(dRim, 0.18);
  float aDot = fill(dDot);
  vec3 col = inked(c0, dDeck);
  col = mix(col, c1, aRim);
  col = mix(col, c2, aDot);
  return vec4(col, max(aDeck, max(aRim, aDot)));
}`,
});

/** The pool of spun lamp light on the floor: soft body in smooth styles, crisp deck with hard beams in flat ones. */
export const ridePool = defineShape({
  name: 'ride-pool',
  about: 'A pool of light on the floor with sweeping beams from the ride lamps: c0 the pool, c1 the beams, c2 the rim. wedges sets the beams, turn turns them.',
  params: { radius: 0.86, wedges: 4, turn: 0, beam: 0.42 },
  glsl: `vec4 shape(vec2 uv) {
  float r = length(uv);
  float rr = max(p_radius, 0.001);
  float fall = clamp(1.0 - r / rr, 0.0, 1.0);
  float soft = EDGE > 0.2 ? 1.0 : 0.0;
  float bodyA = soft * pow(fall, 1.5) * 0.8;
  float ang = atan(uv.y, uv.x) - p_turn;
  float n = max(p_wedges, 1.0);
  float k = ang / 6.2831853 * n;
  float da = abs(fract(k + 0.5) - 0.5) * (6.2831853 / n) * r;
  float beamW = p_beam * (0.22 + 0.78 * r / rr) * smoothstep(0.1, 0.55, r / rr);
  float dBeam = da - beamW;
  float hardBeam = fill(dBeam) * fill(r - rr * 0.70) * fill(rr * 0.98 - r);
  float softBeam = pow(max(0.0, cos(ang * n)), 7.0) * smoothstep(rr, rr * 0.55, r) * smoothstep(rr * 0.08, rr * 0.3, r);
  float beamA = mix(hardBeam, softBeam, soft);
  float dRing = soft > 0.5 ? abs(r - rr * 0.95) - 0.028 : abs(r - rr * 0.84) - 0.05;
  float ringA = soft > 0.5 ? fillw(dRing, 0.1) : fill(dRing);
  vec3 col = mix(c0, c1, clamp(beamA, 0.0, 1.0));
  col = mix(col, c2, ringA);
  float a = max(bodyA, max(beamA * (soft > 0.5 ? 0.92 : 1.0), ringA));
  return vec4(col, clamp(a, 0.0, 1.0));
}`,
});
