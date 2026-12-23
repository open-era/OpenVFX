// Shapes for a sunlit embroidered badge: a cloth patch with satin-stitched border and a stitched star crest,
// plus the diagonal band of sunlight that sweeps across its threads.
import { defineShape } from '../core/define.ts';

/**
 * A round embroidered badge: felt cloth disc, a satin-stitched border, an inner running-stitch ring,
 * a satin-stitched star crest and a knotted centre. c0 is the thread, c1 the cloth and c2 the crest.
 */
export const embroideredBadge = defineShape({
  name: 'embroidered-badge',
  about: 'A round embroidered badge: satin-stitched border, running-stitch ring, stitched star crest and centre knot.',
  params: { stitches: 40, points: 8, turn: 0 },
  glsl: `vec4 shape(vec2 uv) {
  float r = length(uv);
  float ang = atan(uv.y, uv.x);
  float R = 0.86;
  float dOuter = r - R;
  float a01 = ang / 6.2831853 + 0.5;
  float N = max(8.0, floor(p_stitches + 0.5));

  // Felt cloth base with a soft diagonal twill weave.
  float side = clamp(0.5 + 0.5 * dot(uv, vec2(-0.42, 0.58)) / R, 0.0, 1.0);
  float weave = 0.94 + 0.06 * sin((uv.x + uv.y) * 44.0) * sin((uv.x - uv.y) * 44.0);
  vec3 cloth = c1 * (0.76 + 0.22 * side) * weave;

  // Satin-stitched border band: radial threads around the rim.
  float su = a01 * N;
  float seg = fract(su);
  float cell = floor(su);
  float across = (seg - 0.5) * 2.0;
  float cyl = sqrt(max(0.0, 1.0 - across * across));
  float seam = (1.0 - smoothstep(0.74, 1.0, abs(across)));
  float jitter = 0.82 + 0.18 * hash21(vec2(cell + 1.0, floor(PLAY * 23.0) + 1.0));
  float dBand = max(r - 0.83, 0.68 - r);
  float bandA = fillw(dBand, 0.16);
  vec3 thread = mix(c0 * 0.42, mix(c0, c2, 0.18), 0.20 + 0.80 * cyl) * jitter;
  thread *= 0.84 + 0.22 * smoothstep(0.68, 0.83, r);
  vec3 col = mix(cloth, thread, bandA * seam);

  // Dark gap rings at the edges of the satin band.
  float gapRing = fillw(abs(dBand) - 0.006, 0.03);
  col = mix(col, c1 * 0.45, gapRing * 0.7);

  // Running-stitch ring around the centre field.
  float ringD = abs(r - 0.585) - 0.026;
  float du = a01 * N * 0.75 + 0.25;
  float dash = smoothstep(0.06, 0.16, fract(du)) * (1.0 - smoothstep(0.70, 0.82, fract(du)));
  float ringA = fillw(ringD, 0.06) * dash;
  col = mix(col, mix(c0, c2, 0.3), ringA);

  // Thin medallion line inside the rim.
  float medD = abs(r - 0.535) - 0.015;
  float medA = fillw(medD, 0.04);
  col = mix(col, mix(c2, c0, 0.35), medA * 0.9);

  // Satin-stitched star crest.
  float n = max(3.0, floor(p_points + 0.5));
  float sector = 6.2831853 / n;
  float cr = ang + p_turn;
  float fa = abs(mod(cr + sector * 0.5, sector) - sector * 0.5);
  float t = clamp(fa / (sector * 0.5), 0.0, 1.0);
  float edgeR = mix(0.45, 0.205, t);
  float dStar = (r - edgeR) * 0.74;
  float starA = fillw(dStar, 0.42);
  float grain = 0.82 + 0.18 * sin(r * 52.0 - fa * 4.0 + PLAY * 6.0);
  float lit = clamp(0.5 + 0.5 * dot(uv / max(r, 1e-4), vec2(-0.52, 0.85)), 0.0, 1.0);
  vec3 starCol = mix(c2 * 0.70, mix(c2, c0, 0.34), 0.18 + 0.79 * lit) * grain;
  col *= 1.0 - 0.28 * halo(max(dStar, 0.0), 0.055);
  col = mix(col, starCol, starA);

  // Knotted centre with a stitched ring and a small highlight.
  float knotRingD = abs(r - 0.145) - 0.018;
  float knotRingA = fillw(knotRingD, 0.05);
  col = mix(col, c2 * 0.9, knotRingA * 0.85);
  float knotD = r - 0.115;
  float knotA = fillw(knotD, 0.14);
  float hl = (1.0 - smoothstep(0.0, 0.095, length(uv - vec2(-0.032, 0.040))));
  vec3 knotCol = mix(c0 * 0.58, mix(c0, c2, 0.3), 0.35 + 0.65 * hl);
  col = mix(col, knotCol, knotA);

  return vec4(inked(col, dOuter), fill(dOuter));
}`,
});

/**
 * The diagonal band of sunlight crossing the badge face. Animate `sweep` along x to move it and `band`
 * down to zero to close it in every theme. c0 is the hot core, c1 the band body and c2 the soft outer glow.
 */
export const sunSheen = defineShape({
  name: 'sun-sheen',
  about: 'A diagonal band of hot sunlight with a bright core and soft outer glow, clipped to the badge disc.',
  params: { sweep: 0, band: 0.21 },
  glsl: `vec4 shape(vec2 uv) {
  float w = max(p_band, 0.0);
  float clipD = length(uv) - 0.86;
  float bx = uv.x - p_sweep;
  float bandD = abs(bx) - w;
  float d = max(bandD, clipD);
  float live = step(0.012, w);
  float body = fillw(d, max(w, 0.08)) * live;
  float t = clamp(abs(bx) / max(w, 0.001), 0.0, 1.0);
  float hot = pow(1.0 - t, 2.2);
  vec3 col = mix(c1, c0, hot);
  col = mix(col, c2, smoothstep(0.55, 1.0, t) * 0.55);
  col *= 0.94 + 0.06 * sin(uv.y * 22.0 + p_sweep * 7.0 + PLAY * 6.0);
  float edgeFade = 1.0 - smoothstep(0.76, 0.86, length(uv));
  float glowA = EDGE * 0.55 * halo(max(bandD, 0.0), max(w * 2.4, 0.12)) * edgeFade * live;
  float cov = max(body, glowA);
  vec3 rgb = mix(c2, col, clamp(body / max(cov, 0.0001), 0.0, 1.0));
  return vec4(rgb, cov);
}`,
});
