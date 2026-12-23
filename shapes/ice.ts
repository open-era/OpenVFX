// Ice and frost shapes for frozen/encased effects: a crystalline ground frost ring (`frostPatch`) and a rough,
// faceted crystal ice block (`iceBlock`) that grows upward from the floor around a character, catches a sweeping cold
// glint, and cracks along its internal crystal facets before shattering.
//
// All animated terms read U (0..1) and repeat a whole number of times per layer period, never reading T or SEED,
// so sustained layers loop seamlessly with zero jump at the seam. Pass per-play variety in `phase`.
import { defineShape } from '../core/define.ts';

/**
 * A crystalline frost ring and radial rime pattern on the ground around a character's feet.
 * Open in the middle (like frozen rime cracking outward around the base) so it reads cleanly as floor frost in both
 * top-down and side views, and in flat/pixel themes without turning into a solid bowl or blob.
 */
export const frostPatch = defineShape({
  name: 'frost-patch',
  about:
    'A jagged crystalline frost ring for the ground: c0 icy frost rim, c1 bright rime highlights and radial frost needles, ' +
    'c2 subtle inner ice shelf. Animate spread from 0 to 1 as frost creeps outward from the feet.',
  params: {
    /** Outer reach of the frost ring, as a fraction of the quad half-size. */
    radius: 0.86,
    /** Growth from centre outward, 0..1. */
    spread: 1,
    /** Jaggedness of the crystalline outer rim and frost needles, 0.2..2. */
    spikes: 1,
    /** Width of the frosted rim band in quad half-size units. */
    rim: 0.055,
    /** 1 for flat/pixel themes with no see-through paint; 0 for soft glowing themes. */
    solid: 0,
    /** Per-play random angle and spur variation, 0..1. */
    phase: 0,
  },
  glsl: `
vec4 shape(vec2 uv) {
  float sp = clamp(p_spread, 0.0, 1.0);
  if (sp < 0.01) return vec4(c0, 0.0);
  float S = clamp(p_solid, 0.0, 1.0);
  float r = length(uv);
  float ang = atan(uv.y, uv.x) + p_phase * 6.2831853;
  float jag = clamp(p_spikes, 0.2, 2.0);
  float px = max(PIXEL, 0.7071 * length(fwidth(uv)));

  // Faceted 6-fold + 12-fold crystalline frost perimeter radiating out on the floor.
  float hex = abs(cos(ang * 3.0 + 0.3));
  float fine = abs(cos(ang * 6.0 - 0.7 + p_phase * 2.9));
  float asym = 0.94 + 0.06 * sin(ang * 2.0 + p_phase * 4.7);
  float profile = (0.76 + 0.16 * pow(hex, 1.6) + 0.08 * pow(fine, 2.2)) * asym;
  float reach = mix(0.9, profile, clamp(0.4 + 0.35 * jag, 0.0, 1.0)) * p_radius * sp;
  float dOuter = r - reach;

  // Hollow crystalline frost ring: outer frost collar + radial rime spokes, keeping the middle light and clean.
  float bandW = max(p_rim * (0.7 + 0.3 * sp), mix(0.032, 1.2 * px, S));
  float dRing = abs(dOuter + bandW * 0.55) - bandW * 0.55;
  float ringA = fill(dRing);

  // Six radial frost fracture needles reaching inward from the frost rim toward the feet.
  float spokeAng = abs(sin(ang * 3.0 + 0.3)) * max(r, 0.06);
  float spokeW = max(0.016 * sp, 0.75 * PIXEL);
  float inSpoke = fill(dOuter) * smoothstep(0.18 * sp, 0.34 * sp, r);
  float spokes = stroke(spokeAng, spokeW) * inSpoke;

  // On soft themes add a very light icy frost glaze inside the ring and a soft outer rime halo;
  // on flat/pixel themes keep only the crisp inked frost ring and radial rime spokes (zero solid bowl or dither).
  float glaze = (1.0 - S) * fill(dOuter) * (0.12 + 0.24 * pow(clamp(r / max(reach, 0.01), 0.0, 1.0), 2.0));
  float haloOut = (1.0 - S) * EDGE * 0.32 * halo(max(dRing, 0.0), 0.11 * sp);

  float cover = clamp(max(max(ringA, spokes * 0.9), max(glaze, haloOut)), 0.0, 1.0);
  // Crisp c1 highlight along the outer edge of the frost ring and along the radial frost needles.
  float rimHot = stroke(dOuter + bandW * 0.35, max(bandW * 0.34, 0.65 * PIXEL)) * fill(dOuter);
  vec3 baseC = mix(c2, c0, clamp(ringA * 0.88 + 0.35, 0.0, 1.0));
  vec3 rgb = mix(baseC, c1, clamp(rimHot * 0.85 + spokes * 0.78, 0.0, 1.0));
  return vec4(inked(rgb, min(dRing, spokeAng - spokeW)), cover);
}`,
});

/**
 * A rough, faceted block of jagged ice crystals growing upward from the floor around a character.
 * Built from an asymmetric cluster of faceted crystal prisms with bold internal Voronoi facets,
 * a bright frosted rim, a sweeping cold glint, and blazing crack lines on shatter.
 */
export const iceBlock = defineShape({
  name: 'ice-block',
  about:
    'A grounded, jagged faceted crystal ice block: c0 main ice facets, c1 bright rim, sweeping cold glint and crack lines, ' +
    'c2 deep shaded facets. Animate grow 0..1 as crystals shoot up from the floor, and crack 1..2 on shatter.',
  params: {
    /** Upward crystal growth from the floor, 0..1. */
    grow: 1,
    /** Reach and jaggedness of the outer crystal spikes, 0.2..2. */
    spikes: 1,
    /** Contrast of internal geometric crystal facets and bevel edges, 0.3..2. */
    facets: 1,
    /** Bright icy rim thickness in quad half-size units. */
    rim: 0.044,
    /** Sweeps of the cold diagonal glint per layer period (rounded to whole number; 0 is off). */
    glint: 1,
    /** 1 is intact; 1..2 spreads bright fracture crack lines across the facets (works with close.p scaling). */
    crack: 1,
    /** 1 is the block's own ice colours; toward 0 flashes white-hot to c1 before shattering. */
    tone: 1,
    /** 1 for opaque flat/pixel themes (no half-transparent paint); 0 for soft translucent glowing ice. */
    solid: 0,
    /** Per-play random variation for crystal lean and facet layout, 0..1. */
    phase: 0,
    /** Theme chunkiness (fx.look.chunk), keeping facet ridges and cracks legible on hard-edged themes. */
    chunk: 1,
  },
  glsl: `
// Exact signed distance to a grounded faceted crystal column standing on q.y = 0, rising to height h.
// Wider at the base (taper > 0) with chiseled upper crystal roof and angular shoulder bevels.
float icePrism(vec2 q, float w, float h, float taper, float skew, float shoulder) {
  float hh = max(h, 0.001);
  float dBot = -q.y;
  vec2 nL = normalize(vec2(-1.0, taper));
  vec2 nR = normalize(vec2(1.0, taper));
  float dL = dot(q - vec2(-w, 0.0), nL);
  float dR = dot(q - vec2(w, 0.0), nR);
  float dTopL = dot(q - vec2(skew, hh), normalize(vec2(-0.76, 0.65)));
  float dTopR = dot(q - vec2(skew, hh), normalize(vec2(0.71, 0.70)));
  float wTop = max(0.06, w - taper * hh * shoulder);
  float dCutL = dot(q - vec2(-wTop, hh * shoulder), normalize(vec2(-0.92, 0.39)));
  float dCutR = dot(q - vec2(wTop, hh * (shoulder - 0.06)), normalize(vec2(0.91, 0.41)));
  return max(max(dBot, max(dL, dR)), max(max(dTopL, dTopR), max(dCutL, dCutR)));
}

vec4 iceOver(vec4 top, vec4 under) {
  float a = top.a + under.a * (1.0 - top.a);
  vec3 c = (top.rgb * top.a + under.rgb * under.a * (1.0 - top.a)) / max(a, 1e-4);
  return vec4(c, a);
}

vec4 shape(vec2 uv) {
  float g = clamp(p_grow, 0.0, 1.0);
  if (g < 0.01) return vec4(c0, 0.0);
  float S = clamp(p_solid, 0.0, 1.0);
  float sp = clamp(p_spikes, 0.2, 2.0);
  float fac = clamp(p_facets, 0.3, 2.0);
  float cr = clamp(p_crack - 1.0, 0.0, 1.0);
  float ph = p_phase;
  float px = max(PIXEL, 0.7071 * length(fwidth(uv)));

  // Per-play organic asymmetry so every freeze creates its own rough jagged crystal silhouette.
  float lean = (ph - 0.5) * 0.1;
  float skewMain = (fract(ph * 3.7) - 0.5) * 0.24;
  float yBase = -0.74;

  // Staggered upward crystal growth: base spurs sprout first, then tall flanking spikes, then the central crown locks over the body.
  float gBase = clamp(g * 1.45, 0.0, 1.0);
  float gSide = clamp((g - 0.05) / 0.85, 0.0, 1.0);
  float gMain = clamp((g - 0.03) / 0.97, 0.0, 1.0);

  // 1. Main central faceted monolith encasing the character's torso and head.
  vec2 qMain = rot2(lean) * (uv - vec2(0.0, yBase));
  float hMain = (1.38 + 0.14 * sp) * gMain;
  float wMain = (0.45 + 0.03 * sp) * (0.72 + 0.28 * gMain);
  float d = icePrism(qMain, wMain, hMain, 0.11, skewMain, 0.68);

  // 2. Tall asymmetric flanking crystal spires rising cleanly beside the main peak to form a jagged multi-peak block.
  if (gSide > 0.01) {
    float aL = 0.19 + 0.10 * sp;
    vec2 qL = rot2(aL + lean * 0.5) * (uv - vec2(-0.34, yBase + 0.02));
    float dSL = icePrism(qL, 0.24 * (0.65 + 0.35 * gSide), (0.98 + 0.24 * sp) * gSide, 0.17, -0.05, 0.62);

    float aR = -0.22 - 0.10 * sp;
    vec2 qR = rot2(aR + lean * 0.5) * (uv - vec2(0.33, yBase + 0.03));
    float dSR = icePrism(qR, 0.23 * (0.65 + 0.35 * gSide), (0.88 + 0.24 * sp) * gSide, 0.17, 0.06, 0.60);
    d = min(d, min(dSL, dSR));
  }

  // 3. Sharp low floor-level crystal spurs jutting outward from the base around the feet.
  if (gBase > 0.01 && sp > 0.22) {
    float lowLen = (0.36 + 0.28 * sp) * gBase;
    float lowW = 0.16 + 0.025 * sp;
    vec2 qLL = rot2(0.58 + 0.09 * sp) * (uv - vec2(-0.42, yBase + 0.04));
    vec2 qLR = rot2(-0.54 - 0.09 * sp) * (uv - vec2(0.41, yBase + 0.05));
    float dLL = icePrism(qLL, lowW, lowLen, 0.25, -0.02, 0.54);
    float dLR = icePrism(qLR, lowW, lowLen * 0.92, 0.25, 0.02, 0.54);
    d = min(d, min(dLL, dLR));
  }

  // Gentle convex chiseled base bevel so the cluster sits planted in the ground frost like natural faceted ice.
  float dBaseCut = (yBase - uv.y) + abs(uv.x) * 0.16 - 0.06;
  d = max(d, dBaseCut);

  float body = fill(d);

  // ---- Internal geometric crystal facets (8-seed Voronoi partition; loop is 8 steps).
  float d1 = 9.0;
  float d2 = 9.0;
  float id1 = 0.0;
  vec2 bestSeed = vec2(0.0);
  vec2 seeds[8];
  seeds[0] = vec2(-0.04 + skewMain * 0.4, 0.56);
  seeds[1] = vec2(-0.42, 0.22);
  seeds[2] = vec2(0.42, 0.22);
  seeds[3] = vec2(-0.05, 0.08);
  seeds[4] = vec2(0.24, -0.18);
  seeds[5] = vec2(-0.42, -0.40);
  seeds[6] = vec2(0.42, -0.42);
  seeds[7] = vec2(-0.04, -0.54);
  for (int i = 0; i < 8; i++) {
    float fi = float(i);
    vec2 jit = vec2(hash21(vec2(fi + 1.3, ph * 11.7)) - 0.5, hash21(vec2(fi + 5.1, ph * 7.3)) - 0.5) * 0.12;
    vec2 sc = seeds[i] + jit;
    float dist = length(uv - sc);
    if (dist < d1) {
      d2 = d1;
      d1 = dist;
      id1 = fi;
      bestSeed = sc;
    } else if (dist < d2) {
      d2 = dist;
    }
  }
  float ridge = d2 - d1;

  // Bold faceted crystal lighting: upper-left faces and upper crystal peaks catch crisp cold light, lower-right faces shade deep c2.
  float dirLight = clamp(dot(normalize(bestSeed - vec2(0.04, -0.18)), vec2(-0.58, 0.81)) * 0.5 + 0.5, 0.0, 1.0);
  float fVar = hash21(vec2(id1 + 2.7, floor(ph * 31.0)));
  float rawTone = dirLight * 0.68 + fVar * 0.32;
  float facetTone = clamp(0.5 + (rawTone - 0.5) * (0.65 + 0.78 * fac), 0.0, 1.0);
  vec3 facetCol = facetTone < 0.45
    ? mix(c2, c0, facetTone / 0.45)
    : mix(c0, c1, ((facetTone - 0.45) / 0.55) * clamp(0.54 * fac, 0.18, 0.8));

  // Subtle depth shading near the base and cool crystalline highlight rising toward the jagged crystal tips.
  facetCol = mix(facetCol, c2, 0.24 * (1.0 - smoothstep(-0.74, -0.32, uv.y)));
  facetCol = mix(facetCol, mix(c0, c1, 0.45), 0.22 * smoothstep(0.15, 0.65, uv.y) * (1.0 - S));
  float edgeProx = clamp(1.0 + d / 0.32, 0.0, 1.0);

  // Crisp internal bevel lines between crystal facets.
  float ridgeW = max(0.013 * p_chunk * (0.6 + 0.4 * fac), 0.6 * PIXEL);
  float bevelSoft = max(stroke(ridge, ridgeW), EDGE * 0.55 * halo(ridge, ridgeW * 2.2)) * body * clamp(0.48 + 0.45 * fac, 0.0, 1.0);
  float bevelSolid = (PIXEL > 0.0 ? stroke(ridge, max(ridgeW, 0.75 * PIXEL)) : 1.0 - smoothstep(ridgeW, ridgeW + fwidth(ridge) + 1e-4, ridge)) * body;

  // ---- Sweeping cold glint crossing the ice block now and then (seamless on U, off at U=0 and U=1).
  float passes = floor(p_glint + 0.5);
  float glintBand = 0.0;
  if (passes > 0.5) {
    float cyc = fract(U * passes);
    if (cyc > 0.14 && cyc < 0.62) {
      float tSweep = (cyc - 0.14) / 0.48;
      float along = dot(uv, vec2(0.58, 0.81));
      float bandAt = mix(-1.2, 1.2, tSweep);
      float mainBand = 1.0 - smoothstep(0.0, 0.2, abs(along - bandAt));
      float thinBand = 1.0 - smoothstep(0.0, 0.068, abs(along - (bandAt - 0.22)));
      float env = smoothstep(0.0, 0.12, tSweep) * (1.0 - smoothstep(0.88, 1.0, tSweep));
      glintBand = clamp(mainBand * 0.88 + thinBand * 0.55, 0.0, 1.0) * env;
    }
  }

  // Translucent crystal body on soft themes (clearer in thick core, richer at facets, peaks and edges)
  // vs opaque cel-shaded crystal on flat/pixel themes (zero dithering or grey ghosts).
  float softBodyA = body * (0.6 + 0.34 * edgeProx * edgeProx + 0.18 * glintBand);
  vec4 col = vec4(facetCol, mix(softBodyA, body, S));

  // Luminous internal crystal bevel lines between facets.
  vec3 bevelCol = mix(mix(c0, c1, 0.8), c1, clamp(glintBand + 0.2 * S, 0.0, 1.0));
  float bevelA = mix(bevelSoft * (0.68 + 0.32 * glintBand), bevelSolid * step(0.35, fac) * (0.7 + 0.3 * glintBand), S);
  col = iceOver(vec4(bevelCol, clamp(bevelA, 0.0, 1.0)), col);

  // Diagonal cold glint sheen painted across the faceted crystal surface.
  float glintA = mix(body * glintBand * 0.74, body * step(0.38, glintBand), S);
  col = iceOver(vec4(c1, glintA), col);

  // ---- Bright frosty rim hugging the entire jagged outer silhouette (including upper peaks), plus icy outer halo on glowing themes.
  float rimW = max(p_rim, mix(0.0, 0.8 * px, S));
  float dRim = abs(d + rimW * 0.75) - rimW * 0.6;
  float inside = mix(1.0 - smoothstep(-0.015, 0.0, d), 1.0, EDGE);
  float rimFill = fill(dRim) * inside;
  float rimGlow = (1.0 - S) * EDGE * halo(max(d, 0.0), 0.15) * (0.65 + 0.35 * glintBand);
  float rimCore = max(stroke(d + rimW * 0.6, max(rimW * 0.4, 0.75 * PIXEL)), EDGE * halo(abs(d + rimW * 0.6), rimW * 1.4)) * inside;
  vec3 rimRgb = mix(c0, c1, clamp(0.68 + 0.32 * rimCore + 0.35 * glintBand, 0.0, 1.0));
  float rimA = clamp(max(rimFill * mix(0.96, 1.0, S), rimGlow), 0.0, 1.0);
  col = iceOver(vec4(rimRgb, rimA), col);

  // ---- Bright fracture crack lines on stop (p_crack: 1 -> 2).
  if (cr > 0.01) {
    float jagNoise = (vnoise(uv * 11.0 + ph * 17.0) - 0.5) * 0.048;
    float crackD = abs(ridge + jagNoise);
    float mainFault = abs(dot(uv - vec2(0.0, -0.04), vec2(0.75, -0.66)) + jagNoise * 1.8);
    float secFault = abs(dot(uv - vec2(0.0, -0.02), vec2(-0.56, -0.83)) - jagNoise * 1.6);
    crackD = min(crackD, min(mainFault, secFault));
    float reach = 1.0 - smoothstep(cr * 1.45 - 0.12, cr * 1.45 + 0.06, length(uv - vec2(0.0, -0.04)));
    float cw = max((0.015 + 0.028 * cr) * p_chunk, 0.85 * PIXEL);
    col.rgb = mix(col.rgb, mix(col.rgb, c2, 0.42), cr * 0.65 * (1.0 - S));
    float crackA = max(stroke(crackD, cw), (1.0 - S) * EDGE * halo(crackD, cw * 2.6)) * body * reach;
    col = iceOver(vec4(c1, clamp(crackA, 0.0, 1.0)), col);
  }

  // White-hot flash right at shatter (p_tone toward 0), keeping the theme's ink outline on the outer edge.
  vec3 finalRgb = mix(c1, col.rgb, clamp(p_tone, 0.0, 1.0));
  return vec4(inked(finalRgb, d), col.a);
}`,
});
