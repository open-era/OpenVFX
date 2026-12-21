// Shapes for nature.reed-fan-rebound: a radial dust fan on the ground that spreads outward with the stalks and
// pulls back in when they spring home.
import { defineShape } from '../core/define.ts';

export const reedFan = defineShape({
  name: 'reed-fan',
  about:
    'A radial fan of curved dust spokes, two ripple rings and a root pool lying on the ground. Open spreads the ' +
    'spokes out and pulls them back; c0 is the body, c1 the central pool and c2 the tips and rings.',
  params: { open: 0.5, spokes: 13, twist: 0.42, phase: 0, glow: 1 },
  glsl: `vec4 shape(vec2 uv) {
  const float TAU = 6.2831853;
  float open = clamp(p_open, 0.0, 1.15);
  float r = length(uv);
  float ang = atan(uv.y, uv.x) + 3.1415927;
  float a = ang / TAU;
  float spokes = max(3.0, floor(p_spokes + 0.5));
  float rIn = 0.17;
  float rOut = 0.24 + 0.6 * open;
  float sway = 0.045 * sin(ang * 3.0 + p_phase * TAU);
  float rr = r - sway;
  float ar = a * spokes + p_twist * r + p_phase;
  float lf = fract(ar);
  float cell = mod(floor(ar), 17.0);
  float ac = abs(lf - 0.5) * 2.0;
  float lenK = 0.72 + 0.28 * hash21(vec2(cell, 9.0));
  float tip = rIn + (rOut - rIn) * lenK;
  float t = clamp((rr - rIn) / max(tip - rIn, 0.001), 0.0, 1.0);
  float w = mix(0.4, 0.026, pow(t, 1.35));
  float dAng = (ac - w) * (TAU / spokes) * rr * 0.5;
  float dSpoke = max(max(dAng, rIn - rr), rr - tip);
  float ringW = 0.026 + 0.018 * open;
  float dRing1 = abs(r - rOut * 1.06) - ringW;
  float dRing2 = abs(r - mix(rIn, rOut, 0.54)) - ringW * 0.72;
  float dRing = min(dRing1, dRing2);
  float dEdge = min(dSpoke, dRing);
  float poolR = 0.19 + 0.06 * open;
  float dPool = r - poolR;
  float d = min(dEdge, dPool);
  vec3 spokeCol = mix(c0, c2, pow(t, 1.15));
  vec3 ringCol = mix(c2, c0, 0.28);
  vec3 edgeCol = dSpoke < dRing ? spokeCol : ringCol;
  float poolT = clamp(r / max(poolR, 0.001), 0.0, 1.0);
  vec3 col = dPool < dEdge ? mix(c1, c0, poolT) : edgeCol;
  float aFill = max(fill(dEdge), fill(dPool));
  float aGlow = EDGE * 0.36 * p_glow * halo(max(d, 0.0), 0.06);
  return vec4(inked(col, d), max(aFill, aGlow));
}`,
});
