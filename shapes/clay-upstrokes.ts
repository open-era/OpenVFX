import { defineShape } from '../core/define.ts';

// The brush leaves a stationary comb pattern in its wake. Only the roll of
// clay pushed ahead of the bristles travels with the leading edge.
export const clayPull = defineShape({
  name: 'clay-pull',
  about: 'A wet brush load pulled up into broken ridges with a folded lip.',
  params: { front: 1, tremor: 0.5, phase: 1, comb: 4, drag: 0.1 },
  glsl: `vec4 shape(vec2 point) {
  vec2 uv = point * vec2(1.28, 1.21);
  float t = uv.y * 0.5 + 0.5;
  float a = p_phase;
  float catchOffset = vnoise(vec2(13.0*t, a))*2.0 - 1.0;
  float slip = catchOffset + 0.36*sin(51.0*t - 2.0*a);
  float x = uv.x - p_drag*(2.0*t-1.0) - 0.13*p_tremor*slip - 0.075*sin(6.0*t+a);
  float pulp = vnoise(vec2(12.0*x+a, 47.0*t));
  float grit = vnoise(uv*vec2(38.0, 124.0)+a);
  float halfBand = 0.59 - 0.17*t + 0.046*sin(17.0*t+a) + 0.052*(pulp-0.5);
  float s = x/halfBand;
  float flute = (s + 0.06*sin(4.3*s+a) + 0.035*sin(t*12.0+a) + 0.034*slip)*p_comb*3.14159 + a;
  float pressure = vnoise(vec2(3.0*s+a, 7.0*t+a));
  float ridge = (sin(flute) + 0.41*sin(2.0*flute+0.7)) * smoothstep(0.12,0.68,pressure) + 0.23*(grit-0.5);
  float tooth = vnoise(vec2(10.0*s+a, a));
  float bottom = 0.046 + 0.064*s*s + 0.024*tooth;
  float top = 0.05 + 0.9*p_front - (0.05+0.105*p_front)*s*s + 0.057*(tooth-0.5) + 0.016*ridge;
  float edge = max(abs(x)-halfBand, 3.2*max(bottom-t, t-top));
  float lip = exp(-abs(top-t-0.032)*47.0);
  float lightness = 0.47 - 0.26*s - 0.22*s*s + 0.19*ridge + 0.32*lip + 0.14*(pulp-0.5) + 0.12*(grit-0.5);
  vec3 clay = mix(c1,c0,smoothstep(0.04,0.48,lightness));
  clay = mix(clay,c2,smoothstep(0.5,0.91,lightness));
  clay *= (0.58 + 0.42*smoothstep(0.0,0.115,-edge) + 0.17*(grit-0.5)) * (0.67 + 0.33*smoothstep(-0.85,0.23,ridge));
  return vec4(inked(clay,edge),fillw(edge,0.26));
}`,
});
