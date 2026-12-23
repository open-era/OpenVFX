import { defineShape } from '../core/define.ts';

/** The travelling glossy highlight: a curved oval sheen with a hot core streak and soft bloom. */
export const domeSheen = defineShape({
  name: 'dome-sheen',
  about: 'A curved glossy highlight oval with a hot core streak, thin streak lines and a soft bloom.',
  params: { bend: 0.2, phase: 0, time: 0 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 q = uv;
  q.y += p_bend * (q.x * q.x - 0.25);
  float rx = 0.6;
  float ry = 0.34;
  vec2 e = vec2(q.x / rx, q.y / ry);
  float el = length(e);
  float d = (el - 1.0) * min(rx, ry);
  float body = fillw(d, 0.55);
  vec2 hc = vec2((q.x - 0.05) / 0.4, (q.y + 0.04) / (ry * 0.42));
  float hd = (length(hc) - 1.0) * min(0.4, ry * 0.42);
  float hot = fillw(hd, 0.5);
  float st = 0.5 + 0.5 * cos((q.x * 3.4 - q.y * 8.5) * 2.0 + p_phase);
  float streak = pow(st, 6.0) * (1.0 - smoothstep(0.25, 1.05, el));
  float lead = smoothstep(-0.95, 0.35, q.x);
  vec3 rgb = mix(c2, c1, smoothstep(0.0, 0.75, 1.0 - el * 0.72));
  rgb = mix(rgb, c0, clamp(hot * 0.95 + 0.32 * streak, 0.0, 1.0));
  float cov = body;
  if (EDGE >= 0.2) {
    float soft = body * (0.5 + 0.38 * lead);
    float bloom = EDGE * 0.4 * halo(max(d, 0.0), 0.14) * (0.4 + 0.6 * lead);
    cov = clamp(soft + bloom, 0.0, 1.0);
  }
  float border = 1.0 - smoothstep(0.58, 0.88, max(abs(uv.x), abs(uv.y)));
  return vec4(rgb, cov * border);
}`,
});

/** The glint star riding the highlight: a long lens streak with a short cross spike and hot hub. */
export const domeFlare = defineShape({
  name: 'dome-flare',
  about: 'A four-point glint star with a long streak, a short cross spike, a hot hub and a soft halo.',
  params: { long: 0.66, short: 0.5, waist: 0.06, hub: 0.14, halo: 0.32 },
  glsl: `vec4 shape(vec2 uv) {
  float ax = abs(uv.x);
  float ay = abs(uv.y);
  float wx = p_waist * max(0.0, 1.0 - ax / p_long);
  float wy = p_waist * 0.8 * max(0.0, 1.0 - ay / p_short);
  float dx = max(ay - wx, ax - p_long);
  float dy = max(ax - wy, ay - p_short);
  float d = min(min(dx, dy), length(uv) - p_hub);
  float r = length(uv);
  float cov = fillw(d, 0.3);
  float t = clamp(max(ax / p_long, ay / p_short), 0.0, 1.0);
  vec3 rgb = mix(c0, c1, smoothstep(0.05, 0.45, t));
  rgb = mix(rgb, c2, smoothstep(0.45, 0.95, t));
  rgb = mix(rgb, c0, 1.0 - smoothstep(0.0, 0.3, r));
  float fog = step(0.2, EDGE) * EDGE * 0.55 * halo(r, p_halo);
  return vec4(rgb, max(cov, fog));
}`,
});
