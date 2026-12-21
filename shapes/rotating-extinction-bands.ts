import { defineShape } from '../core/index.ts';

/**
 * Full-screen nematic liquid-crystal film between crossed polarisers: flowing interference colour bands painted
 * with c0, c1 and c2, whose retardance is continuous across the whole sheet.
 */
export const rotatingFilm = defineShape({
  name: 'rotating-extinction-film',
  about: 'A whole-view birefringent film with flowing interference colour bands that shift as the analyser turns.',
  params: { orders: 3.2, swirl: 1.15, seed: 0.31, phase: 0, angle: 0.4, bright: 1 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 q = uv * SIZE / 1.08;
  vec2 p = q * vec2(ASPECT, 1.0);
  float edge = 1.0 - smoothstep(0.9975, 1.0072, max(abs(q.x), abs(q.y)));
  float sd = fract(p_seed);
  vec2 flow = p * (0.88 + 0.30 * p_swirl) + vec2(sd * 7.3 + p_phase * 0.35, sd * 3.1 - p_phase * 0.22);
  float n1 = fbm(flow + 2.3);
  float n2 = fbm(flow * 1.65 - 4.1 + vec2(p_phase * 0.28, 1.7));
  float r = length(p * vec2(0.92, 1.06));
  float ang = atan(p.y, p.x + 1e-5);
  float wrap = ang / 6.2831853;
  float retard = p_orders * (0.54 * r + 0.34 * n1 + 0.22 * p_swirl * n2)
    + wrap + sd * 2.3 + p_phase + p_angle * 0.32;
  float ph = retard * 6.2831853;
  vec3 tri = vec3(0.5 + 0.5 * cos(ph), 0.5 + 0.5 * cos(ph - 2.0943951), 0.5 + 0.5 * cos(ph - 4.1887902));
  vec3 w = pow(max(tri, vec3(0.001)), vec3(1.9));
  float wsum = max(w.x + w.y + w.z, 0.001);
  vec3 col = (c0 * w.x + c1 * w.y + c2 * w.z) / wsum;
  float val = 0.74 + 0.30 * (0.5 + 0.5 * cos(ph + 1.7)) * (0.72 + 0.28 * n2);
  vec3 shade = mix(col, c1 * 0.5, 0.10 + 0.10 * (1.0 - n1));
  vec3 outc = mix(col, shade, 0.30) * val * p_bright;
  outc *= 1.0 - 0.15 * smoothstep(0.70, 1.35, r);
  return vec4(clamp(outc, 0.0, 1.0), edge);
}`,
});

/**
 * Bright interference crests and a turning glossy sweep laid over the film, painted with c0 (hot crests), c1 and c2.
 */
export const extinctionSheen = defineShape({
  name: 'rotating-extinction-sheen',
  about: 'Thin luminous interference crests and a turning specular sweep gliding over the birefringent film.',
  params: { orders: 3.2, swirl: 1.15, seed: 0.47, phase: 0, angle: 0.4, gloss: 0.65 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 q = uv * SIZE / 1.08;
  vec2 p = q * vec2(ASPECT, 1.0);
  float edge = 1.0 - smoothstep(0.9975, 1.0072, max(abs(q.x), abs(q.y)));
  float sd = fract(p_seed);
  vec2 flow = p * (0.88 + 0.30 * p_swirl) + vec2(sd * 7.3 + p_phase * 0.35, sd * 3.1 - p_phase * 0.22);
  float n1 = fbm(flow + 2.3);
  float n2 = fbm(flow * 1.65 - 4.1 + vec2(p_phase * 0.28, 1.7));
  float r = length(p * vec2(0.92, 1.06));
  float ang = atan(p.y, p.x + 1e-5);
  float wrap = ang / 6.2831853;
  float retard = p_orders * (0.54 * r + 0.34 * n1 + 0.22 * p_swirl * n2)
    + wrap + sd * 2.3 + p_phase + p_angle * 0.32;
  float ph = retard * 6.2831853;
  float crest = pow(max(0.5 + 0.5 * cos(ph), 0.0), 8.0);
  float fine = pow(max(0.5 + 0.5 * cos(ph * 2.0 + 1.3), 0.0), 10.0);
  float streak = smoothstep(0.34, 0.82, n2);
  float glint = crest * (0.50 + 0.50 * streak) + 0.22 * fine * streak;
  vec2 dir = vec2(cos(p_angle + 0.6), sin(p_angle + 0.6));
  float sweep = pow(max(0.5 + 0.5 * cos(dot(p, dir) * 2.4 - p_angle * 0.8), 0.0), 6.0);
  float cover = clamp((glint * 0.62 + sweep * 0.16) * p_gloss, 0.0, 0.72);
  vec3 col = mix(c2, c1, clamp(glint * 1.5 + sweep * 0.4, 0.0, 1.0));
  col = mix(col, c0, clamp(glint * 1.7 + sweep * 0.7 - 0.22, 0.0, 1.0));
  return vec4(clamp(col, 0.0, 1.0), cover * edge);
}`,
});

/**
 * Dark extinction brushes (two or four curved arms each) rotating with the analyser and sliding across the film,
 * plus the brief near-total extinction veil. The dark tone is derived from c0, c1 and c2, never a fixed colour.
 */
export const extinctionBrushes = defineShape({
  name: 'rotating-extinction-brushes',
  about: 'Curved dark extinction brushes rotating and sliding with the analyser, with a coloured fringe and an extinction veil.',
  params: { count: 4, width: 0.05, soft: 0.55, swirl: 1.15, seed: 0.63, angle: 0.4, slide: 0, veil: 0, fringe: 0.5 },
  thin: '',
  glsl: `vec4 shape(vec2 uv) {
  vec2 q = uv * SIZE / 1.08;
  vec2 p = q * vec2(ASPECT, 1.0);
  float edge = 1.0 - smoothstep(0.9975, 1.0072, max(abs(q.x), abs(q.y)));
  float sd = fract(p_seed);
  float cnt = clamp(p_count, 1.0, 7.0);
  float dark = 0.0;
  float wide = 0.0;
  for (int i = 0; i < 7; i++) {
    float fi = float(i);
    if (fi < cnt) {
      float hx = hash21(vec2(fi + 1.7, sd * 37.0));
      float hy = hash21(vec2(fi + 5.1, sd * 61.0));
      float hk = hash21(vec2(fi + 9.3, sd * 43.0));
      float hang = hash21(vec2(fi + 2.9, sd * 73.0));
      float hph = hash21(vec2(fi + 6.4, sd * 29.0));
      float hw = hash21(vec2(fi + 8.2, sd * 53.0));
      vec2 c = vec2((hx - 0.5) * 2.5 * clamp(ASPECT, 0.65, 1.6), (hy - 0.5) * 1.7);
      float sgn = hph > 0.5 ? 1.0 : -1.0;
      c.x += p_slide * (0.65 + 0.35 * hw) * sgn + p_slide * 0.18 * (hph - 0.5);
      c.y += p_slide * 0.22 * (hk - 0.5) * cos(hph * 6.2831853);
      vec2 d = p - c;
      float r = length(d) + 1e-4;
      float a = atan(d.y, d.x + 1e-5);
      float arms = hk > 0.86 ? 4.0 : 2.0;
      float per = 6.2831853 / arms;
      float curve = p_swirl * (0.26 * sin(r * (1.1 + 0.6 * hph) + hph * 6.2831853)
        + 0.16 * r * (0.4 + 0.6 * hw));
      float arm = hang * 6.2831853 + p_angle + curve;
      float diff = abs(mod(a - arm + per * 0.5, per) - per * 0.5);
      float dist = diff * r;
      float w = p_width * (0.70 + 0.50 * hw) * (0.86 + 0.14 * sin(r * 2.4 + fi))
        * (0.60 + 0.55 * exp(-r * 1.15));
      float band = 1.0 - smoothstep(w * 0.45, w * (1.15 + 1.05 * p_soft), dist);
      float halo = 1.0 - smoothstep(w * 1.0, w * (2.0 + 1.7 * p_soft), dist);
      float core = 1.0 - smoothstep(w * 0.8, w * (1.5 + p_soft), r);
      float reach = 1.0 - smoothstep(2.4, 4.0, r);
      float ink = max(band, core) * reach;
      dark = max(dark, ink * (0.78 + 0.22 * hw));
      wide = max(wide, halo * reach);
    }
  }
  float veil = clamp(p_veil, 0.0, 1.0);
  float fringe = clamp(wide - dark, 0.0, 1.0) * clamp(p_fringe, 0.0, 1.0);
  float cover = clamp(max(max(dark, clamp(veil * 1.12, 0.0, 1.0)), fringe * 0.42), 0.0, 1.0);
  vec3 darkTint = c0 * 0.004 + c1 * 0.003 + c2 * 0.002;
  vec3 edgeTint = mix(darkTint, c2 * 0.48 + c1 * 0.22, clamp(0.35 + 0.5 * p_fringe, 0.0, 1.0));
  vec3 col = mix(darkTint, edgeTint, clamp(fringe * 1.4, 0.0, 1.0));
  return vec4(clamp(col, 0.0, 1.0), cover * edge);
}`,
});

/**
 * Graduated polarizer dial at the frame edge: a fixed tick scale, a bright double-ended analyser axis that turns
 * with the brush sweep, and a fixed top index notch.
 */
export const extinctionPolarizer = defineShape({
  name: 'rotating-extinction-polarizer',
  about: 'A circular graduated polarizer scale with a bright analyser axis turning inside a fixed top index notch.',
  params: { angle: 0.4, ticks: 1, radius: 0.86 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 q = uv * SIZE / 1.08;
  vec2 p = q * vec2(ASPECT, 1.0);
  float edge = 1.0 - smoothstep(0.9975, 1.0072, max(abs(q.x), abs(q.y)));
  float fit = min(1.0, ASPECT);
  float R = p_radius * fit;
  float r = length(p) + 1e-4;
  float a = atan(p.y, p.x + 1e-5);
  float ring = stroke(r - R, 0.016 * fit);
  float inner = stroke(r - R * 0.84, 0.006 * fit) * 0.65;
  float ringGlow = halo(abs(r - R), 0.065 * fit) * 0.22;
  float stepA = 6.2831853 / 48.0;
  float idx = floor(a / stepA + 0.5);
  float ca = idx * stepA;
  float da = abs(mod(a - ca + 3.14159265, 6.2831853) - 3.14159265);
  float major = mod(idx, 6.0) < 0.5 ? 1.0 : 0.0;
  float tlen = mix(0.052, 0.105, major) * clamp(p_ticks, 0.4, 1.8) * fit;
  float radial = smoothstep(R - 0.018 * fit - tlen, R - 0.018 * fit - tlen + 0.010 * fit, r)
    * (1.0 - smoothstep(R - 0.020 * fit, R - 0.012 * fit, r));
  float tick = stroke(da * r, mix(0.007, 0.011, major) * fit) * radial;
  vec2 ax = vec2(cos(p_angle), sin(p_angle));
  float perp = abs(dot(p, vec2(-ax.y, ax.x)));
  float along = abs(dot(p, ax));
  float needle = stroke(perp, 0.019 * fit) * smoothstep(R * 0.74, R * 0.78, along)
    * (1.0 - smoothstep(R * 1.00, R * 1.05, along));
  float bar = stroke(perp, 0.0055 * fit) * smoothstep(R * 0.22, R * 0.28, along)
    * (1.0 - smoothstep(R * 0.70, R * 0.75, along)) * 0.55;
  vec2 topP = p - vec2(0.0, R + 0.045 * fit);
  float notch = fillw(max(abs(topP.x) - 0.010 * fit, abs(topP.y) - 0.030 * fit), 0.02);
  vec3 col = mix(c2, c1, 0.45);
  col = mix(col, c0, clamp(tick * (0.90 + 0.10 * major) + ringGlow * 0.7, 0.0, 1.0));
  col = mix(col, c1, clamp(inner, 0.0, 1.0));
  col = mix(col, c0, clamp(needle + bar * 0.55 + notch, 0.0, 1.0));
  float alpha = clamp(max(max(max(ring, ringGlow), inner), max(max(tick, bar), max(needle, notch))), 0.0, 1.0);
  return vec4(clamp(col, 0.0, 1.0), alpha * edge);
}`,
});
