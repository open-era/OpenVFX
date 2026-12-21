import { defineShape } from '../core/define.ts';

// Orthographic view of a flattened flask turning about its long axis. The
// projected radius and the front face of the glass come from the same ellipse.
export const turningFlask = defineShape({
  name: 'turning-flask',
  about: 'Bevelled bottle with a fluted stopper, swirling liquid and an enamel drop seal.',
  params: { turn: 0, level: -0.16, wave: 0.03, depth: 0.62 },
  glsl: `vec4 shape(vec2 uv) {
  float c = cos(p_turn);
  float s = sin(p_turn);
  float span = sqrt(c*c + p_depth*p_depth*s*s);
  float y = uv.y;
  float x = uv.x / span;
  float foot = 0.09 * (1.0 - smoothstep(-0.86, -0.69, y));
  float shoulder = smoothstep(0.10, 0.47, y);
  float r = 0.535 - foot - 0.357 * shoulder;
  float body = max((abs(x) - r)*span, abs(y + 0.105) - 0.755);
  float neck = max(abs(uv.x) - 0.177, abs(y-0.53) - 0.135);
  float lip = max(abs(uv.x) - 0.247, abs(y-0.65) - 0.072);
  float cap = max(abs(uv.x) - 0.168 - 0.16*(y - 0.71), abs(y-0.80) - 0.103);
  float d = min(min(body, neck), min(lip, cap));
  float q = clamp(x/r, -1.0, 1.0);
  float z = sqrt(max(0.0, 1.0-q*q));
  float face = (q*c - z*p_depth*s) / span;
  float front = (z*c + q*p_depth*s) / span;
  float bevel = smoothstep(0.66, 0.71, abs(face));
  float rim = fillw(-body - 0.064, 0.12);
  vec3 glass = mix(c1, c0, 0.18 + 0.38*z + 0.23*bevel);
  float surface = p_level + p_wave*sin(6.0*x + 2.0*p_turn) + 0.05*q*q;
  float inside = fillw(body + 0.063, 0.2);
  vec3 liquid = mix(c1*0.62, c0, clamp(0.96 + 0.84*(y - surface) - 0.28*q, 0.0, 1.0));
  liquid = mix(liquid, c2, 0.85*stroke(y-surface, 0.041));
  glass = mix(glass, liquid, inside * fillw(y-surface - 0.019, 0.14));
  glass = mix(glass, c2, 0.75 * rim);
  float seam = abs(abs(face) - 0.71) - 0.02;
  glass = mix(glass, c2, 0.47 * fillw(seam, 0.09));
  float shine = max(abs(q+0.79)-0.072, abs(y+0.025)-0.21);
  glass = mix(glass, c2, fillw(shine, 0.14));
  float seal = abs(face)*0.48 + abs(y+0.29)*0.84 - 0.225;
  float enamel = smoothstep(0.0, 0.16, front) * fillw(seal, 0.22);
  vec3 badge = mix(c1*0.62, c2, stroke(seal + 0.028, 0.045));
  float drop = length(vec2(face*0.50, y+0.33)) - 0.094 + 0.42*(y+0.33);
  badge = mix(badge, c2, fillw(drop, 0.1));
  glass = mix(glass, badge, enamel);
  float flute = step(0.4, cos(13.0*asin(clamp(uv.x/0.19,-1.0,1.0)) - 13.0*p_turn));
  vec3 stopper = mix(c1, c0, 0.3 + 0.48*flute);
  stopper = mix(stopper, c2, smoothstep(0.835, 0.848, y));
  glass = mix(glass, stopper, fillw(cap, 0.16));
  vec3 band = mix(c1*0.52, c2, smoothstep(0.622, 0.648, y));
  glass = mix(glass, band, fillw(lip, 0.16));
  return vec4(inked(glass, d), fillw(d, 0.35));
}`,
});
