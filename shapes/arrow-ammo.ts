import { defineShape } from '../core/define.ts';

// A broadhead, split vanes and a nock. All three share a sheared shaft axis.
export const quiverArrow = defineShape({
  name: 'quiver-arrow',
  about: 'A faceted arrow with an empty outline in place of a spent shot.',
  params: { loaded: 1, lean: 0.15, shaft: 0.064, head: 0.24, shine: 0.5 },
  glsl: `vec4 shape(vec2 uv) {
  float y = uv.y;
  float x = uv.x * 0.56 - p_lean * y;
  float a = abs(x);
  float w = max(PIXEL * 0.54, p_shaft);
  float blade = max((a - p_head * (0.8 - y) / 0.48) * 0.88, 0.42 - y - 0.1 * a / p_head);
  float shaft = max(a - w, abs(y + 0.082) - 0.538);
  float vane = max(max(a - 0.76 * p_head, -0.385 - a * 0.95 - y), y + 0.24 + a * 0.95);
  vane = min(vane, max(max(a - 0.76 * p_head, -0.61 - a * 0.95 - y), y + 0.46 + a * 0.95));
  float d = min(blade, min(shaft, vane));
  if (p_loaded < 0.5) {
    float guide = max(a, abs(y + 0.045) - 0.37);
    float shell = min(abs(blade + 0.012), guide);
    float notch = max(a - 0.14, abs(y + 0.41 + a * 0.95));
    return vec4(c1, stroke(min(shell, notch), 0.046));
  }
  vec3 metal = mix(c0, c2, smoothstep(-0.012, 0.012, -x));
  vec3 paint = mix(c1, c0, smoothstep(-0.53, 0.26, y));
  if (blade < shaft && blade < vane) paint = metal;
  if (vane < shaft && vane < blade) paint = mix(c1, c2, step(-0.42, y + a * 0.95));
  float shine = p_shine * (1.0 - smoothstep(0.0, 0.19, abs(y - 0.54 + x * 0.6)));
  paint = mix(paint, c2, shine * 0.76);
  float body = fillw(d, 0.16);
  float aura = EDGE * (0.46 + 0.34 * p_shine) * halo(max(d, 0.0), 0.13);
  return vec4(mix(c0, inked(paint, d * 2.1), body), max(body, aura));
}`,
});

export const quiverSocket = defineShape({
  name: 'quiver-socket',
  about: 'A bevelled count marker that shortens to a dash for each spent arrow.',
  params: { count: 6, ammo: 4, height: 1 },
  glsl: `vec4 shape(vec2 uv) {
  if (p_height <= 0.0) return vec4(c0, 0.0);
  float slot = (uv.x + 1.0) * 0.5 * p_count;
  float x = (fract(slot) - 0.5) / 0.43;
  float y = uv.y / p_height;
  float d = max(abs(x - y * 0.12) - 0.79, abs(y) - 0.52);
  if (floor(slot) >= p_ammo) return vec4(c1, fill(max(abs(x) - 0.22, abs(y) - 0.34)));
  return vec4(mix(c0, c1, smoothstep(-0.44, 0.58, y)), fill(d));
}`,
});

export const quiverGlint = defineShape({
  name: 'quiver-glint',
  about: 'A narrow glint reflecting off a loaded point.',
  params: { count: 6, ammo: 4, stagger: 0.14, start: 0, reach: 0.19, spacing: 0.66, calm: 0 },
  glsl: `vec4 shape(vec2 uv) {
  float slot = (uv.x + 1.0) * 0.5 * p_count;
  float i = floor(slot);
  float wave = 0.5 + 0.5 * cos(6.2831853 * (U - p_start - i * p_stagger));
  float shine = mix(pow(max(0.0, wave), 6.0), 0.35, p_calm);
  float radius = min(0.44 * p_spacing, p_reach * (0.18 + 1.1 * shine));
  vec2 q = abs(vec2((fract(slot) - 0.5) * p_spacing, uv.y * 0.36)) / max(radius, 0.001);
  float d = min(q.x, q.y) + 0.16 * max(q.x, q.y) - 0.126;
  float a = max(fillw(d, 0.12), EDGE * halo(length(q), 0.46));
  float mask = (1.0 - smoothstep(0.64, 0.94, length(q))) * (1.0 - step(p_ammo, i));
  return vec4(mix(c0, c1, smoothstep(0.04, 0.67, length(q))), a * mask);
}`,
});
