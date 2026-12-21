import { defineShape } from '../core/define.ts';

/**
 * The grain cart in 2D side view. Canvas 2D hosts draw it in place of the cart meshes: a spoked wheel under a bed of
 * two fat logs with a raised side rail that rocks on its axle as the cart jogs along a rutted road, and a shaft off
 * the rear. The quad is a square of half-size CQ centred at (CX, CY) in effect units, so uv * CQ works in effect
 * units in both axes.
 */
export const grainCart = defineShape({
  name: 'grain-cart-side',
  about: 'A wooden grain cart in side view: a spoked wheel under a rocking log bed with a raised rail and a rear shaft.',
  params: { tilt: 0.06, spin: 0 },
  glsl: `const float CQ = 1.15;
const float CX = -0.24;
const float CY = 0.63;
const float BEDZ = 0.98;
float sdSeg2(vec2 p, vec2 a, vec2 b) {
  vec2 pa = p - a, ba = b - a;
  float h = clamp(dot(pa, ba) / max(dot(ba, ba), 1e-4), 0.0, 1.0);
  return length(pa - ba * h);
}
vec4 shape(vec2 uv) {
  vec2 g = vec2(CX + uv.x * CQ, CY + uv.y * CQ);
  float phi = p_tilt;
  float c = cos(phi), s = sin(phi);
  // Bed frame: b.x runs along the bed, b.y above its centre line.
  vec2 b = vec2(g.x * c - (g.y - BEDZ) * s, g.x * s + (g.y - BEDZ) * c);

  // The wheel: tyre ring, six spokes and a hub, resting on the ground.
  vec2 w = g - vec2(0.0, 0.46);
  float rw = length(w);
  float dTire = abs(rw - 0.405) - 0.055;
  float a = p_spin;
  float ca = cos(a), sa = sin(a);
  vec2 q = vec2(w.x * ca + w.y * sa, -w.x * sa + w.y * ca);
  float spoke = max(min(abs(q.x), abs(q.y)) - 0.034, rw - 0.385);
  float dHub = rw - 0.105;

  // The bed slab and the raised side rail, both in the bed frame, plus the shaft off the rear end.
  vec2 bb = vec2(abs(b.x) - 0.72, abs(b.y) - 0.05);
  float dBed = length(max(bb, 0.0)) + min(max(bb.x, bb.y), 0.0) - 0.13;
  vec2 rb = vec2(abs(b.x) - 0.69, abs(b.y - 0.1) - 0.045);
  float dRail = length(max(rb, 0.0)) + min(max(rb.x, rb.y), 0.0) - 0.13;
  float dShaft = sdSeg2(b, vec2(-0.80, -0.1), vec2(-1.36, -0.1)) - 0.046;

  float grain = vnoise(vec2(b.x * 6.0, b.y * 22.0)) * 0.6 + vnoise(vec2(b.x * 17.0, b.y * 7.0)) * 0.4;
  float lit = clamp(0.5 + b.y / 0.36, 0.0, 1.0);
  float litR = clamp(0.5 + (b.y - 0.1) / 0.3, 0.0, 1.0);
  // Each part is painted in one role, with only a faint shading of its neighbour so recolours read cleanly.
  vec3 bed = mix(c1, c0, 0.08 + 0.1 * lit);
  bed = mix(bed, c1, smoothstep(0.5, 0.9, grain) * 0.18);
  vec3 rail = mix(c2, c1, 0.08 + 0.1 * (1.0 - litR));
  rail = mix(rail, c2, smoothstep(0.5, 0.9, grain) * 0.18);
  vec3 shaft = mix(c0, c1, 0.1 + 0.08 * lit);
  vec3 tire = mix(c0, c2, 0.08 + 0.1 * lit);
  vec3 spokeCol = mix(c0, c1, 0.1);
  vec3 hub = mix(c2, c0, 0.1);

  // Wheel behind, shaft, bed and rail in front.
  float d = min(dTire, min(spoke, dHub));
  vec3 col = tire;
  col = mix(col, spokeCol, fillw(spoke / CQ, 0.12));
  col = mix(col, hub, fillw(dHub / CQ, 0.1));
  col = mix(col, shaft, fillw(dShaft / CQ, 0.12));
  col = mix(col, bed, fillw(dBed / CQ, 0.16));
  col = mix(col, rail, fillw(dRail / CQ, 0.16));
  d = min(d, min(min(dShaft, dBed), dRail));
  return vec4(inked(col, d * 2.2 / CQ), fillw(d / CQ, 0.16));
}`,
});
