import { defineShape } from '../core/define.ts';

export const hungerBadge = defineShape({
  name: 'hunger-badge',
  about: 'A round warning medallion with a deep gradient plate, a glowing inner ring and a lit warning rim.',
  params: { heat: 0 },
  glsl: `vec4 shape(vec2 uv) {
  float r = length(uv);
  float d = r - 0.82;
  float g = clamp(uv.y * 0.5 + 0.5, 0.0, 1.0);
  vec3 plate = mix(c0 * 0.50, c0, smoothstep(0.05, 0.72, g));
  float bezel = smoothstep(0.22, 0.42, r) * (1.0 - smoothstep(0.60, 0.668, r));
  plate = mix(plate, c1, 0.72 * bezel * (0.62 + 0.38 * p_heat));
  plate *= 1.0 - 0.22 * smoothstep(0.34, 0.645, r);
  float innerW = max(0.013, 0.5 * PIXEL);
  float inner = abs(r - 0.618) - innerW;
  plate = mix(plate, c0 * 0.34, 0.7 * fillw(inner, 0.035));
  float grooveW = max(0.013, 0.55 * PIXEL);
  float groove = abs(r - 0.668) - grooveW;
  plate = mix(plate, c0 * 0.34, fillw(groove, 0.03));
  float crown = 1.0 - smoothstep(0.0, 0.07, abs(r - 0.75));
  vec3 rim = mix(c2 * 0.58, c2, 0.45 + 0.55 * crown);
  rim = mix(rim, c2, 0.35 * smoothstep(0.15, 0.9, g) * (0.45 + 0.55 * p_heat));
  rim = mix(rim, c1, 0.24 * smoothstep(0.35, 0.95, g));
  rim = mix(rim, c1, 0.22 * p_heat * fillw(abs(r - 0.752) - max(0.014, 0.45 * PIXEL), 0.03));
  float inRim = fillw(0.682 - r, 0.05);
  vec3 col = mix(plate, rim, inRim);
  return vec4(inked(col, d), fillw(d, 0.35));
}`,
});

export const hungerBowl = defineShape({
  name: 'hunger-bowl',
  about: 'A steaming-meal bowl: a round bowl with a lip, a striped band and a heaped mound of food.',
  params: { heap: 0.6 },
  glsl: `vec4 shape(vec2 uv) {
  float bd = length(uv - vec2(0.0, -0.08)) - 0.60;
  float body = max(bd, uv.y + 0.06);
  float rl = length(vec2(max(abs(uv.x) - 0.63, 0.0), uv.y + 0.10)) - 0.055;
  float ry = 0.14 + 0.30 * p_heap;
  float heap = (length(vec2(uv.x / 0.52, (uv.y + 0.10) / ry)) - 1.0) * 0.40;
  heap = max(heap, -0.14 - uv.y);
  float bump = 0.11 + 0.10 * ry;
  heap = min(heap, length(uv - vec2(-0.23, -0.10 + 0.56 * ry)) - bump);
  heap = min(heap, length(uv - vec2( 0.23, -0.10 + 0.56 * ry)) - bump);
  heap = min(heap, length(uv - vec2( 0.00, -0.10 + 0.80 * ry)) - (bump + 0.012));
  vec3 heapCol = mix(c0 * 0.86, c2, 0.30 + 0.45 * smoothstep(-0.04, 0.28, uv.y));
  heapCol = mix(heapCol, c1, 0.30 * fillw(length(uv - vec2(-0.16, 0.06)) - 0.12, 0.1));
  vec3 bowlCol = mix(c0, c0 * 0.58, (1.0 - smoothstep(-0.62, -0.10, uv.y)));
  float band = abs(uv.y + 0.36) - 0.048;
  bowlCol = mix(bowlCol, c1, fillw(max(band, max(bd + 0.055, 0.0)), 0.05));
  float sheen = length(vec2((uv.x + 0.34) * 1.5, uv.y + 0.31)) - 0.095;
  bowlCol = mix(bowlCol, c2, 0.42 * fillw(sheen, 0.09));
  vec3 rimCol = mix(mix(c2, c0, 0.42), c2, smoothstep(-0.155, -0.075, uv.y));
  float mRim = fillw(rl, 0.16);
  float mBody = fillw(body, 0.25) * (1.0 - mRim);
  vec3 col = heapCol;
  col = mix(col, bowlCol, mBody);
  col = mix(col, rimCol, mRim);
  float d = min(body, min(rl, heap));
  return vec4(inked(col, d), fillw(d, 0.45));
}`,
});

export const hungerSteam = defineShape({
  name: 'hunger-steam',
  about: 'Three curling wisps of steam rising above the bowl, warm at the foot and bright at the tip.',
  params: { puff: 0.3, reach: 0.68 },
  glsl: `float wisp(vec2 uv, float x0, float y0, float h, float amp, float freq, float phase, float w) {
  float t = clamp((uv.y - y0) / max(h, 1e-4), 0.0, 1.0);
  float cx = x0 + amp * sin(uv.y * freq + phase);
  float end = max(max(y0 - uv.y, uv.y - (y0 + h)), 0.0);
  return length(vec2((uv.x - cx) * 0.95, end)) - w * (0.45 + 0.55 * sin(3.1415927 * t));
}
vec4 shape(vec2 uv) {
  float h = 0.50 * p_reach + 0.05 * p_puff;
  float w = 0.85 + 0.35 * p_puff;
  float d = wisp(uv, -0.25, 0.34, h, 0.060, 11.0, 0.5, 0.066 * w);
  d = min(d, wisp(uv, 0.25, 0.36, h * 0.92, 0.064, 10.0, 2.6, 0.062 * w));
  d = min(d, wisp(uv, 0.0, 0.44, h * 0.72, 0.052, 12.0, 4.3, 0.054 * w));
  float lift = smoothstep(0.34, 0.86, uv.y);
  vec3 col = mix(c1, c0, 0.15 + 0.85 * lift);
  return vec4(col, fillw(d, 0.30));
}`,
});

export const hungerRing = defineShape({
  name: 'hunger-ring',
  about: 'A warning ripple ring with a hot inner edge, widening and thinning as it travels outward.',
  params: { radius: 0.78, width: 0.08 },
  glsl: `vec4 shape(vec2 uv) {
  float r = length(uv);
  float d = abs(r - p_radius) - p_width * 0.5;
  float gl = smoothstep(0.0, 0.03, p_width);
  float a = max(fillw(d, max(p_width, 0.02)), EDGE * 0.28 * gl * halo(max(d, 0.0), p_width * 1.4 + 0.02));
  float t = clamp((p_radius - r) / max(p_width, 1e-4) + 0.5, 0.0, 1.0);
  vec3 col = mix(c0, c1, 0.30 * t);
  float inkD = d * max(1.0, 0.12 / max(p_width, 1e-4));
  return vec4(inked(col, inkD), a);
}`,
});

export const hungerRays = defineShape({
  name: 'hunger-rays',
  about: 'Short rounded warning rays radiating from the badge like an alarm burst.',
  params: { rays: 8, inner: 0.66, length: 0.11, extra: 0, width: 0.042, turn: 0 },
  glsl: `vec4 shape(vec2 uv) {
  float r = length(uv);
  float a = atan(uv.y, uv.x) + p_turn;
  float stepA = 6.2831853 / max(p_rays, 3.0);
  float local = mod(a + stepA * 0.5, stepA) - stepA * 0.5;
  float r0 = p_inner;
  float r1 = p_inner + p_length + p_extra;
  float mid = (r0 + r1) * 0.5;
  float halfLen = (r1 - r0) * 0.5;
  vec2 q = vec2(abs(r - mid) - halfLen, r * local);
  float d = length(vec2(max(q.x, 0.0), q.y)) - p_width;
  float along = clamp((r - r0) / max(r1 - r0, 1e-4), 0.0, 1.0);
  vec3 col = mix(c0, c1, 0.05 + 0.28 * along);
  float inkD = d * max(1.0, 0.10 / max(p_width, 1e-4));
  return vec4(inked(col, inkD), fillw(d, 0.16));
}`,
});
