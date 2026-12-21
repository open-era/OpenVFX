import { defineShape } from '../core/define.ts';

export const printingPlate = defineShape({
  name: 'ink-printing-plate',
  about: 'Chamfered steel with a thin lower lip, corner fasteners and brushed reflections.',
  params: { polish: 0.72, seed: 1, travel: 0, tint: 0 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 q = vec2(uv.x - 0.05 * uv.y, uv.y - 0.04);
  vec2 a = abs(q);
  float top = max(max(a.x - 0.9, a.y - 0.81), (a.x + a.y - 1.62) * 0.7);
  float d = max(max(a.x - 0.9, abs(q.y + 0.045) - 0.855), (a.x + abs(q.y + 0.045) - 1.665) * 0.7);
  float v = q.x - 0.46*q.y - 0.12*p_travel;
  float gleam = 1.0 - smoothstep(0.04, 0.38, abs(v + 0.45));
  gleam += 0.78 * (1.0 - smoothstep(0.05, 0.27, abs(v - 0.71)));
  float grain = vnoise(vec2(q.x * 3.0 + p_seed, q.y * 158.0));
  float shade = 0.49 + p_polish * (0.35 * gleam + 0.19 * (grain - 0.5) - 0.12 * v);
  if (EDGE < 0.2) shade = floor(shade * 7.0 + 0.5) / 7.0;
  vec3 base = mix(c0, c1, 0.38);
  vec3 alloy = mix(base, c2, 0.58);
  float value = max(0.01, (alloy.r + 2.0*alloy.g + alloy.b) * 0.25);
  vec3 steel = mix(vec3(value), alloy, 0.12) * inversesqrt(value);
  alloy = mix(steel * (1.35 - 0.35 * value), mix(base, c2, 0.16), p_tint);
  vec3 metal = alloy * shade;
  if (top > -0.032) metal = alloy * (q.y > 0.0 ? 1.12 : 0.86);
  if (top > 0.0) metal = alloy * (0.18 + 0.16 * gleam);
  vec2 bolt = (a - vec2(0.795,0.67)) * vec2(1.0,0.68);
  float rim = length(bolt);
  if (rim < 0.044) metal = alloy * (rim > 0.034 ? 0.16 : 0.72 + 6.0 * bolt.y);
  if (rim < 0.028 && abs(bolt.y + 0.55 * bolt.x) < 0.007) metal *= 0.21;
  return vec4(inked(metal, d * 2.3), fillw(d, 0.055));
}`,
});

export const wipedInk = defineShape({
  name: 'ink-plate-film',
  about: 'An advancing wet edge deposits a curved, striated film with broken reflections along the drag lines.',
  params: { seed: 1, travel: 0, spread: 0.52, count: 21, pressure: 0.66, bend: 0.09, tint: 0, sheen: 0 },
  glsl: `vec4 shape(vec2 uv) {
  float x = uv.x - 0.05 * uv.y;
  float y = uv.y - 0.04 - p_bend * (0.5 - 1.8*x*x + 0.53*x);
  float h = y / (p_spread * (1.0 - 0.13*x));
  // Sample in plate coordinates: scratches stay put as the ink moves past them.
  float lane = (h + 1.0) * 0.5 * p_count + p_seed;
  float drag = vnoise(vec2(x * 1.6 + p_seed, lane * 2.3));
  float tooth = vnoise(vec2(p_seed, lane * 1.2));
  float tail = -0.81 + 0.11*h*h + 0.13 * (tooth - 0.5);
  float end = 0.8 - 0.085*h*h + 0.17 * (drag - 0.5);
  float front = mix(-1.0, end, p_travel) + 0.12 * h * (1.0 - p_travel);
  float flank = (abs(h) - 0.95 + 0.13 * (drag - 0.5)) * p_spread;
  float skips = (0.51 - 0.64*p_pressure + 0.21*abs(h) - drag) * 0.24;
  float bounds = max(abs(uv.y - 0.04) - 0.754, abs(x) + abs(uv.y - 0.04) - 1.55);
  float d = max(bounds, max(max(tail - x, x - front), max(flank, skips)));
  float wet = 1.0 - smoothstep(0.0, 0.26, front - x);
  vec3 pigment = mix(c1, c0, 0.22 + 0.54 * drag);
  pigment = mix(pigment, c2, 0.16 * tooth);
  pigment *= mix(0.14 + 0.24 * (1.0 - drag) + 0.12 * wet, 0.9, p_tint);
  if (p_sheen > 0.5) {
    float streak = abs(tooth - 0.67) - (0.035 + 0.0015*p_count) * (1.0 - 0.45*x);
    float edge = abs(front - x - 0.028) - max(0.012, 0.45*PIXEL);
    float highlight = min(max(streak, 0.5 - drag), max(edge, 0.33 - drag));
    float shine = max(d, highlight);
    vec3 reflection = mix(c0, c1, tooth) * (0.44 + 0.28 * drag);
    reflection = mix(reflection, c2, 0.56 * wet);
    return vec4(reflection, fillw(shine, 0.023));
  }
  return vec4(inked(pigment, d * 4.0), fillw(d, 0.026));
}`,
});
