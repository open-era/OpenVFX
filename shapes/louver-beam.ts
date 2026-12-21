import { defineShape } from '../core/define.ts';

// The hinge is the common origin of two ray coordinates. Measuring across the
// tilted beam in slat pitches keeps each bright stripe centred on its own gap.
export const louverOptics = defineShape({
  name: 'louver-optics', about: 'A light cone, the striped light leaving a shutter, its bevelled slats and their glints.',
  params: { count: 5, height: 0.36, depth: 0.19, opening: 0.52, phase: 0, turn: 0.6, front: 1, tail: -1, drift: 1, pass: 0 },
  glsl: `vec4 shape(vec2 uv) {
  // Reserve a margin around the optical path for the soft spill at both ends.
  vec2 pos = uv * 1.16;
  float x = pos.x + 0.075;
  float gap = 2.0 * p_height / p_count;
  float ct = cos(p_turn);
  float st = sin(p_turn);
  float wave = p_phase - p_drift * U * 12.0;
  float windowD = max(p_tail - pos.x, pos.x - p_front);
  if (p_pass < 0.5) {
    float t = clamp(1.0 + x / 0.86, 0.0, 1.0);
    float halfBeam = p_height * mix(0.11, 1.0, t);
    float across = abs(pos.y) / halfBeam;
    float d = max(max(abs(pos.y) - halfBeam, max(-0.86 - x, x)), windowD);
    float line = abs(pos.y / halfBeam - 0.2 * sin(wave + t * 2.0));
    float grain = sin(pos.y / halfBeam * 24.0 + p_phase) * 0.07;
    vec3 col = mix(c1, c0, clamp(1.1 - across + grain, 0.0, 1.0));
    col = mix(col, c2, 0.84 * (1.0 - smoothstep(0.02, 0.17, line)) + 0.12 * (1.0 - t));
    float a = max(fillw(d, 0.28), EDGE * 0.48 * halo(max(0.0, d), 0.095));
    return vec4(col, a * (1.0 - EDGE * 0.38 * t));
  }
  if (p_pass < 1.5) {
    float row = (pos.y + x * st / ct + p_height) / gap;
    float lane = clamp(floor(row), 0.0, p_count - 1.0);
    float across = (row - lane - 0.5) * gap * ct;
    float startY = (lane + 0.5) * gap - p_height;
    float len = min(0.955 + 0.046 * sin(lane * 3.8 + p_phase), (0.92 + startY) / max(st, 0.01));
    float along = x / ct;
    float t = clamp(along / len, 0.0, 1.0);
    float w = gap * ct * p_opening * 0.5 * (1.0 - 0.78 * smoothstep(0.56, 1.0, t));
    float d = max(max(-x, along - len), max(abs(across) - w, windowD));
    float ridge = 1.0 - smoothstep(0.04, 0.44, abs(across / w - 0.32));
    float gleam = pow(max(0.0, cos(7.0 * t + wave + lane * 0.8)), 4.0);
    vec3 col = mix(c0, c1, smoothstep(0.32, 0.95, t));
    col = mix(col, c2, ridge * (0.87 - 0.52 * t) + gleam * 0.12);
    float a = max(fillw(d, 0.08), EDGE * 0.52 * halo(max(0.0, d), gap * 0.43));
    return vec4(col, a * (1.0 - EDGE * 0.82 * t * t));
  }
  vec2 axis = vec2(ct, -st);
  vec2 normal = vec2(-axis.y, axis.x);
  float y = pos.y - x * axis.y / axis.x;
  float index = clamp(floor((y + p_height) / gap + 0.5), 0.0, p_count);
  vec2 rel = vec2(x, pos.y + p_height - gap * index);
  vec2 q = vec2(dot(rel, axis), dot(rel, normal));
  float thick = gap * (0.235 - 0.08 * p_opening) * axis.x;
  if (p_pass < 2.5) {
    vec2 b = abs(q) - vec2(p_depth - thick * 0.6, thick * 0.4);
    float blade = length(max(b, vec2(0.0))) + min(max(b.x, b.y), 0.0) - thick * 0.6;
    float pin = length(rel) - thick * 1.62;
    float rail = max(abs(x) - thick * 0.44, abs(pos.y) - p_height);
    float d = min(rail, min(blade, pin));
    float edge = smoothstep(0.18, 0.58, q.y / thick);
    float shine = 1.0 - smoothstep(0.0, 0.45, abs(q.x / p_depth + 0.5));
    vec3 col = mix(c0, c1, 0.36 * shine + 0.53 * edge);
    col = mix(col, c2, 0.9 * smoothstep(0.02, 0.48, q.y / thick));
    if (blade > 0.0) col = c0;
    if (pin < 0.0) col = mix(c2, c0, smoothstep(0.53, 1.0, length(rel) / thick));
    return vec4(inked(col, d * 0.105 / thick), fillw(d, 0.07));
  }
  vec2 g = q + vec2(p_depth - thick, -thick * 0.5);
  float hot = 0.62 + 0.36 * cos(index * 1.34 + wave);
  float span = gap * (0.17 + 0.26 * hot);
  float star = min(length(g * vec2(0.32, 1.35)), length(g * vec2(1.3, 0.5))) - span * 0.33;
  float d = max(star, windowD);
  float a = max(fillw(d, 0.035), EDGE * 0.7 * halo(max(0.0, d), span));
  return vec4(mix(c0, c1, smoothstep(0.0, span, length(g))), a);
}`,
});
