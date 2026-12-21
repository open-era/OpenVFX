import { defineShape } from '../core/define.ts';

/** Orthographic slices of two soft tubes wound around the x axis. */
export const doughTwist = defineShape({
  name: 'dough-twist',
  about: 'Twin helical rolls with tucked ends and a moving pocket of expansion.',
  params: { turns: 2.5, phase: 0, front: 0, span: 0.28, swell: 1, cap: 0.1, crest: 0 },
  glsl: `vec4 shape(vec2 uv) {
  float x = uv.x;
  float t = (x - p_front) / p_span;
  float wave = exp(-t*t*1.6);
  float tuck = smoothstep(0.77, 0.97, abs(x));
  float endX = max(0.0, abs(x) - (0.96 - p_cap)) / p_cap;
  float theta = p_turns * 3.141593 * x + p_phase - 0.4 * t * wave;
  float r = 0.213 * (1.0 + p_swell * wave) * (1.0 - 0.11 * tuck);
  float surge = p_swell * wave;
  float y = uv.y - 0.21 * r * surge - 0.038 * cos(x*4.1 + p_phase);
  vec2 axis = vec2(sin(theta), cos(theta)) * r * (0.74 - tuck * 0.64) / (1.0 + 0.52*surge);
  // For each cross-section solve the front z intersection, then keep the nearer surface.
  vec2 dy = (vec2(y) - vec2(axis.x, -axis.x)) / r;
  vec2 rr = dy*dy + vec2(endX*endX);
  vec2 d = (sqrt(rr) - 1.0) * r;
  vec2 nz = sqrt(max(vec2(0.0), vec2(1.0) - rr));
  vec2 depth = vec2(axis.y, -axis.y) + r*nz - 7.0*max(d,vec2(0.0));
  float side = step(depth.x, depth.y);
  float h = mix(dy.x, dy.y, side);
  float z = mix(nz.x, nz.y, side);
  float edge = min(d.x,d.y);
  float crease = smoothstep(0.0, 0.105, abs(depth.x-depth.y));
  float facing = (1.0-2.0*side)*cos(theta);
  float lit = clamp(0.64*z + 0.36*h + 0.14*facing + 0.14, 0.0, 1.0);
  float grain = vnoise(vec2(x*62.0, h*6.0) + p_phase);
  float flour = smoothstep(0.77, 0.93, grain) * smoothstep(0.2,0.75,z);
  float shine = smoothstep(0.77, 1.0, lit) * (0.42 + 0.24*grain);
  if (p_crest > 0.5) {
    float ridge = abs(h-0.44) + 0.43*t*t + 0.19*(1.0-facing) - 0.27*smoothstep(0.0,0.48,p_swell);
    return vec4(mix(c0,c1,shine), fillw(max(edge, ridge*r), 0.12) * smoothstep(0.0,0.15,p_swell));
  }
  vec3 crust = mix(c1,c0,0.15 + 0.85*lit);
  crust = mix(crust,c2,shine + 0.25*flour);
  crust *= (0.65 + 0.35*crease)*(0.91 + 0.09*grain);
  return vec4(inked(crust,edge*1.7),fillw(edge,0.21));
}`,
});
