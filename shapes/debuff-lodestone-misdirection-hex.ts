import { defineShape } from '../core/index.ts';

/**
 * Ornate brass pocket compass case with top fob ring, 8-point compass rose,
 * degree ticks, true-north pointer, and a pulsing magnetic pull distortion sector
 * sweeping between true north and the hexed wrong bearing.
 * Colors: c0=secondary brass bezel & face, c1=primary hex pull sector & rim sheen, c2=accent rose points & north mark.
 */
export const compassDial = defineShape({
  name: 'compass-dial',
  about: 'Turned brass pocket compass dial with fob ring, 8-point compass rose and glowing magnetic misdirection sector.',
  params: {
    pull: 1.57,
    glow: 1,
    pulse: 0.5,
    solid: 0,
  },
  glsl: `vec4 shape(vec2 uv) {
  float S = step(0.5, p_solid);
  float glowAmt = clamp(p_glow, 0.2, 2.0);
  float pullAng = clamp(p_pull, 0.3, 2.8);

  // Padded coordinates so fob ring and magnetic glow stay cleanly inside [-0.88, 0.88].
  vec2 q = uv * 1.32;
  float r = length(q);

  // 1. Main circular brass compass case (outer radius 0.68) + hanging top fob ring at 12 o'clock (0, 0.77)
  float caseD = r - 0.68;
  float fobOuter = abs(length(q - vec2(0.0, 0.75)) - 0.115) - 0.032;
  float fobStem = length(vec2(q.x, q.y - clamp(q.y, 0.64, 0.70))) - 0.055;
  float totalD = min(caseD, min(fobOuter, fobStem));

  // Bezel ring (r in [0.54, 0.68]) vs recessed dial face (r < 0.54)
  float isBezel = smoothstep(0.525, 0.555, r) * step(r, 0.70);
  float isFob = step(min(fobOuter, fobStem), caseD + 0.005);
  float innerFace = (1.0 - smoothstep(0.525, 0.555, r));

  // Polar angle measured clockwise from North (+y axis = 0, +x East = +PI/2)
  float cwAng = atan(q.x, q.y);
  float posAng = mod(cwAng + 6.2831853, 6.2831853);

  // 2. Magnetic pull distortion sector sweeping from True North (0) to pulled wrong bearing (pullAng)
  float inSector = smoothstep(-0.08, 0.05, posAng) * smoothstep(pullAng + 0.12, pullAng - 0.05, posAng);
  float sectorArcs = 0.5 + 0.5 * sin(r * 34.0 - p_pulse * 6.2831853);
  float sectorMask = inSector * innerFace * smoothstep(0.10, 0.52, r) * (0.45 + 0.55 * sectorArcs);

  // 3. Engraved 8-point compass rose star & degree tick ring inside the dial
  float a8 = abs(mod(cwAng + 0.3927, 0.7854) - 0.3927);
  float starRad = mix(0.46, 0.14, smoothstep(0.0, 0.3927, a8));
  // Cardinal points (N/E/S/W) reach further than intercardinals
  float a4 = abs(mod(cwAng + 0.7854, 1.5708) - 0.7854);
  float cardBoost = (1.0 - smoothstep(0.04, 0.22, a4)) * 0.06;
  float roseD = r - (starRad + cardBoost);
  float roseRing = (1.0 - smoothstep(0.004, 0.022, abs(r - 0.48))) * innerFace;
  float roseFill = (1.0 - smoothstep(-0.012, 0.016, roseD)) * smoothstep(0.08, 0.16, r);

  // 16 degree ticks tucked inside the inner bezel lip
  float tickA = abs(mod(cwAng + 0.19635, 0.3927) - 0.19635);
  float tickMask = (1.0 - smoothstep(0.014, 0.036, tickA)) * smoothstep(0.44, 0.46, r) * (1.0 - smoothstep(0.515, 0.535, r));

  // True-North triangular crown notch at top of bezel (0, 0.61)
  vec2 nq = q - vec2(0.0, 0.59);
  float northMark = (1.0 - smoothstep(-0.008, 0.012, length(vec2(nq.x * 1.4, nq.y)) - 0.062));

  // False-bearing tick flare along the rim at pullAng
  vec2 pullDir = vec2(sin(pullAng), cos(pullAng));
  float falseMark = (1.0 - smoothstep(-0.008, 0.014, length(q - pullDir * 0.56) - 0.055));

  float aa = mix(max(0.014, PIXEL * 1.6), 0.004, S);
  float edgeFade = (1.0 - smoothstep(0.68, 0.96, length(uv)));

  // Bezel shading: rich burnished c0 (secondary) with bright specular arc
  float bezelBevel = 0.5 + 0.5 * cos(cwAng + 0.7);
  vec3 bezelCol = c0 * mix(0.74, 1.12, bezelBevel);
  bezelCol = mix(bezelCol, mix(c0, c1, 0.45), smoothstep(0.75, 0.98, bezelBevel) * 0.45);

  // Dial interior: shaded c0 base lit strongly by c1 magnetic sector and c2 rose/ticks
  vec3 faceCol = c0 * mix(0.46, 0.66, smoothstep(0.0, 0.54, r));
  faceCol = mix(faceCol, c1, clamp(sectorMask * (0.52 + 0.32 * glowAmt), 0.0, 0.92));
  faceCol = mix(faceCol, c2, clamp(roseFill * 0.62 + roseRing * 0.72 + tickMask * 0.85, 0.0, 0.94));

  vec3 bodyCol = mix(faceCol, bezelCol, clamp(isBezel + isFob, 0.0, 1.0));
  bodyCol = mix(bodyCol, c2, clamp(northMark * 0.95 + falseMark * 0.95, 0.0, 1.0));

  if (S > 0.5) {
    vec3 celFace = mix(c0 * 0.54, c1, step(0.42, sectorMask * (0.7 + 0.35 * glowAmt)));
    celFace = mix(celFace, c2, step(0.42, roseFill * 0.75 + roseRing + tickMask));
    vec3 celBezel = mix(c0 * 0.82, c0, step(0.35, bezelBevel));
    vec3 celCol = mix(celFace, celBezel, step(0.5, isBezel + isFob));
    celCol = mix(celCol, c2, step(0.45, northMark + falseMark));
    vec3 celOut = inked(celCol, totalD);
    return vec4(celOut, fill(totalD) * edgeFade);
  }

  float fillA = smoothstep(aa, -aa, totalD);
  float rimGlow = exp(-max(totalD, 0.0) * 7.8) * (0.26 + 0.22 * glowAmt) * edgeFade;
  vec3 outCol = bodyCol * fillA + mix(c1, c2, 0.45) * rimGlow * (1.0 - fillA * 0.65);
  float outA = clamp(fillA + rimGlow * 0.78, 0.0, 1.0) * edgeFade;
  return vec4(outCol, outA);
}`,
});

/**
 * Diamond-bladed double-ended brass compass needle pulled off true north by the
 * lodestone hex, with a magnetized glowing north tip, dark iron tail and jeweled pivot.
 * Colors: c0=secondary dark counterweight tail, c1=primary magnetized north tip, c2=accent pivot cap & edge glint.
 */
export const hexNeedle = defineShape({
  name: 'hex-needle',
  about: 'Double-ended diamond brass compass needle with glowing magnetized tip, iron tail and pivot gem.',
  params: {
    glint: 1,
    solid: 0,
  },
  glsl: `vec4 shape(vec2 uv) {
  float S = step(0.5, p_solid);
  float gl = clamp(p_glint, 0.2, 2.0);

  vec2 q = uv * 1.32;
  float ax = abs(q.x);

  // Elongated diamond needle pointing along +y (north tip at +0.66, south tail at -0.58, max half-width 0.165)
  float dNorm = abs(q.x) / 0.165 + abs(q.y - 0.04) / 0.62;
  float diamondD = (dNorm - 1.0) * 0.145;

  // Central jeweled brass pivot cap (radius 0.13)
  float pivotR = length(q);
  float pivotD = pivotR - 0.13;
  float needleD = min(diamondD, pivotD);

  // Faceted central ridge along x = 0 (left facet lighter, right facet shaded)
  float facet = smoothstep(-0.015, 0.015, q.x);
  float isNorth = smoothstep(-0.02, 0.04, q.y);
  float isPivot = (1.0 - smoothstep(0.105, 0.135, pivotR));
  float gemCore = (1.0 - smoothstep(0.048, 0.075, pivotR));

  // Subtle dark bevel rim around the needle blade so it pops sharply against the lit compass rose
  float bevelEdge = smoothstep(-0.032, 0.002, needleD) * (1.0 - smoothstep(-0.005, 0.025, needleD));

  // Glowing magnetized tip glint near (0, +0.62)
  float tipFlash = exp(-length(q - vec2(0.0, 0.60)) * 5.8) * (0.55 + 0.45 * gl);

  float aa = mix(max(0.012, PIXEL * 1.6), 0.004, S);
  float edgeFade = (1.0 - smoothstep(0.68, 0.96, length(uv)));

  // North half painted in vivid c1 (primary) with c2 hex charge at tip; South tail in rich c0 (secondary)
  vec3 northCol = c1 * mix(1.18, 0.85, facet);
  northCol = mix(northCol, c2, clamp(smoothstep(0.26, 0.62, q.y) * 0.65 * gl, 0.0, 0.85));
  vec3 southCol = c0 * mix(0.96, 0.56, facet);
  vec3 bladeCol = mix(southCol, northCol, isNorth);
  bladeCol = mix(bladeCol, c0 * 0.24, bevelEdge * 0.52 * (1.0 - S));
  bladeCol = mix(bladeCol, c2, isPivot * 0.88);
  bladeCol = mix(bladeCol, c1, gemCore * 0.85);

  if (S > 0.5) {
    vec3 celNorth = mix(c1, c2, step(0.45, smoothstep(0.32, 0.58, q.y) * gl));
    vec3 celSouth = mix(c0, c0 * 0.72, step(0.5, facet));
    vec3 celCol = mix(celSouth, celNorth, step(0.5, isNorth));
    celCol = mix(celCol, c2, step(0.5, isPivot));
    celCol = mix(celCol, c1, step(0.5, gemCore));
    vec3 celOut = inked(celCol, needleD);
    return vec4(celOut, fill(needleD) * edgeFade);
  }

  float fillA = smoothstep(aa, -aa, needleD);
  float tipHalo = tipFlash * 0.62 * edgeFade;
  float rimGlow = exp(-max(needleD, 0.0) * 10.0) * (0.24 + 0.14 * gl) * edgeFade;
  vec3 outCol = bladeCol * fillA + mix(c1, c2, 0.5) * (rimGlow + tipHalo) * (1.0 - fillA * 0.6);
  float outA = clamp(fillA + rimGlow * 0.75 + tipHalo * 0.8, 0.0, 1.0) * edgeFade;
  return vec4(outCol, outA);
}`,
});
