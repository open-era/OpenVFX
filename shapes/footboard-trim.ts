// Row shapes for light.footboard-step-light: a run of carriage footboard and stair tread plates on the ground plane
// (x across, y away), the glowing nosing light strips along each front edge, and the light each edge spills over the
// tread and the floor. The effect is laid out in space: every tread is a ground-space plate at its position in the
// run, and the nosing bar along its near edge is the lit strip that lights up in a sweep from one end to the other.
// Each shape draws the whole run in one quad and finds its step row from the point's position.
import { defineShape } from '../core/define.ts';

const SDF = `
float sdRoundRect(vec2 p, vec2 h, float r) {
  vec2 q = abs(p) - h + r;
  return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - r;
}
// Local y offset of the nosing bar line from the centre of a tread (the recessed channel runs from -0.45 to -0.19 depth).
float barOff(float depth) { return -0.32 * depth; }
`;

/** One tread plate of the run, in plan: bevel frame, grip studs, a recessed nosing channel with brass end caps. */
export const footboardTread = defineShape({
  name: 'footboard-tread',
  about:
    'A step tread plate seen from above: rounded plate with bevel frame, raised grip studs, a recessed front nosing channel and brass end caps, washed warm along the front once its edge lights. '
    + 'c0 primary plate, c1 secondary shade and grooves, c2 accent studs and brass.',
  params: { count: 3, span: 1.5, depth: 0.68, trim: 0.055, cells: 28, stagger: 0.32, sweep: 0.62, calm: 0 },
  thin: '',
  glsl: `${SDF}vec4 shape(vec2 uv) {
  vec2 q = uv * SIZE;
  float su = max(SIZE.x, SIZE.y);
  float n = max(p_count, 1.0);
  float y0 = -n * p_depth * 0.5;
  float k = clamp(floor((q.y - y0) / p_depth), 0.0, n - 1.0);
  vec2 ly = q - vec2(0.0, y0 + (k + 0.5) * p_depth);
  float gap = p_depth * 0.05;
  vec2 hb = vec2(p_span, p_depth * 0.5 - gap);
  float r = p_depth * 0.12;
  float d = sdRoundRect(ly, hb, r);
  float cov = fillw(d / su, 0.16);
  if (cov <= 0.002) return vec4(0.0);
  float flatT = step(EDGE, 0.199);
  float front = clamp((ly.y + hb.y) / (2.0 * hb.y), 0.0, 1.0);
  // Plate body, lighter toward the near edge.
  vec3 col = mix(c1, c0, 0.28 + 0.56 * (1.0 - front));
  // Darker outer bevel frame.
  float frame = sdRoundRect(ly, hb - vec2(p_depth * 0.05), max(r - p_depth * 0.04, 0.01));
  col = mix(col, c1 * 0.78, (1.0 - fillw(frame / su, 0.2)) * 0.62);
  // Light bevel catch along the inner edge of the frame.
  col = mix(col, mix(c0, c2, 0.45), stroke((d + p_depth * 0.06) / su, 0.018) * 0.55);
  // Raised grip studs across the middle of the tread.
  float band = smoothstep(0.30, 0.40, front) * (1.0 - smoothstep(0.82, 0.93, front));
  float sn = max(floor(p_cells * 0.5), 4.0);
  float pitch = 2.0 * p_span * 0.86 / sn;
  float cx = (fract(ly.x / pitch + 0.5) - 0.5) * pitch;
  float rowY = (fract(front * 5.0 + 0.15) - 0.5) * (2.0 * hb.y / 5.0);
  float stud = max(abs(cx) - pitch * 0.24, abs(rowY) - hb.y * 0.11);
  float studs = fillw(stud / su, 0.08) * band;
  col = mix(col, mix(c2, c0, 0.2), studs * 0.9);
  // Recessed nosing channel along the front edge, with a dark groove at its back.
  float noseH = p_depth * 0.26;
  float ny = ly.y + hb.y;
  float noseMask = smoothstep(noseH, noseH - p_depth * 0.035, ny);
  col = mix(col, mix(c1 * 0.48, c2, 0.12), noseMask * 0.92);
  col = mix(col, c1 * 0.42, stroke((ny - noseH) / su, 0.012) * 0.8);
  // Brass end caps at the ends of the channel.
  float cap = max(abs(abs(ly.x) - p_span * 0.94) - p_trim * 2.0, abs(ny - noseH * 0.5) - p_trim * 2.2);
  col = mix(col, c2, fillw(cap / su, 0.1) * 0.95);
  // Warm wash along the front from its lit nosing.
  float start = p_stagger * k / max(n - 1.0, 1.0);
  float on = p_calm > 0.5 ? smoothstep(0.0, 0.3, T) : clamp((T - start) / max(p_sweep, 0.001), 0.0, 1.0);
  float wash = noseMask * smoothstep(0.0, 0.25, on);
  col = mix(col, mix(c0, c1, 0.35), wash * 0.55);
  col *= 1.0 + (1.0 - flatT) * (vnoise(q * 4.2 + vec2(SEED * 7.0, floor(PLAY * 31.0))) - 0.5) * 0.12;
  return vec4(inked(col, d / su), cov);
}`,
});

/** The glowing nosing strips of the run: segmented LED diffuser bars igniting in a sweep, each with a bright head. */
export const footboardTrim = defineShape({
  name: 'footboard-trim',
  about:
    'Glowing nosing strip diffuser bars along the front edge of each step in a run: rounded segmented bars that ignite in a sweep from one end to the other with a hot travelling head. '
    + 'c0 primary bar glow, c1 core hot centre and head, c2 accent rim and cell gaps.',
  params: { count: 3, span: 1.5, depth: 0.68, trim: 0.055, cells: 28, stagger: 0.32, sweep: 0.62, calm: 0 },
  thin: '',
  glsl: `${SDF}vec4 shape(vec2 uv) {
  vec2 q = uv * SIZE;
  float n = max(p_count, 1.0);
  float y0 = -n * p_depth * 0.5;
  float k = clamp(floor((q.y - y0) / p_depth), 0.0, n - 1.0);
  float ly = q.y - (y0 + (k + 0.5) * p_depth) - barOff(p_depth);
  float L = p_span * 0.94;
  float d = sdRoundRect(vec2(q.x, ly), vec2(L, p_trim), p_trim);
  float cov = fillw(d / SIZE.y, 0.05);
  float flatT = step(EDGE, 0.199);
  float start = p_stagger * k / max(n - 1.0, 1.0);
  float f = p_calm > 0.5 ? smoothstep(0.0, 0.3, T) : clamp((T - start) / max(p_sweep, 0.001), 0.0, 1.0);
  if (f <= 0.0005) return vec4(0.0);
  float s = clamp(q.x / (2.0 * L) + 0.5, 0.0, 0.9999);
  float cellF = s * p_cells;
  float c = floor(cellF);
  float jit = hash21(vec2(c + 1.0, k * 17.0 + floor(PLAY * 97.0) + SEED * 13.0)) - 0.5;
  float tc = (c + 0.5) / p_cells + jit * 0.045;
  float on = flatT > 0.5 ? step(tc, f) : smoothstep(tc - 0.015, tc + 0.015, f);
  if (on <= 0.001) return vec4(0.0);
  float cf = fract(cellF);
  float gap = 1.0 - smoothstep(0.03, 0.085, min(cf, 1.0 - cf));
  // Hot head travelling just behind the ignition front, even once the whole bar is lit.
  float behind = clamp((f - s) / 0.24, 0.0, 1.0);
  float head = behind * behind * (1.0 - smoothstep(0.86, 1.0, f));
  vec3 col = mix(c0, c1, 0.2 + 0.66 * head);
  float core = fillw((abs(ly) - p_trim * 0.36) / SIZE.y, 0.03);
  col = mix(col, c1, core * 0.6);
  float rim = smoothstep(0.42, 0.92, abs(ly) / max(p_trim, 0.001));
  col = mix(col, c2, rim * 0.68);
  col = mix(col, c2 * 0.5, gap * 0.85);
  if (flatT > 0.5) return vec4(col, cov * on);
  float glow = halo(max(d, 0.0), 0.16 + p_trim * 2.0) * 0.55 * on;
  vec3 outCol = mix(mix(c2, c1, 0.45), col, cov);
  return vec4(outCol, clamp(max(cov, glow) * on, 0.0, 1.0));
}`,
});

/** The pool of light each lit nosing throws over its tread and the floor around it. */
export const footboardSpill = defineShape({
  name: 'footboard-spill',
  about:
    'Pools of light cast over each tread and the floor around every lit nosing, following the lit segment as it ignites: soft falloff in soft styles, two crisp bands close to the bar in flat ones. '
    + 'c0 accent outer pool, c1 primary mid, c2 core near the bar in soft styles.',
  params: { count: 3, span: 1.5, depth: 0.68, trim: 0.055, glow: 0.5, stagger: 0.32, sweep: 0.62, calm: 0 },
  thin: '',
  glsl: `${SDF}vec4 shape(vec2 uv) {
  vec2 q = uv * SIZE;
  float n = max(p_count, 1.0);
  float y0 = -n * p_depth * 0.5;
  float hb = p_depth * 0.45;
  float L = p_span * 0.94;
  float flatT = step(EDGE, 0.199);
  vec3 outCol = vec3(0.0);
  float alpha = 0.0;
  for (int i = 0; i < 5; i++) {
    float k = float(i);
    if (k < n) {
      float start = p_stagger * k / max(n - 1.0, 1.0);
      float f = p_calm > 0.5 ? smoothstep(0.0, 0.3, T) : clamp((T - start) / max(p_sweep, 0.001), 0.0, 1.0);
      if (f > 0.0005) {
        float ycStep = y0 + (k + 0.5) * p_depth;
        float yc = q.y - (ycStep + barOff(p_depth));
        float cx = -L + L * f;
        float dx = max(abs(q.x - cx) - L * f, 0.0);
        float dy = max(abs(yc) - p_trim, 0.0);
        float d = length(vec2(dx, dy));
        float a = 0.0;
        vec3 colK = c0;
        if (flatT > 0.5) {
          // Crisp pool: two close bands around the lit segment that spill off the front onto the step below.
          float fg = d / max(p_glow * 0.45, 0.001);
          if (fg < 1.0) {
            colK = mix(c1, c0, step(0.55, fg));
            a = 1.0;
          }
        } else {
          float e = d / max(p_glow, 0.001);
          if (e < 1.0) {
            float t = 1.0 - e;
            a = pow(t, 1.7) * 0.82 * smoothstep(0.0, 0.08, f);
            colK = mix(c0, c1, smoothstep(0.42, 0.78, t));
            colK = mix(colK, c2, smoothstep(0.84, 0.98, t));
          }
        }
        if (a > alpha) { alpha = a; outCol = colK; }
      }
    }
  }
  return vec4(outCol, alpha);
}`,
});
