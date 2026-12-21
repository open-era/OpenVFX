import { defineShape } from '../core/define.ts';

// The same cone footprint controls transmission through the shade and the two
// light passes. Keeping the profile radial prevents a slit at the last dot.
export const spotFalloff = defineShape({
  name: 'spot-falloff',
  about: 'A round stage light with a feathered shadow, coloured spill and a diffuse hot centre.',
  params: { radius: 0.8, feather: 0.2, focus: 0.6, phase: 0, pass: 0, dyed: 0, open: 1, flat: 0 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 q = (uv - ANCHOR) * vec2(ASPECT, 1.0);
  float r = p_radius * (UNIT > 0.0 ? UNIT * 4.32 : 1.0);
  vec2 pt = q / max(0.0001, r);
  float d = length(pt);
  float w = p_feather * mix(1.0, 0.35, p_flat);
  float pool = (1.0 - smoothstep(1.0-w, 1.0+w, d)) * p_open;
  float hot = 1.0 - smoothstep(0.0, p_focus, d);
  if (p_pass < 0.5) {
    float radial = length(q) / max(1.0, ASPECT);
    vec3 shade = mix(c0, c1, smoothstep(0.25, 0.78, radial));
    shade = mix(shade, c2, smoothstep(0.77, 1.07, radial));
    float transmission = 1.0 - 0.82 * smoothstep(0.0, 1.05, d);
    return vec4(shade * p_dyed, 1.0 - pool * transmission);
  }
  if (p_pass < 1.5) {
    float falloff = 1.0 - smoothstep(0.54, 1.0 + w, d);
    vec3 lamp = mix(c1, c0, falloff);
    lamp = mix(lamp, c2, 0.39 * hot);
    return vec4(lamp, pool * (0.37 + 0.28 * falloff + 0.12 * hot));
  }
  float penumbra = 1.0 - smoothstep(0.0, w * 2.2, abs(d - 0.93));
  float spill = penumbra * (1.0 - smoothstep(1.0, 1.0 + 2.2*w, d));
  float bias = dot(pt, vec2(cos(p_phase), sin(p_phase)));
  vec3 light = mix(c0, c1, smoothstep(-0.9, 0.9, bias));
  return vec4(light, spill * p_open * (0.41 + 0.23 * clamp(bias, -1.0, 1.0)));
}`,
});
