// Shapes for the Tonfa Twirl Streaks (`trail.tonfa-twirl-streaks`):
// 1. `tonfaCrescentBand`: the sweeping crescent trail behind the spinning long tonfa end that thickens into a
//    layered glowing band over repeated passes, paired with a compact inner counter-crescent from the short pommel.
// 2. `tonfaBaton`: the spinning asymmetric side-handle tonfa baton (long striking shaft, short pommel, end collars
//    and iconic side-handle grip stub at the pivot).
import { defineShape } from '../core/define.ts';

/** Overlapping crescent glow band thickened by repeated tonfa passes: c0 primary arc, c1 hot core, c2 secondary body. */
export const tonfaCrescentBand = defineShape({
  name: 'tonfa-crescent-band',
  about: 'A bold scythe-shaped crescent band trailing behind a spinning tonfa tip that thickens into a glowing band over repeated passes.',
  params: {
    /** Outer crescent centreline radius in quad half-size units. */
    radius: 0.70,
    /** Radial thickness of the crescent band in quad half-size units. */
    width: 0.21,
    /** Current math angle of the spinning long tonfa tip in radians. */
    angle: 0.0,
    /** Angular span of the bright crescent trail behind the tip in radians. */
    span: 3.8,
    /** Core brightness and glow thickness multiplier (0.3..1.8). */
    core: 1.0,
    /** 1 = clockwise spin (trail behind in +angle), -1 = counter-clockwise. */
    dir: 1.0,
    /** Soft outer bloom strength on glowing themes. */
    bloom: 1.0,
  },
  glsl: `vec4 shape(vec2 uv) {
  // Align current baton tip angle onto +x (GLSL mat2 rot2 is column-major).
  vec2 q = rot2(p_angle) * uv;
  float r = length(q);
  // Angular distance behind the spinning tip in [0, TAU).
  float rawA = atan(q.y, q.x) * p_dir;
  float behind = mod(rawA + 6.2831853, 6.2831853);
  float span = clamp(p_span, 0.9, 5.95);
  float tArc = clamp(1.0 - behind / span, 0.0, 1.0);

  // Scythe-like crescent profile that reaches 0 cleanly on BOTH sides of the behind=0/TAU seam (zero branch-cut line).
  float leadIn = smoothstep(0.0, 0.20, behind);
  float maxSpan = min(span, 6.02);
  float tailOut = 1.0 - smoothstep(maxSpan * 0.68, maxSpan, behind);
  float crescent = clamp(pow(tArc, 0.58) * leadIn * tailOut, 0.0, 1.0);

  // Soft-theme persistent afterglow ring from repeated passes; flat themes keep a clean graphic crescent arc.
  float softGate = smoothstep(0.15, 0.45, EDGE);
  float repeatRing = softGate * mix(0.22, 0.44, clamp((p_core - 0.3) / 1.5, 0.0, 1.0));
  float bandStrength = max(crescent, repeatRing);

  // Taper width smoothly along the crescent so flat themes draw a bold tapered swoop rather than a wire circle.
  float widthShape = mix(pow(crescent, 0.72), 0.30 + 0.70 * bandStrength, softGate);
  float baseW = p_width * widthShape;
  float dBand = baseW > 0.008 ? abs(r - p_radius) - max(baseW * 0.5, PIXEL * 0.95) : 1.0;
  float radialT = clamp((r - (p_radius - max(baseW * 0.5, 0.001))) / max(baseW, 0.001), 0.0, 1.0);

  // Layered streak grooves inside the band evoke repeated passes stacking in the same spot.
  float groove = 0.5 + 0.5 * cos((r - p_radius) * 42.0 - behind * 2.0);
  float coreLine = exp(-pow(abs((r - p_radius) / max(baseW * (0.24 + 0.14 * p_core), 0.015)), 2.0));

  // Smooth Euclidean leading tip glow right at the spinning baton end (angle-free, zero seam).
  float dTip = length(q - vec2(p_radius, 0.0));
  float tipBloom = EDGE * p_bloom * clamp(0.35 + 0.45 * p_core, 0.0, 0.92) * halo(dTip, p_width * (1.1 + 0.5 * p_core) + 0.04);

  // Inner counter-crescent swept by the short pommel end (opposite side: behind shifted by PI).
  float innerR = p_radius * 0.40;
  float behindIn = mod(rawA + 3.14159265 + 6.2831853, 6.2831853);
  float tIn = clamp(1.0 - behindIn / (span * 0.74), 0.0, 1.0);
  float inCres = pow(tIn, 0.78) * smoothstep(0.0, 0.22, behindIn) * (1.0 - smoothstep(span * 0.56, span * 0.74, behindIn));
  float inW = p_width * 0.50 * inCres;
  float dInner = inW > 0.008 ? abs(r - innerR) - max(inW * 0.5, PIXEL * 0.85) : 1.0;

  float outerA = fillw(dBand, 0.22) * smoothstep(0.03, 0.18, bandStrength);
  float innerA = fillw(dInner, 0.20) * smoothstep(0.05, 0.24, inCres);
  float solidA = max(outerA, innerA);

  // Rich 3-role colour balance: c2 secondary inner trailing half, c0 primary outer sweep, c1 blazing core stripe.
  vec3 outerCol = mix(c2, c0, smoothstep(0.18, 0.78, radialT));
  outerCol *= 0.86 + 0.18 * groove;
  float coreMix = clamp(coreLine * (0.22 + 0.50 * p_core) * (0.35 + 0.65 * crescent), 0.0, 0.90);
  outerCol = mix(outerCol, c1, coreMix);

  vec3 innerCol = mix(c2, c0, 0.42 + 0.35 * inCres);
  innerCol = mix(innerCol, c1, 0.32 * inCres * clamp(p_core * 0.7, 0.0, 1.0));
  vec3 col = mix(innerCol, outerCol, clamp(outerA / max(solidA, 0.0001), 0.0, 1.0));

  // Soft outer halo on glowing themes only; flat themes stay razor-solid.
  float glowR = max(baseW, 0.04) * (1.05 + 0.85 * p_core) + 0.045;
  float bandGlow = EDGE * p_bloom * clamp(0.24 + 0.48 * crescent * p_core, 0.0, 0.88) * halo(max(dBand, 0.0), glowR);
  float glowA = clamp(max(bandGlow, tipBloom), 0.0, 0.95) * (1.0 - smoothstep(0.92, 1.0, r));
  float bodyAlpha = mix(clamp(0.35 + 0.65 * bandStrength, 0.0, 1.0), 1.0, step(EDGE, 0.2));
  float paintA = solidA * bodyAlpha;
  float cover = max(paintA, glowA);

  float dAll = min(dBand, dInner);
  float inkD = dAll * max(1.0, 0.14 / max(max(baseW, inW), 0.001));
  vec3 litCol = inked(col, inkD);
  vec3 haloCol = mix(mix(c0, c1, 0.38 * crescent), c1, clamp(tipBloom / max(glowA, 0.0001), 0.0, 0.75));
  vec3 outCol = mix(haloCol, litCol, clamp(paintA / max(cover, 0.0001), 0.0, 1.0));
  return vec4(outCol, cover);
}`,
});

/** Asymmetric spinning side-handle tonfa baton: long striking shaft (+x), short pommel (-x), collars and perpendicular grip stub. */
export const tonfaBaton = defineShape({
  name: 'tonfa-baton',
  about: 'A martial-arts side-handle tonfa baton with a bold long striking shaft, short pommel, end collars and perpendicular grip handle.',
  params: {
    /** Long arm reach from pivot in quad half-size units. */
    length: 0.74,
    /** Short pommel reach behind pivot in quad half-size units. */
    pommel: 0.30,
    /** Half-thickness of the baton shaft in quad half-size units. */
    width: 0.06,
    /** Current pointing direction of the long arm in math radians. */
    angle: 0.0,
    /** Tip glint and highlight intensity (0.3..1.8). */
    core: 1.0,
  },
  glsl: `vec4 shape(vec2 uv) {
  vec2 q = rot2(p_angle) * uv;
  float len = max(p_length, 0.2);
  float pom = max(p_pommel, 0.1);
  float w = max(p_width, PIXEL * 0.95);

  // Main baton shaft capsule from x = -pom to x = +len.
  float sx = clamp(q.x, -pom, len);
  float dShaft = length(vec2(q.x - sx, q.y)) - w;

  // Slightly flared end-cap collars at both tips.
  float dLongCap = length(vec2(q.x - clamp(q.x, len - w * 2.1, len), q.y)) - w * 1.14;
  float dShortCap = length(vec2(q.x - clamp(q.x, -pom, -pom + w * 1.8), q.y)) - w * 1.10;
  float dCaps = min(dLongCap, dShortCap);

  // Iconic perpendicular side-handle grip stub jutting out at the pivot (0, 0).
  float stubLen = w * 2.5;
  float sy = clamp(q.y, -stubLen, 0.0);
  float dStub = length(vec2(q.x, q.y - sy)) - w * 0.78;
  float dGripKnob = length(q - vec2(0.0, -stubLen)) - w * 1.05;
  float dPivotHub = length(q) - max(w * 1.55, PIXEL * 1.25);
  float dPin = length(q) - max(w * 0.75, PIXEL * 0.75);
  float dHandle = min(min(dStub, dGripKnob), dPivotHub);

  float dAll = min(min(dShaft, dCaps), dHandle);
  float solidA = fillw(dAll, 0.16);

  // Cylindrical highlight ridge along the baton shaft.
  float cyl = 1.0 - clamp(abs(q.y) / max(w, 0.001), 0.0, 1.0);
  vec3 shaftCol = mix(c0 * 0.76, mix(c0, c2, 0.42), cyl * 0.72);

  float isCap = fillw(dCaps, 0.15);
  float isHandle = fillw(dHandle, 0.15) * (1.0 - fillw(dPin, 0.15));
  float isPin = fillw(dPin, 0.15);
  vec3 trimCol = mix(c1, c2, 0.25 + 0.25 * cyl);

  vec3 col = shaftCol;
  col = mix(col, trimCol, clamp(isCap * 0.90 + isHandle * 0.92, 0.0, 1.0));
  col = mix(col, mix(c2, c1, 0.22), isPin);

  // Luminous tip flare on the fast-moving long end in soft themes.
  float dTip = length(q - vec2(len, 0.0));
  float tipGlow = EDGE * clamp(0.28 + 0.44 * p_core, 0.0, 0.92) * halo(dTip, w * (2.9 + 1.6 * p_core) + 0.04) * (1.0 - smoothstep(0.92, 1.0, length(uv)));
  float cover = max(solidA, tipGlow);

  float inkD = dAll * max(1.0, 0.11 / max(w, 0.001));
  vec3 litCol = inked(col, inkD);
  vec3 outCol = mix(mix(c1, c2, 0.65), litCol, clamp(solidA / max(cover, 0.0001), 0.0, 1.0));
  return vec4(outCol, cover);
}`,
});
