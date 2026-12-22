import { defineShape } from '../core/define.ts';

// The three island shapes share one outline family: a radial harmonic outline whose radius (as a share of the
// quad half-size) is R = 0.3448 * (1 + 0.20 cos(2t+p) + 0.14 cos(3t-1.7p) + 0.075 cos(4t+0.9p) + 0.05 cos(6t-2.3p)).
// The effect builds each island's solid from the same outline, so its glow, its ripples and its land line up.
const OUTLINE = `  float R = 0.3448 * (1.0 + 0.20 * cos(2.0 * th + p_phase) + 0.14 * cos(3.0 * th - 1.7 * p_phase)
    + 0.075 * cos(4.0 * th + 0.9 * p_phase) + 0.05 * cos(6.0 * th - 2.3 * p_phase));`;

/** The chart card the islands lie on: sea fill, grid lines and a border frame. Drawn flat on the floor. */
export const islandChart = defineShape({
  name: 'island-chart',
  about: 'A rounded chart card on the floor: a sea fill, grid lines and a border frame.',
  params: { cells: 6, frame: 0.09, grid: 0.04, trim: 0.03 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 q = abs(uv);
  float r = 0.17;
  vec2 c = max(q - vec2(0.94 - r), 0.0);
  float dBox = length(c) + min(max(q.x, q.y) - (0.94 - r), 0.0) - r;
  float sea = fill(dBox);
  float fr = abs(dBox + p_frame * 0.5) - p_frame * 0.5;
  float frame = fill(fr);
  vec2 gv = (uv + 1.0) * 0.5 * p_cells;
  vec2 dg = abs(fract(gv + 0.5) - 0.5) * (2.0 / p_cells);
  float inside = fill(dBox + p_frame + 0.02);
  float grid = stroke(min(dg.x, dg.y), p_grid * 0.5) * inside;
  float tr = abs(dBox + p_frame + 0.045) - p_trim * 0.5;
  float trim = fill(tr) * inside;
  float seaK = mix(0.9, 0.42, clamp((EDGE - 0.25) * 1.6, 0.0, 1.0));
  vec3 seaCol = c0 * seaK;
  vec3 col = seaCol;
  col = mix(col, c1, grid);
  col = mix(col, c2, max(frame, trim));
  float a = max(sea, frame);
  return vec4(inked(col, dBox), a);
}`,
});

/** A solid island's flat-view fill: green land with an amber inner plateau and a pale rim line. */
export const islandFill = defineShape({
  name: 'island-fill',
  about: 'The filled silhouette of an island with its raised plateau: the flat-view stand-in for the island solid.',
  params: { phase: 0, plateau: 0.55, rim: 0.016 },
  glsl: `vec4 shape(vec2 uv) {
  float rr = length(uv);
  float th = atan(uv.y, uv.x);
${OUTLINE}
  float d = rr - R;
  float dp = rr - R * p_plateau;
  float body = fill(d);
  float plat = fill(dp);
  float rim = stroke(dp, p_rim);
  vec3 col = mix(c0, c1, plat * 0.5);
  col = mix(col, c2, rim * 0.85);
  return vec4(inked(col, d), body);
}`,
});

/** The pulsing coastline of an island: a bright band around the outline, shifting from its base colour to the hot one. */
export const islandCoast = defineShape({
  name: 'island-coast',
  about: 'A glowing band following an irregular island outline; pulse shifts it from the steady colour to the hot pulse colour.',
  params: { phase: 0, width: 0.075, pulse: 0.5, crest: 0 },
  thin: 'width',
  glsl: `vec4 shape(vec2 uv) {
  float rr = length(uv);
  float th = atan(uv.y, uv.x);
${OUTLINE}
  float d = rr - R;
  float w = p_width;
  float dc = d - w * 0.35;
  float cover = stroke(dc, w * 0.5);
  float softK = clamp((EDGE - 0.25) * 1.6, 0.0, 1.0);
  float soft = softK * 0.6 * halo(max(abs(dc) - w * 0.3, 0.0), w + 0.10);
  float a = max(cover, soft);
  float crest = 0.5 + 0.5 * cos(th * 3.0 - p_crest);
  float hot = clamp(p_pulse * (0.55 + 0.45 * crest), 0.0, 1.0);
  vec3 col = mix(c0, c1, smoothstep(0.12, 0.62, hot));
  col = mix(col, c2, smoothstep(0.68, 1.0, hot));
  float bandD = abs(dc) - w * 0.5;
  float inkD = bandD * max(1.0, 0.12 / max(w, 1e-4));
  return vec4(inked(col, inkD), a);
}`,
});

/** Expanding ripple bands that follow an island's outline outward, thinning as they go. */
export const islandRipple = defineShape({
  name: 'island-ripple',
  about: 'Up to three expanding ripple bands that follow an island outline outward and thin away.',
  params: { phase: 0, beat: 0, spread: 0.9, width: 0.095, echoes: 2 },
  thin: 'width',
  glsl: `vec4 shape(vec2 uv) {
  float rr = length(uv);
  float th = atan(uv.y, uv.x);
${OUTLINE}
  float d = rr - R;
  vec3 col = c0;
  float a = 0.0;
  float pr = fract(p_beat);
  float w = p_width * (1.0 - pr) * 1.1;
  float off = 0.02 + 0.25 * p_spread * pr;
  float cov = stroke(d - off, w * 0.5);
  float inkD = (abs(d - off) - w * 0.5) * max(1.0, 0.12 / max(w, 1e-4));
  col = mix(col, inked(mix(c1, c0, 0.35 + 0.65 * smoothstep(0.0, 0.45, pr)), inkD), cov);
  a = max(a, cov);
  if (p_echoes > 0.5) {
    pr = fract(p_beat + 0.34);
    w = p_width * (1.0 - pr) * 0.95;
    off = 0.02 + 0.25 * p_spread * pr;
    cov = stroke(d - off, w * 0.5);
    inkD = (abs(d - off) - w * 0.5) * max(1.0, 0.12 / max(w, 1e-4));
    col = mix(col, inked(mix(c1, c0, 0.35 + 0.65 * smoothstep(0.0, 0.45, pr)), inkD), cov);
    a = max(a, cov);
  }
  if (p_echoes > 1.5) {
    pr = fract(p_beat + 0.68);
    w = p_width * (1.0 - pr) * 0.8;
    off = 0.02 + 0.25 * p_spread * pr;
    cov = stroke(d - off, w * 0.5);
    inkD = (abs(d - off) - w * 0.5) * max(1.0, 0.12 / max(w, 1e-4));
    col = mix(col, inked(mix(c1, c0, 0.35 + 0.65 * smoothstep(0.0, 0.45, pr)), inkD), cov);
    a = max(a, cov);
  }
  return vec4(col, a);
}`,
});
