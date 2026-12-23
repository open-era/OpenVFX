// Shapes for ui.shine-sweep: a clipped diagonal glint band and its beveled box trim.
import { defineShape } from '../core/define.ts';

/**
 * A diagonal band of light clipped cleanly to a rounded box inside the quad.
 * Brightest in a thin hot line (c1) at its middle, flanked by a glossy band (c0 -> c2).
 * Soft themes get a smooth glowing sweep; flat and pixel themes get crisp solid cel stripes.
 */
export const shineBand = defineShape({
  name: 'shine-band',
  about: 'A diagonal band of light with a thin hot centre line, clipped cleanly to a rounded rectangle inside the quad.',
  params: { ratio: 2.2, box: 0.84, corner: 0.2, angle: 0.52, pos: 0, width: 0.3, core: 0.28, soft: 1 },
  thin: 'width',
  glsl: `vec4 shape(vec2 uv) {
  float bw = p_width;
  float show = step(0.015, bw);
  vec2 q = vec2(uv.x * p_ratio, uv.y);
  float rad = min(p_corner, min(p_box * p_ratio, p_box) * 0.48);
  vec2 halfBox = vec2(p_box * p_ratio, p_box) - vec2(rad);
  vec2 d2 = abs(q) - halfBox;
  float boxD = length(max(d2, 0.0)) + min(max(d2.x, d2.y), 0.0) - rad;
  float clip = fillw(boxD, 0.22);

  vec2 norm = vec2(cos(p_angle), -sin(p_angle));
  float span = p_box * p_ratio * abs(norm.x) + p_box * abs(norm.y);
  float ctr = p_pos * (span + bw * 1.15);
  float dist = abs(dot(q, norm) - ctr);

  float softOuter = pow(clamp(1.0 - dist / max(bw, 0.001), 0.0, 1.0), 1.5);
  float softHot = pow(clamp(1.0 - dist / max(bw * p_core, 0.001), 0.0, 1.0), 1.7);

  float px = max(PIXEL, 0.7071 * length(fwidth(uv)));
  float hardW = max(bw * 0.5, 0.85 * px);
  float bandD = dist - hardW;
  float celOuter = fillw(bandD, 0.08);
  float celHot = fillw(dist - max(bw * p_core * 0.55, 0.65 * px), 0.05);

  float isSoft = step(0.2, EDGE) * p_soft;
  float body = mix(celOuter, softOuter, isSoft);
  float hot = mix(celHot, softHot, isSoft);

  float gloss = smoothstep(-p_box, p_box, q.y) * 0.3;
  vec3 tint = mix(c0, c2, gloss);
  vec3 rgb = mix(tint, c1, clamp(hot * 1.15, 0.0, 1.0));
  float inkD = max(boxD, bandD) * max(1.0, 0.14 / max(hardW, 0.001));
  rgb = mix(inked(rgb, inkD), rgb, isSoft);

  return vec4(rgb, clip * body * show);
}`,
});

/**
 * A subtle beveled frame around the rounded box whose edges flare brightly where the diagonal sweep crosses them.
 */
export const shineFrame = defineShape({
  name: 'shine-frame',
  about: 'A crisp rounded-box trim (c0 to c2) with a travelling specular edge highlight (c1) synced to the diagonal sweep.',
  params: { ratio: 2.2, box: 0.84, corner: 0.2, rim: 0.055, angle: 0.52, pos: 0, glint: 1, pulse: 0.5 },
  thin: 'rim',
  glsl: `vec4 shape(vec2 uv) {
  float rw = p_rim;
  float show = step(0.012, rw);
  vec2 q = vec2(uv.x * p_ratio, uv.y);
  float rad = min(p_corner, min(p_box * p_ratio, p_box) * 0.48);
  vec2 halfBox = vec2(p_box * p_ratio, p_box) - vec2(rad);
  vec2 d2 = abs(q) - halfBox;
  float boxD = length(max(d2, 0.0)) + min(max(d2.x, d2.y), 0.0) - rad;

  vec2 norm = vec2(cos(p_angle), -sin(p_angle));
  float span = p_box * p_ratio * abs(norm.x) + p_box * abs(norm.y);
  float ctr = p_pos * (span + 0.35);
  float nearSweep = exp(-pow(abs((dot(q, norm) - ctr) / 0.32), 2.0)) * p_glint;

  float px = max(PIXEL, 0.7071 * length(fwidth(uv)));
  float isSoft = step(0.2, EDGE);
  float rimHalf = max(rw * (0.5 + 0.18 * nearSweep), 0.75 * px);
  float rimD = abs(boxD) - rimHalf;

  float lineCov = mix(
    stroke(boxD, rimHalf),
    fillw(rimD, 0.14),
    isSoft
  );
  float edgeFade = 1.0 - smoothstep(0.88, 0.99, max(abs(uv.x), abs(uv.y)));
  float rimHalo = isSoft * (0.32 + 0.55 * nearSweep) * halo(max(rimD, 0.0), rw * 2.2 + 0.04) * edgeFade;
  float innerGlass = isSoft * (0.07 + 0.05 * p_pulse + 0.09 * nearSweep) * fillw(boxD, 0.16) * (0.45 + 0.55 * smoothstep(-p_box, p_box, q.y));

  float cov = max(lineCov, max(rimHalo, innerGlass)) * show;
  float bevel = smoothstep(-p_box, p_box, q.y);
  vec3 baseRgb = mix(c0, c2, bevel * 0.65);
  vec3 rgb = mix(baseRgb, c1, clamp(nearSweep * 0.95, 0.0, 1.0));
  float inkD = rimD * max(1.0, 0.14 / max(rimHalf, 0.001));
  rgb = mix(inked(rgb, inkD), rgb, isSoft);

  return vec4(rgb, cov);
}`,
});
