import { defineShape } from '../core/define.ts';

export const notePane = defineShape({
  name: 'note-pane',
  about: 'Bevelled glass with two reflected window bars passing over its face.',
  params: { sweep: 0, bevel: 0.03 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 edge = abs(uv) - vec2(0.90, 0.69);
  float d = length(max(edge, vec2(0.0))) + min(max(edge.x, edge.y), 0.0) - 0.035;
  float band = uv.x - 0.48 * uv.y - p_sweep;
  float light = max(fillw(abs(band) - 0.078, 0.12), fillw(abs(band - 0.14) - 0.018, 0.04));
  float rim = stroke(d + 0.5 * p_bevel, p_bevel);
  float inner = stroke(d + 1.85 * p_bevel, 0.009);
  float facet = smoothstep(-0.38, 0.35, uv.y - uv.x + 0.45 * sin(uv.x * 6.0));
  vec3 tint = mix(c0, c1, facet);
  vec3 glass = mix(tint, c2, 0.72 * max(light, inner));
  float coverage = max(rim, inner * 0.8);
  if (EDGE > 0.2) {
    coverage = max(coverage, 0.115 + 0.23 * light);
  } else {
    coverage = max(coverage, light * fillw(d + p_bevel * 2.6, 0.1));
  }
  return vec4(mix(glass, tint, rim), fillw(d, 0.18) * coverage);
}`,
});

// Each leaf rotates around a vertical score. Invert the orthographic projection
// at the fragment to keep the fibres, torn edges and writing fixed on the stock.
export const tornLeaf = defineShape({
  name: 'torn-leaf',
  about: 'A scored section of a torn note, seen at a changing angle above glass.',
  params: { side: 0, angle: 0, grain: 0, rip: 1, height: 0.44, shadow: 0, pitch: 0.33 },
  glsl: `vec4 shape(vec2 uv) {
  float side = p_side;
  float wing = abs(side);
  float lift = sin(p_angle);
  float reach = cos(p_angle);
  float axis = 0.255;
  float proj = reach + lift * mix(-0.12, 0.095, p_shadow) * side;
  float span = max(abs(proj), 0.002);
  float t = (uv.x * side - axis) * sign(proj) / span;
  float z = clamp(t, 0.0, 0.51) * lift;
  float x = mix(uv.x, side * (axis + t), wing);
  float y = uv.y - z * mix(p_pitch, -0.18, p_shadow) + p_shadow * 0.021;
  float h = p_height;
  float k = p_grain;
  float grain = vnoise(vec2(x * 64.0, k));
  float cut = 0.10 * vnoise(vec2(x * 8.0, k)) + 0.058 * grain;
  cut += 0.105 * max(0.0, 1.0 - abs(x - 0.39) * 8.5);
  float bottom = -h - 0.045 + p_rip * cut;
  float top = h - p_rip * (0.042 * vnoise(vec2(x * 18.0, k + 3.0)) + 0.016 * grain);
  float bite = max(0.0, 1.0 - abs(y + 0.085 * side) * 9.0);
  float border = 0.50 - p_rip * (0.044 * vnoise(vec2(y * 35.0, k)) + 0.095 * bite);
  float dx = mix(abs(x) - axis - 0.002, max(-t - 0.003, t - border) * span, wing);
  float dy = max(bottom - y, y - top);
  float d = max(dx, dy);
  float mask = fillw(d, 0.13) * mix(1.0, smoothstep(0.003, 0.032, span), wing);
  if (p_shadow > 0.5) {
    float opacity = EDGE > 0.2 ? 0.29 : 1.0;
    return vec4(c0 * 0.42, mask * opacity);
  }
  float seam = abs(abs(x) - axis);
  float fold = exp(-seam * 24.0);
  float facing = 0.5 + 0.5 * reach;
  float fleck = vnoise(vec2(x * 46.0 + k, y * 94.0));
  vec3 paper = mix(c0, c1, 0.19 + 0.36 * wing + 0.23 * side * lift + 0.08 * fleck);
  paper = mix(c2, paper, facing);
  paper *= (1.0 - 0.34 * fold - 0.14 * lift) * (0.93 + 0.11 * fleck);
  float deckle = max(stroke(y - bottom - 0.014, 0.028), stroke(top - y - 0.008, 0.016));
  float score = stroke(seam - 0.014, 0.012) * step(axis, abs(x));
  float line = stroke(abs(fract((y / h + 0.06) * 3.5) - 0.5) * h / 3.5, 0.009);
  float rules = line * (1.0 - smoothstep(0.58, 0.61, abs(x))) * (1.0 - step(0.68, abs(y / h)));
  float margin = stroke(x + 0.49, 0.014) * (1.0 - step(0.79, abs(y / h)));
  paper = mix(paper, c2, max(rules * 0.56, margin * 0.84) * facing);
  paper = mix(paper, c0, max(deckle, score));
  return vec4(inked(paper, min(d, 0.0) * 3.5), mask);
}`,
});
