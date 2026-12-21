import { defineShape } from '../core/define.ts';

export const frostLantern = defineShape({
  name: 'frost-lantern',
  about: 'Tapered glass under a snowy roof, with a loop handle and a pair of side rails.',
  params: { pane: 0.37, fire: 1 },
  glsl: `vec4 shape(vec2 uv) {
  float x = abs(uv.x);
  float y = uv.y;
  float w = p_pane + 0.09 * y;
  float arch = abs(length(vec2(x, y - 0.68)) - 0.18) - max(0.034, PIXEL * 0.55);
  float neck = max(x - 0.12, abs(y - 0.515) - 0.103);
  float roof = max(abs(y - 0.39) - 0.137, x - p_pane - 0.12 + 1.3 * (y - 0.26));
  float sill = max(x - p_pane - 0.028, abs(y + 0.553) - 0.065);
  float foot = max(x - p_pane + 0.045, abs(y + 0.666) - 0.055);
  float box = max(x - w, abs(y + 0.11) - 0.39);
  float d = min(min(arch, neck), min(roof, min(box, min(sill, foot))));
  float glass = max(x - w + 0.062, abs(y + 0.114) - 0.34);
  float rail = abs(x - (w - 0.074) * 0.69) - 0.018;
  float pane = fillw(max(glass, -rail), 0.12);
  float sheen = smoothstep(0.0, 0.07, x - w + 0.15);
  float heat = clamp(p_fire * (1.0 - 1.55 * length(vec2(uv.x, y + 0.15))), 0.0, 1.0);
  vec3 paint = mix(c0, c1, 0.27 * sheen + 0.6 * fillw(abs(y + 0.52) - 0.018, 0.07));
  paint = mix(paint, mix(c0, mix(c1, c2, 0.48), 0.14 + 0.86 * heat), pane);
  float snow = max(roof, 0.43 - 0.42 * x + 0.026 * sin(x * 20.0) - y);
  paint = mix(paint, mix(c1, c2, 0.8), fillw(snow, 0.14));
  return vec4(inked(paint, d * 2.4), fillw(d, 0.19));
}`,
});

export const winterWick = defineShape({
  name: 'winter-wick',
  about: 'A fluttering tongue of light with a rounded foot and a hooked tip.',
  params: { lean: 0, fire: 1 },
  glsl: `vec4 shape(vec2 uv) {
  float y = (uv.y + 0.31) / p_fire;
  float x = uv.x - p_lean * y * y;
  float d = length(vec2(x * (1.0 + max(y, 0.0) * 2.3), (y - 0.13) * 0.51)) - 0.153;
  float hot = length(vec2(x, y * 0.75)) - 0.08;
  vec3 flame = mix(c0, c1, fillw(hot, 0.08));
  return vec4(inked(flame, d * 2.7), max(fillw(d, 0.17), EDGE * 0.53 * halo(max(d, 0.0), 0.16)));
}`,
});

export const rimeStar = defineShape({
  name: 'lantern-rime-star',
  about: 'One hexagonal frost crystal with forked branches and a bright heart.',
  params: { thickness: 0.112 },
  glsl: `vec4 shape(vec2 uv) {
  float a = mod(atan(uv.y, uv.x) + 0.523599, 1.047198) - 0.523599;
  vec2 q = vec2(cos(a), abs(sin(a))) * length(uv);
  float t = max(p_thickness, PIXEL * 0.48);
  float arm = max(q.y - t, q.x - 0.88);
  vec2 twig = q - vec2(0.39, 0.0);
  vec2 v = vec2(0.68, 0.7332);
  float fork = length(twig - v * clamp(dot(twig, v), 0.0, 0.38)) - t * 0.84;
  float d = min(arm, fork);
  return vec4(inked(mix(c1, c0, smoothstep(0.16, 0.72, q.x)), 2.6 * d), fillw(d, 0.13));
}`,
});
