// Shapes for a sandstorm scouring scratches across a glass pane: the pane itself (object) and the dust veil that
// hangs in front of it. Both read their colours from c0 (main), c1 (deep shade) and c2 (bright highlight).
import { defineShape } from '../core/define.ts';

/**
 * A framed glass pane seen straight on: a thin rounded-rectangle edge with two diagonal reflection bands and two
 * fine glint lines inside it. Thin lines only, so it reads on dark and light backgrounds in every theme.
 * c0 is the frame, c1 the broad sheen bands, c2 the narrow glints.
 */
export const glassPane = defineShape({
  name: 'scoured-glass-pane',
  about: 'A framed glass pane: thin rounded border, two diagonal sheen bands and two fine glints inside it.',
  params: { border: 0.032, sheen: 0.032, glint: 0.014, corner: 0.11 },
  thin: 'sheen',
  glsl: `vec4 shape(vec2 uv) {
  float a = ASPECT;
  vec2 q = uv * vec2(a, 1.0);
  vec2 halfp = vec2(0.92 * a, 0.92);
  float r = p_corner;
  vec2 b = abs(q) - halfp + r;
  float sd = length(max(b, 0.0)) + min(max(b.x, b.y), 0.0) - r;
  float frame = stroke(sd, p_border);
  float inside = fill(sd + 0.016);
  float s = q.x * 0.7071 - q.y * 0.7071;
  float band = fill(abs(s - 0.27 * a) - p_sheen) * inside;
  float band2 = fill(abs(s - 0.45 * a) - p_sheen * 0.3) * inside;
  float line = stroke(s + 0.13 * a, p_glint) * inside;
  float line2 = stroke(s + 0.25 * a, p_glint * 0.72) * inside;
  vec3 col = c0;
  col = mix(col, c1, band);
  col = mix(col, c2, max(line, line2));
  col = mix(col, c2, clamp(band2 * 0.75, 0.0, 1.0));
  float cov = max(max(frame, band), max(band2, max(line, line2)));
  return vec4(col, clamp(cov, 0.0, 1.0));
}`,
});

/**
 * A rolling veil of windblown dust: sweeping horizontal streaks over an oval falloff. Soft styles get a see-through
 * dust haze; flat styles get a few torn streak bands with an ink edge so no checker or beige patch appears.
 * c0 is the lit dust, c1 its dense shade and c2 the darkest fringe. `density` is its thickness (thinned by flat
 * themes as the layer fades).
 */
export const scourVeil = defineShape({
  name: 'sand-scour-veil',
  about: 'A rolling veil of windblown dust with sweeping horizontal streaks; soft in soft styles, torn bands flat.',
  params: { density: 0.85, streak: 0.55, drift: 0.8, phase: 0 },
  thin: 'density',
  glsl: `vec4 shape(vec2 uv) {
  vec2 p = uv * vec2(ASPECT, 1.0);
  float flow = U * (1.1 + 1.9 * p_drift);
  float n = fbm(vec2(p.x * 1.6 - flow * 1.4, p.y * 2.2 + p_phase));
  float streak = 0.5 + 0.5 * sin(p.y * 7.5 + n * 3.0 + p_phase * 2.0 - flow * 2.4);
  float fall = 1.0 - smoothstep(0.45, 1.0, length(p * vec2(0.82, 0.98)));
  float grain = 0.58 * streak + 0.42 * n;
  float dens = fall * clamp((0.2 + 0.8 * grain) * (0.55 + 0.45 * p_streak), 0.0, 1.0) * p_density;
  if (EDGE < 0.2) {
    float band = 0.5 + 0.5 * sin(p.y * 10.0 + p.x * 2.2 + n * 2.6 + p_phase - flow * 2.2);
    float sd = 0.42 - fall * clamp(0.75 * band + 0.4 * n, 0.0, 1.0) * (0.55 + 0.45 * p_streak) * p_density;
    vec3 col = mix(c0, c1, clamp(0.2 + dens * 1.2, 0.0, 1.0));
    return vec4(inked(col, sd), fill(sd));
  }
  vec3 col = mix(c0, c1, clamp(0.25 + dens, 0.0, 1.0));
  col = mix(col, c2, clamp((streak - 0.6) * 1.8, 0.0, 1.0) * 0.65);
  return vec4(col, clamp(dens * 1.05, 0.0, 1.0));
}`,
});
