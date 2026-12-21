import { defineShape } from '../core/define.ts';

// Work in distances in from the top and right edges. The unturned sheet and
// the back of the corner meet on the same moving tangent, even on a long fold.
export const paperCorner = defineShape({
  name: 'paper-corner-peel',
  about: 'A ruled leaf, its cast shadow and the rolled reverse of its upper right corner.',
  params: { layer: 0, span: 0.72, depth: 0.55, slope: 0.9, curl: 0.38, lines: 8, grain: 0.5 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 edge = vec2(p_span, 0.875);
  vec2 q = edge - uv;
  vec2 n = normalize(vec2(1.0, p_slope));
  float h = dot(q, n) - p_depth;
  vec2 box = abs(uv) - edge;
  float page = max(max(box.x, box.y), -h);
  if (p_layer < 0.5) {
    float pulp = vnoise(uv * vec2(17.0, 69.0) + p_grain * 41.0);
    vec3 stock = mix(c0, c1, 0.23 + 0.09 * pulp + 0.08 * uv.y);
    float hem = max(box.x, box.y);
    // Shade the stock down toward the binding, leaving the lifted edge lit.
    float shade = 0.18 + 0.34 * smoothstep(-0.75, 0.9, -uv.x - 0.42 * uv.y);
    stock = mix(stock, c2, shade + 0.5 * (1.0 - smoothstep(0.0, 0.033, -hem)));
    return vec4(inked(stock, page * 1.7), fillw(page, 0.17));
  }
  if (p_layer < 1.5) {
    float x = q.x / (2.0 * p_span);
    float y = (q.y - 0.37) * p_lines / 1.19;
    float rule = abs(fract(y + 0.5) - 0.5) * 1.19 / p_lines;
    float gap = max(abs(x - 0.49) - 0.42, abs(q.y - 0.965) - 0.63);
    float ruled = max(gap, rule - max(0.012, PIXEL * 0.54));
    float margin = max(abs(x - 0.812) - max(0.009, PIXEL * 0.38), abs(uv.y) - 0.8);
    float title = max(abs(x - 0.60) - 0.165, abs(q.y - 0.21) - 0.035);
    float dash = max(abs(x - 0.344) - 0.055, abs(q.y - 0.21) - 0.035);
    float binding = max(abs(x - 0.911) - 0.071, abs(uv.y) - 0.847);
    float d = max(page + 0.02, min(binding, min(min(ruled, margin), min(title, dash))));
    vec3 dye = mix(c0, c1, step(min(min(margin, binding), dash), min(ruled, title)));
    float hole = length(vec2((x - 0.912) * 2.0 * p_span, mod(uv.y, 0.28) - 0.14)) - 0.034;
    return vec4(dye, fillw(max(d, -hole), 0.07));
  }
  // The curved section consumes more paper than its projected length. Beyond
  // the roll the sheet is nearly flat again, with the original point intact.
  float rise = max(h, 0.0) / p_depth;
  float roll = p_curl * (1.0 - exp(-5.0 * rise));
  vec2 back = q - n * (2.0 * h + p_depth * roll);
  float sides = -min(back.x, back.y);
  float flap = max(-h, sides);
  if (p_layer < 2.5) {
    float spread = p_depth * (0.024 + 0.15 * rise);
    float shadow = max(page, sides - spread);
    float shade = smoothstep(0.0, 1.0, sides / max(0.001, spread));
    vec3 shadeColor = mix(c0 * 0.53, c1, 0.74 * shade);
    return vec4(shadeColor, fillw(shadow, 0.16));
  }
  float ridge = exp(-pow(abs((rise - 0.105) / (0.055 + p_curl * 0.15)), 2.0));
  vec3 paper = mix(c1, c0, smoothstep(0.0, 0.32, rise));
  paper = mix(paper, c2, 0.84 * ridge + 0.14 * smoothstep(0.35, 0.8, rise));
  paper = mix(paper, c2, 0.56 * (1.0 - smoothstep(0.0, 0.023, -sides)));
  return vec4(inked(paper, flap * 2.6), fillw(flap, 0.13));
}`,
});
