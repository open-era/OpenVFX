// Faceted crystal light core and octagonal prism bounce ring shapes for light.crystal-bounce.
import { defineShape } from '../core/define.ts';

/**
 * A double-pointed hexagonal crystal gem light core.
 * Coloured strictly from c0 (primary upper facets), c1 (secondary shadow facets) and c2 (accent specular core/edges).
 */
export const crystalFacet = defineShape({
  name: 'crystal-facet',
  about: 'A faceted double-pointed crystal prism with internal bevel planes (c0/c1/c2) and an impact light pulse.',
  params: {
    /** Overall half-height of the crystal silhouette in uv units. */
    radius: 0.78,
    /** Bounce impact energy pulse (0..1): brightens internal facets and outer prism halo. */
    pulse: 0,
    /** Soft outer glow strength on glowing themes (0..1). */
    bloom: 0.9,
  },
  glsl: `vec4 shape(vec2 uv) {
  float r = max(p_radius, 0.08);
  float rx = r * 0.64;
  float ry = r * 0.96;
  float yWaist = ry * 0.34;

  // Convex 6-sided double-pointed crystal SDF in the first quadrant.
  vec2 q = abs(uv);
  float dSide = q.x - rx;
  vec2 nTip = normalize(vec2(ry - yWaist, rx));
  float dTip = dot(q - vec2(0.0, ry), nTip);
  float dOuter = max(dSide, dTip);

  // Inner concentric table facet for multi-plane gem refraction.
  float rIn = r * 0.44;
  float rxIn = rIn * 0.62;
  float ryIn = rIn * 0.96;
  float dInner = max(q.x - rxIn, dot(q - vec2(0.0, ryIn), nTip));

  float bodyCover = fill(dOuter);
  float tableMask = fillw(dInner, r * 0.42);

  // Internal facet planes: upper-left catches primary/accent, lower-right holds deep secondary.
  float lightDot = dot(uv / max(r, 1e-4), vec2(-0.56, 0.83));
  float shadowFacet = (1.0 - smoothstep(-0.28, 0.22, lightDot));
  float rightSide = smoothstep(-0.04, 0.12, uv.x / max(r, 1e-4));
  float lowerSide = (1.0 - smoothstep(-0.14, 0.08, uv.y / max(r, 1e-4)));

  // Crisp bevel ridge glints along the central vertical axis and shoulder diagonal.
  float px = max(PIXEL, 0.018);
  float spine = 1.0 - smoothstep(0.025 * r, (0.105 + px) * r, q.x);
  float girdle = 1.0 - smoothstep(0.022 * r, (0.095 + px) * r, abs(q.y - yWaist));
  float ridge = clamp(max(spine * 0.78, girdle * 0.65), 0.0, 1.0);

  float imp = clamp(p_pulse, 0.0, 1.0);
  // Base bevel: vivid separation between c0 (primary) and c1 (secondary).
  vec3 facetRgb = mix(c0, c1, clamp(shadowFacet * 0.82 + rightSide * lowerSide * 0.45, 0.0, 1.0));
  // Bright accent (c2) on the upper specular facet, bevel ridges and inner table core.
  float upperSpec = smoothstep(0.12, 0.62, lightDot) * (1.0 - lowerSide);
  facetRgb = mix(facetRgb, c2, clamp(upperSpec * 0.58 + ridge * 0.58, 0.0, 1.0));
  vec3 tableRgb = mix(mix(c0, c2, 0.72), c2, 0.38 + 0.55 * imp);
  vec3 crystalRgb = mix(facetRgb, tableRgb, tableMask * 0.86);
  crystalRgb = mix(crystalRgb, c2, imp * 0.44);

  vec3 inkedBody = inked(crystalRgb, dOuter);

  // Soft prismatic outer halo only on soft/glowing themes (EDGE > 0.2), faded cleanly inside quad bounds.
  float edgeFade = (1.0 - smoothstep(0.84, 1.0, q.x)) * (1.0 - smoothstep(0.84, 1.0, q.y));
  float glowMask = smoothstep(0.18, 0.35, EDGE);
  float haloA = glowMask * EDGE * (0.42 + 0.42 * imp) * p_bloom * halo(max(dOuter, 0.0), 0.24 + 0.12 * imp) * edgeFade;
  float cover = max(bodyCover, haloA);
  vec3 glowRgb = mix(c0, c2, 0.42 + 0.45 * imp);
  vec3 outRgb = mix(glowRgb, inkedBody, clamp(bodyCover / max(cover, 1e-4), 0.0, 1.0));
  return vec4(outRgb, cover);
}`,
});

/**
 * A faceted polygonal crystal light ring for bounce impact ripples on the ground.
 * Uses `width` as its thin parameter so flat themes thin cleanly to zero with no ghost or pixel checker.
 */
export const crystalRing = defineShape({
  name: 'crystal-ring',
  about: 'A faceted crystal polygon ring: c0 main band, c1 inner rim, c2 outer facet edge. Thins cleanly to zero.',
  params: {
    /** Inscribed radius of the faceted ring in uv units. */
    radius: 0.75,
    /** Full thickness of the ring band in uv units. */
    width: 0.14,
    /** Number of crystal facets around the ring (e.g. 6 or 8). */
    sides: 8,
    /** Soft outer halo strength on glowing themes (0..1). */
    bloom: 0.85,
  },
  glsl: `vec4 shape(vec2 uv) {
  float px = max(PIXEL, 0.7071 * length(fwidth(uv)));
  float w = p_width * 0.5;
  float sides = max(floor(p_sides + 0.5), 4.0);
  float seg = 6.2831853 / sides;

  // Exact regular N-gon radial distance (guard origin for atan portability).
  float rLen = length(uv);
  float ang = atan(uv.y, uv.x + (rLen < 1e-5 ? 1e-5 : 0.0));
  float sector = mod(ang + seg * 0.5, seg) - seg * 0.5;
  float rPoly = rLen * cos(sector);

  float rel = rPoly - p_radius;
  float d = abs(rel) - w;

  // On flat themes (EDGE < 0.2), draw with stroke() clamped to >= 1 art pixel and vanish cleanly below threshold
  // so pixel art never breaks into scattered dots and toon never lingers as a grey hairline.
  float isSoft = smoothstep(0.15, 0.35, EDGE);
  float flatBand = stroke(rel, max(w, 0.95 * PIXEL)) * step(max(0.95 * px, 0.022), w);
  float bandCover = mix(flatBand, fill(d), isSoft);

  // Soft outer halo only on glowing themes, fading to 0 inside the quad and as width approaches 0.
  float edgeFade = (1.0 - smoothstep(0.84, 1.0, abs(uv.x))) * (1.0 - smoothstep(0.84, 1.0, abs(uv.y)));
  float widthFade = smoothstep(0.0, 0.045, w);
  float haloA = isSoft * EDGE * 0.56 * p_bloom * widthFade * halo(max(d, 0.0), w * 2.2 + 0.05) * edgeFade;
  float cover = max(bandCover, haloA);

  // Three-role crystalline bevel: c1 inner glint, c0 bright facet band, c2 deep outer bevel.
  float across = clamp(rel / max(w, 1e-4) * 0.5 + 0.5, 0.0, 1.0);
  vec3 bandRgb = mix(c1, c0, smoothstep(0.05, 0.52, across));
  bandRgb = mix(bandRgb, c2, smoothstep(0.52, 0.96, across));

  // Scale ink distance on thin bands so toon never turns a thinning ring solid ink.
  float inkD = d * max(1.0, 0.14 / max(w, 1e-4));
  vec3 inkedBand = inked(bandRgb, inkD);
  vec3 outRgb = mix(c0, inkedBand, clamp(bandCover / max(cover, 1e-4), 0.0, 1.0));
  return vec4(outRgb, cover);
}`,
});
