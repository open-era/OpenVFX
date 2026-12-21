import { defineShape } from '../core/define.ts';

/** A folded blade. The curved centre crease continues beyond the base as a stalk. */
export const diveLeaf = defineShape({
  name: 'dive-leaf',
  about: 'A pointed leaf with a bent midrib and two pairs of branching veins.',
  params: { bend: 0.1 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 blade = uv * 1.32;
  float x = blade.x;
  float y = blade.y - p_bend * (1.0 - x*x);
  float t = (x - 0.08) / 0.86;
  float side = abs(y) - 0.65 * (1.0 - t*t) * (1.0 - 0.16*t);
  float stem = max(abs(y) - 0.055, abs(x + 0.77) - 0.16);
  float d = min(side * 0.7, stem);
  float vein = min(abs(x + 0.43 - abs(y)*0.78), abs(x - 0.02 - abs(y)*0.78));
  float rib = min(abs(y) - 0.036, max(vein - 0.022, abs(y) - 0.42));
  vec3 leaf = mix(c1, c0, smoothstep(-0.04, 0.04, y));
  leaf = mix(leaf, c2, 0.8 * fillw(rib, 0.08));
  return vec4(inked(leaf, d*1.7), fillw(d, 0.36));
}`,
});

export const sproutDiver = defineShape({
  name: 'sprout-diver',
  about: 'A seedling with a pair of leaf ears, leafy arms and a blinking face.',
  params: { flap: 0, blink: 0, tuft: 1 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 q = vec2(abs(uv.x), uv.y);
  vec2 head = (q - vec2(0.0, -0.13)) / vec2(0.56, 0.57);
  float body = (length(head) - 1.0) * 0.56;
  vec2 foot = (q - vec2(0.245, -0.68)) / vec2(0.136, 0.19);
  float toes = (length(foot) - 1.0) * 0.14;
  vec2 arm = q - vec2(0.44, -0.24);
  float wing = abs(arm.y - p_flap * arm.x) - 0.155 * (1.0 - pow(abs((arm.x - 0.2) / 0.275), 2.0));
  vec2 tip = (q - vec2(0.0, 0.315)) / p_tuft;
  float along = (tip.x * 0.78 + tip.y * 0.625 - 0.39) / 0.43;
  float across = tip.y * 0.78 - tip.x * 0.625 - 0.078 * (1.0 - along*along);
  float ear = (abs(across) - 0.192 * (1.0 - along*along)) * p_tuft;
  float d = min(min(body, toes), min(wing, ear));
  vec3 col = c1 * 0.68;
  col = mix(col, mix(c1, c0, 0.66), fillw(wing, 0.18));
  col = mix(col, mix(c1, c0, smoothstep(-0.014, 0.014, across)), fillw(ear, 0.24));
  col = mix(col, c2, fillw(abs(across) - 0.016, 0.05) * fillw(ear + 0.035, 0.12));
  float bib = length((q - vec2(0.0, -0.19)) / vec2(0.47, 0.39)) - 1.0;
  vec3 coat = mix(c1, c0, smoothstep(-0.72, 0.16, q.y));
  coat = mix(coat, mix(c0, c2, 0.74), fillw(bib*0.4, 0.28));
  col = mix(col, coat, fillw(body, 0.48));
  vec2 eye = q - vec2(0.204, -0.13);
  float lid = mix(0.124, 0.023, p_blink);
  float pupil = (length(eye / vec2(0.078, lid)) - 1.0) * lid;
  float grin = max(abs(q.y + 0.316 - q.x*q.x*3.7) - 0.021, q.x - 0.09);
  col = mix(col, 0.09*c1, fillw(min(pupil, grin), 0.074));
  col = mix(col, c2, (1.0 - p_blink) * fillw(length(eye - vec2(-0.018, 0.048)) - 0.026, 0.04));
  return vec4(inked(col, d*1.35), fillw(d, 0.36));
}`,
});
