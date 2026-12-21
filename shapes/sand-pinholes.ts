import { defineShape } from '../core/define.ts';

/** A wind-scoured bank. The outermost flecks separate as the bank drains away. */
export const pinholeBank = defineShape({
  name: 'pinhole-bank',
  about: 'Scalloped sand with crosswind ripples and loose grains along its shore.',
  params: { bank: 1, ripples: 5, shift: 0, dyed: 0 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 q = uv * vec2(3.5, 1.0);
  float grit = hash21(floor(q * 32.0) + p_shift);
  float drift = vnoise(q * 2.3 + p_shift);
  float edge = vnoise(q * 8.0 - p_shift);
  float shore = length(vec2(max(abs(uv.x) - 0.63, 0.0) * 2.8, uv.y));
  float erosion = (1.0 - p_bank) * (0.16 + 0.62 * (1.0 - drift) + 0.2 * edge);
  float d = shore - (0.51 + 0.30 * drift + 0.14 * edge) * p_bank + 0.12 * (grit - 0.5) + erosion;
  float crest = sin((uv.y + 0.12 * q.x + 0.14 * sin(1.8 * q.x + p_shift) + 0.34 * drift) * p_ripples * 3.14159);
  float slope = smoothstep(-0.96, 0.96, crest + 0.25 * (edge - 0.5));
  float ridge = slope * smoothstep(0.1, 0.85, drift + 0.12 * uv.y);
  vec3 sand = mix(c1, c0, 0.63 + 0.27 * ridge);
  sand = mix(sand, c2, 0.17 * ridge + 0.35 * step(0.94, grit));
  float band = crest + 0.45 * (drift - 0.5) + 0.28 * (grit - 0.5);
  vec3 strata = mix(c1, c0, smoothstep(-0.56, -0.14, band));
  strata = mix(strata, c2, smoothstep(0.45, 0.87, band));
  sand = mix(sand, strata, p_dyed);
  sand *= 0.48 + 0.19 * ridge + 0.21 * grit + 0.18 * uv.y;
  return vec4(inked(sand, d * 2.4), fillw(d, 0.17));
}`,
});

// Select the nearest aperture analytically so the row needs just one draw per material.
const rowParams = { count: 7, pitch: 2.3, travel: 0.55, shift: 0, calm: 0, glint: 0.82 };
const rowCoords = `
  float x = uv.x * ((p_count - 1.0) * p_pitch * 0.5 + 1.0);
  float index = clamp(floor(x / p_pitch + 0.5 * p_count), 0.0, p_count - 1.0);
  float t = index / (p_count - 1.0);
  float jitter = hash21(vec2(index, p_shift));
  float start = 0.075 + p_travel * t;
  float endTime = 1.42 + 0.24 * t;
  float age = clamp((T - start) / (endTime - start), 0.0, 1.0);
  float heat = 0.12 + 0.88 * smoothstep(0.0, 0.18, age) - 0.3 * smoothstep(0.18, 0.44, age)
    + 0.16 * smoothstep(0.44, 0.68, age) - 0.86 * smoothstep(0.68, 1.0, age);
  vec2 local = vec2(x - (index - 0.5 * (p_count - 1.0)) * p_pitch, uv.y * 2.45 - 0.38 * (jitter - 0.5));
  float reach = 0.91 + 0.16 * hash21(vec2(p_shift, index));
`;

export const pinholeLip = defineShape({
  name: 'pinhole-lip',
  about: 'A row of scooped hollows with rough raised lips, steep inner walls and reflected light.',
  params: rowParams,
  glsl: `vec4 shape(vec2 uv) {
  ${rowCoords}
  float opening = smoothstep(0.0, 0.14, age) * (1.0 - smoothstep(0.76, 1.0, age));
  if (opening < 0.01) return vec4(0.0);
  vec2 v = local / (reach * opening * vec2(1.0, 0.69));
  float grit = hash21(floor(v * 16.0) + jitter);
  float wear = vnoise(v * 5.0 + jitter * 13.0);
  float r = length(v) + 0.075 * (wear - 0.5);
  float d = r - 0.78 + 0.14 * (grit - 0.5) - 0.12 * (wear - 0.5);
  float facing = clamp(0.48 + v.y - 0.4 * v.x, 0.0, 1.0);
  vec3 lip = mix(c0, c1, facing) * (0.66 + 0.4 * grit);
  vec3 wall = mix(0.16 * c0, c2, (0.18 + 0.55 * heat) * smoothstep(0.0, 0.56, -v.y));
  vec3 bowl = mix(wall, lip, smoothstep(0.46, 0.54, r));
  bowl += c2 * heat * (0.28 * halo(r, 0.42) + 0.32 * stroke(r - 0.51, 0.065));
  return vec4(inked(bowl, d), fillw(d, 0.32));
}`,
});

export const pinholeLight = defineShape({
  name: 'pinhole-light',
  about: 'Pinpoints of light with narrow vertical glints and pools of reflected radiance.',
  params: rowParams,
  glsl: `vec4 shape(vec2 uv) {
  ${rowCoords}
  float u = clamp((T - start - 0.045) / (endTime - start - 0.085), 0.0, 1.0);
  float shine = smoothstep(0.0, 0.11, u) * (1.0 - smoothstep(0.7, 1.0, u)) * (0.8 + 0.2 * heat);
  if (shine < 0.01) return vec4(0.0);
  vec2 q = local * vec2(0.54, 0.52) / (reach * shine);
  float r = length(q);
  float brightness = 0.79 + 0.24 * heat;
  float ray = abs(q.x) + abs(q.y) * 0.12 - 0.112 * p_glint * mix(heat, 0.38, p_calm);
  float d = min(r - 0.16 * brightness, ray);
  float point = fillw(d, 0.09);
  float light = halo(r, 0.48 * brightness);
  float a = max(point, EDGE > 0.2 ? light : fillw(r - 0.235 * brightness, 0.12));
  vec3 tint = mix(c0, c1, smoothstep(0.1, 0.8, light));
  return vec4(mix(tint, c2, point), a);
}`,
});
