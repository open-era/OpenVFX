// Glazed ceramic heart face and the ripples that run across it when it is pressed. The silhouette is the implicit
// curve (x^2 + y^2 - 1)^3 - x^2 y^3 = 0, mapped into the same [-1, 1] square as the extruded solid it sits on.
import { defineShape } from '../core/define.ts';

// The heart sits inside this share of the quad, leaving a clear border around it.
const SPAN = 0.86;

const HEART = `
float heartSdf(vec2 uv) {
  vec2 p = vec2(uv.x * 1.1388, uv.y * 1.1181 + 0.1181);
  float a = p.x * p.x + p.y * p.y - 1.0;
  float f = a * a * a - p.x * p.x * p.y * p.y * p.y;
  float gx = (6.0 * p.x * a * a - 2.0 * p.x * p.y * p.y * p.y) * 1.1388;
  float gy = (6.0 * p.y * a * a - 3.0 * p.x * p.x * p.y * p.y) * 1.1181;
  return f / max(length(vec2(gx, gy)), 0.0001);
}`;

/** The glazed front face: body shading, bevel rim, glossy sheen sweep, highlight spot and the pressed dimple. */
export const heartGlaze = defineShape({
  name: 'heart-glaze',
  about: 'A glazed ceramic heart face with a rounded bevel rim, sheen sweep, highlight and a pressed dimple.',
  params: { pressX: 0, pressY: 0.22, dent: 0, dentR: 0.26, shine: -1.6, gloss: 1, bevel: 0.09, spotX: -0.4, spotY: 0.5 },
  glsl: `${HEART}
vec4 shape(vec2 uv) {
  vec2 hu = uv / ${SPAN};
  float hd = heartSdf(hu);
  float inside = fillw(hd, 0.2);
  if (inside <= 0.0) return vec4(0.0);
  float q = 1.0 - p_bevel;
  float hi = heartSdf(hu / q);
  float rim = 1.0 - smoothstep(-0.05, 0.05, hi);
  float rt = clamp(hi / max(p_bevel, 0.01), 0.0, 1.0);
  // Glazed face: soft vertical shading, glaze mottle, sheen sweep, highlight spot and the press dimple.
  float tone = clamp(0.5 + 0.42 * hu.y + 0.16 * hu.x, 0.0, 1.0);
  vec3 body = mix(c1, c0, 0.42 + 0.58 * smoothstep(0.05, 0.95, tone));
  body *= 0.95 + 0.1 * vnoise(hu * 3.4 + 2.7);
  float s = hu.x * 0.78 + hu.y * 0.62 - p_shine;
  float sheen = exp(-s * s / 0.075);
  float sq = (s + 0.27) / 0.12;
  float thin = exp(-sq * sq);
  body = mix(body, c2, clamp(p_gloss * (0.62 * sheen + 0.38 * thin), 0.0, 0.92));
  float sx = (hu.x - p_spotX) / 0.3;
  float sy = (hu.y - p_spotY) / 0.18;
  body = mix(body, c2, clamp(0.55 * p_gloss * exp(-(sx * sx + sy * sy)), 0.0, 0.85));
  vec2 pq = (hu - vec2(p_pressX, p_pressY)) * vec2(1.0, 0.93);
  float r = length(pq);
  float dq = r / (p_dentR * 0.95);
  float dim = exp(-dq * dq);
  float lq = (r - p_dentR * 1.06) / (p_dentR * 0.36);
  float lip = exp(-lq * lq);
  float dv = p_dent;
  body = mix(body, c1, clamp(0.62 * max(dv, 0.0) * dim + 0.3 * max(-dv, 0.0) * lip, 0.0, 0.88));
  body = mix(body, c2, clamp(0.85 * max(dv, 0.0) * lip + 0.3 * max(-dv, 0.0) * dim, 0.0, 0.9));
  // Rounded ceramic bevel: shade on the outer turn with a glazed highlight near the inner edge.
  vec3 rimCol = mix(c1, c0, 0.25 + 0.4 * exp(-((rt - 0.35) * (rt - 0.35)) / 0.09));
  float bq = (rt - 0.32) / 0.24;
  rimCol = mix(rimCol, c2, clamp(0.8 * p_gloss * exp(-bq * bq), 0.0, 0.85));
  rimCol = mix(rimCol, c1, 0.45 * smoothstep(0.55, 1.0, rt));
  float edgeOut = 1.0 - smoothstep(0.0, 0.06, -hd);
  rimCol = mix(rimCol, c1, 0.4 * edgeOut);
  vec3 col = mix(body, rimCol, rim);
  return vec4(inked(col, hd), inside);
}`,
});

/** Concentric ripple crests spreading from the press point over the glazed face, with a shaded trailing groove. */
export const heartRipple = defineShape({
  name: 'heart-ripple',
  about: 'Concentric glaze ripple bands spreading from a press point inside a heart outline.',
  params: { pressX: 0, pressY: 0.22, front: 0, gap: 0.28, reach: 1.5, band: 0.048, amp: 1, bevel: 0.09 },
  glsl: `${HEART}
vec4 shape(vec2 uv) {
  vec2 hu = uv / ${SPAN};
  float inside = fillw(heartSdf(hu / (1.0 - p_bevel)), 0.18);
  if (inside <= 0.0) return vec4(0.0);
  vec2 q = (hu - vec2(p_pressX, p_pressY)) * vec2(1.0, 0.94);
  float r = length(q);
  float k = floor((p_front - r) / p_gap + 0.5);
  float rk = p_front - k * p_gap;
  float life = clamp(1.0 - rk / max(p_reach, 0.001), 0.0, 1.0);
  float alive = step(0.0, k) * smoothstep(0.0, 0.1, rk) * smoothstep(0.0, 0.24, life);
  float w = p_band * (0.35 + 0.65 * life) * (0.55 + 0.55 * p_amp);
  float dC = r - rk;
  float crest = stroke(dC, w) * alive;
  float dT = r - (rk - w * 2.1);
  float trough = stroke(dT, w * 0.85) * alive;
  float haloA = EDGE * 0.5 * halo(abs(dC), w * 3.4) * alive;
  float cov = clamp(crest + trough + haloA, 0.0, 1.0);
  float age = clamp(rk / max(p_reach, 0.001), 0.0, 1.0);
  vec3 crestCol = mix(c0, c1, 0.4 + 0.55 * age);
  float face = clamp(crest / max(crest + trough + haloA, 0.0001), 0.0, 1.0);
  vec3 col = mix(c2, crestCol, face);
  if (haloA > crest + trough) col = mix(col, c1, 0.7);
  return vec4(col, cov * inside);
}`,
});
