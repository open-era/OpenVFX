// Shapes for ambient.tightened-cord-beads: a row of glossy beads materialising along a tightening cord,
// and taut end-clasps that anchor the cord at each end.
import { defineShape } from '../core/define.ts';

/**
 * A row of beads evenly spaced along a tightening horizontal cord.
 * Uses real units (SIZE) so bead aspect stays round regardless of cord length.
 * Evaluates the nearest two bead indices analytically (no loops) so adjacent halos never clip.
 */
export const beadRow = defineShape({
  name: 'bead-row',
  about: 'Glossy alternating beads materialising along a tightening cord with pop-in gleam and shimmer.',
  params: {
    count: 7,
    beadSpan: 1.4,
    halfSpan: 1.7,
    r: 0.16,
    sag: 0,
    vib: 0,
    tilt: 0,
    dir: 1,
    reveal: 8,
    exit: 1,
    shimmer: 0,
  },
  glsl: `vec4 shape(vec2 uv) {
  float x = uv.x * SIZE.x;
  float y = uv.y * SIZE.y;
  float cnt = max(p_count, 1.0);
  float gap = cnt > 1.5 ? (2.0 * p_beadSpan) / (cnt - 1.0) : 2.0 * p_beadSpan;
  float s = cnt > 1.5 ? (x + p_beadSpan) / gap : 0.0;
  float k0 = clamp(floor(s + 0.5), 0.0, cnt - 1.0);
  float stepDir = s >= k0 ? 1.0 : -1.0;
  float k1 = clamp(k0 + stepDir, 0.0, cnt - 1.0);

  // Evaluate primary nearest bead k0.
  float xc0 = cnt > 1.5 ? -p_beadSpan + k0 * gap : 0.0;
  float t0 = clamp(xc0 / max(p_halfSpan, 0.01), -1.0, 1.0);
  float yc0 = -p_sag * (1.0 - t0 * t0) + p_vib * sin(3.14159265 * (0.5 + 0.5 * t0)) + p_tilt * xc0;
  float ord0 = p_dir > 0.5 ? k0 : (p_dir < -0.5 ? (cnt - 1.0 - k0) : abs(k0 - (cnt - 1.0) * 0.5) * 2.0);
  float j0 = 0.16 * hash21(vec2(k0 + 1.0, fract(SEED * 37.0)));
  float prog0 = clamp((p_reveal - (ord0 + j0)) / 1.05, 0.0, 1.0);
  float pop0 = prog0 < 0.62
    ? mix(0.0, 1.24, smoothstep(0.0, 0.62, prog0))
    : mix(1.24, 1.0, smoothstep(0.62, 1.0, prog0));
  float vsz0 = 0.90 + 0.20 * hash21(vec2(k0 + 7.0, fract(SEED * 53.0)));
  float r0 = min(p_r * vsz0, gap * 0.42) * pop0 * p_exit;
  float vis0 = smoothstep(0.008, 0.026, r0);
  vec2 q0 = vec2((x - xc0) / 1.14, (y - yc0) / 0.96);
  float r0Safe = max(r0, 0.0001);
  float d0 = (length(q0) - r0) * (0.46 / r0Safe);

  // Evaluate neighbour bead k1 so soft halos and close beads never show a seam.
  float xc1 = cnt > 1.5 ? -p_beadSpan + k1 * gap : 0.0;
  float t1 = clamp(xc1 / max(p_halfSpan, 0.01), -1.0, 1.0);
  float yc1 = -p_sag * (1.0 - t1 * t1) + p_vib * sin(3.14159265 * (0.5 + 0.5 * t1)) + p_tilt * xc1;
  float ord1 = p_dir > 0.5 ? k1 : (p_dir < -0.5 ? (cnt - 1.0 - k1) : abs(k1 - (cnt - 1.0) * 0.5) * 2.0);
  float j1 = 0.16 * hash21(vec2(k1 + 1.0, fract(SEED * 37.0)));
  float prog1 = clamp((p_reveal - (ord1 + j1)) / 1.05, 0.0, 1.0);
  float pop1 = prog1 < 0.62
    ? mix(0.0, 1.24, smoothstep(0.0, 0.62, prog1))
    : mix(1.24, 1.0, smoothstep(0.62, 1.0, prog1));
  float vsz1 = 0.90 + 0.20 * hash21(vec2(k1 + 7.0, fract(SEED * 53.0)));
  float r1 = min(p_r * vsz1, gap * 0.42) * pop1 * p_exit;
  float vis1 = smoothstep(0.008, 0.026, r1);
  vec2 q1 = vec2((x - xc1) / 1.14, (y - yc1) / 0.96);
  float r1Safe = max(r1, 0.0001);
  float d1 = (length(q1) - r1) * (0.46 / r1Safe);

  // Choose whichever bead is closer (accounting for invisible beads).
  float use1 = (k1 != k0 && vis1 > 0.01 && (vis0 < 0.01 || d1 < d0)) ? 1.0 : 0.0;
  float k = mix(k0, k1, use1);
  float d = mix(d0, d1, use1);
  float vis = mix(vis0, vis1, use1);
  float prog = mix(prog0, prog1, use1);
  float rb = mix(r0Safe, r1Safe, use1);
  vec2 q = mix(q0, q1, use1);
  vec2 lq = q / rb;

  // Alternate primary (c0) and accent (c2) bead bodies with a contrasting centre band and threaded-hole shading.
  float alt = step(0.5, mod(k, 2.0));
  vec3 mainCol = mix(c0, c2, alt);
  vec3 bandCol = mix(c2, c0, alt);
  float band = (1.0 - smoothstep(0.20, 0.36, abs(lq.x + lq.y * 0.16)));
  float holeShade = smoothstep(0.68, 0.96, abs(lq.x)) * (1.0 - smoothstep(0.08, 0.38, abs(lq.y)));
  vec3 body = mix(mainCol, bandCol, band * 0.78);
  body = mix(body, bandCol * 0.55, holeShade * 0.58);

  // Specular dome highlight, pop-in arrival gleam, and hold shimmer wave.
  float spec = (1.0 - smoothstep(0.12, 0.38, length(lq - vec2(-0.28, 0.30))));
  float flash = smoothstep(0.02, 0.18, prog) * (1.0 - smoothstep(0.28, 0.92, prog));
  float normPos = cnt > 1.5 ? k / (cnt - 1.0) : 0.5;
  float shim = p_shimmer > 0.001
    ? exp(-pow(abs((normPos - p_shimmer) * 4.5), 2.0)) * smoothstep(0.0, 0.15, p_shimmer) * (1.0 - smoothstep(0.85, 1.0, p_shimmer))
    : 0.0;
  body = mix(body, c1, clamp(spec * 0.76 + flash * 0.68 + shim * 0.52, 0.0, 1.0));

  float bodyFill = fill(d) * vis;
  float softGate = smoothstep(0.2, 0.45, EDGE);
  float haloA = softGate * (0.28 + 0.52 * flash + 0.28 * shim) * halo(max(d, 0.0), 0.58) * vis;
  float a = max(bodyFill, haloA);
  vec3 col = mix(mix(c2, c1, flash * 0.6), body, bodyFill);
  return vec4(inked(col, d), a);
}`,
});

/**
 * A small faceted end-clasp / knot pin anchoring each end of the tightening cord.
 */
export const cordAnchor = defineShape({
  name: 'cord-anchor',
  about: 'Faceted knot clasp anchoring an end of the cord, flashing bright as tension locks.',
  params: { taut: 0.5, bloom: 0.7 },
  glsl: `vec4 shape(vec2 uv) {
  // Rounded diamond-knot silhouette.
  vec2 p = abs(uv);
  float dDiamond = (p.x * 0.85 + p.y * 1.05) - 0.68;
  float dCirc = length(uv) - 0.58;
  float d = mix(dDiamond, dCirc, 0.45);
  float inner = length(uv) - 0.28;
  vec3 col = mix(c0, c2, (1.0 - smoothstep(-0.06, 0.06, inner)));
  float glint = (1.0 - smoothstep(0.06, 0.32, length(uv - vec2(-0.14, 0.16))));
  col = mix(col, c1, clamp(glint * 0.7 + p_taut * 0.45 * (1.0 - smoothstep(0.0, 0.28, length(uv))), 0.0, 1.0));
  float body = fill(d);
  float softGate = smoothstep(0.2, 0.45, EDGE);
  float haloA = softGate * 0.45 * p_bloom * (0.4 + 0.6 * p_taut) * halo(max(d, 0.0), 0.35);
  return vec4(inked(col, d), max(body, haloA));
}`,
});
