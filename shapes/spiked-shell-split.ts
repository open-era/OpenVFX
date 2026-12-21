import { defineShape } from '../core/define.ts';

// Both valves use the same fracture in unsided coordinates, so their teeth interlock.
export const burrValve = defineShape({
  name: 'burr-valve',
  about: 'A broken hemisphere with fluted thorns, a saw-cut lip and a pale inner rind.',
  params: { side: 1, spines: 8, thorn: 0.24, phase: 0, opening: 0, crack: 0 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 q = vec2(uv.x * p_side, uv.y);
  float r = length(q);
  float a = atan(q.y, max(0.001, q.x));
  float cell = (a / 3.141593 + 0.5) * p_spines;
  float flank = fract(cell) - 0.5;
  float point = max(0.0, 1.0 - abs(flank) * 2.5);
  float spike = point * p_thorn * (0.85 + 0.15 * sin(floor(cell) * 3.7 + p_phase));
  float edge = r - 0.665 - spike;
  float tooth = abs(fract(q.y * 3.45 + p_phase) - 0.5) - 0.25;
  float cut = q.x - p_side * (0.26 * tooth + 0.028 * sin(14.0 * q.y));
  float rim = sqrt(max(0.0, 0.442 - q.y * q.y));
  float front = smoothstep(0.64 - p_crack * 1.55, 0.79 - p_crack * 1.55, q.y);
  float d = max(edge, -cut - 0.19 * rim * p_opening - 0.035 * (1.0 - front));
  float z = sqrt(max(0.0, 1.0 - dot(q, q) / 0.442));
  float sun = clamp(dot(vec3(uv / 0.665, z), vec3(-0.46, 0.67, 0.58)), 0.0, 1.0);
  float ridge = smoothstep(0.14, 0.52, r) * point;
  float grain = vnoise(q * 13.0 + p_phase);
  vec3 skin = mix(c1, c0, clamp(0.12 + 0.65 * sun + 0.3 * ridge + 0.19 * grain, 0.0, 1.0));
  skin = mix(skin, c2, smoothstep(0.46, 0.89, r) * point * (0.36 + 0.58 * step(0.0, flank)));
  float line = 0.042 + p_opening * rim * 0.32;
  vec3 lip = mix(c1, c2, 0.4 + 0.6 * smoothstep(0.0, line, cut));
  skin = mix(skin, lip, front * (1.0 - smoothstep(line, line + 0.022, cut)));
  return vec4(inked(skin, d * 1.65), fillw(d, 0.22));
}`,
});

export const mossCushion = defineShape({
  name: 'burr-moss-cushion',
  about: 'An uneven mat of overlapping moss hummocks flecked with tiny spore tips.',
  params: { phase: 1 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 p = uv * vec2(8.0, 3.2) + p_phase;
  float clump = vnoise(p);
  float speck = vnoise(p * 4.0);
  float d = length(uv) - 0.73 - 0.27 * (clump - 0.4) - 0.13 * (speck - 0.45);
  float top = smoothstep(-0.45, 0.35, uv.y + clump * 0.45);
  vec3 moss = mix(c1, c0, 0.18 + top * 0.45 + clump * 0.33);
  moss = mix(moss, c2, smoothstep(0.58, 0.86, speck) * (0.28 + 0.72 * top));
  return vec4(inked(moss, d * 1.6), fillw(d, 0.12));
}`,
});
