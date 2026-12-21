import { defineShape } from '../core/define.ts';

// The seven loose headers start exactly in the sockets removed from the running bond.
export const smashBrick = defineShape({
  name: 'smash-brick',
  about: 'Bevelled running bond with a punched centre, or one of its loose bricks.',
  params: { loose: 0, breakage: 0, shade: 0.5 },
  glsl: `vec4 shape(vec2 uv) {
  // Pad the quad beyond the outer bevel, including the soft edge in neon.
  uv *= 1.18;
  vec2 q = uv;
  float tint = p_shade;
  float shrink = 1.0;
  float unit = 1.0;
  if (p_loose < 0.5) {
    float row = floor(uv.y / 0.196 + 0.5);
    float col = floor(uv.x / 0.39 + 0.5 - 0.5 * mod(row, 2.0)) + 0.5 * mod(row, 2.0);
    if (abs(row) > 2.1 || abs(col) > 2.1 || (abs(row) < 1.1 && abs(col) < 1.1)) return vec4(0.0);
    vec2 cell = vec2(col, row);
    tint = hash21(cell + PLAY * 6.0);
    unit = 0.195;
    q = (uv - cell * vec2(0.39, 0.196)) / unit;
    float start = 0.14 * length(cell) + 0.19 * tint;
    shrink = 1.0 - smoothstep(start, start + 0.38, p_breakage);
    if (shrink < 0.01) return vec4(0.0);
  }
  vec2 edge = abs(q) - vec2(0.973, 0.47) * shrink;
  float d = max(max(edge.x, edge.y), (edge.x + edge.y + 0.095 * shrink) * 0.7071);
  vec3 face = mix(c1, c0, 0.33 + 0.48 * tint);
  float lip = max(q.y - 0.31 * shrink, -q.x - 0.86 * shrink);
  face = mix(face, c2, 0.62 * step(0.0, lip));
  if (q.y < -0.23 * shrink || q.x > 0.79 * shrink) face = c1;
  float nick = abs(q.x + 0.48 - tint * 0.7) + 1.7 * abs(q.y - 0.1);
  face = mix(face, c1, 0.55 * step(nick, 0.118 * shrink));
  return vec4(inked(face, d * 0.62), fillw(d * unit, unit * 0.45));
}`,
});

export const donStrike = defineShape({
  name: 'don-strike',
  about: 'Chisel-cut katakana ドン with paired voicing marks and a deep offset keyline.',
  params: { weight: 1 },
  glsl: `float cutStroke(vec2 q, vec2 a, vec2 b, float w0, float w1) {
  vec2 v = b - a;
  float len = length(v);
  vec2 axis = v / len;
  vec2 local = q - a;
  float along = dot(local, axis);
  float across = dot(local, vec2(-axis.y, axis.x));
  float width = mix(w0, w1, clamp(along / len, 0.0, 1.0)) * p_weight;
  return max(abs(across) - width, max(-along - 0.25 * across, along - len + 0.38 * across));
}
float don(vec2 q) {
  q.x -= 0.14 * q.y;
  float d = cutStroke(q, vec2(-0.615, 0.405), vec2(-0.61, -0.394), 0.121, 0.083);
  d = min(d, cutStroke(q, vec2(-0.59, 0.11), vec2(-0.133, -0.073), 0.065, 0.112));
  d = min(d, cutStroke(q, vec2(-0.37, 0.413), vec2(-0.286, 0.247), 0.05, 0.042));
  d = min(d, cutStroke(q, vec2(-0.176, 0.466), vec2(-0.092, 0.306), 0.05, 0.042));
  d = min(d, cutStroke(q, vec2(0.039, 0.332), vec2(0.313, 0.132), 0.081, 0.109));
  vec2 bend = q - vec2(-0.066, 0.57);
  float arc = abs(length(bend) - 0.858) - p_weight * (0.118 - 0.085 * clamp(q.x, 0.0, 0.8));
  return min(d, max(arc, max(0.064 - q.x - 0.28 * (q.y + 0.28), q.y - 0.336 - 0.6 * (q.x - 0.766))));
}
vec4 shape(vec2 uv) {
  float d = don(uv);
  float edge = min(d, don(uv + vec2(0.026, 0.052))) - 0.039;
  vec3 face = mix(c1, c0, smoothstep(-0.28, 0.14, uv.y));
  face = mix(face, c2, 1.0 - fillw(d, 0.055));
  return vec4(inked(face, edge * 2.0), fillw(edge, 0.08));
}`,
});
