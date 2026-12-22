import { defineShape } from '../core/define.ts';

export const healthCell = defineShape({
  name: 'health-cell',
  about: 'A clipped-corner meter socket or its glossy, live insert.',
  params: { hollow: 0, pulse: 0, rim: 0.16, shade: 1 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 a = abs(uv);
  float d = max(max(a.x, a.y) - 0.87, (a.x + a.y - 1.51) * 0.7071);
  if (p_hollow > 0.5) {
    float band = abs(d + p_rim * 0.5) - p_rim * 0.5;
    vec3 metal = mix(c0, c1, smoothstep(0.3, 0.72, uv.y));
    return vec4(inked(metal * p_shade, band), fillw(band, p_rim));
  }
  float bevel = smoothstep(-0.74, -0.43, uv.y) * 0.48 + 0.52;
  float gleam = fillw(abs(uv.y - 0.52) - 0.095, 0.12) * fillw(a.x - 0.59, 0.13);
  vec3 face = mix(c1, c0, bevel);
  face = mix(face, c2, 0.28 * p_pulse + 0.62 * gleam);
  return vec4(inked(face * p_shade, d), fill(d));
}`,
});

export const healthSocketRow = defineShape({
  name: 'health-socket-row',
  about: 'A row of hollow clipped-corner meter sockets matching individual health cells.',
  params: { count: 5, step: 0.58, quadHW: 1.5, rim: 0.29, open: 1, shade: 1 },
  glsl: `vec4 shape(vec2 uv) {
  if (p_open < 0.02) return vec4(c0, 0.0);
  float wx = uv.x * p_quadHW;
  float n = floor(p_count + 0.5);
  float best = 9.0;
  float bestY = 0.0;
  for (int i = 0; i < 7; i++) {
    if (float(i) < n) {
      float cx = (float(i) - (n - 1.0) * 0.5) * p_step;
      float lx = (wx - cx) / max(0.01, p_step * 0.5 * p_open);
      float ly = uv.y / max(0.01, p_open);
      vec2 a = abs(vec2(lx, ly));
      float d = max(max(a.x, a.y) - 0.87, (a.x + a.y - 1.51) * 0.7071);
      float band = abs(d + p_rim * 0.5) - p_rim * 0.5;
      if (band < best) { best = band; bestY = ly; }
    }
  }
  vec3 metal = mix(c0, c1, smoothstep(0.3, 0.72, bestY));
  return vec4(inked(metal * p_shade, best), fillw(best, p_rim));
}`,
});

export const healthEmblem = defineShape({
  name: 'health-emblem',
  about: 'A heart with two round lobes, a pointed base and an inset reflection.',
  params: { shade: 1 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 q = vec2(abs(uv.x), uv.y - 0.17);
  vec2 delta = q - vec2(0.33, 0.0);
  float d = (q.y < 0.0 && delta.x + delta.y < 0.0)
    ? (delta.x - delta.y) * 0.7071 - 0.467
    : length(delta) - 0.467;
  float shine = fillw(length(uv - vec2(-0.41, 0.36)) - 0.107, 0.13);
  vec3 body = mix(c1, c0, smoothstep(-0.67, -0.18, uv.y));
  return vec4(inked(mix(body, c2, shine) * p_shade, d), fill(d));
}`,
});

export const pipPointers = defineShape({
  name: 'pip-pointers',
  about: 'Matched chevrons converging on a single meter cell.',
  params: { reach: 0.5, shade: 1 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 a = abs(uv);
  float d = max(abs(a.y - p_reach - 0.29 * a.x) - 0.083, a.x - 0.76);
  return vec4(inked(mix(c0, c1, smoothstep(0.15, 0.75, a.x)) * p_shade, d * 2.0), fillw(d, 0.15));
}`,
});
