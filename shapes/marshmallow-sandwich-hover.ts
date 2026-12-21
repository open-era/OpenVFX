// Shapes for ambient.marshmallow-sandwich-hover:
//  - hoverPlate: a round ceramic plate lying flat on the floor in ground space, with a scalloped rim band.
//  - biscuitSlab: a thick round biscuit slab in three-quarter view, for the top and bottom of the sandwich.
//  - marshmallowSlice: the pillowy white filling with an oozing underside, drips and toasted patches.
//  - hoverShadow: a soft cast shadow on the plate that answers the sandwich's height.
import { defineShape } from '../core/define.ts';

export const hoverPlate = defineShape({
  name: 'hover-plate',
  about: 'A round ceramic plate seen from above, with a recessed well, a scalloped decorative rim band and a glossy sweep.',
  params: { radius: 0.86, band: 0.06, dots: 18, gloss: 0.72, sweep: -1.85 },
  glsl: `vec4 shape(vec2 uv) {
  float e = length(uv);
  float d = e - p_radius;
  float ang = atan(uv.y, uv.x + 1e-5);
  vec2 lp = uv / max(e, 1e-4);
  vec2 ld = normalize(vec2(-0.55, 0.78));
  float lit = max(dot(lp, ld), 0.0);
  float far = max(dot(lp, -ld), 0.0);
  float wellR = p_radius * 0.62;

  // Recessed well: brighter primary where the light lands, settling into secondary on the far side.
  vec3 wellCol = mix(c1, c0, 0.55 + 0.40 * lit);
  // Broad rim: lit primary, deepening toward the far edge.
  vec3 rimCol = mix(c1, c0, 0.82 + 0.18 * lit);
  vec3 col = mix(wellCol, rimCol, smoothstep(wellR - 0.02, wellR + 0.05, e));

  // Inner edge of the well, shaded on the far side.
  float wellEdge = fillw(abs(e - wellR) - 0.018, 0.08);
  col = mix(col, c1, 0.42 * wellEdge * (1.0 - 0.55 * lit));

  // Outer rolled rim: bevel shading toward the far edge, lit on the near side.
  float roll = smoothstep(p_radius - 0.10, p_radius - 0.035, e);
  col = mix(col, c1, 0.22 * roll * (0.25 + 0.75 * far));
  col = mix(col, c0, 0.24 * roll * lit);

  // Thin outer edge line around the rim.
  float edgeLine = fillw(abs(e - (p_radius - 0.018)) - 0.015, 0.07);
  col = mix(col, c1, 0.36 * edgeLine * (0.5 + 0.5 * far));

  // Bold scalloped decorative band around the rim in accent.
  float rBand = p_radius * 0.81;
  float ringBand = fillw(abs(e - rBand) - p_band * 0.5, 0.10);
  float scallop = 0.5 + 0.5 * cos(ang * p_dots);
  float beads = fillw(abs(e - rBand) - p_band * (0.28 + 0.22 * scallop), 0.08);
  col = mix(col, c2, clamp(0.88 * max(ringBand, beads), 0.0, 1.0));

  // Glossy diagonal sweep across the glaze.
  float swd = (dot(uv, vec2(0.72, 0.42)) - p_sweep) * 4.8;
  float sw = exp(-swd * swd) * (1.0 - smoothstep(p_radius * 0.84, p_radius * 0.96, e));
  col = mix(col, c2, clamp(0.32 * p_gloss * sw, 0.0, 1.0));

  return vec4(inked(col, d), fill(d));
}`,
});

export const biscuitSlab = defineShape({
  name: 'biscuit-slab',
  about: 'A thick round golden biscuit slab seen from slightly above, with a toasted top, docked dimples and a shaded side wall.',
  params: { y1: 0.36, thick: 0.23, toast: 0.55, seed: 0 },
  glsl: `float ellDist(vec2 q, vec2 c, vec2 r) {
  vec2 v = q - c;
  float k = length(v / r);
  float g = length(v / (r * r));
  return (k - 1.0) * k / max(g, 1e-5);
}
vec4 shape(vec2 uv) {
  vec2 q = uv;
  float a = 0.80;
  float b = 0.25;
  float y1 = p_y1;
  float y0 = p_y1 - p_thick;
  vec2 cTop = vec2(0.0, y1);
  float dTop = ellDist(q, cTop, vec2(a, b));
  float dBot = ellDist(q, vec2(0.0, y0), vec2(a, b));
  float dRect = max(max(abs(q.x) - a, y0 - q.y), q.y - y1);
  float dSil = min(min(dTop, dBot), dRect);
  float top = fillw(dTop, 0.5);

  // Side wall: lit from the upper left, deepening toward the base.
  float sx = clamp(q.x / a, -1.0, 1.0);
  float litSide = clamp(0.52 - 0.52 * sx, 0.0, 1.0);
  float rise = clamp((q.y - y0) / max(p_thick, 0.05), 0.0, 1.0);
  vec3 sideCol = mix(c1, c0, 0.10 + 0.58 * litSide * (0.32 + 0.68 * rise));
  // Crimped edge flutes running round the wall.
  float flute = 0.5 + 0.5 * cos(q.x * 42.0 + 0.6);
  sideCol = mix(sideCol, c1, 0.26 * smoothstep(0.35, 0.9, flute) * (1.0 - 0.45 * rise));
  // Toasted underside toward the base.
  sideCol = mix(sideCol, c1, 0.36 * p_toast * (1.0 - smoothstep(0.0, 0.62, rise)));

  // Top face: primary lit, browning toward the rim with baked grain, highlight on the near rim.
  vec2 tp = (q - cTop) / vec2(a, b);
  float rr = length(tp);
  vec3 topCol = mix(c0, c1, 0.05 + 0.26 * smoothstep(0.5, 1.0, rr) * p_toast);
  float grain = vnoise(q * 8.5 + vec2(4.2, 1.3) + vec2(p_seed));
  float bake = smoothstep(0.58, 0.86, grain) * smoothstep(0.25, 0.9, rr);
  topCol = mix(topCol, c1, 0.24 * p_toast * bake);
  float hi = smoothstep(0.62, 0.96, rr) * smoothstep(0.15, 0.95, dot(tp / max(rr, 1e-4), vec2(-0.55, 0.72)));
  topCol = mix(topCol, c2, 0.42 * hi);

  // Docked dimples pressed into the top face.
  float dimples = 9.0;
  for (int i = 0; i < 6; i++) {
    float ang = float(i) * 1.0471976 + 0.52;
    vec2 dp = cTop + vec2(cos(ang) * a * 0.50, sin(ang) * b * 0.52);
    dimples = min(dimples, length(q - dp) - 0.042);
  }
  dimples = min(dimples, length(q - cTop) - 0.036);
  topCol = mix(topCol, c1, 0.26 * p_toast * fillw(dimples, 0.09));

  vec3 col = mix(sideCol, topCol, top);
  // Thin lit seam where the side wall meets the top face.
  float seam = fillw(abs(dTop) - 0.014, 0.06) * (1.0 - top * 0.4);
  col = mix(col, mix(c0, c2, 0.45), 0.20 * seam);

  return vec4(inked(col, dSil), fillw(dSil, 0.5));
}`,
});

export const marshmallowSlice = defineShape({
  name: 'marshmallow-slice',
  about: 'A thick pillowy marshmallow filling with a wavy oozing underside, three soft drips and toasted patches.',
  params: { bulge: 1, toast: 0.55, phase: 0 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 q = uv;
  float w = 0.87 * p_bulge;
  float top = 0.38;
  float bot = -0.36;
  float wave = 0.024 * sin(q.x * 12.0 + p_phase) + 0.012 * sin(q.x * 25.0 - p_phase);
  float yb = bot + wave;
  float rc = 0.20;
  vec2 b = vec2(w - rc, (top - yb) * 0.5 - rc);
  vec2 c = vec2(0.0, (top + yb) * 0.5);
  vec2 dq = abs(q - c) - b;
  float dBase = length(max(dq, vec2(0.0))) + min(max(dq.x, dq.y), 0.0) - rc;

  // Three soft drips hanging from the oozing underside.
  float dDrip = 9.0;
  float len1 = 0.11 + 0.025 * sin(p_phase + 0.4);
  float len2 = 0.16 + 0.030 * sin(p_phase + 2.1);
  float len3 = 0.09 + 0.020 * sin(p_phase + 4.3);
  vec2 pa = q - vec2(-0.44, yb - len1 * 0.5 - 0.02);
  float h = clamp(pa.y / max(len1, 1e-4), 0.0, 1.0);
  dDrip = min(dDrip, length(vec2(pa.x, pa.y - len1 * h)) - 0.090);
  pa = q - vec2(0.40, yb - len2 * 0.5 - 0.02);
  h = clamp(pa.y / max(len2, 1e-4), 0.0, 1.0);
  dDrip = min(dDrip, length(vec2(pa.x, pa.y - len2 * h)) - 0.098);
  pa = q - vec2(-0.02, yb - len3 * 0.5 - 0.02);
  h = clamp(pa.y / max(len3, 1e-4), 0.0, 1.0);
  dDrip = min(dDrip, length(vec2(pa.x, pa.y - len3 * h)) - 0.080);

  float d = min(dBase, dDrip);

  // Body shading: bright top, deep secondary on the belly and outer edges.
  float grad = clamp((q.y - yb) / max(top - yb, 0.1), 0.0, 1.0);
  vec3 col = mix(c1, c0, 0.48 + 0.52 * smoothstep(0.0, 0.85, grad));
  float side = smoothstep(0.55, 1.0, abs(q.x) / w);
  col = mix(col, c1, 0.28 * side);
  col = mix(col, c1, 0.24 * (1.0 - smoothstep(0.0, 0.24, grad)));

  // Toasted golden patches across the exposed face and drips.
  float tn = vnoise(q * vec2(5.4, 8.6) + vec2(11.3, 4.1)) * 0.65 + vnoise(q * vec2(12.0, 15.0) - vec2(2.7, 6.3)) * 0.35;
  float toastMask = smoothstep(0.42, 0.72, tn) * (0.50 + 0.50 * smoothstep(0.15, 0.75, 1.0 - grad));
  col = mix(col, c2, clamp(0.88 * p_toast * toastMask, 0.0, 1.0));

  // Soft glossy sheen along the upper lit band.
  float sheen = (1.0 - smoothstep(0.14, 0.32, abs(q.y - (top - 0.085)))) * (1.0 - smoothstep(0.45, 0.80, abs(q.x) / w));
  col = mix(col, c0, 0.30 * sheen);

  return vec4(inked(col, d), fillw(d, 0.55));
}`,
});

export const hoverShadow = defineShape({
  name: 'hover-shadow',
  about: 'A cast shadow on the ground: a feathered pool in soft styles and two crisp opaque tones in flat ones.',
  params: { density: 0.55, soft: 0.6 },
  glsl: `vec4 shape(vec2 uv) {
  float r = length(uv);
  float rimR = 0.74 + 0.18 * p_soft;
  float innerR = rimR - mix(0.10, 0.42, p_soft);
  float softTheme = smoothstep(0.2, 0.21, EDGE);

  // Soft styles: feathered pool with a denser umbra.
  float pen = 1.0 - smoothstep(innerR, rimR, r);
  float umb = 1.0 - smoothstep(innerR * 0.28, innerR, r);
  float aSoft = clamp(pen * mix(0.16, 0.40, p_density) + umb * mix(0.03, 0.08, p_density), 0.0, 0.76);
  vec3 softCol = mix(mix(c1, c0, 0.88) * 0.55, mix(c0, c1, 0.30) * 0.82, smoothstep(0.0, max(innerR, 0.05), r));

  // Flat styles: two opaque tones, umbra inside penumbra.
  float dIn = r - innerR;
  float dOut = r - rimR;
  vec3 colInner = mix(c0, c1, 0.20);
  vec3 colOuter = mix(c0, c1, 0.50);
  vec3 colFlat = mix(colOuter, colInner, fillw(dIn, 0.5));
  float aFlat = max(fillw(dIn, 0.5), fillw(dOut, 0.42));

  return vec4(mix(colFlat, softCol, softTheme), mix(aFlat, aSoft, softTheme));
}`,
});
