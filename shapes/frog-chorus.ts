import { defineShape } from '../core/define.ts';

export const chorusFrog = defineShape({
  name: 'chorus-frog',
  about: 'A crouched frog with folded knees, high eyes and a distending vocal sac.',
  params: { breath: 0, blink: 0 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 q = vec2(abs(uv.x), uv.y);
  float knee = length((q - vec2(0.56, -0.29)) * vec2(1.0, 0.86)) - 0.26;
  float chest = length((q - vec2(0.0, -0.20)) * vec2(0.86, 1.0)) - 0.47;
  float base = min(knee, chest);
  float chin = 0.055 * p_breath;
  vec2 f = q - vec2(0.0, chin);
  vec2 eye = f - vec2(0.413, 0.425);
  float face = min(length((f - vec2(0.0, 0.158)) * vec2(0.57, 1.0)) - 0.407, length(eye) - 0.258);
  float toe = length((q - vec2(0.495, -0.577)) * vec2(0.58, 1.0)) - 0.118;
  float arm = length(vec2((q.x - 0.45 + 0.14 * q.y), 0.42 * (q.y + 0.35))) - 0.119;
  float limb = min(arm, toe);
  float radius = 0.25 + 0.23 * p_breath;
  vec2 pouch = (q - vec2(0.0, -0.337 - 0.07 * p_breath)) * vec2(0.94, 1.0);
  float sac = length(pouch) - radius;
  vec3 col = mix(c1, c0, 0.24 * fillw(knee + 0.09, 0.15));
  col = mix(col, c0, fillw(limb, 0.2));
  vec3 throat = mix(c2, mix(c2, c1, 0.5), smoothstep(0.5, 1.0, length(pouch) / radius));
  throat = mix(throat, c2 * 1.35, fillw(length(pouch / radius - vec2(0.46, 0.28)) - 0.14, 0.15));
  col = mix(col, throat, fillw(sac, 0.28));
  col = mix(col, mix(c0, c1, 0.42 * smoothstep(0.23, 0.43, -f.y + 0.21)), fillw(face, 0.4));
  float lid = max(0.018, 0.176 * (1.0 - p_blink));
  float iris = length(vec2(eye.x, eye.y * 0.176 / lid)) - 0.177;
  col = mix(col, c2, fillw(iris, 0.12));
  float pupil = length((eye + vec2(0.022, 0.005)) * vec2(0.83, 1.0)) - 0.092;
  col = mix(col, c1 * 0.16, fillw(max(iris, pupil), 0.09));
  col = mix(col, c2 * 1.5, fillw(max(iris, length(eye - vec2(0.025, 0.04)) - 0.035), 0.055));
  float crease = length(vec2(max(abs(eye.x) - 0.13, 0.0), eye.y + 0.025 - 0.85 * eye.x * eye.x)) - 0.036;
  col = mix(col, 0.16 * c1, fillw(crease, 0.065) * smoothstep(0.42, 0.85, p_blink));
  float smile = length(vec2(max(f.x - 0.51, 0.0), f.y + 0.126 - 0.45 * f.x * f.x)) - 0.024;
  float nose = length(f - vec2(0.105, 0.092)) - 0.026;
  col = mix(col, 0.21 * c1, fillw(min(smile, nose), 0.045));
  float d = min(min(base, face), min(sac, limb));
  return vec4(inked(col, d), fillw(d, 0.34));
}`,
});

export const chorusLeaf = defineShape({
  name: 'chorus-leaf',
  about: 'A notched lily pad with a rolled edge and fan of veins.',
  params: { slit: 0.42 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 pad = uv * 1.26;
  vec2 v = rot2(p_slit) * pad;
  float cut = 0.29 * (v.x - 0.14) - abs(v.y);
  float d = max(length(pad) - 0.91, cut);
  float edge = length(pad - vec2(0.0, 0.145)) - 0.88;
  float veins = abs(sin(4.0 * atan(v.y, v.x + 0.0001))) * length(v) - 0.026;
  vec3 leaf = mix(c0, c1, 0.48 * fillw(max(veins, edge), 0.08));
  return vec4(inked(mix(c1, leaf, fillw(edge, 0.2)), d), fillw(d, 0.3));
}`,
});
