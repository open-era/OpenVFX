import { defineShape } from '../core/index.ts';

// The nose is on the left. Cropping the right edge hides the shank inside the sleeve
// without compressing the nose bevel or the two grooves cut into it.
export const slidingPin = defineShape({
  name: 'sliding-pin',
  about: 'Turned pin or flanged guide sleeve, with a polished upper facet and recessed bands.',
  params: { sleeve: 0, groove: 0.85 },
  glsl: `vec4 shape(vec2 uv) {
    // Leave an empty margin around both ends for antialiasing on long, thin quads.
    vec2 local = uv * 1.25;
    float x = (local.x + 1.0) * ASPECT;
    float end = 2.0 * ASPECT - x;
    float y = local.y;
    float nose = max(0.0, 0.43 - x);
    float ring = min(abs(x - p_groove), abs(x - p_groove - 0.25));
    float cut = 1.0 - smoothstep(0.05, 0.09, ring);
    float edge = 0.77 - 0.66 * nose - 0.075 * cut;
    float face = max(0.04 - x, 0.015 - end);
    float ridge = 1.0 - smoothstep(0.15, 0.22, abs(x - 0.33));
    if (p_sleeve > 0.5) {
      ridge = max(ridge, 1.0 - smoothstep(0.08, 0.14, abs(end - 0.26)));
      edge = 0.68 + 0.24 * ridge;
      cut = 1.0 - smoothstep(0.035, 0.075, abs(x - 0.62));
      face = max(0.09 - x, 0.09 - end);
    }
    float d = max(face, abs(y) - edge);
    float h = y / edge;
    float high = smoothstep(0.05, 0.22, h) * (1.0 - smoothstep(0.47, 0.63, h));
    vec3 body = mix(c1, c0, 0.14 + 0.86 * smoothstep(-0.50, -0.29, h));
    body = mix(body, c2, high * 0.93);
    body = mix(body, c2, 0.58 * ridge);
    body = mix(body, c1, 0.92 * cut);
    return vec4(inked(body, d), fillw(d, 0.38));
  }`,
});
