import { defineShape } from '../core/define.ts';

// The two plies coincide along the top until the tear passes. Work in sheet space,
// with the fold at y = 0 and the face below it.
export const paperFoldFray = defineShape({
  name: 'paper-fold-fray',
  about: 'A doubled sheet with a dog-ear, broken ruling and a ragged, separating fold.',
  params: { depth: 0.82, gap: 0.12, front: 0, grain: 1, layer: 0, turn: 0.2, ply: 0 },
  glsl: `vec4 shape(vec2 uv) {
    vec2 q = uv - vec2(0.0, 0.34);
    float t = (q.x + 0.74) / 1.48;
    float open = smoothstep(0.0, 0.19, p_front - t);
    float grain = vnoise(vec2(t * 37.0, p_grain));
    float tooth = grain * 0.58 + 0.42 * vnoise(vec2(t * 103.0, p_grain));
    float split = open * p_gap;
    float top = split * (0.28 + 0.63 * tooth);
    float lip = split * (0.17 + 0.94 * tooth);
    float side = abs(q.x) - 0.74;
    float bottom = -q.y - p_depth;
    float corner = (q.x - q.y - 0.74 - p_depth + p_turn) * 0.7071;
    float face = max(max(side, bottom), max(corner, q.y + lip));
    float back = max(max(abs(q.x - 0.03 + q.y * 0.02) - 0.745, corner - 0.053),
                     max(q.y - top - 0.012, bottom - 0.046));
    if (p_layer < 0.5) {
      float d = min(face, back);
      vec3 under = mix(c1, c0, 0.24 * smoothstep(-p_depth, 0.0, q.y));
      float band = -q.y - lip * 0.48 - 0.17 * p_depth;
      vec3 page = mix(c0, c2, 0.06 + 0.14 * smoothstep(-p_depth, 0.0, q.y));
      page = mix(page, c1, 0.54 * fillw(band - 0.018, 0.04));
      page = mix(page, c2, fillw(band, 0.04));
      float flap = q.x - q.y - 0.74 - p_depth + 2.0 * p_turn;
      float folded = min(q.x - 0.74 + p_turn, -q.y - p_depth + p_turn);
      page = mix(page, c1, 0.56 * fillw(-folded - 0.018, 0.035));
      page = mix(page, c2, fillw(-folded, 0.04));
      page = mix(page, c1, 0.36 * stroke(flap, 0.01) * fillw(-folded, 0.05));
      if (p_ply > 0.5 && p_ply < 1.5) return vec4(inked(under, back * 2.8), fillw(back, 0.15));
      if (p_ply > 1.5) return vec4(inked(page, face * 2.8), fillw(face, 0.15));
      vec3 paper = mix(under, page, fillw(face, 0.06));
      return vec4(inked(paper, d * 2.8), fillw(d, 0.15));
    }
    if (p_layer < 1.5) {
      float row = (-q.y / p_depth - 0.32) * 7.0;
      float lines = abs(fract(row + 0.5) - 0.5) * p_depth / 7.0;
      float ruled = max(max(-row - 0.16, row - 3.16), max(-q.x - 0.49, q.x - 0.42 + 0.23 * step(2.5, row)));
      float weight = max(0.011, PIXEL * 0.53);
      float margin = max(abs(q.x + 0.56) - weight * 1.3, abs(q.y + 0.54 * p_depth) - 0.34 * p_depth);
      float line = min(max(lines - weight, ruled), margin);
      return vec4(mix(c0, c1, step(-0.53, q.x)), fillw(max(line, face + 0.025), 0.02));
    }
    float bridge = max(side, max(-q.y - lip - 0.039, q.y - top - 0.014));
    float inner = q.y + lip;
    vec3 pulp = mix(c1, c0, smoothstep(-0.03, 0.0, inner));
    pulp = mix(pulp, c2, smoothstep(0.0, 0.02, inner) * (0.42 + 0.58 * grain));
    float nick = min(abs(inner + 0.008) - 0.014, abs(q.y - top) - 0.012);
    float cut = max(bridge, min(nick, min(inner, -q.y + top - 0.028 - 0.06 * tooth)));
    return vec4(pulp, fillw(cut, 0.04));
  }`,
});
