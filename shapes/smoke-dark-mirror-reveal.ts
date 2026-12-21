import { defineShape } from '../core/define.ts';

// A narrow inner lip separates the travelling reflection from the stationary metal bevel.
export const darkMirror = defineShape({
  name: 'dark-mirror-glass',
  about: 'Oval black glass with a fluted bezel and two slanting bands of reflected light.',
  params: { oval: 0.7, rim: 0.1, gleam: 0.5, sweep: 0, gap: 0 },
  glsl: `vec4 shape(vec2 uv) {
    vec2 q = vec2(uv.x / p_oval, uv.y);
    float r = length(q);
    float d = (r - 0.91) * p_oval;
    float face = 0.91 - p_rim;
    vec2 n = q / max(0.001, r);
    float key = 0.5 + 0.5 * dot(n, vec2(-0.6, 0.8));
    float bevel = (r - face) / p_rim;
    float shine = mix(1.0 - key, key, smoothstep(0.32, 0.59, bevel));
    vec3 metal = mix(c0 * 0.42, c1, 0.23 + 0.77 * shine);
    float ridge = stroke(r - face - 0.61 * p_rim, 0.18 * p_rim);
    metal = mix(metal, c2, ridge * (0.26 + 0.74 * key));
    float slant = q.x - 0.45 * q.y + 0.13 * r * r - p_sweep;
    float bands = fillw(abs(slant) - 0.095, 0.17) + 0.75 * fillw(abs(slant - 0.19) - 0.025, 0.04);
    float cloud = smoothstep(0.28, 0.86, abs(q.x) + 0.12 * sin(9.0 * q.y + 4.0 * p_gap) - 0.34 * p_gap);
    vec3 glass = c0 * (0.055 + 0.19 * r * r + 0.12 * key * r);
    glass += c1 * (0.19 * cloud + 0.04 * (1.0 - q.y));
    glass = mix(glass, c2, p_gleam * bands * (0.24 + 0.48 * key));
    glass += c1 * stroke(r - face + 0.047, 0.018) * (0.13 + 0.62 * (1.0 - key));
    vec3 paint = mix(glass, metal, fillw(face - r, 0.05));
    return vec4(inked(paint, d * 2.6), fillw(d, 0.12));
  }`,
});
