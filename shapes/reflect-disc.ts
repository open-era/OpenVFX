// Flat reflective mirror disc for shield.reflect: glossy bevelled mirror face with optional
// crystalline facets, a crisp inner frame ring, a bright diagonal glint sweeping across the face,
// and an in-shader horizontal perspective squeeze so the disc turns cleanly edge-on inside its quad.
import { defineShape } from '../core/define.ts';

export const reflectDisc = defineShape({
  name: 'reflect-disc',
  about:
    'A flat mirror-like shield disc: glossy c1 face with crystalline facets, bright c0 bevelled rim, ' +
    'and a sweeping c2 specular glint band. Animate squeeze from 1 to 0 to turn the disc edge-on.',
  params: {
    /** Disc outer radius as a share of the quad half-size; leaves room outside for soft-theme halo. */
    radius: 0.75,
    /** Horizontal perspective width of the mirror (1 is full facing width, 0 is edge-on and vanished). */
    squeeze: 1,
    /** Outer bevel rim width as a share of the disc radius. */
    rim: 0.11,
    /** Position of the sweeping diagonal specular glint across the mirror face (-1.5 .. 1.5). */
    glint: -1.4,
    /** Width of the sweeping diagonal glint band. */
    glintWidth: 0.36,
    /** Strength of geometric mirror facets and inner bevel ring (0 is a smooth mirror). */
    facets: 1,
    /** Impact core flash intensity at the disc centre (0..1). */
    flash: 0,
    /** Grazing-angle brightness boost as the disc turns edge-on (0..1). */
    edgeGlow: 0,
    /** Per-play facet angle offset, in radians. */
    phase: 0,
    /** 1 for hard-edged flat themes (solid opaque mirror, crisp bands), 0 for soft glowing themes. */
    solid: 0,
  },
  glsl: `
vec4 shape(vec2 uv) {
  float sq = clamp(p_squeeze, 0.0, 1.0);
  if (sq < 0.02) return vec4(c2, 0.0);

  float S = clamp(p_solid, 0.0, 1.0);
  float ry = p_radius;
  float rx = max(ry * sq, 0.005);

  // Perspective-squashed local disc coordinates (r = 1 on the mirror's perimeter).
  vec2 s = uv / vec2(rx, ry);
  float r = length(s);
  float ang = atan(s.y, s.x);

  // Smooth Euclidean-scale signed distance to the squashed ellipse in uv units.
  float k1 = length(s / vec2(rx, ry));
  float d = r < 1e-4 ? -min(rx, ry) : r * (r - 1.0) / max(k1, 1e-4);

  // Strict inside-quad fade so outer glow never touches the quad border.
  float quadSafe = (1.0 - smoothstep(0.84, 0.96, max(abs(uv.x), abs(uv.y))));

  // Crisp silhouette in every theme, plus soft rim bloom only on glowing themes.
  float body = fill(d) * quadSafe;
  float bloom = (1.0 - S) * EDGE * 0.48 * halo(max(d, 0.0), 0.15) * quadSafe;
  float cov = max(body, bloom);

  // Two-tone glossy mirror face: deep c1 base with diagonal c0 sheen and optional crystalline facets.
  float diag = dot(s, vec2(0.55, 0.83));
  float sheen = mix(smoothstep(-0.6, 0.85, diag), step(0.15, diag), S * 0.7);
  float facetWave = 0.5 + 0.5 * cos(6.0 * (ang + p_phase) + r * 1.4);
  float facetStep = mix(facetWave, step(0.5, facetWave), S);
  float facetMix = clamp(p_facets * 0.5, 0.0, 1.0);
  vec3 face = mix(c1, c0, 0.16 + 0.34 * sheen + 0.24 * facetMix * (facetStep - 0.5));

  // Inner concentric bevel ring & radial facet ribs (when p_facets > 0) catching accent light.
  float innerR = abs(r - 0.66) * ry * min(sq + 0.35, 1.0);
  float innerLine = stroke(innerR, mix(0.02, 0.03, S)) * smoothstep(0.05, 0.35, p_facets);
  float spoke = abs(sin(3.0 * (ang + p_phase))) * max(r, 0.05) * ry * min(sq + 0.35, 1.0);
  float spokeLine = stroke(spoke, mix(0.014, 0.022, S)) * step(r, 0.66) * smoothstep(0.2, 0.8, p_facets);
  float frameMask = clamp(max(innerLine, spokeLine * 0.72) * clamp(p_facets, 0.0, 1.5), 0.0, 1.0);
  face = mix(face, c2, frameMask * 0.82);

  // Sweeping diagonal mirror glint (broad main reflection + sharp trailing specular stripe).
  float gw = max(p_glintWidth, 0.06);
  float distMain = abs(diag - p_glint);
  float distSub = abs(diag - (p_glint - gw * 1.25));
  float glintMain = mix(1.0 - smoothstep(0.0, gw, distMain), step(distMain, gw * 0.62), S);
  float glintSub = mix(1.0 - smoothstep(0.0, gw * 0.42, distSub), step(distSub, gw * 0.28), S) * 0.75;
  float glintMask = clamp(max(glintMain, glintSub), 0.0, 1.0) * step(r, 0.96);
  face = mix(face, c2, glintMask * 0.92);

  // Hard impact highlight at the disc centre right at contact.
  float centerHit = mix(halo(r, 0.62), step(r, 0.38), S) * clamp(p_flash, 0.0, 1.0);
  face = mix(face, c2, centerHit * 0.92);

  // Bright outer bevel rim framing the mirror disc, plus grazing-angle glint as it turns edge-on.
  float rimW = clamp(p_rim, 0.03, 0.28);
  float rimBand = smoothstep(1.0 - rimW * 1.35, 1.0 - rimW * 0.25, r);
  float rimHot = stroke((r - (1.0 - rimW * 0.45)) * ry, max(rimW * ry * 0.32, 0.75 * PIXEL));
  vec3 col = mix(face, c0, rimBand * 0.86);
  float edgeSheen = mix(p_edgeGlow * 0.72, step(0.35, p_edgeGlow) * 0.92, S);
  col = mix(col, c2, clamp(max(rimHot * 0.68, edgeSheen), 0.0, 1.0));

  // Keep ink outline tidy on outlined themes, scaled so a narrow edge-on disc never turns all black.
  float inkD = d * max(1.0, 0.1 / max(rx, 0.02));
  return vec4(inked(col, inkD), cov);
}
`,
});
