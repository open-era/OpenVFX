import { defineShape } from '../core/define.ts';

// The nap and the braid share a pleated surface. The moving compression changes both
// the depth of the pleats and the slope facing the footlights.
export const landingVelvet = defineShape({
  name: 'landing-velvet',
  about: 'A pleated drop with a weighted braid and an ascending compression wave.',
  params: { lift: 0, folds: 8, phase: 0, front: 0, power: 0, braid: 0.05, trim: 0, cut: 1 },
  glsl: `vec4 shape(vec2 uv) {
  float x = uv.x / 0.91;
  float y = (uv.y + 0.94) / 1.88;
  float bend = sin(5.0*x + p_phase);
  float line = y - p_front + 0.055*bend + 0.038*sin(11.0*x + 0.6);
  float packet = p_power * exp(-29.0*line*line);
  float pool = p_power * exp(-8.0*y) * (0.72 + 0.28*cos(8.0*p_front));
  float tuck = 27.0*y + 1.2*bend + 0.8*sin(15.0*x + p_phase) - 4.0*p_front;
  float wave = packet * sin(24.0*line) + 0.52*pool*sin(tuck);
  float slope = packet * (cos(24.0*line) - 2.42*line*sin(24.0*line)) + 0.58*pool*cos(tuck);
  float side = 0.96 + 0.035*(1.0-y) + 0.032*wave + 0.02*pool;
  float a = x/side;
  float fold = 3.141593*p_folds*(a + 1.0) + 0.5*sin(7.0*a + p_phase + y)
             + 0.26*sin(12.0*a + 4.0*y) + 1.32*wave*cos(4.2*a + p_phase);
  float z = cos(fold) + 0.19*cos(2.0*fold + 0.8) + 0.75*wave;
  vec3 n = normalize(vec3(1.25*sin(fold) + 0.38*sin(2.0*fold + 0.8), -1.45*slope, 1.0));
  float sheen = max(0.0, dot(n, normalize(vec3(-0.56, 0.52, 0.82))));
  float ridge = smoothstep(-0.92, 0.95, z);
  float hem = p_lift + (0.011 + p_lift*0.022)*(1.0 - cos(fold)) + p_lift*0.032*(1.0+bend);
  float h = y - hem;
  float top = p_cut - (1.0-p_cut)*0.14*(1.0+cos(fold));
  float d = max((abs(x)-side)*0.91, max(-h, y-top)*1.88);
  vec3 cloth = mix(c1, c0, 0.14 + 0.78*ridge);
  cloth *= (0.37 + 0.46*sheen + 0.14*ridge) * (0.76 + 0.24*sin(2.8*y));
  // The raised nap catches a broad strip of the accent even after the wave has passed.
  float nap = smoothstep(0.52, 0.97, sheen) * (0.22 + 0.78*ridge);
  cloth = mix(cloth, c2, min(0.8, 0.46*nap + 0.55*max(-slope, 0.0)));
  if (p_trim > 0.5) {
    float t = h/p_braid;
    float cord = min(abs(t-0.39)-0.35, abs(t-1.10)-0.12);
    d = max(d, cord*p_braid*1.88);
    float thread = 0.5 + 0.5*cos(8.0*fold + 6.0*t);
    cloth = mix(c0, c1, 0.28*thread + 0.42*ridge) * (0.68 + 0.32*sheen);
    return vec4(cloth, fillw(d, 0.036));
  }
  return vec4(inked(cloth, d*3.5), fillw(d, 0.065));
}`,
});
