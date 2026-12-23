// Shapes for energy.taut-string-web-twang: twin jagged cliff-lip rock anchor piers with glowing mooring knots framing
// the chasm gap, plus a harmonic standing-wave hum aura centered on the sagged midpoint of the taut strings.
import { defineShape } from '../core/define.ts';

/**
 * Twin carved cliff-lip stone outcroppings on the left and right edges of a dark chasm, each fitted with glowing
 * mooring knots along the inner rock wall where the taut strings attach. Leaves the central chasm gap open so the
 * luminous catenary ribbons shine across from knot to knot.
 */
export const chasmAnchor = defineShape({
  name: 'chasm-anchor',
  about: 'Twin cliff-lip rock outcroppings with moonlit rock faces and glowing string-mooring knots framing a chasm gap.',
  params: {
    glow: 1.0,
    pinCount: 4.0,
    bloom: 0.72,
  },
  glsl: `vec4 shape(vec2 uv) {
  float gl = clamp(p_glow, 0.35, 1.9);
  float ax = abs(uv.x);

  // Tapered overhanging chasm cliff lip on each side (inner face near ax = 0.68, sloped rocky back fading by ax = 0.90).
  float crag = 0.026 * sin(uv.y * 10.0 + 0.6) + 0.015 * cos(uv.y * 17.0 - 0.5);
  float overhang = 0.055 * (1.0 - smoothstep(-0.65, 0.6, uv.y));
  float innerWall = 0.67 + overhang + crag;
  // Tapered rocky shoulder sloping downward-outward on the back side so it reads as a cliff crag, not a flat slab.
  float outerWall = 0.9 - 0.09 * smoothstep(0.15, 0.72, uv.y) - 0.06 * (1.0 - smoothstep(-0.75, -0.2, uv.y));
  float dx = max(innerWall - ax, ax - outerWall);
  float dy = abs(uv.y + 0.02) - 0.68;
  float dCliff = length(max(vec2(dx, dy), 0.0)) + min(max(dx, dy), 0.0) - 0.024;

  // Moonlit inner chasm rim catching light along the rock face.
  float dLip = abs(ax - innerWall) - 0.032;
  float inLipY = fill(dy + 0.02);
  float lipA = fill(dLip / 0.08) * inLipY;

  // Glowing iron mooring knots pinned along the inner cliff face at exact string-attachment heights.
  float pins = clamp(floor(p_pinCount + 0.5), 3.0, 5.0);
  float dPin = 10.0;
  float dPinCore = 10.0;
  for (int i = 0; i < 5; i++) {
    float fi = float(i);
    if (fi < pins) {
      float frac = (fi / max(pins - 1.0, 1.0)) - 0.5;
      float py = 0.08 + frac * 0.76;
      float wallAtY = 0.67 + 0.055 * (1.0 - smoothstep(-0.65, 0.6, py));
      vec2 pinC = vec2(wallAtY - 0.01, py);
      float distP = length(vec2(ax, uv.y) - pinC);
      dPin = min(dPin, distP - 0.072);
      dPinCore = min(dPinCore, distP - 0.032);
    }
  }

  float cliffA = fill(dCliff);
  float pinA = fill(dPin);
  float solidA = max(cliffA, pinA);

  float dAll = min(dCliff, dPin);
  float edgeFade = (1.0 - smoothstep(0.86, 0.96, ax)) * (1.0 - smoothstep(0.82, 0.96, abs(uv.y)));
  float glowA = EDGE * p_bloom * (0.36 + 0.24 * gl) * halo(max(dAll, 0.0), 0.12) * edgeFade;
  float cover = max(solidA, glowA);

  // Layered cliff stone strata in c1 (secondary), moonlit chasm rock lip in c0 (primary), glowing mooring knots in c2 (accent).
  float strata = 0.5 + 0.5 * sin(uv.y * 20.0 + ax * 7.0);
  vec3 rockCol = mix(c1, c0, (0.16 + 0.24 * strata) * (EDGE < 0.2 ? 0.85 : 0.72));
  rockCol = mix(rockCol, c0, lipA * (0.58 + 0.26 * clamp(gl, 0.0, 1.4)));
  rockCol = inked(rockCol, dCliff * 1.15);

  vec3 pinCol = inked(mix(c0, c2, clamp(0.6 + 0.35 * fill(dPinCore / 0.06) * gl, 0.0, 1.0)), dPin * 1.15);
  vec3 solidRgb = mix(rockCol, pinCol, step(dPin, dCliff + 0.02));
  vec3 rgb = mix(c2, solidRgb, clamp(solidA / max(cover, 0.0001), 0.0, 1.0));
  return vec4(rgb, cover);
}`,
});

/**
 * Luminous harmonic standing-wave hum aura pulsing around the sagged midpoint of the chasm strings. Concentric
 * elliptical acoustic wave bands swell and breathe smoothly without clipping the quad edges.
 */
export const humHalo = defineShape({
  name: 'hum-halo',
  about: 'A glowing elliptical harmonic resonance hum swelling around the sagged midpoint of taut chasm strings.',
  params: {
    glow: 1.0,
    phase: 0.0,
    bloom: 0.85,
  },
  glsl: `vec4 shape(vec2 uv) {
  float gl = clamp(p_glow, 0.35, 1.9);
  vec2 p = vec2(uv.x * 1.05, uv.y * 1.55);
  float r = length(p);

  // Soft resonant midpoint glow core + two crisp harmonic standing-wave rings well inside r < 0.82.
  float dCore = r - 0.34;
  float ring1R = 0.48 + 0.065 * sin(p_phase * 6.2831853);
  float ring2R = 0.67 + 0.055 * cos(p_phase * 6.2831853);
  float dRing1 = abs(r - ring1R) - 0.05;
  float dRing2 = abs(r - ring2R) - 0.038;

  // Standing-wave nodal shimmer along the horizontal string axis.
  float wave = 0.5 + 0.5 * cos(uv.x * 11.0 - p_phase * 6.2831853 * 2.0);
  float coreA = fill(dCore) * (EDGE < 0.2 ? 1.0 : 0.5 + 0.24 * wave);
  float r1A = fill(dRing1) * (EDGE < 0.2 ? 1.0 : 0.74);
  float r2A = fill(dRing2) * (EDGE < 0.2 ? 0.95 : 0.56);

  float edgeFade = (1.0 - smoothstep(0.76, 0.95, abs(uv.x))) * (1.0 - smoothstep(0.74, 0.95, abs(uv.y)));
  float solidA = max(coreA, max(r1A, r2A)) * edgeFade;
  float glowA = EDGE * p_bloom * (0.48 + 0.3 * gl) * exp(-r * r * 2.9) * edgeFade;
  float cover = max(solidA, glowA);

  vec3 coreCol = mix(c1, c2, clamp(0.45 + 0.35 * wave * gl, 0.0, 1.0));
  vec3 ringCol = mix(c0, c2, 0.48 + 0.44 * wave);
  vec3 col = coreCol;
  col = mix(col, ringCol, max(r1A, r2A));
  if (EDGE < 0.2) {
    float dEdge = min(dCore, min(dRing1, dRing2));
    col = inked(col, dEdge * 1.2);
  }
  vec3 rgb = mix(c0, col, clamp(solidA / max(cover, 0.0001), 0.0, 1.0));
  return vec4(rgb, cover);
}`,
});
