import { defineShape } from '../core/define.ts';

// Three coats use the same field. The first two nearest pools leave a vein
// between them; a third pool squeezing in pushes fluid into a round junction.
export const slimeWeb = defineShape({
  name: 'slime-web-fade',
  about: 'Liquid seams between distorted cells with swollen forks and a travelling extinction front.',
  params: { cells: 2.7, thickness: 0.075, curl: 0.24, knots: 0.13, salt: 1, drain: 0, dry: 0, coat: 0, sheen: 0.5 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 q = uv * p_cells + vec2(0.18, 0.29);
  float a = p_salt;
  vec2 bend = vec2(sin(q.y * 2.8 + a + q.x), cos(q.x * 2.3 - a + 1.4 * q.y));
  q += p_curl * (bend + 0.32 * sin(q.yx * 5.3 + a));
  vec2 base = floor(q);
  vec2 f = fract(q);
  vec3 nearD = vec3(10.0);
  vec2 closest = vec2(0.0);
  for (int y = -1; y <= 1; y++) {
    for (int x = -1; x <= 1; x++) {
      vec2 cell = vec2(float(x), float(y));
      vec2 key = base + cell + a;
      vec2 jitter = vec2(hash21(key), hash21(key + vec2(4.2, 8.3)));
      vec2 delta = cell + 0.16 + 0.68 * jitter - f;
      float d = dot(delta, delta);
      if (d < nearD.x) closest = delta;
      nearD.z = min(nearD.z, max(nearD.y, d));
      nearD.y = min(nearD.y, max(nearD.x, d));
      nearD.x = min(nearD.x, d);
    }
  }
  nearD = sqrt(nearD);
  float ridge = (nearD.y - nearD.x) * 0.53;
  float fork = 1.0 - smoothstep(0.0, 0.34, nearD.z - nearD.x);
  float bead = vnoise(q * 3.6 + a);
  float pulse = sin(8.0 * length(uv) + a - 6.0 * U);
  float w = p_thickness * (0.72 + 1.1 * bead + 0.17 * pulse) + p_knots * fork;
  float r = length(uv * vec2(1.0, 1.13));
  float rim = r + 0.18 * (vnoise(uv * 6.0 + a) - 0.5) + 0.08 * bend.x;
  float dissolve = smoothstep(0.0, 0.32, p_dry - (0.87 - rim) * 0.72 - bead * 0.19);
  float live = 1.0 - smoothstep(0.0, 0.38, p_drain + 0.65 * rim - 0.23 * bead);
  float radius = w * (1.0 - dissolve) * (1.0 - smoothstep(0.68, 0.91, rim));
  float edge = max((ridge - radius) / p_cells, max(rim - 0.91, r - 0.95));
  float wet = smoothstep(0.0, 0.026, radius);
  float depth = clamp(1.0 - ridge / max(radius, 0.001), 0.0, 1.0);
  if (p_coat < 0.5) {
    vec3 gel = mix(c0, c1, smoothstep(0.25, 0.91, depth));
    gel = mix(gel, c2, fork * 0.47);
    gel *= 0.21 + 0.79 * live;
    return vec4(inked(gel, edge * 5.0), fillw(edge, 0.05) * wet);
  }
  if (p_coat < 1.5) {
    float thread = edge + radius * (0.99 - 0.37 * live) / p_cells;
    float aura = EDGE * 0.42 * halo(max(edge, 0.0), 0.085) * (1.0 - smoothstep(0.85, 0.99, r));
    vec3 light = mix(c0, c1, smoothstep(0.25, 0.96, depth));
    light = mix(c2, light, smoothstep(0.0, 0.58, depth));
    return vec4(light, max(fillw(thread, 0.035), aura) * wet * live);
  }
  // A broken reflection on the upper left lip, not a second line down the centre.
  float facing = dot(closest, vec2(-0.62, 0.78)) / max(nearD.x, 0.01);
  float lip = abs(depth - 0.38) - p_sheen * 0.32;
  float glint = max(lip, 0.84 - facing - 0.36 * bead);
  return vec4(mix(c0, c1, bead), fillw(glint * 0.06, 0.03) * wet * live);
}`,
});
