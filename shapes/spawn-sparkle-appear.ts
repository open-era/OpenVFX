// Four-point star glint: a crisp diamond-needle twinkle with optional diagonal sub-rays and a hot gem core.
// Colour with c0 (primary ray body), c1 (hot core), c2 (accent diagonal tips).
import { defineShape } from '../core/define.ts';

export const starGlint = defineShape({
  name: 'spawn-sparkle-appear-star-glint',
  about: 'A four-point star twinkle glint with slender pointed rays, smaller diagonal sub-rays and a bright core.',
  params: {
    /** Reach of the four main horizontal/vertical points, as a share of the quad half-size. */
    reach: 0.78,
    /** Half-width of the main rays at the centre, as a share of reach: smaller is sharper. */
    pinch: 0.16,
    /** Reach of the four smaller 45-degree diagonal points, as a share of main reach (0 hides them). */
    sub: 0.34,
    /** Radius of the bright central gem, as a share of main reach. */
    core: 0.15,
    /** Soft light halo strength on glowing themes. */
    bloom: 1,
  },
  glsl: `// Signed distance to a symmetric 4-point concave star (astroid-like pointed diamond rays).
float glintStar(vec2 p, float reach, float pinch) {
  vec2 q = abs(p);
  // Concave diamond: at x = 0, y reaches reach; along the diagonal x = y, it pinches in to pinch * reach.
  float r = max(reach, 0.001);
  float w = max(pinch * r, 0.004);
  // Two sleek rhombuses (horizontal + vertical) joined smoothly at the centre.
  float dh = (q.x / r + q.y / w - 1.0) * w;
  float dv = (q.y / r + q.x / w - 1.0) * w;
  return min(dh, dv);
}
vec4 shape(vec2 uv) {
  float r = length(uv);
  float dMain = glintStar(uv, p_reach, p_pinch);
  // Optional smaller 45-degree diagonal sub-rays.
  vec2 uvDiag = rot2(0.78539816) * uv;
  float subR = p_reach * p_sub;
  float dSub = subR > 0.01 ? glintStar(uvDiag, subR, p_pinch * 1.15) : 9.0;
  float dCore = r - p_reach * p_core;
  float dAll = min(min(dMain, dSub), dCore);

  float body = fill(dAll);
  float hotCore = fill(min(dCore, dMain + p_reach * p_pinch * 0.45));
  float subOnly = fill(dSub) * (1.0 - fill(dMain));

  // Only add soft halo around the main 4-point star so diagonal facets stay delicate and the glint reads as 4-pointed.
  float edgeFade = 1.0 - smoothstep(0.84, 0.99, max(abs(uv.x), abs(uv.y)));
  float haloA = EDGE * p_bloom * 0.62 * halo(max(dMain, 0.0), 0.18) * edgeFade;
  float cover = max(body, haloA);

  vec3 rayRgb = mix(c0, c2, subOnly * 0.65);
  vec3 solidRgb = mix(rayRgb, c1, clamp(hotCore, 0.0, 1.0));
  // Slender ink outline on cartoon themes so the pointed tips keep bright fill.
  solidRgb = inked(solidRgb, dAll * 1.35);
  vec3 glowRgb = mix(c0, c1, (1.0 - smoothstep(0.0, 0.55, r)));
  vec3 finalRgb = mix(glowRgb, solidRgb, clamp(body / max(cover, 0.0001), 0.0, 1.0));
  return vec4(finalRgb, cover);
}`,
});
