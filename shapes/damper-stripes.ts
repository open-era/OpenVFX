import { defineShape } from '../core/define.ts';

export const damper = defineShape({
  name: 'damper-stripes',
  about: 'Cutaway hydraulic strut with layers of fluorescent dye displaced by a sliding piston.',
  params: { layer: 0, bore: 0.32, bands: 5, thick: 0.33, shear: 0.58, phase: 0, calm: 1, travel: 0, flow: 0 },
  glsl: `float damperBox(vec2 q, vec2 b, float r) {
    vec2 d = abs(q) - b + r;
    return length(max(d, 0.0)) + min(max(d.x, d.y), 0.0) - r;
  }
  vec4 shape(vec2 uv) {
    uv *= vec2(0.56, 1.07);
    float r = p_bore;
    float x = uv.x / r;
    float y = uv.y;
    float side = abs(uv.x);
    float face = 0.24 - p_travel;
    float foot = -0.665;
    float h = face - foot;
    float z = (y - foot) / h;
    float wall = damperBox(uv - vec2(0.0, (face + foot) * 0.5), vec2(r, h * 0.5), 0.035);
    float polish = smoothstep(-0.92, -0.32, x) * (1.0 - smoothstep(-0.32, 0.65, x));
    if (p_layer < 0.5) {
      float shell = damperBox(uv + vec2(0.0, 0.16), vec2(r + 0.042, 0.55), 0.055);
      float collars = damperBox(vec2(uv.x, abs(y + 0.16) - 0.535), vec2(r + 0.081, 0.075), 0.029);
      float socket = length(uv + vec2(0.0, 0.87));
      float lug = max(socket - 0.116, 0.054 - socket);
      float neck = damperBox(uv + vec2(0.0, 0.763), vec2(0.079, 0.059), 0.013);
      float d = min(min(shell, collars), min(lug, neck));
      vec3 metal = mix(c0, c1, 0.13 + 0.72 * polish);
      metal = mix(metal, c2, 0.7 * fillw(abs(x + 0.62) - 0.105, 0.1));
      metal *= 0.48 + 0.52 * step(collars, 0.0);
      metal = mix(metal, c1, 0.7 * step(socket, 0.12));
      return vec4(inked(metal, d * 2.6), fillw(d, 0.15));
    }
    if (p_layer < 1.5) {
      float caustic = 0.5 + 0.5 * sin(13.0 * z + 3.4 * x + p_flow * 2.0 + p_phase * 6.28);
      vec3 oil = mix(c0, c1, 0.07 + 0.44 * polish + 0.14 * caustic);
      oil = mix(oil, c2, 0.25 * smoothstep(0.58, 1.0, x));
      oil *= (0.44 + 0.36 * polish) * (0.65 + 0.35 * smoothstep(0.0, 0.18, z));
      return vec4(inked(oil, wall * 2.8), fillw(wall, 0.16));
    }
    if (p_layer < 2.5) {
      // Wall drag holds the ends back; the centreline overshoots on the return stroke.
      float bow = (1.0 - x*x) * (0.27 * p_flow + 0.17 * sin(7.0 * z + p_phase * 6.28 + p_flow));
      float curl = 0.14 * sin(4.5 * x - z * 4.0 + 3.0 * p_flow + p_phase * 6.28);
      float band = z * p_bands + p_shear * (bow + curl) + 0.12 * x + 0.08 * p_flow;
      float dist = abs(fract(band) - 0.5);
      float w = p_thick * (0.44 + 0.10 * polish + 0.16 * p_travel + (EDGE < 0.2 ? 0.14 : 0.0));
      float fade = smoothstep(0.0, 0.09, 1.0 - abs(x));
      float strip = fillw((dist - w) * h / p_bands, 0.035);
      float lightBand = halo(max(dist - w, 0.0), 0.25 - 0.21 * p_thick);
      vec3 dye = mix(c0, c1, 0.48 + 0.42 * sin(band * 2.4 + x * 1.3));
      dye = mix(dye, c2, (0.36 + 0.53 * polish) * fillw((dist - 0.42*w) * h / p_bands, 0.02));
      float a = max(strip, EDGE > 0.2 ? lightBand * 0.56 : 0.0);
      return vec4(dye, a * fillw(wall + 0.006, 0.06) * fade);
    }
    if (p_layer < 3.5) {
      float d = 2.0;
      float gleam = 0.0;
      for (int i = 0; i < 7; ++i) {
        float t = float(i) + p_phase;
        float bx = 0.72 * sin(19.3 * t) + 0.09 * sin(4.0 * t + p_flow);
        float by = (float(i) + 0.55 + 0.22 * sin(12.7 * t + 1.8 * p_flow)) / 7.0;
        vec2 q = uv - vec2(r * bx, foot + h * by);
        float b = 0.014 + 0.019 * fract(8.34 * t);
        d = min(d, abs(length(q) - b) - max(0.005, 0.48 * PIXEL));
        gleam = max(gleam, fillw(length(q + vec2(0.36, -0.46) * b) - 0.49*b, 0.018));
      }
      return vec4(mix(c0, c1, gleam), max(gleam, fillw(d, 0.016)) * fillw(wall, 0.04));
    }
    if (p_layer < 4.5) {
      float top = 0.879 - p_travel;
      float rod = damperBox(uv - vec2(0.0, top - 0.352), vec2(r * 0.31, 0.27), 0.014);
      float plate = damperBox(uv - vec2(0.0, face + 0.043), vec2(r + 0.005, 0.049), 0.019);
      float cap = length(uv - vec2(0.0, top));
      float eye = max(cap - 0.116, 0.052 - cap);
      float d = min(eye, min(rod, plate));
      vec3 steel = mix(c1, c0, smoothstep(-0.34, -0.09, x) * (1.0 - smoothstep(0.04, 0.34, x)));
      steel = mix(steel, c2, 0.82 * fillw(abs(x + 0.11) - 0.065, 0.05));
      steel = mix(steel, mix(c0, c2, polish), step(plate, 0.0));
      steel = mix(steel, c0, step(cap, 0.12));
      return vec4(inked(steel, d * 3.0), fillw(d, 0.08));
    }
    float rail = damperBox(vec2(side - r - 0.016, y + 0.16), vec2(0.013, 0.463), 0.01);
    float shine = damperBox(uv - vec2(-0.79*r, -0.06), vec2(0.014, 0.255), 0.013);
    float glint = damperBox(uv - vec2(-0.79*r, -0.411), vec2(0.014, 0.047), 0.013);
    vec3 gleam = mix(c0, c2, smoothstep(-0.5, 0.28, y));
    return vec4(mix(gleam, c1, step(uv.x, 0.0)), fillw(min(rail, min(shine, glint)), 0.033));
  }`,
});
