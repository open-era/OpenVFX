import { defineShape } from '../core/define.ts';

// The two perpendicular plate modes exchange their frequencies. Sand gathers at
// the zeros of their sum. Divide by local slope to keep a similar ridge width
// where a steep flank runs into a nearly stationary crossing.
export const chladniSand = defineShape({
  name: 'chladni-sand',
  about: 'Loose grains drawn into the nodes of a square vibrating plate, or the banks they form.',
  params: { mode: 2, width: 0.032, settle: 1, phase: 0, grain: 0.015, cover: 1, loose: 0, seed: 0 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 p = uv / 0.92;
  vec2 a = p * 3.141593;
  vec2 lo = cos(a);
  vec2 hi = cos(a * p_mode);
  float wave = dot(hi, lo.yx);
  vec2 slope = -3.141593 * (p_mode * sin(a * p_mode) * lo.yx + sin(a) * hi.yx);
  float norm = max(length(slope), 1.55);
  float dist = wave / norm;
  vec2 normal = slope / norm;
  float rim = max(abs(p.x), abs(p.y)) - 1.0;
  float grain = max(p_grain, 0.68 * PIXEL);
  vec2 key = vec2(p_seed, 7.3 - p_seed);
  float width = max(p_width, PIXEL * 0.82);
  float tremor = sin(p_phase + 2.4 * wave) * (1.0 - 0.88 * p_settle);
  vec2 q = p + normal * (tremor * 0.018);
  if (p_loose > 0.5) {
    // Sample further uphill as the vibration builds, so each fleck slides
    // toward a node instead of merely disappearing over the antinodes.
    q += normal * clamp(dist * 1.35, -0.12, 0.12) * p_settle * (1.0 - smoothstep(0.16, 0.44, abs(dist)));
    vec2 grid = q / (3.55 * grain) + key;
    vec2 cell = floor(grid);
    float ticket = hash21(cell);
    vec2 shift = vec2(hash21(cell + 1.7), hash21(cell - 4.1)) - 0.5;
    vec2 local = fract(grid) - 0.5 - shift * (0.51 + 0.14 * tremor);
    float keep = 0.84 - 0.74 * p_settle + 0.83 * p_settle * halo(abs(dist), width * 4.5);
    float radius = (0.22 + 0.17 * hash21(cell + 9.2)) * smoothstep(ticket, ticket + 0.12, keep * p_cover);
    float d = max((length(local) - radius) * 3.55 * grain, rim);
    vec3 tint = mix(c0, c1, step(0.56, hash21(cell - 3.4)));
    tint = mix(tint, c2, step(0.87, hash21(cell + 5.7)));
    return vec4(tint, fillw(d, grain) * step(0.001, radius));
  }
  vec2 sand = q / grain + key;
  float grit = hash21(floor(sand));
  float knots = vnoise(sand * 0.36);
  float bank = width * (0.32 + 1.05 * grit + 0.68 * knots);
  float depth = abs(dist + tremor * 0.014) / bank;
  float packing = smoothstep(0.0, 0.52, p_settle - 0.32 * knots) * p_cover;
  float d = max((depth - packing) * bank, rim);
  vec3 tint = mix(c0, c1, smoothstep(0.2, 1.12, depth + 0.4 * (grit - 0.5)));
  tint = mix(tint, c2, smoothstep(0.68, 0.97, grit) * (0.6 + 0.4 * knots));
  return vec4(tint, fillw(d, width) * smoothstep(0.0, 0.16, packing));
}`,
});
