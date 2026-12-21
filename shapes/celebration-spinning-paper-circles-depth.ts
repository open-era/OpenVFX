import { defineShape } from '../core/define.ts';

/**
 * Two round paper cutouts in one quad, for the top of the count range where two same-part cutouts share a
 * draw item. Each keeps the punched-paper look of `paper-round`: a turning face, a bent lip across the disc,
 * and an optional dry open centre. p_front picks which disc covers the other where they overlap.
 */
export const paperPair = defineShape({
  name: 'paper-pair',
  about: 'Two punched paper circles in one quad: each with its own place, size, turn and face, its bent lip or dry open centre.',
  params: {
    curl: 0.32, opening: 0, grain: 0,
    halfW: 1, halfH: 1, front: 0,
    dx0: 0, dy0: 0, s0: 0, rot0: 0, face0: 1,
    dx1: 0, dy1: 0, s1: 0, rot1: 0, face1: 1,
  },
  glsl: `vec4 paperDisc(vec2 uv, float face, float curl, float opening, float grain, float seedShift) {
  float depth = 0.15 + 0.85 * abs(face);
  vec2 q = vec2(uv.x, uv.y / depth) * (0.88 / 0.7);
  float r = length(q);
  float dry = 0.0;
  if (grain > 0.0) {
    float sd = SEED + seedShift;
    dry = vnoise(q * 8.0 + 12.0 * sd) * 0.55 + vnoise(q * 22.0 + 7.0 * sd) * 0.45;
    dry = (dry - 0.5) * grain;
  }
  float edge = r - 0.88 + 0.23 * dry;
  float hole = opening - r + 0.17 * dry;
  float d = (opening <= 0.0 ? edge : max(edge, hole)) * depth;
  float reverse = 1.0 - smoothstep(-0.14, 0.14, face);
  vec3 paper = mix(c0, c1, reverse);
  // A curved chord peels back along one edge, exposing the other side of the paper.
  float chord = q.y + 0.26 * q.x + 0.28 * q.x * q.x - (0.95 - curl);
  float lip = fillw(-chord, 0.22);
  vec3 underside = mix(c1, c0, reverse);
  vec3 tint = mix(paper, mix(underside, c2, 0.35), lip);
  tint = mix(tint, c2, 0.68 * stroke(chord, 0.042) * (1.0 - grain));
  tint *= 0.84 + 0.16 * depth - 0.36 * dry;
  return vec4(inked(tint, d), fillw(d, depth));
}

vec4 pairDisc(vec2 p, vec2 centre, float size, float rot, float face, float seedShift) {
  if (size <= 1e-4) return vec4(0.0);
  float cs = cos(rot);
  float sn = sin(rot);
  vec2 rel = p - centre;
  vec2 uv = vec2(cs * rel.x + sn * rel.y, -sn * rel.x + cs * rel.y) / size;
  if (max(abs(uv.x), abs(uv.y)) > 1.15) return vec4(0.0);
  return paperDisc(uv, face, p_curl, p_opening, p_grain, seedShift);
}

vec4 shape(vec2 uv) {
  vec2 p = uv * vec2(p_halfW, p_halfH);
  vec4 a = pairDisc(p, vec2(p_dx0, p_dy0), p_s0, p_rot0, p_face0, 0.0);
  vec4 b = pairDisc(p, vec2(p_dx1, p_dy1), p_s1, p_rot1, p_face1, 7.31);
  if (p_front > 0.5) return b.a > 0.0005 ? b : a;
  return a.a > 0.0005 ? a : b;
}`,
});
