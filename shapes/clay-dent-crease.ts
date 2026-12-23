import { defineShape } from '../core/index.ts';

// A soft pillow of clay seen from above. Its rolled edge catches a lit rim and a shaded side wall sits below.
export const claySlab = defineShape({
  name: 'clay-slab',
  about: 'A soft rounded-square pillow of clay with a rolled edge, a lit top and a thick shaded side wall.',
  params: { thick: 0.08, grain: 1, salt: 0 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 q = vec2(uv.x, uv.y + 0.03);
  float rough = vnoise(q * 5.2 + PLAY * 13.0 + p_salt * 7.0) - 0.5;
  float wob = 0.016 * rough + 0.011 * sin(6.0 * q.x + p_salt * 5.0) * sin(5.4 * q.y + 1.3);
  float r = pow(pow(abs(q.x) / 0.86, 4.0) + pow(abs(q.y) / 0.85, 4.0), 0.25) + wob;
  vec2 qs = q + vec2(0.0, p_thick);
  float rs = pow(pow(abs(qs.x) / 0.85, 4.0) + pow(abs(qs.y) / 0.86, 4.0), 0.25) + wob;
  float top = (r - 1.0) * 0.85;
  float side = (rs - 1.0) * 0.85;
  float d = min(top, side);
  float light = clamp(0.52 + 0.76 * q.y - 0.38 * q.x + 0.42 * rough, 0.0, 1.0);
  vec3 topCol = light > 0.5 ? mix(c0, c2, (light - 0.5) * 1.6) : mix(c0, c1, (0.5 - light) * 1.25);
  float slope = smoothstep(-0.18, 0.0, top);
  vec3 edge = mix(c1 * 0.55, c2, light * light);
  vec3 face = mix(topCol, edge, slope * 0.72);
  float depth = clamp((q.y + p_thick + 0.72) / p_thick, 0.0, 1.0);
  vec3 wall = mix(c1 * 0.4, c1 * 0.95, 0.35 + 0.65 * light);
  wall *= mix(1.0, 0.66, depth);
  vec3 col = mix(face, wall, smoothstep(-0.006, 0.004, top));
  float swirl = sin((q.x * 2.6 + q.y * 1.7 + 0.35 * sin(q.y * 4.0 + p_salt * 6.0)) * 3.4);
  col *= 1.0 + 0.045 * swirl * (1.0 - smoothstep(-0.05, 0.0, top));
  vec2 cell = q * vec2(23.0, 27.0) + p_salt * 11.0;
  float fleck = hash21(floor(cell));
  vec2 pore = fract(cell) - 0.5;
  float pits = fillw(length(pore) - 0.15, 0.1) * step(0.83, fleck);
  float gr = vnoise(q * 72.0 + p_salt * 9.0) - 0.5;
  col *= 1.0 + p_grain * (0.24 * gr - 0.5 * pits);
  return vec4(inked(col, d), fillw(d, 0.24));
}`,
});

// A pressed hollow whose cross-section narrows from a round bowl into a sharp crease with squeezed-up lips.
export const clayFold = defineShape({
  name: 'clay-fold',
  about: 'A rounded clay dent that narrows into a sharp crease with raised lips, lit by its own height.',
  params: { press: 1, fold: 0, len: 0.52, wide: 0.5, narrow: 0.15, depth: 0.9, lip: 0.8, grain: 1, bend: 0, salt: 0 },
  glsl: `float foldSurf(vec2 q) {
  float a = max(p_len, 0.001);
  float fold = clamp(p_fold, 0.0, 1.0);
  float b = max(mix(p_wide, p_narrow, fold), 0.001);
  float qx = q.x;
  float qy = q.y - p_bend * max(0.0, 1.0 - (qx * qx) / (a * a));
  float k = max(0.0, 1.0 - (qx * qx) / (a * a));
  float f = (qx * qx) / (a * a) + (qy * qy) / (b * b) - 1.0;
  vec2 gr = vec2(2.0 * qx / (a * a), 2.0 * qy / (b * b));
  float sd = f / max(length(gr), 0.0001);
  float press = clamp(p_press, 0.0, 1.0);
  if (sd < 0.0) {
    float w = max(b * sqrt(k), 0.0001);
    float t = clamp(qy / w, -1.0, 1.0);
    float bowl = (1.0 - t * t) * (1.0 - t * t);
    float crease = pow(max(1.0 - abs(t), 0.0), 1.32);
    return -p_depth * press * k * k * mix(bowl, crease, fold);
  }
  float lw = max(0.17 * (0.55 + 0.45 * p_lip), 0.001);
  float u = clamp(sd / lw, 0.0, 1.0);
  float mid = 0.3 + 0.7 * exp(-(qx * qx) / (0.3 * a * a));
  float amp = p_lip * press * mix(0.05, 0.16, fold) * mid;
  float uu = u * u * (3.0 - 2.0 * u);
  return amp * uu;
}
vec4 shape(vec2 uv) {
  float a = max(p_len, 0.001);
  float fold = clamp(p_fold, 0.0, 1.0);
  float b = max(mix(p_wide, p_narrow, fold), 0.001);
  float qx = uv.x;
  float qy = uv.y - p_bend * max(0.0, 1.0 - (qx * qx) / (a * a));
  float k = max(0.0, 1.0 - (qx * qx) / (a * a));
  float f = (qx * qx) / (a * a) + (qy * qy) / (b * b) - 1.0;
  vec2 gr = vec2(2.0 * qx / (a * a), 2.0 * qy / (b * b));
  float sd = f / max(length(gr), 0.0001);
  float lw = max(0.17 * (0.55 + 0.45 * p_lip), 0.001);
  float e = 0.005;
  float hC = foldSurf(uv);
  float hX = foldSurf(uv + vec2(e, 0.0));
  float hY = foldSurf(uv + vec2(0.0, e));
  vec3 n = normalize(vec3(-(hX - hC) / e, -(hY - hC) / e, 1.0));
  float diff = dot(n, vec3(-0.484, 0.689, 0.540));
  float lum = clamp(0.5 + (diff - 0.540) * 1.28, 0.0, 1.0);
  vec3 col = mix(c1 * 0.62, c0, smoothstep(0.0, 0.52, lum));
  col = mix(col, c2, smoothstep(0.52, 1.0, lum) * 0.92);
  float press = clamp(p_press, 0.0, 1.0);
  if (sd < 0.0) {
    float w = max(b * sqrt(k), 0.0001);
    float t = clamp(qy / w, -1.0, 1.0);
    float depthN = clamp(-hC / max(p_depth * press, 0.001), 0.0, 1.0);
    col = mix(col, c1 * 0.55, 0.30 * depthN);
    float line = (1.0 - smoothstep(0.0, 0.22, abs(t))) * fold;
    col = mix(col, c1 * 0.42, 0.56 * line * press);
  } else {
    float u = clamp(sd / lw, 0.0, 1.0);
    float crest = u * u * (3.0 - 2.0 * u);
    col = mix(col, c2, 0.46 * crest * smoothstep(0.4, 0.85, lum));
  }
  float gv = vnoise(uv * 46.0 + PLAY * 21.0 + p_salt * 5.0) - 0.5;
  col *= 1.0 + p_grain * 0.22 * gv;
  return vec4(col, fillw(sd - lw, 0.3));
}`,
});
