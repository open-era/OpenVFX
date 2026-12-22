import { defineShape } from '../core/define.ts';

/** The photographic print: a white-bordered landscape photo (sky, sun, clouds, ridges, lake) with a travelling gloss band. */
export const photoFace = defineShape({
  name: 'photo-face',
  about: 'A glossy photographic print: a white border around a landscape with sun, clouds, ridges and a lake, plus a diagonal sheen.',
  params: { halfW: 0.8, halfH: 0.6, round: 0.055, border: 0.105, sheen: -2, sheenW: 0.17, sheenAmt: 0 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 hc = vec2(p_halfW, p_halfH);
  vec2 q = abs(uv) - hc + p_round;
  float d = length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - p_round;

  // Print stock: paper white, faintly shaded toward the bottom and outer edges.
  float fy = clamp((p_halfH - uv.y) / (2.0 * p_halfH), 0.0, 1.0);
  float fx = clamp(abs(uv.x) / p_halfW, 0.0, 1.0);
  vec3 paper = mix(c0, c1, 0.04 + 0.20 * fy * fy + 0.06 * fx * fx * fx);

  // Picture window inset by the white border.
  float bw = p_halfW - p_border;
  float bh = p_halfH - p_border;
  vec2 iq = abs(uv) - vec2(bw, bh) + 0.02;
  float dd = length(max(iq, 0.0)) + min(max(iq.x, iq.y), 0.0) - 0.02;
  float inPic = fillw(dd, 0.055);

  // Photo composition in picture units (y -1 bottom to 1 top).
  vec2 p = uv / bh;
  float sx = 0.02 + 0.52 * PLAY;

  // Sky: deeper at the top, pale toward the horizon.
  float sky = clamp((p.y + 0.06) / 1.06, 0.0, 1.0);
  vec3 col = mix(mix(c2, c0, 0.64), mix(c1, c2, 0.72), pow(sky, 0.85));

  // Soft clouds drifting across the upper sky.
  float cl = fbm(vec2(p.x * 1.7 + PLAY * 4.0 + 2.0, p.y * 4.5 + 0.6));
  float band = smoothstep(0.40, 0.60, p.y) * (1.0 - smoothstep(0.72, 1.0, p.y));
  col = mix(col, mix(c0, c2, 0.30), 0.72 * smoothstep(0.46, 0.68, cl) * band);

  // Sun disc and warm halo.
  vec2 sp = p - vec2(sx, 0.42);
  float sd = length(sp);
  col = mix(col, mix(c0, c2, 0.30), 0.60 * (1.0 - smoothstep(0.16, 0.62, sd)));
  col = mix(col, c0, fillw(sd - 0.16, 0.06));

  // Distant ridge (hazier) and nearer ridge (deeper), with a lit edge along the top.
  float r1 = -0.04 + 0.34 * fbm(vec2(p.x * 1.05 + PLAY * 2.6 + 1.3, 3.4));
  col = mix(col, mix(c1, c2, 0.34), fillw(p.y - r1, 0.05) * 0.92);
  col = mix(col, mix(c0, c2, 0.50), 0.42 * fillw(abs(p.y - r1) - 0.018, 0.05));
  float r2 = -0.34 + 0.26 * fbm(vec2(p.x * 1.6 + PLAY * 1.7 + 6.2, 8.1));
  col = mix(col, mix(c1, c2, 0.10), fillw(p.y - r2, 0.05) * 0.95);
  col = mix(col, mix(c0, c2, 0.45), 0.34 * fillw(abs(p.y - r2) - 0.015, 0.05));

  // Lake below the near shore, with a shimmering sun reflection.
  float shore = -0.50;
  vec3 water = mix(mix(c1, c2, 0.42), mix(c1, c2, 0.06), clamp((shore - p.y) / 0.5, 0.0, 1.0));
  col = mix(col, water, fillw(p.y - shore, 0.06));
  float ox = abs(p.x - sx);
  float ripple = 0.45 + 0.55 * sin(p.y * 42.0 + ox * 9.0);
  float streak = (1.0 - smoothstep(0.02, 0.34, ox)) * ripple * fillw(p.y - (shore - 0.03), 0.06);
  col = mix(col, mix(c0, c2, 0.22), 0.82 * streak);

  // Two small birds over the ridge.
  vec2 b1 = p - vec2(-0.88, 0.62);
  float bird = fillw(max(abs(b1.y) - 0.022 - 0.42 * abs(b1.x), abs(b1.x) - 0.085), 0.05);
  col = mix(col, c1, 0.75 * bird);
  vec2 b2 = p - vec2(-0.64, 0.77);
  float bird2 = fillw(max(abs(b2.y) - 0.020 - 0.42 * abs(b2.x), abs(b2.x) - 0.070), 0.05);
  col = mix(col, c1, 0.70 * bird2);

  // Faint inner shadow along the picture edge, inside the border.
  col = mix(col, mix(c1, c0, 0.35), 0.30 * fillw(abs(dd + 0.035) - 0.018, 0.05));

  vec3 rgb = mix(paper, col, inPic);

  // Glossy sheen sweeping diagonally across the face.
  float s = uv.x * 0.78 - uv.y * 0.62;
  float sh = 1.0 - smoothstep(0.0, p_sheenW, abs(s - p_sheen));
  sh *= sh;
  rgb = mix(rgb, mix(c0, c2, 0.25), 0.84 * sh * p_sheenAmt);

  return vec4(inked(rgb, d), fill(d));
}`,
});

/** The paper photo sleeve: folded lip, overlap flap, colour band, a small printed photo emblem and a thumb notch. */
export const sleeveWrap = defineShape({
  name: 'sleeve-wrap',
  about: 'A paper photo sleeve with a folded lip, overlap flap, colour band, a printed photo emblem and a thumb notch cut into its mouth.',
  params: { halfW: 0.88, halfH: 0.69, round: 0.055, notch: 0.17, band: 0.16, lip: 0.07 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 hc = vec2(p_halfW, p_halfH);
  vec2 q = abs(uv) - hc + p_round;
  float top = p_halfH;
  // Thumb notch bitten out of the top edge so the print (or the dark sleeve inside) shows through.
  float notchD = length(uv - vec2(0.0, top)) - p_notch;
  float cut = -notchD;
  float d = max(length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - p_round, cut);

  float fy = clamp((top - uv.y) / (2.0 * top), 0.0, 1.0);
  float fx = clamp(abs(uv.x) / p_halfW, 0.0, 1.0);
  vec3 rgb = mix(c0, c1, 0.09 + 0.30 * fy * fy + 0.13 * fx * fx);

  // Subtle paper fibre grain.
  float fib = vnoise(vec2(uv.x * 24.0, uv.y * 9.0));
  rgb = mix(rgb, c1, 0.10 * fib * (0.35 + 0.65 * fy));

  // Outer flap overlapped on the left, with its crease and a lit edge.
  float seamX = -p_halfW * 0.46;
  float flap = step(uv.x, seamX);
  rgb = mix(rgb, mix(rgb, c1, 0.30), flap);
  rgb = mix(rgb, c1, 0.86 * fillw(abs(uv.x - seamX) - 0.010, 0.05));
  rgb = mix(rgb, mix(c0, c2, 0.25), 0.66 * fillw(abs(uv.x - seamX + 0.042) - 0.008, 0.05));

  // Colour band printed across the lower part, with a thin rule above it.
  float bandY = -top * 0.52;
  rgb = mix(rgb, c2, 0.94 * fillw(abs(uv.y - bandY) - p_band * 0.5, 0.10));
  rgb = mix(rgb, c2, 0.82 * fillw(abs(uv.y - (bandY + p_band * 0.5 + 0.052)) - 0.011, 0.05));

  // Printed photo emblem: a small framed picture with a sun and a ridge.
  vec2 e = uv - vec2(0.0, 0.16);
  float frame = max(abs(e.x) - 0.18, abs(e.y) - 0.125) - 0.02;
  rgb = mix(rgb, mix(c0, c2, 0.15), 0.92 * fillw(frame, 0.08));
  float inner = max(abs(e.x) - 0.14, abs(e.y) - 0.085) - 0.015;
  rgb = mix(rgb, c2, 0.94 * fillw(inner, 0.08));
  float sun = length(e - vec2(0.062, 0.026)) - 0.032;
  rgb = mix(rgb, c0, 0.95 * fillw(sun, 0.06));
  float peakY = 0.024 - 1.15 * abs(e.x + 0.032);
  float tri = max(e.y - peakY, -(e.y + 0.085));
  rgb = mix(rgb, c1, 0.88 * fillw(tri, 0.06) * fillw(inner, 0.08));

  // Folded lip at the mouth: a lit strip with a crease shadow underneath.
  float lipD = (top - p_lip) - uv.y;
  rgb = mix(rgb, mix(c0, c2, 0.42), 0.82 * fillw(lipD, 0.06));
  rgb = mix(rgb, c1, 0.86 * fillw(abs(lipD - 0.010) - 0.010, 0.05));

  // Folded edge highlight ringed around the thumb notch.
  rgb = mix(rgb, mix(c0, c2, 0.25), 0.78 * fillw(abs(notchD - 0.045) - 0.012, 0.05));

  return vec4(inked(rgb, d), fill(d));
}`,
});
