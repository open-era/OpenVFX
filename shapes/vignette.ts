// Screen shape for edge damage vignettes (screen.damage-vignette).
// uv spans -1..1 across the whole screen; the centre always stays completely clear.
import { defineShape } from '../core/define.ts';

/**
 * A four-edge damage vignette that can draw its four parts independently (`mode`: 0 dark edge shadow, 1 colour tint,
 * 2 jagged corner cracks/veins, 3 crisp outer impact rim) so a game can restyle or switch off each part by name.
 * Never fills the centre and never flashes the whole screen. Feathered in every theme; flat and pixel themes add
 * faint contour steps and a crisp rim. The tint also uses c2 to feather the inner edge.
 */
export const damageVignette = defineShape({
  name: 'damage-vignette',
  about: 'A four-edge screen vignette thickest in the corners, with jagged corner cracks/veins and clear centre.',
  params: {
    /** Which part this layer draws: 0 dark edge shadow, 1 colour tint, 2 jagged corner veins, 3 crisp outer rim. */
    mode: 1,
    /** Inward reach from screen edges and corners, 0.2..0.9; centre stays clear even at max. */
    thickness: 0.52,
    /** Corner emphasis 0..1: 0 even frame on all four sides, 1 heavily concentrated in the four corners. */
    corners: 0.55,
    /** Jagged corner crack/vein visibility multiplier, 0..1.5. */
    veins: 0.85,
    /** Inward spread progress of the corner cracks (0..1). */
    spread: 1,
    /** Per-play random seed offset 0..1 so each hit's corner crack pattern varies. */
    seed: 0.25,
    /** Theme chunkiness multiplier for crisp vein and rim readability in flat and pixel themes. */
    chunk: 1,
    /** 1 over dark backdrops (brightens vein ridges slightly for contrast), 0 over light backdrops. */
    onDark: 1,
  },
  glsl: `vec4 shape(vec2 uv) {
  vec2 a = abs(uv);
  float soft = smoothstep(0.15, 0.5, EDGE);
  float edge = max(a.x, a.y);
  float corner = a.x * a.y;
  float radial = length(a * 0.86) * 0.56 + edge * mix(0.68, 0.32, p_corners) + corner * mix(0.08, 0.58, p_corners);

  // Organic edge modulation so the vignette feels visceral rather than a sterile oval.
  float grain = (fbm(uv * 3.2 + vec2(p_seed * 11.3, p_seed * 7.1)) - 0.5) * 0.16;
  float reach = clamp(p_thickness, 0.15, 0.92);
  // Keep centre strictly clear (inner floor >= 0.48 even at max thickness).
  float inner = mix(1.02, 0.48, reach);
  float outer = mix(1.38, 1.18, reach);
  float vigSmooth = smoothstep(inner, outer, radial + grain * smoothstep(0.35, 0.92, radial));
  // Guarantee exact zero in the middle of the screen.
  float centerClear = smoothstep(0.34, 0.58, length(a));
  vigSmooth *= centerClear;

  // Flat and pixel themes only hint at contour steps over the same feather: full steps this wide read as solid bars
  // across the play area. Their crisp edge is the narrow rim (mode 3).
  float flatK = 0.25 * (1.0 - soft);
  float vigStep = floor(vigSmooth * 3.5 + 0.12) / 3.5;
  float vig = mix(vigSmooth, vigStep, flatK);

  // Mode 0: dark outer shadow tinted toward c1 so recolours shift it and light backgrounds gain depth.
  if (p_mode < 0.5) {
    float shad = pow(vigSmooth, 1.3) * smoothstep(0.46, 0.98, radial);
    shad = mix(shad, floor(shad * 3.0 + 0.15) / 3.0, flatK);
    vec3 col = mix(c0, c1, 0.36);
    return vec4(col, shad);
  }

  // Mode 1: vivid damage tint along all four edges, deepest crimson in the corners.
  if (p_mode < 1.5) {
    float deep = smoothstep(0.32, 0.95, vigSmooth);
    vec3 col = mix(c0, c1, 0.68 * deep);
    col = mix(col, c2, 0.42 * (1.0 - deep));
    return vec4(col, vig);
  }

  // Mode 2: organic jagged cracks and veins branching inward from all four corners inside the tint.
  if (p_mode < 2.5) {
    vec2 sgn = vec2(uv.x < 0.0 ? -1.0 : 1.0, uv.y < 0.0 ? -1.0 : 1.0);
    vec2 cSeed = sgn * vec2(2.31, 3.17) + vec2(p_seed * 9.7, p_seed * 6.3);
    vec2 fromCorner = vec2(1.0) - a;
    float cr = length(fromCorner);
    float ca = atan(fromCorner.y, fromCorner.x);

    // Domain-warped ridged fractures for crisp branching veins and angular shatter cracks.
    vec2 p1 = uv * 4.4 + cSeed;
    vec2 warp = vec2(vnoise(p1 * 1.4) - 0.5, vnoise(p1 * 1.4 + 4.7) - 0.5) * 0.48;
    float ridgeA = 1.0 - abs(vnoise(p1 + warp) * 2.0 - 1.0);
    float ridgeB = 1.0 - abs(vnoise((uv + warp * 0.65) * 8.2 - cSeed * 1.3) * 2.0 - 1.0);

    // Radial jagged corner fractures radiating inward from each corner, merged with the branching veins.
    float wAng = (vnoise(vec2(cr * 6.5, ca * 3.0) + cSeed) - 0.5) * 0.42;
    float spoke = 1.0 - abs(fract((ca + wAng) * 3.5 + hash21(sgn + floor(p_seed * 37.0))) * 2.0 - 1.0);

    float sharp = mix(3.4, 4.8, soft);
    float veinNet = max(pow(ridgeA, sharp), 0.85 * pow(ridgeB, sharp + 1.1));
    float cornerCracks = pow(spoke, sharp + 2.2) * (1.0 - smoothstep(0.05, 0.68, cr));
    float raw = max(veinNet, cornerCracks);
    float lines = mix(smoothstep(0.28, 0.42, raw), smoothstep(0.15, 0.5, raw), soft);

    float maxReach = mix(0.52, 0.96, reach) * (0.35 + 0.65 * clamp(p_spread, 0.0, 1.0));
    float cornerMask = smoothstep(maxReach, maxReach * 0.14, cr) * smoothstep(0.04, 0.34, vigSmooth) * centerClear;
    float aVein = clamp(lines * cornerMask * p_veins, 0.0, 1.0);

    // High-contrast fracture shading: glowing bright c0 core over dark backdrops, deep crimson-ink crevices over light.
    float coreLine = smoothstep(0.42, 0.85, raw);
    vec3 darkCol = mix(c0 * 0.4, c1, 0.56);
    vec3 brightCol = min(vec3(1.0), c0 * 1.32);
    vec3 col = mix(mix(c0, darkCol, 0.42 + 0.46 * coreLine), mix(darkCol, brightCol, 0.35 + 0.65 * coreLine), p_onDark * (0.35 + 0.55 * soft));
    return vec4(col, aVein);
  }

  // Mode 3: organic outer impact border hugging all four screen edges, swelling into the corners.
  float cornerSwell = 0.55 + 0.85 * pow(corner, 0.7);
  float rimW = (0.02 + 0.044 * reach) * cornerSwell * (0.85 + 0.18 * p_chunk);
  float border = smoothstep(1.0 - rimW * 1.9, 1.0 - rimW * 0.15, edge + grain * 0.12);
  border = mix(floor(border * 2.5 + 0.15) / 2.5, border, soft);
  float rimA = clamp(border, 0.0, 1.0) * centerClear;
  vec3 col = mix(c0, c1, 0.22 * smoothstep(1.0 - rimW * 0.6, 1.0, edge));
  return vec4(col, rimA);
}`,
});
