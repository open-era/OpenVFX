import { defineShape } from '../core/index.ts';

/**
 * A stationary square grid of round floor dots. A narrow diagonal crest crosses the grid: each dot swells and
 * brightens as the crest reaches its diagonal, then settles back to a dim beacon. On soft themes the lit dots
 * carry a small glow; on flat themes they stay crisp discs so no half-transparent paint is drawn.
 */
export const dotGridWave = defineShape({
  name: 'dot-grid-wave',
  about: 'A stationary grid of round floor dots with a diagonal lit crest crossing it one diagonal at a time.',
  params: { count: 7, span: 0.88, dot: 0.38, wave: -0.3, crest: 0.16, salt: 0 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 g = (uv / p_span * 0.5 + 0.5) * p_count;
  vec2 cell = floor(g);
  if (cell.x < 0.0 || cell.y < 0.0 || cell.x >= p_count || cell.y >= p_count) return vec4(c0, 0.0);
  float pitch = 2.0 * p_span / p_count;
  vec2 q = (g - cell - 0.5) * pitch;
  float h = hash21(cell + vec2(p_salt * 13.7 + 5.1, p_salt * 7.3 + 2.7));
  float d = (cell.x + cell.y) / max(1.0, 2.0 * (p_count - 1.0));
  float delta = d - p_wave;
  float e = 1.0 - smoothstep(0.0, p_crest, abs(delta));
  float lit = e * e;
  float dist = length(q);
  float rad = pitch * p_dot * (0.5 + 0.52 * lit) * (0.86 + 0.28 * h);
  float body = dist - rad;
  float cover = fillw(body, p_dot * 0.9);
  vec3 dim = mix(c1, c0, 0.12 + 0.14 * h) * 0.88;
  vec3 hot = mix(c0, c2, 0.25 + 0.7 * lit) * (1.0 + 0.35 * lit);
  vec3 paint = mix(dim, hot, lit);
  if (EDGE < 0.2) {
    return vec4(paint, cover);
  }
  float glowR = max(0.0015, min(rad * 1.35, 0.49 * pitch - rad));
  float glow = halo(max(body, 0.0), glowR) * (0.16 + 0.75 * lit);
  vec3 haloPaint = mix(c1, mix(c0, c2, 0.4 + 0.5 * lit), 0.35 + 0.55 * lit);
  float a = max(cover, glow);
  return vec4(mix(haloPaint, paint, cover), clamp(a, 0.0, 1.0));
}`,
});

/**
 * A diagonal light bar that travels over the floor grid in step with the dot wave. On soft themes it is a
 * broad glowing band; on flat themes it is a crisp bright bar with a thin trailing echo line, never tinted
 * by see-through paint.
 */
export const dotGridSweep = defineShape({
  name: 'dot-grid-sweep',
  about: 'A diagonal light bar sweeping across a floor grid, a soft glow band or a crisp scan bar with an echo line.',
  params: { count: 7, scale: 1.27, wave: -0.3, width: 0.18, band: 0.04, edge: 0.76 },
  glsl: `vec4 shape(vec2 uv) {
  float win = fillw(max(abs(uv.x), abs(uv.y)) - p_edge, 0.22);
  if (win <= 0.0) return vec4(c0, 0.0);
  float s = (uv.x + uv.y) * 0.5 * p_scale;
  float d = ((s + 1.0) * p_count - 1.0) / max(1.0, 2.0 * p_count - 2.0);
  float ad = abs(d - p_wave);
  if (EDGE < 0.2) {
    float bw = max(p_band, PIXEL * 0.8);
    float tw = max(p_band * 0.42, PIXEL * 0.55);
    float bar = fillw(ad - bw, bw * 2.2);
    float tail = fillw(abs(ad - bw * 3.4) - tw, tw * 1.6);
    vec3 cBar = mix(c0, c2, 1.0 - clamp(ad / bw, 0.0, 1.0));
    return vec4(mix(c0, cBar, bar), max(bar, tail) * win);
  }
  float glow = halo(ad, p_width);
  float core = halo(ad, p_width * 0.26);
  vec3 paint = mix(c0, c2, clamp(core * 0.8, 0.0, 1.0));
  return vec4(paint, clamp(glow * 0.4 + core * 0.22, 0.0, 1.0) * win);
}`,
});

/**
 * A ring of floor light pools, one under each lamp of a ring, plus the thin ring line joining them. All pools
 * share one blink input, so they flare and dim together. The nearest lamp is chosen by polar rounding, so no
 * loop over the lamps is needed.
 */
export const lampRingPools = defineShape({
  name: 'lamp-ring-pools',
  about: 'A ring of floor light pools beneath synchronized lamps, joined by a thin ring line, pulsing together.',
  params: { lamps: 10, ring: 0.714, blink: 1, pool: 0.8, line: 0.026, core: 0.32 },
  glsl: `vec4 shape(vec2 uv) {
  float r = length(uv);
  float step = 6.2831853 / p_lamps;
  float ang = atan(uv.y, uv.x);
  float k = floor(ang / step + 0.5);
  vec2 c = p_ring * vec2(cos(k * step), sin(k * step));
  float dist = length(uv - c);
  float gap = 3.1415927 * p_ring / p_lamps;
  float reach = min(0.30 * p_ring, gap * p_pool);
  float pulse = 0.4 + 0.6 * p_blink;
  float ringD = abs(r - p_ring);
  if (EDGE < 0.2) {
    float pr = reach * (0.32 + 0.46 * p_blink);
    float disc = dist - pr;
    float lineW = max(p_line * (0.55 + 0.45 * p_blink), PIXEL * 0.5);
    float lineD = ringD - lineW;
    float discA = fillw(disc, reach);
    float lineA = fillw(lineD, max(p_line * 2.0, PIXEL));
    vec3 paint = mix(c0, c1, lineA * (1.0 - discA));
    paint = mix(paint, c2, fillw(dist - pr * p_core, pr * 0.65) * (0.45 + 0.55 * p_blink));
    return vec4(paint, max(discA, lineA));
  }
  float glow = halo(dist, reach * (0.55 + 0.45 * p_blink)) * pulse;
  float hot = halo(dist, reach * p_core * (0.5 + 0.5 * p_blink)) * pulse;
  float lineGlow = halo(ringD, max(p_line * 2.6, 0.014)) * pulse * 0.45;
  float a = clamp(max(max(glow * 0.55, hot * 0.9), lineGlow), 0.0, 1.0);
  vec3 paint = mix(c1, c0, clamp(hot * 0.9, 0.0, 1.0));
  paint = mix(paint, c2, clamp(hot * 0.75, 0.0, 1.0));
  paint = mix(paint, c0, clamp(lineGlow * 1.4, 0.0, 1.0) * 0.5);
  return vec4(paint, a);
}`,
});
