import { defineShape } from '../core/define.ts';

// One curved cut runs between the two horns. The offset stock beneath it
// follows the same cut, so even a narrow crescent has a visible paper edge.
export const paperPhase = defineShape({
  name: 'paper-wheel-phase',
  about: 'A scored moon cut from two sheets, with a curved terminator and punched crater details.',
  params: { cut: 0, side: 1, fold: 0.5, lip: 0.08, pitch: 1 },
  glsl: `float lunarCut(vec2 q) {
  float edge = length(q) - 0.81;
  float span = sqrt(max(0.0, 0.81 * 0.81 - q.y * q.y));
  return max(edge, p_cut * span - q.x);
}
vec4 shape(vec2 uv) {
  vec2 q = vec2(uv.x * p_side / p_pitch, uv.y);
  float face = lunarCut(q);
  float back = lunarCut(q + vec2(0.48, 1.0) * p_lip);
  float d = min(face, back);
  float crease = q.y + 0.57 * q.x - 0.18;
  float bevel = fillw(abs(crease - 0.026) - 0.026, 0.06);
  float valley = fillw(abs(crease + 0.046) - 0.041, 0.08);
  float grain = vnoise(uv * vec2(24.0, 56.0));
  vec3 paper = mix(c0, c2, p_fold * (0.19 + 0.72 * step(0.0, crease)));
  paper = mix(paper, c1, 0.09 * grain + 0.16 * step(q.x + 0.28 * q.y, 0.03));
  float pit = min(length(q - vec2(0.43, -0.26)) - 0.134,
                  min(length(q - vec2(0.30, -0.46)) - 0.057, length(q - vec2(0.54, 0.25)) - 0.074));
  paper = mix(paper, c1, 0.48 * fillw(pit, 0.14));
  paper = mix(paper, c1 * 0.76, 0.46 * valley);
  paper = mix(paper, c2, 0.74 * max(bevel, fillw(abs(face + 0.067) - 0.023, 0.05)));
  vec3 col = mix(c1 * 0.64, paper, fillw(face, 0.22));
  return vec4(inked(col, d), fillw(d, 0.45));
}`,
});

export const paperRosette = defineShape({
  name: 'paper-wheel-rosette',
  about: 'Alternating mountain and valley folds meet under a round brass fastener.',
  params: { points: 8, inset: 0.42, copies: 1, scale: 1, pulse: 0 },
  glsl: `vec4 shape(vec2 coord) {
  vec2 uv = coord;
  // Choose the nearest sector once, so all the little stars share one sheet.
  if (p_copies > 1.0) {
    float sector = 6.28318531 / p_copies;
    float index = floor(atan(-uv.x, uv.y + 0.00001) / sector);
    float axis = (index + 0.5) * sector;
    float wave = 1.0 + 0.12 * sin(p_pulse + index * sector);
    uv = (uv - 0.72 * vec2(-sin(axis), cos(axis))) / max(0.001, p_scale * wave);
  }
  float a = atan(uv.y, uv.x + 0.00001);
  float halfStep = 3.14159265 / p_points;
  float local = mod(a + halfStep, 2.0 * halfStep) - halfStep;
  float r = length(uv);
  vec2 v = vec2(cos(local), abs(sin(local))) * r;
  vec2 slope = normalize(vec2(p_inset * sin(halfStep), 0.89 - p_inset * cos(halfStep)));
  float d = dot(v - vec2(0.89, 0.0), slope);
  vec3 fold = mix(c0, c1, step(0.0, local));
  fold = mix(fold, c2, 0.52 * fillw(d + 0.078, 0.12));
  fold = mix(fold, c1, fillw(r - 0.19, 0.18));
  fold = mix(fold, c2, fillw(r - 0.125, 0.13));
  return vec4(inked(fold, d * 1.6), fillw(d, 0.24));
}`,
});
