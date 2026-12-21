import { defineShape } from '../core/define.ts';

// A radial coordinate measured from the instantaneous hoop, not from a fixed circle.
// The hoop, the stretched hide and the travelling ridges share the same boundary.
export const hoopSkin = defineShape({
  name: 'hoop-skin',
  about: 'A flexing hoop, its taut membrane and crests travelling in from the edge.',
  params: { part: 0, bend: 0, twist: 0, lobes: 3, gauge: 0.1, travel: 0, waves: 3, strength: 1 },
  glsl: `vec4 shape(vec2 uv) {
    vec2 q = uv * 1.43;
    float r = length(q);
    vec2 n = q / max(r, 0.0001);
    float a = atan(q.y, q.x + 0.00001);
    float mode = cos(a * p_lobes + p_twist);
    float skew = sin(a * 2.0 - p_twist);
    float rim = 1.0 + p_bend * (mode + 0.36 * skew);
    float edge = r - rim;
    float sun = dot(n, vec2(-0.55, 0.835));
    if (p_part > 1.5) {
      float x = edge / p_gauge;
      float d = (abs(edge) - 0.5 * p_gauge) / 1.43;
      float rounded = sqrt(max(0.0, 1.0 - 4.0*x*x));
      float key = clamp(0.52 * rounded + sun*x + 0.13, 0.0, 1.0);
      float sheen = smoothstep(0.68, 0.96, key);
      float bindings = smoothstep(0.88, 0.93, cos(12.0*a + p_twist * 0.18));
      float collar = smoothstep(0.68, 0.79, cos(12.0*a + p_twist * 0.18));
      vec3 metal = mix(c1, c0, key*key);
      metal = mix(metal, c2, 0.82*sheen);
      metal = mix(metal, c1, 0.8*collar);
      metal = mix(metal, c2, 0.9*bindings*rounded);
      return vec4(inked(metal, 3.8*d), fillw(d, 0.08));
    }
    float rho = r / rim;
    float t = p_travel - (1.0 - rho);
    float phase = 6.2831853 * (p_waves*t + 0.07*mode*rho);
    float packet = smoothstep(-0.09, 0.04, t) * (1.0 - smoothstep(0.45, 1.18, t));
    float amp = packet * p_strength * smoothstep(0.01, 0.16, rho);
    float slope = cos(phase) * amp;
    vec3 normal = normalize(vec3(-n * slope * 1.65, 1.0));
    float light = max(0.0, dot(normal, vec3(-0.48, 0.64, 0.60)));
    if (p_part < 0.5) {
      float taut = 0.02 + 0.63*light + 0.24*(1.0-rho) + 0.16*sun*rho;
      float seam = smoothstep(0.68, 0.97, rho);
      vec3 hide = mix(c1, c0, clamp(taut - 0.38*seam, 0.0, 1.0));
      hide *= 1.0 - 0.24*seam - 0.19*amp*(1.0-light);
      hide = mix(hide, c2, 0.63*amp*pow(light, 5.0));
      return vec4(hide, fillw(edge / 1.43, 0.12));
    }
    float crest = (1.0 - sin(phase)) - amp * (0.46 + 0.21*sun);
    float cut = max(crest * 0.052, max(rho - 0.96, 0.04 - amp));
    vec3 glint = mix(c0, c1, smoothstep(-0.75, 0.94, sun));
    glint = mix(glint, c2, 0.65*smoothstep(0.82, 1.0, sin(phase))*light);
    return vec4(glint, fillw(cut, 0.045));
  }`,
});
