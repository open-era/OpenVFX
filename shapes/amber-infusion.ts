import { defineShape } from '../core/define.ts';

export const infusionJar = defineShape({
  name: 'amber-infusion',
  about: 'Rolled glass mouth and shoulders around a level bath with descending folds of colour.',
  params: { layer: 0, palette: 0, breadth: 0.69, level: 0.31, brew: 0, phase: 0, strength: 0.83, beads: 5, gleam: 0.055 },
  glsl: `float jarBox(vec2 pt, vec2 halfSize, float r) {
    vec2 q = abs(pt) - halfSize + r;
    return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - r;
  }
  vec4 shape(vec2 uv) {
    float x = uv.x / p_breadth;
    float y = uv.y;
    float roundBase = 0.06 * x*x;
    float wall = jarBox(vec2(uv.x, y + 0.112 - roundBase), vec2(p_breadth, 0.764), 0.205);
    float neck = jarBox(vec2(uv.x, y - 0.63), vec2(0.77*p_breadth, 0.18), 0.05);
    float outer = min(wall, neck);
    float edge = abs(x);
    if (p_layer < 0.5) {
      float foot = y + 0.796 - roundBase;
      float sheen = 0.28 + 0.34 * smoothstep(0.4, 1.0, edge) + 0.22 * stroke(foot, 0.025);
      vec3 glass = mix(c1, c0, sheen);
      glass = mix(glass, c2, 0.64 * stroke(outer + 0.036, 0.026));
      glass = mix(glass, c2, 0.46 * stroke(foot + 0.045, 0.012));
      float opening = max(outer + 0.065, max(p_level - 0.11 - y, y - 0.604));
      float opacity = EDGE > 0.2 ? 0.25 + 0.75 * smoothstep(-0.13, -0.06, outer) : 1.0 - fillw(opening, 0.1);
      return vec4(inked(glass, outer * 1.9), fillw(outer, 0.18) * opacity);
    }
    float ripple = sin(p_brew*3.14159) * 0.027 * sin(5.0*x + p_phase + p_brew*5.0);
    float top = y - p_level - ripple;
    float arc = sqrt(max(0.0, 1.0 - x*x / 0.81));
    float bath = max(wall + 0.067, top - 0.078*arc);
    if (p_layer < 1.5) {
      float depth = clamp((0.078 - top) / (p_level + 0.87), 0.0, 1.0);
      float swirl = x + 0.135*sin(9.0*depth - 4.0*p_brew + p_phase) * sin(depth*3.14);
      float fold = sin(8.0*swirl + p_phase + 4.0*depth + 2.4*p_brew);
      float curl = sin(14.0*swirl - 5.0*depth + fold + p_phase);
      float front = p_brew*1.8 - 0.4 - depth + 0.16*fold + 0.09*curl;
      float dye = mix(p_brew, smoothstep(-0.23, 0.23, front), 0.72);
      float density = p_strength * dye;
      // On bright backdrops the contrast role can be darker than the brew.
      float value = max(max(c0.r, c0.g), c0.b);
      vec3 clear = max(c2, vec3(value) * 1.12);
      vec3 pale = mix(clear, c0, 0.23 + 0.16*depth);
      vec3 tint = mix(c0, c0*c0*c0, density) * (1.0 - 0.43*density);
      if (p_palette > 0.5) {
        pale = mix(c2, c0, 0.18 + 0.35*depth);
        tint = mix(c0, c1, 0.18 + 0.65*smoothstep(0.22, 0.94, depth)) * (1.0 - 0.38*density);
      }
      vec3 liquid = mix(pale, tint, smoothstep(0.0, 0.68, density));
      liquid *= 1.0 - 0.26*depth - 0.32*smoothstep(0.55, 0.93, edge);
      float footLight = 1.0 - smoothstep(0.0, 0.16, abs(y + 0.733 - roundBase));
      liquid = mix(liquid, c0, dye * (0.17*footLight + 0.46*stroke(y + 0.748 - roundBase, 0.028)));
      float surface = fillw(-top - 0.078*arc, 0.12);
      vec3 meniscus = mix(mix(pale, c0, dye), c2, 0.79*p_palette);
      liquid = mix(liquid, meniscus * (0.8 + 0.14*arc), surface);
      liquid = mix(liquid, c2, 0.65 * stroke(top + 0.078*arc, 0.013));
      return vec4(inked(liquid, bath * 3.0), fillw(bath, 0.1));
    }
    if (p_layer < 2.5) {
      float beads = 0.0;
      float glints = 0.0;
      for (int i=0; i<8; i++) {
        float n = float(i);
        if (n < p_beads) {
          float bx = (fract(n*0.618 + p_phase*0.15) - 0.5) * 1.34;
          float by = mix(-0.6, p_level - 0.16, fract(n*0.37 + 0.26 + 0.12*sin(p_phase+n)));
          float r = (0.022 + 0.024*fract(n*0.71 + 0.3)) * (0.85 + 0.15*sin(p_phase + n + p_brew*6.0));
          vec2 q = uv - vec2(bx*p_breadth, by);
          beads = max(beads, stroke(length(q) - r, 0.012));
          glints = max(glints, fillw(length(q + vec2(0.37,-0.5)*r) - 0.44*r, 0.035));
        }
      }
      return vec4(mix(c0, c2, glints), max(beads, glints));
    }
    if (p_layer < 3.5) {
      float lip = length(vec2(x / 0.86, (y - 0.822) / 0.098));
      float collar = jarBox(vec2(uv.x, y - 0.77 - 0.053*x*x), vec2(0.86*p_breadth, 0.066), 0.055);
      float ridge = jarBox(vec2(uv.x, y - 0.652 - 0.05*x*x), vec2(0.81*p_breadth, 0.029), 0.028);
      float outline = min(min(collar, ridge), (lip - 1.0)*0.098);
      vec3 rim = mix(c1, c0, 0.4 + 0.4*cos(8.0*x));
      rim = mix(rim, c1 * 0.42, fillw((lip - 0.78)*0.098, 0.1));
      rim = mix(rim, c2, 0.86*stroke((lip - 0.9)*0.098, 0.018));
      rim = mix(rim, c2, 0.54*stroke(ridge + 0.018, 0.013));
      return vec4(inked(rim, outline * 3.0), fillw(outline, 0.11));
    }
    float stripe = jarBox(vec2(x + 0.715 - 0.12*y*y, y - 0.17), vec2(p_gleam, 0.31), p_gleam);
    float fleck = jarBox(vec2(x + 0.71, y + 0.245), vec2(p_gleam*0.8, 0.054), 0.035);
    float strip = jarBox(vec2(x - 0.814 + 0.105*y*y, y + 0.21), vec2(0.53*p_gleam, 0.395), 0.022);
    float shine = min(stripe, min(fleck, strip));
    return vec4(mix(c1, c2, 0.78), fillw(shine, 0.085));
  }`,
});
