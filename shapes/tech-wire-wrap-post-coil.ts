// Custom shapes for tech.wire-wrap-post-coil: a 3/4 vertical square wire-wrap terminal post with crisp faceted
// pyramid tip, board pad base and running vertical corner glint, plus a cylindrical wire-wrap tool bit.
import { defineShape } from '../core/define.ts';

/**
 * A vertical square-section wire-wrap post viewed in stylized 3/4 front perspective so two crisp flat faces and
 * the sharp front corner ridge read unmistakably square. `glintY` sweeps a bright specular line down the edge.
 * c0 is the sunlit face / pad rim, c1 the shaded metal face, and c2 the sharp corner edge glint & bevel highlight.
 */
export const squarePost = defineShape({
  name: 'tech-square-post',
  about: 'A vertical square wire-wrap terminal post with faceted tip, board pad collar and running corner glint.',
  thin: '',
  params: {
    width: 0.22,
    height: 0.72,
    glintY: 0.5,
    glintOn: 0,
    bloom: 0.65,
  },
  glsl: `float wwSmin(float a, float b, float k) {
  float h = clamp(0.5 + 0.5 * (b - a) / max(k, 1e-4), 0.0, 1.0);
  return mix(b, a, h) - k * h * (1.0 - h);
}
vec4 shape(vec2 uv) {
  float hw = clamp(p_width, 0.12, 0.34);
  float hh = clamp(p_height, 0.35, 0.86);

  // Crisp linear chamfered pyramid top on the square metal pin.
  float topT = clamp((uv.y - (hh - 0.13)) / 0.13, 0.0, 1.0);
  float colW = hw * (1.0 - 0.36 * topT);
  vec2 pq = abs(uv) - vec2(colW, hh);
  float dPost = length(max(pq, 0.0)) + min(max(pq.x, pq.y), 0.0) - 0.008;

  // Crisp bevelled square-pad mounting collar at the foot of the post.
  vec2 bp = abs(uv - vec2(0.0, -hh + 0.03)) - vec2(hw * 1.95, hw * 0.48);
  float dPad = length(max(bp, 0.0)) + min(max(bp.x, bp.y), 0.0) - 0.025;

  float d = wwSmin(dPost, dPad, 0.02);
  float onPost = (1.0 - smoothstep(-0.015, 0.015, dPost - dPad));

  // Two distinct 3/4 square faces separated by the sharp vertical front corner ridge at x = -0.16 * hw.
  float ridgeX = -0.16 * hw;
  float rightFace = smoothstep(ridgeX - 0.012, ridgeX + 0.012, uv.x);
  vec3 postCol = mix(c0, c1, 0.22 + 0.66 * rightFace);
  // Crisp chamfer bevel highlight across the pyramid tip.
  postCol = mix(postCol, c2, 0.44 * smoothstep(hh - 0.14, hh - 0.02, uv.y));

  // Crisp vertical corner ridge highlight + travelling specular glint running down the edge as the wire seats.
  float ridgeDist = abs(uv.x - ridgeX);
  float edgeBase = (1.0 - smoothstep(0.006, 0.036, ridgeDist)) * smoothstep(hh + 0.02, hh - 0.07, abs(uv.y));
  float glintBand = exp(-abs(uv.y - p_glintY) * 4.8) * clamp(p_glintOn, 0.0, 1.0);
  float edgeShine = clamp(edgeBase * (0.34 + 0.92 * glintBand), 0.0, 1.0);
  postCol = mix(postCol, c2, edgeShine);

  // Mounting pad collar shaded with c1 and a bright c0 top bevel.
  float padEdge = smoothstep(-0.08, 0.02, max(bp.x, bp.y));
  vec3 padCol = mix(c0, c1, 0.38 + 0.52 * padEdge);

  vec3 col = mix(padCol, postCol, onPost);
  float bodyA = fillw(d, 0.4);
  float rimGlow = EDGE * p_bloom * (0.22 + 0.58 * glintBand) * halo(max(d, 0.0), 0.16)
    * (1.0 - smoothstep(0.84, 0.99, length(uv)));
  float a = max(bodyA, rimGlow);
  vec3 rgb = mix(mix(c0, c2, 0.45 * glintBand), inked(col, d), clamp(bodyA / max(a, 1e-4), 0.0, 1.0));
  return vec4(rgb, a);
}`,
});

/**
 * A sleek metallic wire-wrap tool bit / sleeve with knurled collar bands and a bright notched wire-feed tip.
 * Pointed downward along -y toward the active turn on the square post.
 * c0 is the tool barrel body, c1 its machined collar bands, and c2 the bright beveled tip & wire slot glint.
 */
export const wrapTool = defineShape({
  name: 'tech-wrap-tool',
  about: 'A cylindrical precision wire-wrap tool sleeve with collar bands and beveled wire-feed tip.',
  thin: '',
  params: {
    flash: 0,
    bloom: 0.6,
  },
  glsl: `vec4 shape(vec2 uv) {
  // Upper cylindrical tool barrel tapering into a precision sleeve tip pointing down (-y).
  float tipT = clamp((-uv.y - 0.12) / 0.52, 0.0, 1.0);
  float bw = mix(0.28, 0.15, tipT * tipT);
  vec2 bq = abs(uv - vec2(0.0, 0.02)) - vec2(bw, 0.62);
  float d = length(max(bq, 0.0)) + min(max(bq.x, bq.y), 0.0) - 0.04;

  // Machined grip collar bands near the upper handle and mid-sleeve.
  float band1 = (1.0 - smoothstep(0.025, 0.06, abs(uv.y - 0.34)));
  float band2 = (1.0 - smoothstep(0.025, 0.055, abs(uv.y - 0.12)));
  float bands = max(band1, band2);

  // Cylindrical side shading so the tool reads round in both toon and neon.
  float cyl = smoothstep(bw, -bw * 0.4, uv.x);
  vec3 col = mix(c1, c0, 0.32 + 0.68 * cyl);
  col = mix(col, c1 * 0.78, bands * 0.8);

  // Bright wire-feed bevel & slot glint at the bottom working tip.
  float tipGlow = (1.0 - smoothstep(-0.58, -0.24, uv.y));
  float specStripe = (1.0 - smoothstep(0.02, 0.11, abs(uv.x + bw * 0.34)));
  col = mix(col, c2, clamp(specStripe * 0.42 + tipGlow * (0.35 + 0.6 * clamp(p_flash, 0.0, 1.0)), 0.0, 1.0));

  float bodyA = fillw(d, 0.42);
  float rimGlow = EDGE * p_bloom * 0.45 * halo(max(d, 0.0), 0.15) * (1.0 - smoothstep(0.84, 0.99, length(uv)));
  float a = max(bodyA, rimGlow);
  vec3 rgb = mix(c0, inked(col, d), clamp(bodyA / max(a, 1e-4), 0.0, 1.0));
  return vec4(rgb, a);
}`,
});
