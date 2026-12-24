import { defineShape } from '../core/index.ts';

/** A folded standing brochure with an original cover design, crossed by a slanted band of warm doorway sun. */
export const doorwayBrochure = defineShape({
  name: 'doorway-brochure',
  about: 'A folded standing leaflet with a chamfered top, a sun-over-hills cover or a bold striped cover, ruled copy lines, and a slanted band of warm light sweeping across it.',
  params: { center: -9, band: 0.6, slope: 0.42, phase: 0, style: 0 },
  glsl: `float doorBox(vec2 q, vec2 c, vec2 h, float e) {
  vec2 d = abs(q - c) - h;
  return 1.0 - smoothstep(-e, e, max(d.x, d.y));
}
vec4 shape(vec2 uv) {
  vec2 q = uv;
  float ax = abs(q.x);
  // Chamfered standing leaflet; the silhouette is the same across themes.
  float sil = max(max(ax - 0.88, q.y - 0.94), -q.y - 0.96);
  sil = max(sil, ax + q.y - 1.74);
  float e = EDGE > 0.2 ? 0.030 : 0.014;
  float pxl = max(PIXEL, 0.014);
  float crease = 1.0 - smoothstep(0.0, max(0.065, pxl * 1.2), ax);
  float foldDark = 1.0 - smoothstep(0.0, max(0.14, pxl * 2.2), ax);
  float side = smoothstep(-0.08, 0.08, q.x);
  float grain = vnoise(vec2(q.x * 5.1, q.y * 6.7) + vec2(p_phase * 0.31, p_phase * 0.23));

  // Cover artwork (objects): paper from the theme roles, an original design, no lettering.
  vec3 paper = mix(c1, c0, 0.42);
  float hdr = doorBox(q, vec2(0.0, 0.68), vec2(0.62, 0.13), e);
  if (p_style < 0.5) {
    // Design A: header strip, sun-over-hills picture panel, four ruled copy lines.
    float panelD = max(ax - 0.62, abs(q.y - 0.20) - 0.29);
    float inPanel = 1.0 - smoothstep(-e, e, panelD);
    float sunD = length(q - vec2(0.22, 0.31)) - 0.10;
    float sun = (1.0 - smoothstep(-e, e, sunD)) * inPanel;
    float ridgeA = 0.14 + 0.085 * sin(q.x * 4.6 + 0.8);
    float ridgeB = 0.03 + 0.060 * sin(q.x * 3.4 - 1.4);
    float hillB = (1.0 - smoothstep(-e, e, q.y - ridgeB)) * inPanel;
    float hillA = (1.0 - smoothstep(-e, e, q.y - ridgeA)) * inPanel;
    float rule = max(max(doorBox(q, vec2(-0.10, -0.34), vec2(0.46, 0.030), e),
      doorBox(q, vec2(-0.16, -0.47), vec2(0.40, 0.030), e)),
      max(doorBox(q, vec2(-0.22, -0.60), vec2(0.34, 0.030), e),
      doorBox(q, vec2(-0.34, -0.73), vec2(0.22, 0.030), e)));
    paper = mix(paper, mix(c2, c1, 0.10), hdr * 0.92);
    paper = mix(paper, mix(c1, c0, 0.16), inPanel * 0.85);
    paper = mix(paper, mix(c2, c0, 0.22), sun * 0.94);
    paper = mix(paper, mix(c1, c0, 0.26), hillB * 0.88);
    paper = mix(paper, mix(c1, c0, 0.66), hillA * 0.90);
    paper = mix(paper, mix(c2, c0, 0.12), doorBox(q, vec2(0.50, 0.68), vec2(0.055, 0.055), e) * 0.90);
    paper = mix(paper, mix(c1, c0, 0.06), rule * 0.86);
  } else {
    // Design B: bold stripe down the cover, a ringed emblem and three short copy lines.
    float stripe = doorBox(q, vec2(-0.52, 0.02), vec2(0.11, 0.80), e);
    float ring = 1.0 - smoothstep(-e, e, abs(length(q - vec2(0.14, 0.24)) - 0.27) - 0.050);
    float disc = 1.0 - smoothstep(-e, e, length(q - vec2(0.14, 0.24)) - 0.17);
    float rule = max(doorBox(q, vec2(-0.06, -0.42), vec2(0.50, 0.032), e),
      max(doorBox(q, vec2(-0.14, -0.56), vec2(0.42, 0.032), e),
      doorBox(q, vec2(-0.26, -0.70), vec2(0.30, 0.032), e)));
    paper = mix(paper, mix(c2, c1, 0.10), hdr * 0.92);
    paper = mix(paper, mix(c2, c1, 0.12), stripe * 0.92);
    paper = mix(paper, mix(c1, c0, 0.66), disc * 0.90);
    paper = mix(paper, mix(c2, c1, 0.10), ring * 0.92);
    paper = mix(paper, mix(c1, c0, 0.06), rule * 0.86);
  }
  paper *= mix(0.82, 1.04, side);
  paper *= 1.0 - 0.30 * crease - 0.10 * foldDark;
  paper *= 0.92 + 0.13 * grain;

  // Warm shade of the paper against the bright band of sun crossing it.
  vec3 base = mix(paper * 0.72, c1 * 0.58, 0.22);
  vec3 sun = mix(paper, c2, 0.18) * 1.16 + c0 * 0.08;

  float a = q.x + p_slope * q.y;
  float dd = a - p_center;
  float soft = EDGE > 0.2 ? 0.24 : 0.030;
  float lit = 1.0 - smoothstep(p_band - soft, p_band + soft, abs(dd));
  float lead = 1.0 - smoothstep(0.0, EDGE > 0.2 ? 0.16 : 0.060, abs(dd - p_band));
  float trail = 1.0 - smoothstep(0.0, 0.06, abs(dd + p_band));
  vec3 rgb = mix(base, sun, lit);
  vec3 rim = mix(mix(sun, c2, 0.30), c0, 0.35);
  rgb = mix(rgb, rim, clamp((0.55 * lead + 0.22 * trail) * lit, 0.0, 1.0));
  return vec4(inked(rgb, sil * 0.9), fillw(sil, 0.9));
}`,
});

/** A slanted shaft of dusty doorway sunlight: soft additive beams in soft styles, crisp rays in flat ones. */
export const doorwaySunShaft = defineShape({
  name: 'doorway-sun-shaft',
  about: 'A tapering shaft of warm light with parallel dusty rays, soft and see-through in soft styles and three crisp rays in flat ones.',
  params: { phase: 0, haze: 0.6 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 q = uv;
  float taper = 1.0 - 0.20 * smoothstep(-0.3, 0.9, q.y);
  float x = q.x / max(taper, 0.4);
  vec3 rayCol = mix(c0, c1, 0.28);
  vec3 hot = mix(c0, c1, 0.74);
  vec3 edgeTint = c2;
  float border = 1.0 - smoothstep(0.50, 0.64, max(abs(q.x), abs(q.y)));
  if (EDGE > 0.2) {
    float drift = 0.04 * sin(q.y * 2.4 + p_phase);
    float body = 1.0 - smoothstep(0.20, 0.60, abs(x + drift));
    float ends = smoothstep(-0.64, -0.42, q.y) * (1.0 - smoothstep(0.32, 0.60, q.y));
    float rays = 0.0;
    for (int i = 0; i < 4; i++) {
      float fi = float(i);
      float cx = -0.38 + 0.25 * fi + 0.035 * sin(p_phase * 0.7 + fi * 1.7);
      float w = 0.045 + 0.035 * p_haze + 0.012 * sin(p_phase * 0.9 + fi * 2.1);
      float lr = abs(x - cx) / max(w, 0.022);
      rays = max(rays, (1.0 - smoothstep(0.20, 1.0, lr)) * (0.42 + 0.20 * sin(fi * 2.3 + p_phase)));
    }
    float a = (0.24 * body + 0.46 * rays) * (0.28 + 0.72 * p_haze) * ends * border;
    return vec4(mix(mix(rayCol, hot, clamp(rays * 0.85, 0.0, 1.0)), edgeTint, 0.34 * body), clamp(a, 0.0, 1.0));
  }
  float wf = 0.13 + 0.07 * p_haze;
  float d = 10.0;
  for (int i = 0; i < 3; i++) {
    float fi = float(i);
    float cx = -0.34 + 0.34 * fi + 0.03 * sin(p_phase * 0.6 + fi * 1.9);
    float len = 0.58 - 0.10 * fi;
    d = min(d, max(abs(x - cx) - wf, abs(q.y) - len));
  }
  d = max(d, max(abs(q.x) - 0.62, abs(q.y) - 0.62));
  return vec4(mix(mix(rayCol, hot, 0.46), edgeTint, 0.34), fillw(d, 0.20));
}`,
});

/** The warm parallelogram of doorway light lying across the floor, sliding with the same front. */
export const doorwaySunFloor = defineShape({
  name: 'doorway-sun-floor',
  about: 'A slanted open-ended patch of warm sunlight on the boards with a bright leading edge, soft spill in soft styles and a crisp wedge in flat ones.',
  params: { center: -9, width: 0.2, slope: 0.3, boards: 6.5, phase: 0 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 q = uv;
  float rim = max(abs(q.x), abs(q.y));
  float edgeD = rim - 0.86;
  float a = q.x + p_slope * q.y;
  float dd = a - p_center;
  float d = abs(dd) - p_width;
  float edge = max(d, edgeD);
  float soft = EDGE > 0.2 ? 0.11 : 0.026;
  float cov = 1.0 - smoothstep(-soft, soft, edge);

  // Floorboard seams and a soft grain across the lit patch.
  float seam = abs(fract(q.y * p_boards + 0.5) - 0.5);
  float joint = abs(fract(q.x * 0.42 + floor(q.y * p_boards + 0.5) * 0.37) - 0.5);
  float grain = vnoise(vec2(q.x * 8.0, q.y * 14.0) + vec2(p_phase * 0.2, 0.0));
  float groove = max(1.0 - smoothstep(0.020, 0.075, seam), 0.6 * (1.0 - smoothstep(0.012, 0.045, joint)));

  float live = smoothstep(0.0, 0.055, p_width);
  if (p_width < 0.003) return vec4(0.0);
  float lead = 1.0 - smoothstep(0.0, EDGE > 0.2 ? 0.16 : 0.07, abs(dd - p_width));
  float trail = 1.0 - smoothstep(0.0, EDGE > 0.2 ? 0.26 : 0.10, abs(dd + p_width));
  float heat = 1.0 - smoothstep(0.0, max(0.05, p_width * 1.7), abs(dd + p_width * 0.25));
  vec3 warm = mix(c0, c1, 0.12 + 0.40 * heat) * (0.86 + 0.14 * grain);
  warm = mix(warm, c2, 0.20 + 0.26 * lead);
  warm = mix(warm, c1, clamp(0.34 * lead + 0.16 * trail, 0.0, 0.6));
  warm *= 1.0 - 0.18 * groove;
  vec3 rgb = mix(mix(c2, c1, 0.35), warm, 0.78 + 0.22 * cov);
  if (EDGE > 0.2) {
    float border = 1.0 - smoothstep(0.66, 0.86, rim);
    float spill = (1.0 - smoothstep(-soft, soft + 0.20, d)) * border;
    float alpha = (cov * (0.58 + 0.24 * heat) + 0.11 * spill) * live;
    return vec4(rgb, clamp(alpha, 0.0, 0.92));
  }
  return vec4(rgb, fillw(max(edge, 0.10 * (1.0 - live)), 0.22));
}`,
});
