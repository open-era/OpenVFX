import { defineShape } from '../core/define.ts';

// A single opening in the canopy splits the light into strips with a common vanishing point.
export const clearingRays = defineShape({
  name: 'clearing-rays',
  about: 'A fan of broken sunbeams spreading from a bright opening in the canopy.',
  params: { open: 1, lean: 0.48, drift: 0 },
  glsl: `vec4 shape(vec2 uv) {
  float drop = (0.72 - uv.y) / 1.67;
  float x = uv.x + p_lean * (0.92 - 1.36 * drop) - p_drift;
  float span = 0.085 + 0.76 * clamp(drop, 0.0, 1.0);
  float ray = x / span;
  float gap = min(abs(ray + 0.12) - 0.17*p_open, abs(ray - 0.27) - 0.074*p_open);
  gap = min(gap, min(abs(ray + 0.49) - 0.052*p_open, abs(ray - 0.61) - 0.032*p_open));
  float run = smoothstep(-0.025, 0.10, drop) * (1.0 - smoothstep(0.55, 1.0, drop));
  float shaft = fillw(gap * span, 0.08) * run;
  float r = length(vec2(x + drop * 1.36 * p_lean, uv.y - 0.72));
  float sun = fillw(r - 0.088*p_open, 0.09);
  vec3 tint = mix(c0, c1, clamp(0.8-drop,0.0,1.0));
  if (EDGE > 0.2) {
    float haze = halo(r, 0.27*p_open + 0.001) + 0.24 * run * halo(abs(ray), 0.62);
    float shine = 0.72 * shaft + haze + 0.21 * run * halo(max(0.0, gap), 0.12);
    return vec4(mix(tint, c2, max(sun, halo(r, 0.15))), min(1.0, sun + p_open*shine));
  }
  float cut = max(gap * span, max(-drop, drop - (0.72 + 0.23*cos(10.0*ray)) * p_open));
  return vec4(mix(tint, c2, sun), max(sun, fillw(cut, 0.04)));
}`,
});
