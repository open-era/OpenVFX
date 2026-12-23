// Shapes for arcane.spinning-crystal-mist: a faceted six-sided crystal turning about its vertical axis, and a
// seamless looping swirl of mist that curls around a centre.
import { defineShape } from '../core/define.ts';

export const crystalGem = defineShape({
  name: 'crystal-gem',
  about: 'A faceted six-sided crystal turning about its vertical axis with a pulsing inner light.',
  params: { spin: 0, pulse: 0.6 },
  glsl: `vec4 shape(vec2 uv) {
  float ang = p_spin * 6.2831853;
  // Projection width of a regular hexagon turning about its vertical axis.
  float w = max(abs(cos(ang)), max(abs(cos(ang + 1.0471976)), abs(cos(ang + 2.0943951))));
  float H = 0.86;
  float S = 0.27;
  float R = 0.42;
  float ay = abs(uv.y);
  float t = ay <= S ? 1.0 : clamp((H - ay) / (H - S), 0.0, 1.0);
  float hw = R * w * t;
  float d = max(abs(uv.x) - hw, ay - H);
  float inside = fill(d);
  // Front-hemisphere angle across the prism face, so facets foreshorten toward the edges.
  float q = clamp(uv.x / max(hw, 1e-4), -1.0, 1.0);
  float alpha = acos(q);
  float sector = 1.0471976;
  float k = floor((alpha - ang) / sector);
  float nu = ang + (k + 0.5) * sector;
  float slope = ay <= S ? 0.0 : (uv.y > 0.0 ? 0.85 : -0.85);
  vec3 n = normalize(vec3(cos(nu), slope, sin(nu)));
  vec3 L = normalize(vec3(-0.42, 0.50, 0.75));
  float diff = max(dot(n, L), 0.0);
  float lit = smoothstep(0.02, 0.86, diff);
  vec3 col = mix(c1, c0, lit);
  float core = pow(clamp(1.0 - ay / H, 0.0, 1.0), 1.5);
  float pulse = clamp(p_pulse, 0.0, 1.0);
  // A bright glint that sweeps across the facets as the gem turns.
  float glint = smoothstep(0.52, 0.92, diff);
  col = mix(col, c2, clamp(0.32 * core * (0.45 + 0.55 * pulse) + 0.66 * glint * (0.5 + 0.5 * pulse), 0.0, 0.88));
  // Dark crease lines mark the facet seams so the turn reads clearly in every theme.
  float e = abs(fract((alpha - ang) / sector) - 0.5) * 2.0;
  float ridge = smoothstep(0.86, 0.99, e);
  col = mix(col, c1, ridge * 0.58);
  float glow = EDGE * 0.4 * halo(max(d, 0.0), 0.045);
  return vec4(inked(col, d), max(inside, glow));
}`,
});

export const mistSwirl = defineShape({
  name: 'mist-swirl',
  about: 'Swirling mist wisps curling around a centre, seamless in a loop, soft in soft themes and opaque in flat ones.',
  params: {
    flow: 1,
    twist: 2.4,
    density: 1,
    scale: 5,
    phase: 0,
    thin: 1,
    flat: 0,
    hole: 0.10,
    low: 0,
  },
  glsl: `float mistHash(vec2 c, float per) {
  vec2 w = vec2(mod(c.x, per), c.y);
  return hash21(w + 17.3);
}
float mistNoise(vec2 p, float perX) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  vec2 u = f * f * (3.0 - 2.0 * f);
  float a = mistHash(i, perX);
  float b = mistHash(i + vec2(1.0, 0.0), perX);
  float c = mistHash(i + vec2(0.0, 1.0), perX);
  float d = mistHash(i + vec2(1.0, 1.0), perX);
  return mix(mix(a, b, u.x), mix(c, d, u.x), u.y);
}
vec4 shape(vec2 uv) {
  float r = length(uv);
  float ang = atan(uv.y, uv.x) / 6.2831853;
  float flow = floor(p_flow + 0.5);
  float s = max(1.0, floor(p_scale + 0.5));
  float swirl = fract(ang + 0.5 - p_twist * r + flow * U + p_phase);
  float x = swirl * s;
  float y = r * s * 1.15 + p_phase * 9.0;
  float n1 = mistNoise(vec2(x, y), s);
  float n2 = mistNoise(vec2(x * 2.0, y * 2.1 + 3.7), s * 2.0);
  float n3 = mistNoise(vec2(x * 4.0, y * 4.2 + 7.1), s * 4.0);
  float billow = n1 * 0.56 + n2 * 0.30 + n3 * 0.14;
  // Noise pushes the outer edge in and out so the mist has billowy wisps instead of a round disc.
  float rw = r + (n1 - 0.5) * 0.22;
  float ring = smoothstep(0.03, 0.34, r) * (1.0 - smoothstep(0.56, 1.0, rw));
  float inner = smoothstep(p_hole, p_hole + 0.24, r);
  float edge = (1.0 - smoothstep(0.9, 1.0, max(abs(uv.x), abs(uv.y))));
  float vert = mix(1.0, 1.0 - smoothstep(-0.15, 0.72, uv.y), clamp(p_low, 0.0, 1.0));
  float base = ring * inner * edge * (0.42 + 0.78 * billow) * vert;
  float thin = clamp(p_thin, 0.0, 1.0);
  if (p_flat > 0.5) {
    float thresh = mix(0.92, 0.44, clamp(p_density / 1.5, 0.0, 1.0));
    float d = (thresh - base) * 2.2;
    float cover = fillw(d, 0.22);
    vec3 col = mix(c0, c1, smoothstep(0.40, 0.86, billow));
    col = mix(col, c2, smoothstep(0.60, 0.92, billow) * 0.85);
    return vec4(inked(col, d * 1.55), cover);
  }
  float m = base * p_density;
  float alpha = clamp(smoothstep(0.24, 0.9, m) * thin * 0.64, 0.0, 0.72);
  vec3 col = mix(c0, c1, smoothstep(0.30, 0.82, billow));
  col = mix(col, c2, smoothstep(0.52, 0.88, billow) * 0.8);
  return vec4(col, alpha);
}`,
});
