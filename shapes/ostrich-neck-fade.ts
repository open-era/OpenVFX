import { defineShape } from '../core/define.ts';

// The profile and the travelling veil share a spine. The veil also works on its own over a bird sprite.
export const ostrich = defineShape({
  name: 'ostrich-neck-fade',
  about: 'Long bare throat with a moving colour boundary, a downy collar and a short flattened bill.',
  params: { layer: 0, bend: 0.12, girth: 1, bill: 1, plumage: 1, front: 0, phase: 0, lid: 1, softness: 0.2 },
  glsl: `float ova(vec2 q, vec2 r) {
  return (length(q / r) - 1.0) * min(r.x, r.y);
}
vec4 shape(vec2 uv) {
  float t = clamp((uv.y + 0.65) / 1.29, 0.0, 1.0);
  float spine = -0.16 + 0.24 * t - p_bend * sin(3.14159 * t);
  float x = uv.x - spine;
  float w = p_girth * (0.095 + 0.068 * pow(1.0 - t, 3.0) + 0.031 * pow(t, 8.0));
  float side = x / w;
  float stipple = vnoise(uv * vec2(84.0, 46.0) + p_phase);
  float d = max(abs(x) - w, max(-0.69 - uv.y, uv.y - 0.66)) + 0.009 * (stipple - 0.5);
  if (p_layer < 1.5) {
    float lightness = smoothstep(-0.95, 0.42, side) * (1.0 - 0.26 * smoothstep(0.4, 1.0, side));
    float grain = 0.09 * (stipple - 0.5);
    vec3 skin = mix(c1, c0, clamp(lightness + grain, 0.0, 1.0));
    skin = mix(skin, c2, 0.22 * smoothstep(0.54, 0.94, side));
    float wave = p_front - t - 0.045 * side + 0.028 * sin(8.0 * t + p_phase + 3.0 * side);
    float wash = smoothstep(-p_softness, p_softness, wave);
    vec3 cool = mix(c1, c0, clamp(0.34 + 0.60 * lightness + grain, 0.0, 1.0));
    cool = mix(cool, c2, 0.47 * lightness + 0.24 * smoothstep(0.0, 0.36, wave));
    return vec4(inked(mix(skin, cool, wash), d * 2.5), fillw(d, 0.12));
  }
  if (p_layer < 2.5) {
    vec2 q = (uv - vec2(-0.16, -0.69)) / p_plumage;
    float sweep = q.x - 0.29 * q.y + 0.85 * q.x * q.y;
    float tuft = sin(56.0 * sweep + 1.7 * sin(25.0 * sweep + p_phase) + 1.6 * stipple);
    float outer = ova(q + vec2(0.11, 0.035), vec2(0.42, 0.152));
    float collar = ova(q - vec2(0.0, 0.044), vec2(0.262, 0.112));
    float edge = min(outer, collar) - 0.017 * tuft - 0.019 * (stipple - 0.5);
    float ridge = smoothstep(-0.01, 0.012, q.y + 0.036 - 0.85 * q.x * q.x + 0.034 * tuft);
    vec3 feather = mix(c1, c0, 0.22 + 0.09 * tuft + 0.36 * ridge + 0.14 * stipple);
    feather = mix(feather, c2, 0.7 * smoothstep(-0.025, 0.14, q.y + 0.031 * tuft));
    return vec4(inked(feather, edge * 2.3), fillw(edge, 0.18));
  }
  vec2 q = uv - vec2(0.149, 0.659);
  float fuzz = 0.013 * (stipple - 0.5) * smoothstep(0.0, 0.12, q.y - q.x);
  float skull = ova(q, vec2(0.215, 0.171)) + fuzz;
  float chin = ova(q - vec2(0.053, -0.064), vec2(0.163, 0.115));
  float face = min(skull, chin);
  float b = (q.x - 0.126) / p_bill;
  float mid = q.y + 0.046 + 0.30 * b;
  float beak = ova(vec2(b - 0.113, mid), vec2(0.158, 0.071 - 0.035 * clamp(b / 0.27, 0.0, 1.0)));
  float rim = min(face, beak);
  vec3 down = mix(c1, c0, smoothstep(-0.15, 0.09, q.y + 0.25 * q.x));
  down = mix(down, c2, 0.76 * smoothstep(0.048, 0.165, q.y) + 0.21 * stipple);
  vec3 horn = mix(c1, c0, smoothstep(-0.05, 0.025, mid));
  horn *= 1.0 - 0.75 * fillw(abs(mid + 0.011) - 0.005, 0.025);
  horn *= 1.0 - 0.8 * fillw(ova(vec2(b - 0.105, mid - 0.022), vec2(0.021, 0.008)), 0.025);
  vec3 head = mix(down, horn, fillw(beak, 0.055));
  vec2 eye = q - vec2(0.046, 0.039);
  float socket = ova(eye, vec2(0.077, 0.071 * p_lid));
  head = mix(head, c2, fillw(socket - 0.013, 0.07));
  head = mix(head, c1 * 0.15, fillw(socket, 0.07));
  head = mix(head, c2, fillw(length(eye - vec2(0.023, 0.023 * p_lid)) - 0.021 * p_lid, 0.02));
  return vec4(inked(head, rim * 2.8), fillw(rim, 0.15));
}`,
});
