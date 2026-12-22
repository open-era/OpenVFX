import { defineShape } from '../core/define.ts';

/** A flat toothed key: a bow loop at the hub side and a blade with three notches along +x. */
export const keyBlade = defineShape({
  name: 'key-blade',
  about: 'A flat key with a bow loop and a toothed blade, its origin at the keyring hub.',
  params: {
    bowX: -0.66, bowOuter: 0.33, bowInner: 0.16, root: -0.47, tip: 1,
    width: 0.11, tooth: 0.18, toothGap: 0.22, toothHalf: 0.052,
  },
  glsl: `vec4 shape(vec2 uv) {
  float band = 0.5 * (p_bowOuter - p_bowInner);
  float mid = 0.5 * (p_bowOuter + p_bowInner);
  float dBow = abs(length(uv - vec2(p_bowX, 0.0)) - mid) - band;
  float dBlade = max(max(uv.x - p_tip, p_root - uv.x), abs(uv.y) - p_width);
  float dTeeth = 1.0;
  for (int i = 0; i < 3; i++) {
    float cx = p_tip - p_tooth - p_toothGap * float(i);
    float box = max(abs(uv.x - cx) - p_toothHalf, abs(uv.y + 0.69 * p_width) - 0.41 * p_width);
    dTeeth = min(dTeeth, box);
  }
  float d = max(min(dBow, dBlade), -dTeeth);
  float ink = d * max(1.0, 0.085 / max(p_width, 1e-3));
  vec3 rgb = mix(c1, c0, 0.42 + 0.58 * clamp((uv.x - p_bowX) / max(0.01, p_tip - p_bowX), 0.0, 1.0));
  rgb = mix(rgb, c2, 0.26 * smoothstep(-0.2 * p_width, 0.85 * p_width, uv.y));
  return vec4(inked(rgb, ink), fill(d));
}`,
});
