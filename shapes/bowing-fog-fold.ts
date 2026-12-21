import { defineShape } from '../core/define.ts';

// All three overlapping volumes sample the same coordinates in the unbent sheet.
export const fogFold = defineShape({
  name: 'bowing-fog-fold',
  about: 'One depth slice of a mist curtain, with fibres pulled around a pressure front.',
  params: { band: 0, span: 1, shift: 0, bow: 0, noise: 0.5, phase: 0, drift: 1, veil: 1 },
  glsl: `vec4 shape(vec2 uv) {
  float y = uv.y * 0.56 + p_band;
  float dome = 1.0 - smoothstep(0.045, 0.84, abs(y));
  float swell = p_bow * dome;
  float x = (uv.x * p_span + p_shift - swell) / (1.0 + 0.18 * swell);
  vec2 q = vec2(x, y * 2.15 - U * p_drift) + vec2(p_phase, 0.7 * p_phase);
  float eddy = fbm(q * 2.4 + vec2(0.0, 0.42*U*p_drift));
  vec2 roll = q + p_noise * vec2(eddy - 0.5, 0.17*sin(5.0*x + 4.0*eddy));
  float cloud = fbm(roll * vec2(4.2, 2.8));
  float strands = fbm(roll * vec2(11.0, 2.4) + vec2(cloud, eddy));
  float fringe = (0.46 + 0.62*p_noise) * (0.61*(cloud - 0.5) + 0.26*(eddy - 0.5) + 0.32*(strands - 0.5));
  float side = abs(x) - 0.68 + fringe;
  float endCap = (abs(y) - 0.82) * 1.7 + 1.3*fringe;
  float erosion = 1.0 - p_veil;
  float thinning = vnoise(roll * vec2(7.0, 3.8) + vec2(2.8, 0.5));
  float d = max(side, endCap) + erosion * (0.63 + 1.36*thinning);
  d = max(d, abs(x) - 0.88 + 0.13*thinning);
  float shade = 0.47*cloud + 0.34*strands + 0.19*eddy + 0.12*swell*x - 0.08*x + 0.04 + 0.15*erosion;
  float light = smoothstep(0.32, 0.68, shade);
  if (EDGE < 0.2) light = floor(light*4.0+0.5)*0.25;
  vec3 colour = mix(mix(c0, c1, min(1.0, light*1.9)), c2, smoothstep(0.50, 1.0, light));
  float seam = abs(uv.y);
  float a = fill(d) * fillw(seam - 0.83, 0.45);
  if (EDGE > 0.2) {
    float vapour = smoothstep(0.13, 0.81, 0.60*cloud + 0.40*strands);
    a = (1.0 - smoothstep(-0.34, 0.16, d)) * (0.26 + 0.60*vapour);
    a *= 1.0 - smoothstep(0.25, 0.93, seam);
  }
  return vec4(colour, a);
}`,
});
