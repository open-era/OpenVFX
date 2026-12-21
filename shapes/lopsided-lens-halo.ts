// Optical lens-halo shapes: an uneven off-axis ring that is heavy on one side, and a small lens glint pip with a
// short anamorphic flare streak and one off-axis ghost lobe.
import { defineShape } from '../core/define.ts';

/**
 * A fading optical halo ring whose band is thick and bright on one side and thin on the other.
 * c0 is the mid band (primary), c1 the inner shade (secondary) and c2 the outer chromatic rim (accent).
 * `lobe` drives the unevenness, `shift` offsets the ring centre toward the heavy side, `width` is the thin-side
 * band width as a fraction of the quad half-size (flat themes thin it as the layer fades).
 */
export const lopsidedHalo = defineShape({
  name: 'lopsided-halo',
  about: 'An off-axis optical halo ring, thick and bright on one side and thin on the other: c1 inner, c0 mid, c2 outer rim.',
  params: { radius: 0.72, width: 0.13, lobe: 0.55, shift: 0.06, bloom: 0.8 },
  glsl: `vec4 shape(vec2 uv) {
  float px = max(PIXEL, 0.7071 * length(fwidth(uv)));
  float r0 = length(uv);
  float edgeFade = 1.0 - smoothstep(0.9, 0.995, r0);

  // Offset the ring centre toward the heavy side so it reads off-axis.
  vec2 q = uv - vec2(p_shift * p_lobe, 0.0);
  float r = length(q);
  float th = atan(q.y, q.x);
  float side = 0.5 + 0.5 * cos(th);
  // Heavy side swells outward and thickens into a crescent; the far side pulls in and thins to a wire.
  float w = p_width * 0.5 * mix(1.0, 0.14 + 1.72 * side * side, p_lobe);
  float rc = p_radius * (1.0 + 0.16 * p_lobe * cos(th));
  float dr = r - rc;
  float d = abs(dr) - w;

  float live = step(0.001, p_width) * step(0.001, w);
  float minCutoff = PIXEL > 0.0 ? 0.42 * PIXEL : 1.15 * px;
  float crisp = stroke(dr, max(w, 0.75 * PIXEL)) * step(minCutoff, w) * live;
  float softFill = fillw(d, max(p_width * 1.3, 0.04)) * live;
  float body = mix(crisp, softFill, smoothstep(0.08, 0.35, EDGE));
  float glowA = EDGE * p_bloom * 0.42 * halo(max(d, 0.0), p_width * 2.0 + 0.035) * edgeFade * live * (0.2 + 0.8 * side);
  // Far side dims gently on soft themes; flat themes keep it solid but thin.
  float dim = mix(1.0, 0.22 + 0.78 * side, smoothstep(0.2, 0.6, EDGE));
  float cov = max(body * dim, glowA);

  float t = clamp(dr / max(w, 0.001) * 0.5 + 0.5, 0.0, 1.0);
  float inkD = d * max(1.0, 0.16 / max(w, 0.001));
  vec3 crispCol = mix(c1, c0, step(0.4, t));
  crispCol = mix(crispCol, c2, step(0.7, t));
  vec3 softCol = mix(c1, c0, smoothstep(0.12, 0.62, t));
  softCol = mix(softCol, c2, smoothstep(0.58, 1.0, t) * (0.35 + 0.65 * side));
  vec3 ringRgb = mix(crispCol, softCol, smoothstep(0.08, 0.35, EDGE));
  ringRgb = inked(ringRgb, inkD);
  vec3 rgb = mix(mix(c1, c0, 0.5), ringRgb, clamp(body / max(cov, 0.0001), 0.0, 1.0));
  return vec4(rgb, cov);
}`,
});

/**
 * A compact lens glint: hot core (c2), anamorphic streak and outer body (c0), rim (c1), plus a small off-axis ghost
 * lobe on the heavy side. `streak` is the half-length of the flare streak in quad units, `ghost` its lobe radius.
 */
export const lensGlint = defineShape({
  name: 'lens-glint',
  about: 'A compact lens glint pip: c2 hot centre, c1 rim, c0 anamorphic streak with one off-axis ghost lobe.',
  params: { radius: 0.3, streak: 0.87, width: 0.07, ghost: 0.34, bloom: 0.9 },
  thin: '',
  glsl: `vec4 shape(vec2 uv) {
  float px = max(PIXEL, 0.7071 * length(fwidth(uv)));
  float r = length(uv);
  float live = step(1.4 * px, p_radius * 0.5 + p_streak * 0.25);

  // Hot core disc.
  float dCore = r - p_radius;
  // Anamorphic streak along x, tapering to a point at both ends.
  float sx = clamp(abs(uv.x) / max(p_streak, 0.001), 0.0, 1.0);
  float halfW = p_width * (1.0 - sx) * (1.0 - sx);
  float dStreak = max(abs(uv.y) - halfW, abs(uv.x) - p_streak);
  float dMain = min(dCore, dStreak);

  // Small off-axis ghost lobe toward the heavy side.
  vec2 gq = uv - vec2(p_radius * 1.25, p_radius * 0.25);
  float rGhost = length(gq);
  float dGhost = rGhost - p_radius * p_ghost;
  float hasGhost = step(0.01, p_ghost);

  float edgeFade = 1.0 - smoothstep(0.88, 0.99, max(r, rGhost));
  float body = fillw(dMain, max(p_radius * 0.6, 0.05)) * live;
  float ghostBody = fillw(dGhost, max(p_radius * p_ghost, 0.04)) * hasGhost;
  float glowA = EDGE * p_bloom * 0.5 * halo(max(dMain, 0.0), max(p_radius * 0.9, 0.12)) * edgeFade * live;
  float ghostGlow = EDGE * p_bloom * 0.25 * halo(max(dGhost, 0.0), max(p_radius * 0.55, 0.06)) * edgeFade * hasGhost;

  float t = clamp(r / max(p_radius * 1.6, 0.001), 0.0, 1.0);
  vec3 col = mix(c2, c1, smoothstep(0.12, 0.55, t));
  col = mix(col, c0, smoothstep(0.55, 1.0, t));
  float inkD = dMain * max(1.0, 0.14 / max(min(p_radius, p_width * 2.0), 0.02));
  vec3 filled = inked(col, inkD);

  float cov = max(body, glowA);
  vec3 rgb = mix(c0, filled, clamp(body / max(cov, 0.0001), 0.0, 1.0));

  float gcov = max(ghostBody, ghostGlow);
  vec3 grgb = mix(c1, c0, clamp(ghostBody / max(gcov, 0.0001), 0.0, 1.0));
  rgb = mix(rgb, grgb, clamp(gcov / max(cov + gcov, 0.0001), 0.0, 1.0));
  cov = max(cov, gcov);
  return vec4(rgb, cov);
}`,
});
