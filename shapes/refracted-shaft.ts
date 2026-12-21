import { defineShape } from '../core/define.ts';

/** A distant point seen through a density gradient. The narrow image and its
 * diffuse fan share a tangent at the source, then separate in the thick air. */
export const refractedShaft = defineShape({
  name: 'refracted-shaft',
  about: 'A distant light spilling a bent shaft through an inversion layer.',
  params: { bend: 0.3, slope: 0.4, width: 0.15, haze: 0.5, pin: 0.055 },
  glsl: `vec4 shape(vec2 uv) {
    vec2 q = uv - vec2(-0.30, 0.64);
    float s = clamp(-q.y / 1.50, 0.0, 1.0);
    float arc = smoothstep(0.24, 0.74, s);
    float x = q.x - p_slope * s - p_bend * arc;
    float cone = p_width * (0.22 + s * (1.55 + p_haze));
    float reach = smoothstep(0.0, 0.035, s) * (1.0 - smoothstep(0.48, 1.0, s));
    float r = length(q);
    float eye = fillw(r - p_pin, p_pin);
    float d = abs(x) / cone;
    float fan = halo(d, 1.15) * reach;
    float strand = halo(abs(x + cone * 0.21), cone * 0.24) * reach;
    float corona = halo(r, p_pin * (3.1 + p_haze * 3.2));
    float flare = halo(length(q * vec2(0.28, 3.9)), p_pin * 1.5);
    float lit = max(strand, max(eye, flare));
    float cover = max(lit, max(corona, fan * 0.77));
    if (EDGE < 0.2) {
      float slip = abs(x + cone * 0.21);
      float wide = fillw(abs(x) - cone * reach * 0.70, 0.1);
      float slim = fillw(slip - cone * reach * 0.18, 0.035);
      float activeRay = step(0.02, reach);
      float crossRay = fillw(length(q * vec2(0.29, 3.8)) - p_pin, p_pin);
      lit = max(eye, max(crossRay, slim * activeRay));
      cover = max(lit, max(wide * activeRay, fillw(r - 1.75 * p_pin, p_pin)));
    }
    vec3 tint = mix(c1, c2, smoothstep(0.12, 0.84, s));
    return vec4(mix(tint, c0, lit), cover);
  }`,
});
