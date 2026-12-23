// Custom shapes for energy.lodestone-magnetising: forged soft-iron bar, faceted dark lodestone, and dipole shimmer.
// All GLSL is written to convert cleanly to WGSL (no isnan/isinf/outerProduct/modf, bounded loops, pure role colours).
import { defineShape } from '../core/define.ts';

/**
 * A horizontal bar of soft iron that takes on a luminous magnetic shimmer as a lodestone strokes along it.
 * c0 is the magnetised shimmer (primary), c1 the forged iron body (secondary), c2 aligned magnetic grain (accent).
 */
export const ironBar = defineShape({
  name: 'energy-lodestone-bar',
  about: 'A chamfered soft-iron bar that progressively takes on an even magnetic shimmer as a stroke sweeps across it.',
  thin: '',
  params: {
    hw: 1.7,
    hh: 0.65,
    barHalf: 1.3,
    barThick: 0.19,
    sweep: 0,
    baseCharge: 0,
    passCharge: 1,
    glow: 1,
    phase: 0,
    open: 1,
  },
  glsl: `float barSdf(vec2 p, vec2 b, float r) {
  vec2 q = abs(p) - b + vec2(r);
  return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - r;
}
vec4 shape(vec2 uv) {
  vec2 p = vec2(uv.x * p_hw, uv.y * p_hh);
  float thick = max(0.01, p_barThick * p_open);
  float halfLen = max(0.12, p_barHalf * (0.35 + 0.65 * p_open));
  float bevel = min(thick * 0.36, 0.07);
  float d = barSdf(p, vec2(halfLen, thick), bevel);

  float hard = 1.0 - smoothstep(0.1, 0.3, EDGE);
  float bodyA = fill(d * 2.2) * step(0.12, p_open);

  // Normalised position along the bar: 0 at left end, 1 at right end.
  float s = clamp((p.x + halfLen) / max(2.0 * halfLen, 0.02), 0.0, 1.0);
  float yN = clamp(p.y / max(thick, 0.01), -1.0, 1.0);

  // Magnetisation behind the active stroke front, blended on top of charge from earlier strokes.
  float behind = 1.0 - smoothstep(p_sweep - 0.10, p_sweep + 0.02, s);
  float mag = clamp(mix(p_baseCharge, p_passCharge, behind), 0.0, 1.0);
  float front = exp(-pow(abs((s - p_sweep) * 12.0), 2.0)) * smoothstep(0.0, 0.07, p_sweep) * (1.0 - smoothstep(0.95, 1.02, p_sweep));

  // Brushed forged-iron bevel shading: crisp upper chamfer, flat central face, deeper lower bevel.
  float grain = vnoise(vec2(p.x * 4.5 + SEED * 13.0, p.y * 24.0 + 3.1));
  float topChamfer = smoothstep(0.35, 0.72, yN);
  float botChamfer = (1.0 - smoothstep(-0.78, -0.35, yN));
  float bevelShade = mix(0.46, 0.74, topChamfer) * mix(1.0, 0.56, botChamfer);
  // Subtle machined notch near each pole tip so the bar reads as a worked iron ingot.
  float endCap = smoothstep(0.86, 0.96, abs(s * 2.0 - 1.0));
  vec3 iron = c1 * clamp(bevelShade + (grain - 0.5) * 0.14 - endCap * 0.08, 0.22, 0.88);

  // Dim, even magnetic shimmer along the magnetised length, with aligned grain and gentle pole sheen.
  float wave = 0.82 + 0.18 * sin(s * 12.56637 - p_phase * 6.28318);
  float spine = exp(-pow(abs(yN * 1.75), 2.0));
  float poles = 0.26 + 0.74 * pow(abs(s * 2.0 - 1.0), 2.2);
  float domainLines = smoothstep(0.52, 0.84, vnoise(vec2(p.x * 2.8 - p_phase * 1.2, p.y * 18.0 + SEED * 7.0)));

  float shimmerAmt = mag * clamp(0.44 + 0.34 * p_glow, 0.22, 1.12);
  vec3 magColor = mix(c0, c2, 0.34 * domainLines + 0.28 * poles);
  vec3 barRgb = mix(iron, magColor, clamp(shimmerAmt * (0.42 + 0.48 * spine * wave), 0.0, 0.88));
  // Bright crest right at the stroke wavefront.
  barRgb = mix(barRgb, mix(c0, c2, 0.45), clamp(front * (0.68 + 0.22 * p_glow), 0.0, 0.94));
  // Crisp luminous sheen along the top chamfer once magnetised.
  float topEdge = topChamfer * mag * (0.38 + 0.24 * wave);
  barRgb = mix(barRgb, c0, clamp(topEdge, 0.0, 0.68));

  // Outline scaled to bar thickness so flat themes get a crisp forged silhouette.
  float inkD = d * max(1.4, 0.16 / max(thick, 0.02));
  vec3 solidRgb = inked(barRgb, inkD);

  // Outer magnetic glow halo in soft themes; thin crisp charge rim in flat themes only when well charged.
  float haloR = max(0.05, 0.17 * p_glow * (0.4 + 0.6 * mag));
  float softHalo = EDGE * halo(max(d, 0.0), haloR) * clamp(mag * 0.56 * p_glow + front * 0.52, 0.0, 0.88) * step(0.12, p_open);
  float flatRim = hard * (1.0 - bodyA) * fill((d - 0.02 * clamp(p_glow, 0.5, 1.35) * mag) * 2.4) * step(0.4, mag) * step(0.35, p_open);
  float outA = max(softHalo, flatRim);
  vec3 outRgb = mix(c0, c2, 0.35 * poles);

  float a = bodyA + outA * (1.0 - bodyA);
  vec3 rgb = (solidRgb * bodyA + outRgb * outA * (1.0 - bodyA)) / max(a, 1e-4);
  return vec4(rgb, a);
}`,
});

/**
 * A rough, faceted dark lodestone ore chunk with glowing magnetite veins and a contact sole.
 * c0 is the contact edge gleam (core/primary), c1 the dark ore body (secondary), c2 the mineral veins (accent).
 */
export const lodestone = defineShape({
  name: 'energy-lodestone-rock',
  about: 'A rough faceted dark lodestone ore chunk with luminous magnetite veins and a glowing contact underside.',
  thin: '',
  params: {
    size: 1,
    contact: 1,
    glow: 1,
    veins: 1,
  },
  glsl: `float stoneSdf(vec2 p) {
  // Asymmetric 6-facet magnetite chunk with a flat rubbing sole at the bottom and a leading nose toward +x.
  float d0 = -p.y - 0.44;
  float d1 = dot(p, normalize(vec2(-0.92, -0.38))) - 0.52;
  float d2 = dot(p, normalize(vec2(-0.52, 0.85))) - 0.56;
  float d3 = dot(p, normalize(vec2(0.18, 0.98))) - 0.60;
  float d4 = dot(p, normalize(vec2(0.86, 0.51))) - 0.56;
  float d5 = dot(p, normalize(vec2(0.88, -0.47))) - 0.54;
  float d = max(max(d0, d1), max(d2, d3));
  d = max(d, max(d4, d5));
  return d - 0.04;
}
vec4 shape(vec2 uv) {
  float sc = max(0.001, p_size);
  vec2 q = uv / sc;
  float d = stoneSdf(q) * sc;
  float bodyA = fill(d) * step(0.04, p_size);

  // Chiseled facet shading across three tilted planes so the stone reads as dark natural ore.
  float topFacet = smoothstep(-0.08, 0.25, q.y - q.x * 0.28);
  float rightFacet = smoothstep(-0.05, 0.35, q.x + q.y * 0.2);
  float grain = vnoise(q * 6.5 + vec2(SEED * 19.0, 4.7));
  float shade = mix(0.28, 0.66, topFacet) * mix(1.0, 0.72, rightFacet) + (grain - 0.5) * 0.1;
  vec3 ore = c1 * clamp(shade, 0.18, 0.86);

  // Luminous magnetite mineral veins curving down toward the rubbing sole.
  float n1 = vnoise(vec2(q.x * 4.5 + q.y * 2.2 + SEED * 11.0, q.y * 5.0 - q.x * 1.4));
  float vein = (1.0 - smoothstep(0.015, 0.07, abs(n1 - 0.52))) * p_veins * (0.55 + 0.45 * p_contact);
  ore = mix(ore, c2, clamp(vein * 0.85, 0.0, 0.9));

  // Contact sheen along the bottom sole where it rubs the iron bar.
  float sole = (1.0 - smoothstep(-0.42, 0.22, q.y)) * p_contact;
  float hotSole = (1.0 - smoothstep(-0.44, -0.22, q.y)) * p_contact;
  ore = mix(ore, c2, clamp(sole * 0.42, 0.0, 0.6));
  ore = mix(ore, c0, clamp(hotSole * (0.72 + 0.25 * p_glow), 0.0, 0.95));

  vec3 solidRgb = inked(ore, d);

  // Subtle magnetic contact glow beneath the stone in soft themes.
  float underMask = (1.0 - smoothstep(-0.55, 0.15, q.y));
  float softHalo = EDGE * halo(max(d, 0.0), 0.26 * p_glow) * (0.28 + 0.52 * p_contact * underMask) * step(0.05, p_size);
  vec3 haloRgb = mix(c2, c0, 0.45 * p_contact);

  float a = bodyA + softHalo * (1.0 - bodyA);
  vec3 rgb = (solidRgb * bodyA + haloRgb * softHalo * (1.0 - bodyA)) / max(a, 1e-4);
  return vec4(rgb, a);
}`,
});

/**
 * The dim, even magnetic shimmer veil and faint dipole field arcs hovering along the magnetised iron bar.
 * c0 is the main shimmer glow (primary), c1 the arching dipole field lines (accent), c2 the crest highlight (core).
 */
export const barShimmer = defineShape({
  name: 'energy-lodestone-shimmer',
  about: 'A dim, even magnetic shimmer veil with faint pole-to-pole dipole field arcs hovering around a charged bar.',
  thin: '',
  params: {
    hw: 1.9,
    hh: 0.9,
    barHalf: 1.3,
    spread: 0.42,
    reveal: 1,
    strength: 1,
    phase: 0,
  },
  glsl: `vec4 shape(vec2 uv) {
  vec2 p = vec2(uv.x * p_hw, uv.y * p_hh);
  float hard = 1.0 - smoothstep(0.1, 0.3, EDGE);
  float str = clamp(p_strength, 0.0, 1.8);
  float live = step(0.03, str);

  // Longitudinal coordinate along the bar, with generous taper past the poles.
  float xN = p.x / max(p_barHalf, 0.15);
  float s = clamp(xN * 0.5 + 0.5, 0.0, 1.0);
  float revealed = 1.0 - smoothstep(p_reveal - 0.12, p_reveal + 0.05, s);
  float alongMask = (1.0 - smoothstep(0.88, 1.18, abs(xN))) * revealed;

  // Symmetric dipole field arcs arching above and below the bar from pole (-barHalf) to pole (+barHalf).
  float archShape = max(0.0, 1.0 - xN * xN * 0.9);
  float ay = abs(p.y);
  float arc1Y = 0.20 + p_spread * 0.54 * pow(archShape, 0.62);
  float arc2Y = 0.24 + p_spread * 0.94 * pow(archShape, 0.68);
  float dArc1 = abs(ay - arc1Y);
  float dArc2 = abs(ay - arc2Y);

  // Subtle even shimmer ripple gliding along the bar.
  float shimmerWave = 0.78 + 0.22 * sin(xN * 7.5 - p_phase * 6.28318);
  float shimmerWave2 = 0.80 + 0.20 * cos(xN * 11.0 + p_phase * 6.28318);

  // Keep pixel-art lines continuous (at least ~0.6 art pixel in unit coords) while still thinning smoothly to 0.
  float pixUnit = PIXEL * p_hh;
  float thin = mix(1.0, clamp(str, 0.0, 1.0), hard);
  float endCap = (1.0 - smoothstep(0.82, 1.02, abs(xN))) * revealed;
  float show = thin * endCap;
  float cut = mix(0.04, 0.28, hard);
  float w1 = max(pixUnit * 0.6, (0.02 + 0.014 * hard) * show);
  float w2 = max(pixUnit * 0.55, (0.015 + 0.01 * hard) * show);
  float onArc = step(cut, show);

  float aArc1 = fill((dArc1 - w1) * 3.0) * onArc * mix(0.58 * shimmerWave, 1.0, hard);
  float aArc2 = fill((dArc2 - w2) * 3.0) * onArc * mix(0.38 * shimmerWave2, 1.0, hard);

  // Soft enveloping shimmer veil hugging the bar (soft themes only; flat themes use clean solid arcs).
  float veilY = exp(-pow(ay / max(0.16 + p_spread * 0.44, 0.08), 1.8));
  float softVeil = EDGE * veilY * alongMask * shimmerWave * clamp(0.38 * str, 0.0, 0.68);
  float softArcGlow = EDGE * (halo(max(dArc1 - w1, 0.0), 0.11) * 0.44 + halo(max(dArc2 - w2, 0.0), 0.09) * 0.30) * alongMask * clamp(str, 0.0, 1.15);

  float arcA = max(aArc1, aArc2) * live * mix(clamp(str * 0.82, 0.0, 0.92), step(0.22, str), hard);
  float veilA = max(softVeil, softArcGlow) * live;

  vec3 arcRgb = mix(c1, c2, 0.45 * clamp(aArc1, 0.0, 1.0) * shimmerWave);
  vec3 veilRgb = mix(c0, c1, 0.32 * smoothstep(0.12, max(0.2, p_spread), ay));
  float a = arcA + veilA * (1.0 - arcA);
  vec3 rgb = (arcRgb * arcA + veilRgb * veilA * (1.0 - arcA)) / max(a, 1e-4);
  return vec4(rgb, a);
}`,
});
