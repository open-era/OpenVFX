import { defineShape } from '../core/define.ts';

/**
 * A compact car in side profile, facing right, filling its quad from the ground at uv.y -0.96 to its roof at
 * uv.y p_roof. The body shades from c0 on top to c1 low down, with c2 on the windows, hubs and headlamp.
 */
export const washCar = defineShape({
  name: 'wash-car',
  about: 'A compact car in side profile with two wheels, split windows and a headlamp, ready to roll through a wash bay.',
  params: { roof: 0.82, wheel: 0.31 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 q = vec2(uv.x * ASPECT, uv.y);
  // Wheels and the arches cut above them.
  vec2 w1 = q - vec2(-0.78, -0.60);
  vec2 w2 = q - vec2(0.78, -0.60);
  float wd = min(length(w1), length(w2));
  float dTyre = wd - p_wheel;
  float dHub = wd - p_wheel * 0.42;
  float dArch = wd - (p_wheel + 0.09);
  // Rounded lower body.
  vec2 pb = abs(q - vec2(0.0, -0.26)) - vec2(1.22, 0.26);
  float dBody = length(max(pb, 0.0)) + min(max(pb.x, pb.y), 0.0) - 0.12;
  // Cabin: a tapered roof behind the nose.
  float ct = clamp(q.y / p_roof, 0.0, 1.0);
  float hw = mix(0.80, 0.44, ct);
  float dCab = max(abs(q.x + 0.06) - hw, abs(q.y - p_roof * 0.5) - p_roof * 0.5);
  float dShell = min(dBody, dCab);
  // Windows, split by the centre pillar.
  float wt = clamp((q.y - 0.07) / (p_roof - 0.12), 0.0, 1.0);
  float whw = mix(0.68, 0.38, wt);
  float dWin = max(max(abs(q.x + 0.06) - whw, abs(q.y - p_roof * 0.48) - p_roof * 0.34), 0.045 - abs(q.x + 0.03));
  // Headlamp at the nose.
  float dLamp = length(q - vec2(1.16, -0.14)) - 0.08;
  // The silhouette keeps the wheel arches hollow so the scene shows between body and tyre.
  float dSil = min(max(dShell, -dArch), dTyre);
  vec3 rgb = mix(c1, c0, smoothstep(-0.62, 0.30, q.y));
  float win = 1.0 - smoothstep(-0.02, 0.02, dWin);
  float tyre = 1.0 - smoothstep(-0.02, 0.02, dTyre);
  float hub = 1.0 - smoothstep(-0.02, 0.02, dHub);
  float lamp = 1.0 - smoothstep(-0.02, 0.02, dLamp);
  rgb = mix(rgb, c2, win);
  rgb = mix(rgb, c1, tyre);
  rgb = mix(rgb, c2, hub);
  rgb = mix(rgb, c2, lamp);
  return vec4(inked(rgb, dSil), fill(dSil));
}`,
});
