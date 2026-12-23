// Screen shape for the shriek pulse around the frame (screen.shriek-edge-pulse).
// uv spans -1..1 across the whole screen; q is the aspect-correct frame coordinate in units of half the
// shorter screen side, so the middle of the view stays clear while all four edges carry the shriek.
import { defineShape } from '../core/define.ts';

/**
 * A sharp sound-pulse frame split into four independently styleable passes (`mode`):
 * 0 = jagged shriek waveform rim hugging all four edges,
 * 1 = wavy echo frames racing inward from the rim,
 * 2 = sharp feather quills fired diagonally inward from the four corners,
 * 3 = thin sound hash lines stabbing inward from all four edges.
 * Coloured only with c0, c1 and c2 so any single-colour or list recolour reaches every drawn pixel.
 */
export const shriekEdge = defineShape({
  name: 'shriek-edge',
  about:
    'A sharp sound-like pulse around the whole screen frame: a jagged waveform rim on all four edges, inward echo ' +
    'frames, corner quills and thin sonic hash lines. Select mode 0 shriek, 1 echoes, 2 barbs or 3 rays.',
  params: {
    /** Which part this layer draws: 0 shriek rim, 1 echoes, 2 barbs, 3 rays. */
    mode: 0,
    /** Inward reach of the rim (share of half the short side), 0.1..0.28. */
    depth: 0.17,
    /** Waveform teeth per half screen side along the edges, 4..16. */
    teeth: 9,
    /** Height of the waveform spikes relative to the rim depth, 0.25..1. */
    jag: 0.72,
    /** Live shriek pulse level 0..1 driven by the effect. */
    beat: 1,
    /** Number of inner echo frames, 1..5. */
    count: 3,
    /** How far the echo frames race inward (share of half the short side), 0.2..0.62. */
    spread: 0.44,
    /** Progress 0..1 of the echo frames inward. */
    travel: 0.5,
    /** Full thickness of an echo frame line, 0.006..0.03. */
    ringWidth: 0.016,
    /** Length of the corner feather quills, 0.12..0.55. */
    barbLen: 0.36,
    /** Progress 0..1 of the corner quills extending and retracting. */
    barbGrow: 1,
    /** Sound hash lines per edge, 3..16. */
    rays: 9,
    /** Longest reach of a sound hash line inward, 0.1..0.5. */
    rayLen: 0.34,
    /** Half-width of a sound hash line at its root, 0.005..0.03. */
    rayW: 0.014,
    /** Progress 0..1 of the sound hash lines across the play. */
    rayPhase: 0.5,
    /** Per-play random seed 0..1 for tooth heights, line places and lengths. */
    seed: 0.25,
  },
  glsl: `float tooth(float s, float f, float seed) {
  float x = s * f + seed;
  float i = floor(x);
  float t = fract(x);
  float h = 0.26 + 0.74 * hash21(vec2(i * 0.713 + 3.1, seed * 7.3 + 1.7));
  float peak = 1.0 - abs(t * 2.0 - 1.0);
  return h * pow(peak, 1.35);
}
vec2 quill(vec2 c, float L, float w0) {
  float k = clamp(c.x / max(L, 1e-4), 0.0, 1.0);
  float hw = w0 * pow(1.0 - k, 1.25);
  float d = abs(c.y) - hw;
  d = max(d, max(-c.x, c.x - L));
  return vec2(d, k);
}
vec2 rayLine(float across, float along, float r0, float len, float w, float minHalf) {
  if (len < 1e-4) return vec2(1.0, 0.0);
  float k = clamp((along - r0) / len, 0.0, 1.0);
  float hw = max(w * (1.0 - k), minHalf);
  float d = max(abs(across) - hw, max(r0 - along, along - (r0 + len)));
  return vec2(d, k);
}
vec4 shape(vec2 uv) {
  vec2 halfView = vec2(ASPECT, 1.0) / min(ASPECT, 1.0);
  vec2 q = uv * halfView;
  vec2 edge = halfView - abs(q);
  float qpx = PIXEL * halfView.y;
  float sx = fract(p_seed * 13.37) * 8.0;
  float freq = max(1.0, p_teeth);
  float wvY = tooth(q.y, freq, sx + 0.43 * sign(q.x));
  float wvX = tooth(q.x, freq, sx + 1.37 * sign(q.y));

  // ---- Mode 0: jagged shriek waveform rim hugging all four edges (c0 primary, c1 secondary, c2 accent)
  if (p_mode < 0.5) {
    float base = p_depth * (0.26 + 0.16 * p_beat);
    float amp = p_depth * p_jag * (0.42 + 0.58 * p_beat);
    float d = min(edge.x - base - amp * wvY, edge.y - base - amp * wvX);
    float reach = max(base + amp, 1e-4);
    float t = clamp(-d / reach, 0.0, 1.0);
    vec3 col = mix(c0, c1, smoothstep(0.10, 0.58, t));
    col = mix(col, c2, smoothstep(0.42, 0.86, t));
    col = mix(col, c0, (1.0 - smoothstep(0.03, 0.12, t)) * 0.8);
    float a = max(fillw(d, 0.24), EDGE * 0.38 * halo(max(d, 0.0), 0.08 + 0.12 * amp));
    return vec4(inked(col, d * 2.2), a);
  }

  // ---- Mode 1: wavy echo frames racing inward from the rim (c0 primary, c1 secondary, c2 accent)
  if (p_mode < 1.5) {
    float b0 = p_depth * 0.24;
    float ra = p_depth * p_jag * 0.55 * (0.28 + 0.72 * p_beat);
    float rd = min(edge.x - b0 - ra * wvY, edge.y - b0 - ra * wvX);
    float n = max(1.0, floor(p_count + 0.5));
    float startO = p_depth * (0.45 + 0.25 * p_beat) + 0.012;
    float cov = 0.0;
    vec3 rc = c0;
    float glow = 0.0;
    for (int i = 0; i < 5; i++) {
      if (float(i) < n) {
        float fi = float(i) / n;
        float ti = clamp((p_travel - fi * 0.16) / max(0.2, 1.0 - fi * 0.16), 0.0, 1.0);
        float oi = startO + p_spread * pow(ti, 0.85);
        float wi = 0.5 * p_ringWidth * (0.5 + 0.5 * (1.0 - smoothstep(0.65, 1.0, ti)));
        float live = 1.0 - smoothstep(0.86, 0.995, ti);
        float ci = stroke(rd - oi, wi) * live;
        vec3 col = mix(c0, c2, mod(float(i), 2.0));
        if (ci > cov) { cov = ci; rc = col; }
        glow = max(glow, halo(abs(rd - oi), max(0.022, wi * 4.0)) * live);
      }
    }
    float a = max(cov, EDGE * 0.42 * glow);
    return vec4(rc, a);
  }

  // ---- Mode 2: feather quills fired diagonally inward from the four corners (c0 accent, c1 core, c2 primary)
  if (p_mode < 2.5) {
    float grow = clamp(p_barbGrow, 0.0, 1.0);
    float L = p_barbLen * grow;
    if (L < 0.004) return vec4(c0, 0.0);
    float w0 = p_barbLen * 0.2 * (0.35 + 0.65 * grow);
    float uq = (edge.x + edge.y) * 0.70710678 - p_depth * 0.6;
    float vq = (edge.x - edge.y) * 0.70710678;
    vec2 best = quill(vec2(uq, vq), L, w0);
    float ca = cos(0.5), sa = sin(0.5);
    vec2 b1 = quill(vec2(uq * ca + vq * sa, -uq * sa + vq * ca), L * 0.68, w0 * 0.78);
    vec2 b2 = quill(vec2(uq * ca - vq * sa, uq * sa + vq * ca), L * 0.68, w0 * 0.78);
    if (b1.x < best.x) best = b1;
    if (b2.x < best.x) best = b2;
    float d = best.x;
    float k = best.y;
    vec3 col = mix(c2, c0, smoothstep(0.05, 0.38, k));
    col = mix(col, c1, smoothstep(0.66, 0.97, k));
    float a = max(fillw(d, 0.22), EDGE * 0.45 * halo(max(d, 0.0), 0.03));
    return vec4(col, a);
  }

  // ---- Mode 3: thin sonic hash lines stabbing inward from all four edges (c0 accent, c1 primary)
  float n = max(1.0, floor(p_rays + 0.5));
  float phase = clamp(p_rayPhase, 0.0, 1.0);
  float retire = 1.0 - smoothstep(0.70, 0.99, phase);
  float r0 = p_depth * 0.40;
  float minHalf = 0.5 * qpx;
  float sd = 1e3;
  float sk = 0.0;

  float cellY = 2.0 * halfView.y / n;
  float ny = (q.y + halfView.y) / cellY;
  float rowY = floor(ny);
  float fy = fract(ny);
  float sideX = sign(q.x);
  float h1 = hash21(vec2(rowY * 0.37 + 1.3, sx * 1.7 + 2.9 * sideX + 0.5));
  float h2 = hash21(vec2(rowY * 0.51 + 7.1, sx * 2.3 + 1.3 * sideX + 4.2));
  float h3 = hash21(vec2(rowY * 0.29 + 3.7, sx * 1.1 + 5.1 * sideX + 8.6));
  float acrossY = (fy - (0.16 + 0.68 * h1)) * cellY;
  float ltY = clamp((phase * 1.4 - 0.45 * h3) / 0.6, 0.0, 1.0);
  float lenY = p_rayLen * (0.35 + 0.65 * h2) * retire * (1.0 - pow(1.0 - ltY, 3.0));
  vec2 ry = rayLine(acrossY, edge.x, r0, lenY, p_rayW, minHalf);
  if (ry.x < sd) { sd = ry.x; sk = ry.y; }

  float cellX = 2.0 * halfView.x / n;
  float nx = (q.x + halfView.x) / cellX;
  float colX = floor(nx);
  float fx = fract(nx);
  float sideY = sign(q.y);
  float h4 = hash21(vec2(colX * 0.41 + 5.3, sx * 1.9 + 2.7 * sideY + 3.1));
  float h5 = hash21(vec2(colX * 0.33 + 9.7, sx * 2.7 + 1.9 * sideY + 6.4));
  float h6 = hash21(vec2(colX * 0.47 + 2.1, sx * 1.3 + 4.3 * sideY + 0.8));
  float acrossX = (fx - (0.16 + 0.68 * h4)) * cellX;
  float ltX = clamp((phase * 1.4 - 0.45 * h6) / 0.6, 0.0, 1.0);
  float lenX = p_rayLen * (0.35 + 0.65 * h5) * retire * (1.0 - pow(1.0 - ltX, 3.0));
  vec2 rx = rayLine(acrossX, edge.y, r0, lenX, p_rayW, minHalf);
  if (rx.x < sd) { sd = rx.x; sk = rx.y; }

  vec3 col = mix(c1, c0, smoothstep(0.0, 0.85, sk));
  float a = max(fillw(sd, 0.15), EDGE * 0.4 * halo(max(sd, 0.0), 0.022));
  return vec4(col, a);
}`,
});
