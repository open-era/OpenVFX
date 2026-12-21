import { defineShape } from '../core/define.ts';

/** Distances along each pair of adjacent edges give a local frame for each roll. */
export const dampPaper = defineShape({
  name: 'damp-paper-curl',
  about: 'A ruled page with a capillary tide line, lifted corners and water beads.',
  params: { layer: 0, seed: 1, progress: 0, curl: 0.52, spread: 0.76, lines: 8, beadSize: 0.083 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 corner = sign(uv);
  float rightSide = step(0.0, uv.x);
  float upper = step(0.0, uv.y);
  float major = abs(rightSide - upper);
  float strength = mix(0.38, 0.87, major) + 0.13 * rightSide;
  float lag = (1.0 - strength) * 0.58 + 0.04 * upper;
  float wet = smoothstep(0.0, 0.85, p_progress - lag);
  float lift = smoothstep(0.2, 1.04, p_progress - lag);
  float roll = p_curl * strength * (0.018 + 0.982 * lift);
  vec2 margin = vec2(0.69, 0.88) - abs(uv);
  float side = margin.x - margin.y;
  float depth = margin.x + margin.y;
  float arc = 1.0 - min(1.0, abs(side) / max(roll, 0.001));
  float ridge = roll * (1.0 - 0.14 * arc * (2.0 - arc));
  float edge = max(-min(margin.x, margin.y), (ridge - depth) * 0.707);
  float flap = (depth - ridge) / max(roll, 0.001);
  float inner = (flap - arc * (0.57 + 0.39 * arc)) * roll * 0.707;
  float fold = max(edge, inner);
  float shade = (1.0 - smoothstep(0.0, 0.026 + 0.092 * roll, inner)) * lift;

  if (p_layer < 0.5) {
    float fibre = vnoise(uv * vec2(16.0, 74.0) + p_seed);
    vec3 stock = mix(c0, c1, 0.17 + 0.09 * fibre);
    float tint = 0.12 + 0.17 * smoothstep(-0.45, 0.87, -uv.y) + 0.13 * smoothstep(0.43, 0.68, abs(uv.x));
    stock = mix(stock, c2, tint);
    float row = (0.47 - uv.y) * p_lines / 1.06;
    float index = floor(row);
    float end = 0.15 + 0.36 * hash21(vec2(index, p_seed));
    float line = max(abs(fract(row) - 0.5) * 1.06 / p_lines - max(0.018, 0.38 * PIXEL), max(-0.47 - uv.x, uv.x - end));
    line = max(line, max(uv.y - 0.47, -0.59 - uv.y));
    float title = max(abs(uv.x + 0.2) - 0.27, abs(uv.y - 0.59) - 0.035);
    float printMask = fillw(min(line, title), 0.036);
    stock = mix(stock, c2 * 0.69, printMask * 0.96);
    stock = mix(stock, c2 * 0.48, 0.68 * shade);
    return vec4(inked(stock, edge * 1.9), fillw(edge, 0.17));
  }
  if (p_layer < 1.5) {
    float grain = vnoise(uv * 14.0 + p_seed) + 0.46 * vnoise(uv * 39.0 + p_seed);
    vec2 wickScale = vec2(1.12, 0.94) + 0.63 * smoothstep(vec2(0.46, 0.59), vec2(0.69, 0.88), margin);
    float wick = length(margin * wickScale) + 0.075 * (grain - 0.67) - (0.72 * p_curl + 0.54 * p_spread) * strength * wet;
    float rim = 1.0 - smoothstep(0.0, 0.055, abs(wick + 0.022));
    vec3 stain = mix(c0, c1, 0.2 + 0.38 * grain);
    stain = mix(stain, c2, 0.5 * rim + 0.14);
    stain = mix(stain, c2 * 0.36, shade * 0.88);
    return vec4(inked(stain, edge * 1.9), fillw(max(edge, wick), 0.15) * smoothstep(0.0, 0.08, wet));
  }
  if (p_layer < 2.5) {
    float crest = 1.0 - smoothstep(0.0, 0.26, abs(flap - 0.21));
    vec3 underside = mix(c2, c0, 0.26 + 0.74 * smoothstep(0.0, 0.8, flap));
    underside = mix(underside, c1, 0.84 * crest);
    underside = mix(underside, c2, 0.72 * (1.0 - smoothstep(0.0, 0.026, abs(inner))));
    return vec4(inked(underside, edge * 2.0), fillw(fold, 0.09) * smoothstep(0.01, 0.045, roll));
  }
  vec2 centre = vec2(0.27, 0.49) * strength + vec2(0.114, 0.153);
  centre.y += 0.21 * lift * strength;
  centre.x += 0.04 * sin(p_seed + upper);
  float radius = p_beadSize * (0.48 + 0.52 * strength) * smoothstep(-0.03, 0.26, p_progress - lag) * (1.0 - 0.55 * lift);
  vec2 q = (margin - centre) * corner;
  vec2 satellite = q - vec2(0.11, -0.094);
  if (length(satellite) < length(q) * 0.51) {
    q = satellite;
    radius *= 0.51;
  }
  float d = length(q) - radius;
  vec3 bead = mix(c0, c2, smoothstep(-radius, radius + 0.001, q.y));
  bead = mix(bead, c1, fillw(length(q - radius * vec2(0.3, -0.36)) - radius * 0.32, 0.025));
  return vec4(inked(bead, d * 4.0), fillw(max(edge, d), 0.035) * smoothstep(0.0, 0.008, radius));
}`,
});
