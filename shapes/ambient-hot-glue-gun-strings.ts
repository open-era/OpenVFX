import { defineShape } from '../core/define.ts';

/**
 * Angled glue gun nozzle tip with a machined flange collar and a swelling molten glue bead at its orifice.
 * Oriented along +x so the effect rotates it toward the felt pad landing point.
 * c0: nozzle housing (secondary), c1: molten glue bead & hot tip lip (primary), c2: lamp specular (core / primary).
 */
export const glueNozzleTip = defineShape({
  name: 'glue-nozzle-tip',
  about: 'A tapered brass hot-glue nozzle tip with a machined collar and a glossy molten glue bead at its orifice.',
  params: { bulge: 0.7, sheen: 1.0, glow: 0.75 },
  glsl: `vec4 shape(vec2 uv) {
  // Tapered nozzle cone from flange at x = -0.46 to orifice at x = +0.18.
  float t = clamp((uv.x + 0.46) / 0.64, 0.0, 1.0);
  float coneRad = mix(0.25, 0.105, t);
  float dCone = length(uv - vec2(mix(-0.46, 0.18, t), 0.0)) - coneRad;

  // Machined flat-sided hex collar flange behind the cone (rounded box SDF).
  vec2 fq = abs(uv - vec2(-0.56, 0.0)) - vec2(0.08, 0.28);
  float dFlange = length(max(fq, vec2(0.0))) + min(max(fq.x, fq.y), 0.0) - 0.045;

  // Short rear insulated sleeve stub behind the collar.
  vec2 sqBack = abs(uv - vec2(-0.72, 0.0)) - vec2(0.09, 0.20);
  float dSleeve = length(max(sqBack, vec2(0.0))) + min(max(sqBack.x, sqBack.y), 0.0) - 0.035;

  float dNozzle = min(dCone, min(dFlange, dSleeve));

  // Swelling molten glue meniscus bead pushing out of the orifice along +x.
  float b = clamp(p_bulge, 0.0, 1.3);
  float bRad = 0.095 + 0.175 * b;
  vec2 bq = uv - vec2(0.22 + 0.15 * b, 0.0);
  float dBead = length(vec2(bq.x * 0.76, bq.y)) - bRad;

  // Metallic lamp sheen stripe along the upper slope of the tapered barrel.
  float ridgeY = mix(0.11, 0.04, t);
  float dRidge = abs(uv.y - ridgeY) - mix(0.045, 0.022, t);
  float ridgeMask = fillw(dRidge, 0.15) * smoothstep(-0.66, -0.42, uv.x) * (1.0 - smoothstep(0.02, 0.18, uv.x));
  vec3 nozzleCol = mix(c0, c2, ridgeMask * clamp(0.45 + 0.35 * p_sheen, 0.35, 0.85));
  // Subtle collar seam line between hex flange and tapered cone.
  float dSeam = abs(uv.x + 0.45) - 0.02;
  nozzleCol = mix(nozzleCol, c2, fillw(dSeam, 0.14) * 0.25);
  // Heated glow rim near the orifice where the molten glue emerges.
  float tipHeat = smoothstep(-0.04, 0.18, uv.x);
  nozzleCol = mix(nozzleCol, c1, tipHeat * 0.58);
  nozzleCol = inked(nozzleCol, dNozzle);

  // Glossy molten glue bead with crisp lamp-light specular highlight.
  vec2 hq = bq - vec2(0.02, bRad * 0.32);
  float dSpec = length(vec2(hq.x * 0.85, hq.y * 1.45)) - bRad * 0.36;
  float specMask = fillw(dSpec, 0.18) * clamp(p_sheen * 0.85, 0.3, 1.0);
  vec3 beadCol = mix(c1, c2, specMask);
  beadCol = inked(beadCol, dBead);

  float aNozzle = fill(dNozzle);
  float aBead = fill(dBead);
  float aBody = max(aNozzle, aBead);
  float softHalo = EDGE * 0.52 * p_glow * max(halo(max(dBead, 0.0), 0.28), 0.45 * halo(max(dNozzle, 0.0), 0.18));

  vec3 col = mix(nozzleCol, beadCol, clamp(aBead / max(aBody, 1e-4), 0.0, 1.0));
  float a = max(aBody, softHalo);
  vec3 outCol = mix(c1, col, clamp(aBody / max(a, 1e-4), 0.0, 1.0));
  return vec4(outCol, a);
}`,
});

/**
 * Stitched felt craft pad beneath the landing spot.
 * c0: felt cushion body (secondary), c1: stitched perimeter accent (accent), c2: inner warm tint (primary).
 */
export const glueFeltPad = defineShape({
  name: 'glue-felt-pad',
  about: 'A round hand-cut craft felt pad with a bold stitched perimeter.',
  params: { radius: 0.84, stitches: 12.0, width: 0.09, warm: 0.35 },
  glsl: `vec4 shape(vec2 uv) {
  float r = length(uv);
  float ang = atan(uv.y, uv.x);
  float wobble = 0.024 * sin(ang * 5.0 + SEED * 6.2831853) + 0.014 * cos(ang * 3.0 - SEED * 4.1);
  float rad = p_radius * (1.0 + wobble);
  float dPad = r - rad;

  // Tactile felt fibre variation (kept gentle so flat themes stay crisp).
  float grain = vnoise(uv * 9.5 + vec2(SEED * 13.7, PLAY * 7.3));
  vec3 padCol = mix(c0, c2, clamp(p_warm * 0.35 + (grain - 0.5) * 0.18, 0.0, 0.45));

  // Bold stitched dashed perimeter ring inside the felt edge.
  float stitchR = rad * 0.77;
  float dStitchRing = abs(r - stitchR) - p_width * 0.5;
  float dash = smoothstep(-0.08, 0.22, sin(ang * p_stitches + SEED * 6.2831853));
  float stitchMask = fillw(dStitchRing, 0.18) * dash;
  // Subtle outer felt trim ring so the accent colour reads clearly even at small sizes.
  float dTrim = abs(r - rad * 0.93) - max(p_width * 0.34, PIXEL * 0.8);
  float trimMask = fillw(dTrim, 0.16) * 0.55;
  padCol = mix(padCol, c1, max(stitchMask * 0.95, trimMask));
  padCol = inked(padCol, dPad);

  float aPad = fill(dPad);
  // Solid in flat themes (EDGE < 0.2) to prevent grey smudges or pixel checkerboards; soft cushion in soft themes.
  float baseAlpha = mix(1.0, 0.68, smoothstep(0.15, 0.35, EDGE));
  float a = aPad * mix(baseAlpha, 1.0, max(stitchMask * 0.9, trimMask));
  float outerRim = EDGE * 0.38 * halo(max(dPad, 0.0), 0.16);
  float finalA = max(a, outerRim);
  vec3 finalCol = mix(c1, padCol, clamp(a / max(finalA, 1e-4), 0.0, 1.0));
  return vec4(finalCol, finalA);
}`,
});

/**
 * Glossy molten glue puddle that spreads on the felt pad, catches lamp light, and sets.
 * c0: molten glue body (primary), c1: deeper cooling rim (secondary), c2: glossy lamp crescent (core / primary).
 */
export const gluePuddle = defineShape({
  name: 'glue-puddle',
  about: 'A glossy spreading bead of molten glue with a curved lamp-light highlight and setting rim.',
  params: { radius: 0.78, sheen: 1.0, setRing: 0.0, glow: 0.8 },
  glsl: `vec4 shape(vec2 uv) {
  if (p_radius <= 0.002) {
    return vec4(0.0);
  }
  float r = length(uv);
  float ang = atan(uv.y, uv.x);
  float rad = p_radius * (1.0 + 0.055 * sin(ang * 3.0 + SEED * 6.2831853) + 0.03 * cos(ang * 5.0 - SEED * 9.1));
  float d = r - rad;

  // Dome shading from bright molten centre to deeper cooling edge.
  float rimT = smoothstep(rad * 0.18, rad * 0.96, r);
  vec3 col = mix(c0, c1, rimT * 0.65);

  // Subtle concentric setting ring as the glue cools from its rim inward.
  float ringR = rad * mix(0.86, 0.45, clamp(p_setRing, 0.0, 1.0));
  float dSet = abs(r - ringR) - max(rad * 0.08, PIXEL * 0.8);
  float setMask = fillw(dSet, 0.16) * sin(clamp(p_setRing, 0.0, 1.0) * 3.1415926) * 0.60;
  col = mix(col, c2, setMask);

  // Curved glossy lamp-light crescent on the upper-left face of the glue dome.
  vec2 hq = uv - vec2(-rad * 0.24, rad * 0.26);
  vec2 hRot = vec2(hq.x * 0.78 + hq.y * 0.62, -hq.x * 0.62 + hq.y * 0.78);
  float dSpec = length(vec2(hRot.x * 0.82, hRot.y * 2.0)) - rad * 0.30;
  float spec = fillw(dSpec, 0.20);
  // Small secondary pinpoint gleam on the opposite side.
  float dDot = length(uv - vec2(rad * 0.30, -rad * 0.22)) - rad * 0.12;
  float gleam = max(spec, fillw(dDot, 0.16) * 0.88) * clamp(p_sheen * 0.88, 0.3, 1.0);
  col = mix(col, c2, gleam);

  col = inked(col, d);
  float bodyA = fill(d);
  float softHalo = EDGE * 0.52 * p_glow * clamp(p_sheen, 0.3, 1.6) * halo(max(d, 0.0), 0.22);
  float a = max(bodyA, softHalo);
  vec3 finalCol = mix(c0, col, clamp(bodyA / max(a, 1e-4), 0.0, 1.0));
  return vec4(finalCol, a);
}`,
});
