import { defineShape } from '../core/define.ts';

// Each section is a circle whose centre drops as it shrinks. Invert that projection
// before unwrapping the wall, so the same helix runs all the way down to the eye.
export const descentWall = defineShape({
  name: 'descent-wall',
  about: 'A foreshortened shaft with recessed ribs, a helical light strip and chasing lamps.',
  params: { layer: 0, drop: 0.36, turns: 3, gauge: 0.18, lamps: 16, phase: 0, travel: 1, bore: 0.1 },
  glsl: `vec4 shape(vec2 uv) {
    float drop = clamp(p_drop, -0.99, 0.99);
    vec2 q = uv / 0.93 + vec2(0.0, drop);
    float k = max(1.0 - drop * drop, 1e-4);
    float r = (sqrt(max(0.0, q.y*q.y + k*q.x*q.x)) - q.y*drop) / k;
    vec2 v = q - vec2(0.0, r*drop);
    float a = atan(v.y, v.x + 0.00001) / 6.2831853 + p_phase;
    float bore = clamp(p_bore, 1e-4, 0.99);
    float negLogBore = max(-log(bore), 1e-4);
    float z = -log(max(r, 0.001));
    float depth = z / negLogBore;
    float clock = U * p_travel;
    float coil = a - depth*p_turns + clock;
    float across = abs(fract(coil + 0.5) - 0.5);
    float pitch = r * (negLogBore / max(p_turns, 1e-4));
    float w = p_gauge * pitch;
    float bounds = max(r - 1.0, p_bore - r);
    float mask = fillw(bounds, 0.08);
    float nearLight = smoothstep(p_bore, 0.94, r);
    if (p_layer < 0.5) {
      float span = fract((a - 0.38*depth)*16.0);
      float courses = fract(depth*7.0);
      float rib = abs(courses - 0.5);
      float panel = smoothstep(0.05, 0.18, span) * (1.0 - smoothstep(0.88, 0.99, span));
      float lit = (0.26 + 0.74*nearLight) * (0.16 + 0.24*panel + 0.18*courses);
      vec3 wall = mix(c0, c1, 0.19*panel) * lit;
      wall += mix(c1, c2, 0.78) * (0.22 + 0.34*nearLight) * smoothstep(0.38, 0.47, rib);
      wall += c2 * 0.32 * (1.0 - smoothstep(0.0, 0.4, across));
      float lip = abs(r - 0.978) - 0.013;
      wall = mix(wall, mix(c2, c1, 0.4 + 0.34*v.y), fillw(lip, 0.04));
      return vec4(inked(wall, bounds*4.0), mask);
    }
    if (p_layer < 1.5) {
      float d = across*pitch - 0.5*w;
      float line = fillw(d, w);
      float shine = 1.0 - smoothstep(0.0, 0.48*p_gauge, across);
      vec3 rail = mix(c0*1.24, c1, shine*0.76) * (0.56 + 0.44*sqrt(clamp(r, 0.0, 1.0)));
      float bloom = EDGE * 0.58 * halo(max(0.0, d), min(1.05*w, 0.14*pitch));
      return vec4(rail, mask * max(line, bloom));
    }
    float signedCoil = fract(coil + 0.5) - 0.5;
    float along = fract((depth + signedCoil/p_turns)*p_lamps - 2.0*clock + 0.5) - 0.5;
    float d = max((abs(along) - 0.27) * pitch, (abs(across - 0.22) - p_gauge*0.32)*pitch);
    float bars = fillw(d, w*0.7);
    float flare = 1.0 - smoothstep(0.0, 0.29, abs(along));
    vec3 bulbs = mix(c0, c1, flare*0.68) * (0.55 + 0.45*nearLight);
    return vec4(bulbs, mask * max(bars, EDGE*0.42*halo(max(d, 0.0), w*0.44)));
  }`,
});
