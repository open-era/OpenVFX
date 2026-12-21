import { defineShape } from '../core/define.ts';

// All three passes share the same local origin, so the wing roots never slide off the body.
export const hueSprite = defineShape({
  name: 'hue-sprite',
  about: 'A hovering moth spirit with folded petal wings, a tufted hood and a pair of eye lights.',
  params: { pass: 0, tint: 0, spread: 1, eyes: 1, crest: 1, shine: 0, side: 0 },
  glsl: `float pod(vec2 q, vec2 r) {
  return (length(q / r) - 1.0) * min(r.x, r.y);
}
vec4 shape(vec2 uv) {
  vec3 dye = mix(c0, c1, p_tint);
  vec2 q = vec2(abs(uv.x), uv.y);
  if (p_pass < 0.5) {
    float d = length(uv * vec2(1.0, 1.09));
    float radius = 0.79 + 0.085 * p_shine;
    float haze = halo(max(0.0, d - 0.25), 0.34 + 0.08 * p_shine);
    float arc = smoothstep(0.16, 0.54, q.x);
    float shell = fillw(abs(d - radius) - (0.019 + 0.023 * p_shine) * arc + 0.022 * (1.0 - arc), 0.08);
    float a = EDGE > 0.2 ? haze * 0.48 : shell;
    return vec4(mix(dye, c2, 0.24 * p_shine), a);
  }
  if (p_pass < 1.5) {
    vec2 w = vec2((q.x - 0.16) / p_spread, q.y + 0.12);
    vec2 top = vec2(dot(w, vec2(0.72, 0.694)), dot(w, vec2(-0.694, 0.72)));
    vec2 low = vec2(dot(w, vec2(0.90, -0.436)), dot(w, vec2(0.436, 0.90)));
    float upper = pod(top - vec2(0.41, 0.0), vec2(0.49, 0.218));
    float lower = pod(low - vec2(0.30, 0.0), vec2(0.37, 0.183));
    float d = min(upper, lower);
    float vein = min(abs(upper + 0.094), abs(lower + 0.082));
    float marking = max(stroke(vein, 0.052), fillw(length(top - vec2(0.63, 0.0)) - 0.079, 0.1));
    vec3 wing = dye * (0.56 + 0.38 * smoothstep(0.0, 0.72, w.x));
    vec3 trim = c2 * 0.82 + dye * (0.44 + 0.24 * p_shine);
    wing = mix(wing, trim, marking);
    // side splits the pair into hinged halves (positive right, negative left) without touching the shape.
    float sideMask = abs(p_side) > 0.5 ? smoothstep(-0.012, 0.012, p_side * uv.x) : 1.0;
    return vec4(inked(wing, d), fillw(d, 0.32) * sideMask);
  }
  vec2 hood = q - vec2(0.0, 0.055);
  float head = pod(hood, vec2(0.395, 0.387));
  vec2 ear = q - vec2(0.212, 0.30);
  ear.x -= 0.32 * ear.y;
  float tip = pod(ear, vec2(0.108, 0.275 * p_crest));
  float body = pod(q + vec2(0.0, 0.285), vec2(0.247, 0.275));
  float foot = pod(q - vec2(0.141, -0.485), vec2(0.092, 0.138));
  float d = min(min(head, tip), min(body, foot));
  float face = pod(q - vec2(0.0, 0.033), vec2(0.306, 0.205));
  float eye = pod(q - vec2(0.119, 0.048), vec2(0.043, 0.089) * p_eyes);
  float gem = q.x + 0.74 * abs(q.y + 0.39) - 0.085;
  vec3 coat = dye * (0.67 + 0.48 * smoothstep(-0.50, 0.29, uv.y));
  coat *= 1.0 - 0.32 * fillw(head + 0.04, 0.1) * (1.0 - smoothstep(-0.25, -0.14, uv.y));
  coat = mix(coat, dye * 0.18, fillw(face, 0.18));
  vec3 eyeLight = mix(c2, dye, 0.28) + dye * 0.48;
  coat = mix(coat, eyeLight, fillw(eye, 0.07));
  coat = mix(coat, c2, fillw(gem, 0.08));
  float glint = pod(uv - vec2(-0.122, 0.303), vec2(0.085, 0.032));
  coat = mix(coat, c2, fillw(glint, 0.06) * (0.46 + 0.46 * p_shine));
  return vec4(inked(coat, d), fillw(d, 0.42));
}`,
});
