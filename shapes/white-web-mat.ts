import { defineShape } from '../core/define.ts';

export const webMat = defineShape({
  name: 'white-web-mat',
  about: 'A collapsed white web lying flat on the floor: curled radial strands, torn arcs and a loose central knot.',
  params: { rays: 9, turns: 3, thick: 0.019, tangle: 1, seed: 0, spread: 0.86 },
  glsl: `vec4 shape(vec2 uv) {
  float r = length(uv);
  float a = atan(uv.y, uv.x + 0.00001);
  float sd = fract(p_seed);
  float edge = p_spread * (0.9 + 0.075*sin(3.0*a + p_seed) + 0.045*cos(5.0*a - p_seed*1.7) + 0.03*sin(7.0*a + 1.3));
  // Strands curl sideways as they sprawl out over the floor.
  float curl = p_tangle * (0.13 + 0.17*r) * sin(r*3.1 + p_seed + 0.85*sin(a*2.0));
  float phi = a + curl;
  float sector = 6.2831853 / p_rays;
  float f = phi / sector;
  float s = fract(f);
  float cell = mod(floor(f), 32.0);
  float side = min(s, 1.0 - s);
  float spokeD = r * sin(side * sector);
  float reach = edge * (0.7 + 0.27 * hash21(vec2(cell + 3.0, sd + 0.37)));
  float spoke = stroke(spokeD, p_thick) * fillw(r - reach, 0.045);
  // Torn concentric arcs between the strands.
  float rows = max(1.0, floor(p_turns + 0.5));
  float pitch = 0.74 / rows;
  float row = clamp(floor(r / pitch + 0.5), 1.0, rows);
  float jit = 0.2 * pitch * sin(a * 4.0 + row * 2.1 + p_seed);
  float arcD = abs(r - row * pitch * (0.46 + 0.54 * edge) - jit);
  float keep = step(0.3, hash21(vec2(cell + 5.0, row * 3.7 + sd)));
  float arc = stroke(arcD, p_thick * 0.82) * keep * fillw(r - edge, 0.045);
  float knot = 1.0 - smoothstep(0.03, 0.11, r + 0.025*sin(a*5.0 + p_seed));
  float body = max(max(spoke, arc), knot);
  vec3 mat = mix(c0, c1, smoothstep(0.05, 0.9, r / max(0.1, edge)));
  mat = mix(mat, c2, 0.5*knot + 0.22*fillw(r - 0.25, 0.25));
  if (EDGE < 0.2) return vec4(mat, body);
  float dist = min(spokeD - p_thick, arcD - p_thick * 0.82);
  float mask = fillw(r - p_spread * 1.05, 0.08);
  float glow = halo(max(min(dist, 0.6), 0.0), p_thick * 3.6) * 0.3 * mask;
  return vec4(mix(mat, c2, 0.25 * clamp(body, 0.0, 1.0)), max(body, glow));
}`,
});
