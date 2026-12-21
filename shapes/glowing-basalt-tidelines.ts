import { defineShape } from '../core/define.ts';

// Glowing tide lines that scallop around the foot of a basalt ring and slide in and out as the water breathes.
// Everything is in quad-uv units (the quad spans -1..1), so a closing size pulls the whole pattern inward.
export const basaltTide = defineShape({
  name: 'glowing-basalt-tide',
  about: 'Nested glowing waterlines hugging a faceted rock foot, two-tone with a soft halo.',
  params: {
    rock: 0.49, reach: 0.66, lines: 3, width: 0.022, wobble: 0.62, lap: 0.55, phase: 0, pulse: 0.5,
  },
  glsl: `vec4 shape(vec2 uv) {
  float r = length(uv);
  float a = atan(uv.y, uv.x);
  float cyc = 6.2831853 * U;
  float play = PLAY * 6.2831853;
  float wob = clamp(p_wobble, 0.0, 1.0);
  // Polygonal lobes with a little grit, so the lines follow the corners of the basalt foot.
  float seg = 6.2831853 / 7.0;
  float kk = mod(a + play * 0.4, seg) - 0.5 * seg;
  float poly = cos(0.5 * seg) / max(cos(kk), 0.25);
  float lobe = 0.55 * sin(5.0 * a + play * 1.3) + 0.3 * sin(3.0 * a - play * 0.7) + 0.18 * sin(8.0 * a + play * 2.1);
  float grit = vnoise(uv * 2.1 + vec2(play, play * 1.7)) - 0.5;
  float edge = p_rock * mix(1.0, poly, 0.92 * wob) * (1.0 + 0.15 * wob * lobe + 0.07 * wob * grit);
  edge = min(edge, p_reach - 0.08);
  float span = max(p_reach - edge, 0.05);
  float best = 100.0;
  float tone = 0.0;
  float beat = 1.0;
  for (int j = 0; j < 8; j++) {
    if (float(j) < p_lines) {
      float fj = float(j);
      float lapW = sin(cyc + fj * 1.85 + p_phase + 1.1 * sin(2.0 * a + play) + 0.7 * sin(3.0 * a - play * 1.7));
      float tpos = clamp((fj + 0.5 + 0.72 * p_lap * lapW) / p_lines, 0.02, 0.95);
      float rr = edge + span * tpos;
      rr += span * 0.04 * wob * sin(9.0 * a + cyc + fj * 1.9 + play) * (0.35 + 0.65 * tpos);
      rr = min(rr, p_reach);
      float dd = abs(r - rr);
      if (dd < best) {
        best = dd;
        tone = p_lines > 1.0 ? fj / (p_lines - 1.0) : 0.0;
        beat = 0.5 + 0.5 * cos(cyc + tone * 2.4 + p_phase);
      }
    }
  }
  float breathe = 1.0 - p_pulse * (1.0 - beat);
  float wu = p_width * (0.72 + 0.42 * breathe);
  if (wu <= 0.00005) return vec4(0.0);
  float under = stroke(best, wu * 2.5);
  float core = stroke(best, wu);
  // Outer band in accent, hot centre in core shading to primary at the shoulder.
  vec3 line = mix(c1, c0, smoothstep(0.25, 0.95, best / wu));
  vec3 col = mix(c2, line, smoothstep(0.0, 1.0, core));
  col = mix(col, c0, 0.25 * under * (1.0 - core));
  float soft = smoothstep(0.18, 0.35, EDGE);
  float glow = soft * 0.72 * halo(best, min(wu * 6.0, 0.26)) * (0.55 + 0.45 * breathe);
  col = mix(col, c2, clamp(glow * 1.2, 0.0, 1.0) * (1.0 - core) * (1.0 - under));
  col = mix(col, line, clamp(glow * 0.9, 0.0, 1.0) * core);
  float alpha = max(under, core);
  alpha = max(alpha, glow * 0.85);
  return vec4(col, clamp(alpha, 0.0, 1.0));
}`,
});

// Stand-in silhouette for hosts that cannot draw the column batch: a ring of faceted basalt pillars.
export const basaltCluster = defineShape({
  name: 'glowing-basalt-cluster',
  about: 'A tight cluster of faceted basalt pillars with lit shoulders.',
  params: { columns: 9, play: 0 },
  glsl: `vec4 shape(vec2 uv) {
  float n = max(p_columns, 1.0);
  float u = (uv.x * 0.5 + 0.5) * n;
  float id = clamp(floor(u), 0.0, n - 1.0);
  float fx = fract(u) - 0.5;
  float seed = hash21(vec2(id, p_play * 13.0 + 3.0));
  float tall = 0.35 + 0.55 * seed;
  float base = -0.86;
  float top = base + 1.62 * tall;
  float dx = abs(fx) * 2.0 / n;
  float halfW = 0.86 / n;
  float yTop = top - 0.15 * smoothstep(0.0, halfW, dx);
  float d = max(max(dx - halfW, uv.y - yTop), base - uv.y);
  float shade = hash21(vec2(id + 4.0, p_play * 7.0 + 1.0));
  vec3 col = mix(c0, c1, 0.3 + 0.6 * shade);
  col = mix(col, c2, smoothstep(-0.16, 0.0, d));
  return vec4(inked(col, d), fillw(d, 0.22));
}`,
});
