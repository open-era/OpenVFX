import { defineShape } from '../core/define.ts';

/** One flat-topped hexagon; the three passes share exactly the same six edge planes. */
export const floatingHexagon = defineShape({
  name: 'floating-hexagon',
  about: 'Hollow hexagonal light tube with a travelling highlight and pinpoints at the corners.',
  params: { pass: 0, width: 0.075, spread: 0.14, phase: 0, count: 2, point: 0.06, angle: 0 },
  glsl: `vec4 shape(vec2 uv) {
  // Rotate the edge planes rather than the square that contains the glow.
  float co = cos(p_angle);
  float si = sin(p_angle);
  vec2 local = vec2(co * uv.x + si * uv.y, co * uv.y - si * uv.x);
  vec2 q = abs(local);
  float d = abs(max(q.y, dot(q, vec2(0.8660254, 0.5))) - 0.6235383);
  float halfLine = 0.5 * p_width;
  float angle = atan(local.y, local.x + 0.000001);
  float wave = 0.5 + 0.5 * cos(p_count * (angle - p_phase));
  float hot = wave * wave * wave;
  if (p_pass < 0.5) {
    float fringe = max(0.0, d - halfLine);
    vec3 tint = mix(c0, c1, 0.32 * hot);
    if (EDGE > 0.2) return vec4(tint, halo(fringe, p_spread) * (0.58 + 0.36 * hot));
    float edge = fringe - p_spread * 0.26;
    return vec4(inked(tint, edge * 4.0), fillw(edge, 0.1));
  }
  if (p_pass < 1.5) {
    return vec4(mix(c0, c1, hot), stroke(d, p_width));
  }
  // Reflect the four sloping vertices onto the two side points for a common glint profile.
  vec2 corner = q.y > q.x * 0.5773503 ? vec2(0.36, 0.6235383) : vec2(0.72, 0.0);
  vec2 v = abs(q - corner);
  float star = min(v.x, v.y) * 3.8 + max(v.x, v.y);
  float pin = fillw(star - p_point * (0.58 + 0.9 * hot), 0.035);
  float line = stroke(d, p_width * (0.24 + 0.22 * hot));
  return vec4(mix(c0, c1, max(pin, hot)), max(pin, line));
}`,
});
