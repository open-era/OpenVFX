import { defineShape } from '../core/define.ts';

// The stock runs along x. Each hinge is parallel to y, and z measures height off the table.
export const accordionPaper = defineShape({
  name: 'accordion-paper',
  about: 'A stack of pleats turning over successive parallel hinges, with scored ridges and a cast shadow.',
  params: { panels: 4, depth: 0.48, turn: 0, lift: 0.55, skew: 0.18, score: 0.018, grain: 1, layer: 0 },
  glsl: `vec4 shape(vec2 uv) {
  float pitch = 1.54 / p_panels;
  float current = min(floor(p_turn), p_panels - 2.0);
  float phase = p_turn - current;
  float closed = p_panels - 1.0 - current;
  float angle = (1.0 - phase) * 3.14159265;
  float rise = sin(angle) * pitch;
  float run = cos(angle) * pitch;
  float halfSpan = (1.0 + current + max(0.0, cos(angle))) * pitch * 0.5;
  float hinge = (1.0 + current) * pitch - halfSpan;
  vec3 tip = vec3(hinge + run, 0.0, rise);
  vec2 q = vec2(uv.x - p_skew * (uv.y + 0.065), uv.y + 0.065);
  bool shade = p_layer < 0.5;
  vec2 ray = shade ? vec2(0.19, -0.12) : vec2(-p_skew * p_lift, p_lift);
  if (shade) q -= vec2(0.016, -0.027);
  vec2 edge = tip.xy + tip.z * ray;
  float dx = edge.x - hinge;
  float w = max(abs(dx), 0.0005);
  float f = clamp((q.x - hinge) * sign(dx) / w, 0.0, 1.0);
  float y = q.y - f * edge.y;
  float wall = abs(q.x - (hinge + edge.x) * 0.5) - w * 0.5;
  float flap = max(wall, abs(y) - p_depth);
  float base = max(max(-halfSpan - q.x, q.x - hinge), abs(q.y) - p_depth);
  float d = min(base, flap);
  if (shade) return vec4(c0, fillw(d, 0.34));
  float onTop = step(flap, 0.0001);
  float local = mix((q.x + halfSpan) / pitch, current + 1.0 + f, onTop);
  float panel = min(floor(local), p_panels - 1.0);
  float side = mix(q.y, y, onTop);
  float ridge = abs(fract(local + 0.5) - 0.5) * pitch;
  float seam = max(ridge, max(0.5 - local, local - p_panels + 0.5));
  float valley = mod(panel, 2.0);
  float across = mix(fract(local), 1.0 - fract(local), valley);
  float bevel = 1.0 - smoothstep(0.0, 3.5 * p_score, seam);
  float shadow = (1.0 - onTop) * (1.0 - smoothstep(0.0, pitch * 0.83, abs(q.x - hinge))) * sin(angle);
  if (p_layer < 1.5) {
    float fibre = vnoise(vec2(local * 19.0, side * 98.0) + p_grain);
    float light = 0.34 + 0.38 * across + 0.10 * side / p_depth + 0.07 * fibre;
    float turnShade = onTop * (0.31 * sin(angle) + 0.15 * (1.0 - phase));
    vec3 paper = mix(c0, c2, clamp(light - turnShade - shadow * 0.48, 0.0, 1.0));
    float overlap = (1.0 - onTop) * (1.0 - smoothstep(0.0, 0.032, max(flap, 0.0))) * max(0.0, -cos(angle));
    float tint = 0.11 + 0.17 * valley + 0.12 * (1.0 - across) + 0.23 * bevel;
    paper = mix(paper, c1, min(0.82, tint + 0.24 * turnShade + shadow * 0.24 + 0.34 * overlap));
    return vec4(inked(paper, d * 2.6), fillw(d, 0.08));
  }
  if (p_layer < 2.5) {
    float mark = min(seam, abs(q.x - hinge));
    float line = max(d, mark - p_score * sqrt(pitch / 0.42) * (0.52 + 0.46 * sin(angle)));
    float highlight = 0.19 + 0.60 * smoothstep(0.22, 0.72, across);
    return vec4(mix(c0, c1, highlight), fillw(line, 0.022));
  }
  float lip = abs(side + p_depth - 0.018) - 0.008;
  float top = abs(side - p_depth + 0.012) - 0.007;
  float stack = (closed - phase) * 0.009;
  float leaves = max(wall, abs(y + p_depth + stack * 0.5) - stack * 0.5);
  float rim = min(max(d, min(lip, top)), leaves);
  float bands = smoothstep(0.35, 0.7, fract((y + p_depth) * 100.0));
  return vec4(mix(c0, c1, mix(bands, step(0.0, side), step(-p_depth, y))), fillw(rim, 0.02));
}`,
});
