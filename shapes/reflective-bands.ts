import { defineShape } from '../core/define.ts';

// A row of pressed microprisms. The return is a separate pass so a game can use
// its own tape and still get a flash cut to the same bevels and facets.
export const reflector = defineShape({
  name: 'reflector-tape',
  about: 'Chamfered reflective tape with alternating triangular prism faces and a raking highlight.',
  params: { sweep: 0, aperture: 0.3, reflection: 0, seed: 0, bend: 0.1 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 q = vec2(uv.x, uv.y + p_bend * (uv.x * uv.x - 0.3));
  vec2 edge = abs(q) - vec2(0.95, 0.78);
  edge.x *= ASPECT;
  float d = max(max(edge.x, edge.y), (edge.x + edge.y + 0.19) * 0.707);
  vec2 cell = vec2(q.x * ASPECT + q.y * 0.33, q.y) * 2.0 + vec2(p_seed, 0.0);
  vec2 f = fract(cell);
  float face = step(f.x, f.y);
  float grain = hash21(floor(cell) + vec2(0.0, face * 17.0));
  float rail = smoothstep(0.48, 0.55, abs(q.y));
  float offset = abs(q.x - p_sweep - q.y * 0.36 / ASPECT);
  float cone = 1.0 - smoothstep(0.12, 1.0, offset / p_aperture);
  if (p_reflection > 0.5) {
    float hot = 1.0 - smoothstep(0.0, 0.44, offset / p_aperture);
    float mask = max(d + 0.07, (offset - p_aperture * (0.56 + 0.25 * grain)) * ASPECT);
    vec3 gleam = mix(c0, c1, clamp(hot + 0.33 * grain + 0.16 * face, 0.0, 1.0));
    return vec4(gleam, fill(mask) * mix(1.0, cone, EDGE));
  }
  vec3 foil = mix(c0, c1, 0.12 + 0.39 * grain + 0.17 * face + 0.25 * cone);
  vec3 rim = mix(c2, c0, smoothstep(0.66, 0.74, abs(q.y)));
  return vec4(inked(mix(foil, rim, rail), d), fill(d));
}`,
});

export const floodPool = defineShape({
  name: 'reflector-flood-pool',
  about: 'A spreading cone of light grazing the ground with a narrow lip on its far edge.',
  params: { sweep: 0, aperture: 0.3 },
  glsl: `vec4 shape(vec2 uv) {
  float t = (0.88 - uv.y) * 0.57;
  float w = p_aperture * (0.4 + t * 0.8);
  float x = (uv.x - p_sweep - uv.y * 0.22) / w;
  float beam = max(0.0, 1.0 - abs(x)) * (1.0 - smoothstep(0.1, 0.88, abs(uv.y)));
  float streak = abs(x + 0.14) - 0.19 * max(0.0, 1.0 - pow(abs(uv.y + 0.06) / 0.73, 4.0));
  float lip = abs(x - 0.34) - 0.06 * max(0.0, 1.0 - pow(abs(uv.y - 0.17) / 0.52, 2.0));
  float a = EDGE > 0.2 ? beam * 0.48 : fillw(min(max(streak, abs(uv.y + 0.06) - 0.73), max(lip, abs(uv.y - 0.17) - 0.52)), 0.05);
  return vec4(mix(c0, c1, beam), a);
}`,
});
