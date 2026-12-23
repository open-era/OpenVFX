import { defineShape } from '../core/index.ts';

/** Flickering firelight pool on the floor; brighter near the hearth, soft wavering rim, hot core. */
export const hearthLight = defineShape({
  name: 'hearth-light',
  about: 'Warm pool of firelight on a floor, breathing and guttering near the hearth.',
  params: { flicker: 0.55, core: 0.32, width: 0.78, shift: 0.05, phase: 0 },
  glsl: `vec4 shape(vec2 uv) {
  float a = U * 6.2831853;
  float ph = p_phase * 6.2831853;
  vec2 cp = 0.33 * vec2(cos(a), sin(a));
  float n1 = fbm(vec2(uv.x * 1.7, uv.y * 2.1) + cp + vec2(PLAY * 11.0, PLAY * 5.0));
  float n2 = vnoise(vec2(uv.x * 4.4, uv.y * 4.2) - cp * 1.6 + vec2(PLAY * 23.0, PLAY * 3.0));
  vec2 fire = vec2(-0.56, 0.0);
  vec2 ctr = vec2(0.08, 0.0) + vec2(p_shift * cos(a + ph), 0.03 * p_shift * sin(a + ph));
  vec2 d = (uv - ctr) / vec2(0.90, p_width);
  float r = length(d);
  float waver = (0.09 + 0.14 * p_flicker) * (n1 - 0.5) + 0.05 * (n2 - 0.5);
  float fs = clamp(1.0 - r + waver, 0.0, 1.0);
  float softFall = fs * sqrt(fs);
  float soft = EDGE > 0.2 ? 1.0 : 0.0;
  float dEdge = (r - 1.0 - waver) * 0.55;
  float cover = mix(fillw(dEdge, 0.7), softFall, soft);
  vec2 fd = (uv - fire) * vec2(0.74, 1.0);
  float dr = length(fd);
  float hotR = p_core * (0.82 + 0.36 * n2);
  float hot = clamp(1.0 - dr / hotR, 0.0, 1.0);
  hot = hot * hot * (3.0 - 2.0 * hot);
  float hotHard = fillw(dr - hotR * 0.95, 0.45);
  float hm = mix(hotHard, hot, soft);
  float outer = smoothstep(0.70, 1.0, r + 0.06 * waver);
  float outerHard = 1.0 - fillw((r - 0.84) * 0.6 + waver * 0.6, 0.5);
  float om = mix(outerHard, outer, soft);
  float flick = 1.0 - p_flicker * (0.46 * (1.0 - n1) + 0.18 * (1.0 - n2));
  flick = clamp(flick, 0.35, 1.12);
  vec3 col = mix(c1, c0, om);
  col = mix(col, c2, hm);
  float rimTone = mix(0.76, 1.0, (1.0 - smoothstep(0.35, 0.9, r)));
  col *= mix(rimTone * (0.68 + 0.32 * flick), 1.0, soft);
  float alpha = cover * mix(1.0, clamp(flick, 0.0, 1.05), soft);
  return vec4(col, alpha);
}`,
});

/** Long swaying silhouettes cast across the floor by floor props standing near the fire. */
export const hearthShadows = defineShape({
  name: 'hearth-shadows',
  about: 'Long soft cast shadows of a chair, a coat stand and a potted fern, swaying across a floor.',
  params: { sway: 0.24, length: 1.1, weight: 1, wobble: 0.35, flicker: 0.55, props: 2, width: 0.78, shift: 0.05, phase: 0 },
  glsl: `float sdBoxQ(vec2 p, vec2 c, vec2 b) {
  vec2 d = abs(p - c) - b;
  return length(max(d, 0.0)) + min(max(d.x, d.y), 0.0);
}
float sdSegQ(vec2 p, vec2 a, vec2 b, float r) {
  vec2 pa = p - a;
  vec2 ba = b - a;
  float h = clamp(dot(pa, ba) / max(dot(ba, ba), 1e-5), 0.0, 1.0);
  return length(pa - ba * h) - r;
}
float chairSd(vec2 q) {
  float d = sdBoxQ(q, vec2(0.0, 0.36), vec2(0.74, 0.10));
  d = min(d, sdSegQ(q, vec2(-0.62, 0.0), vec2(-0.56, 0.30), 0.12));
  d = min(d, sdSegQ(q, vec2(0.62, 0.0), vec2(0.56, 0.30), 0.12));
  d = min(d, sdBoxQ(q, vec2(0.0, 0.12), vec2(0.50, 0.06)));
  d = min(d, sdSegQ(q, vec2(-0.60, 0.44), vec2(-0.66, 0.94), 0.10));
  d = min(d, sdSegQ(q, vec2(0.60, 0.44), vec2(0.66, 0.94), 0.10));
  d = min(d, sdBoxQ(q, vec2(0.0, 0.90), vec2(0.72, 0.10)));
  d = min(d, sdBoxQ(q, vec2(-0.26, 0.66), vec2(0.09, 0.15)));
  d = min(d, sdBoxQ(q, vec2(0.26, 0.66), vec2(0.09, 0.15)));
  d = min(d, length(q - vec2(-0.70, 1.00)) - 0.14);
  d = min(d, length(q - vec2(0.70, 1.00)) - 0.14);
  return d;
}
float standSd(vec2 q) {
  float d = sdSegQ(q, vec2(0.0, 0.02), vec2(0.0, 0.92), 0.10);
  d = min(d, sdSegQ(q, vec2(-0.42, 0.05), vec2(0.42, 0.05), 0.10));
  d = min(d, sdSegQ(q, vec2(-0.06, 0.84), vec2(-0.50, 0.94), 0.085));
  d = min(d, sdSegQ(q, vec2(0.06, 0.83), vec2(0.52, 0.88), 0.085));
  d = min(d, length(q - vec2(-0.56, 0.96)) - 0.15);
  d = min(d, length(q - vec2(0.58, 0.90)) - 0.15);
  d = min(d, length(q - vec2(0.0, 0.96)) - 0.13);
  d = min(d, sdBoxQ(q, vec2(-0.27, 0.54), vec2(0.24, 0.27)));
  d = min(d, sdSegQ(q, vec2(-0.44, 0.79), vec2(0.02, 0.78), 0.11));
  d = min(d, sdSegQ(q, vec2(-0.42, 0.70), vec2(-0.46, 0.40), 0.10));
  d = min(d, sdBoxQ(q, vec2(-0.25, 0.29), vec2(0.30, 0.075)));
  d = min(d, sdBoxQ(q, vec2(0.36, 0.64), vec2(0.20, 0.075)));
  d = min(d, sdBoxQ(q, vec2(0.36, 0.75), vec2(0.14, 0.11)));
  return d;
}
float fernSd(vec2 q) {
  float d = sdBoxQ(q, vec2(0.0, 0.15), vec2(0.26, 0.15));
  d = min(d, sdBoxQ(q, vec2(0.0, 0.31), vec2(0.34, 0.07)));
  d = min(d, sdSegQ(q, vec2(0.0, 0.34), vec2(0.0, 0.62), 0.075));
  vec2 top = vec2(0.0, 0.62);
  d = min(d, sdSegQ(q, top, top + vec2(-0.32, 0.17), 0.11));
  d = min(d, sdSegQ(q, top, top + vec2(-0.19, 0.33), 0.11));
  d = min(d, sdSegQ(q, top, top + vec2(0.0, 0.42), 0.11));
  d = min(d, sdSegQ(q, top, top + vec2(0.21, 0.34), 0.11));
  d = min(d, sdSegQ(q, top, top + vec2(0.34, 0.16), 0.11));
  return d;
}
vec4 shape(vec2 uv) {
  float a = U * 6.2831853;
  float ph = p_phase * 6.2831853;
  float dUv = 1e3;
  float tone = 0.0;
  for (int i = 0; i < 3; i++) {
    float fi = float(i);
    if (fi < p_props - 0.5) {
      vec2 base = vec2(-0.242, 0.091);
      float ang0 = 0.28;
      float len0 = 0.76;
      if (i == 0) { base = vec2(-0.242, -0.091); ang0 = -0.28; len0 = 0.80; }
      else if (i == 2) { base = vec2(-0.250, 0.000); ang0 = 0.0; len0 = 0.62; }
      float swing = 0.82 * sin(a + ph) + 0.18 * sin(2.0 * a + ph * 2.0 + fi * 1.3);
      float ang = ang0 + p_sway * swing;
      float h = len0 * p_length * (1.0 + 0.12 * p_flicker * sin(2.0 * a + ph * 2.0 + fi * 0.9));
      vec2 dir = vec2(cos(ang), sin(ang));
      vec2 perp = vec2(-sin(ang), cos(ang));
      vec2 rel = uv - base;
      vec2 lp = vec2(dot(rel, perp), dot(rel, dir));
      float halfW = 0.15 * p_weight * (i == 1 ? 1.02 : 1.0);
      lp.x += p_wobble * (0.25 + 0.75 * clamp(lp.y / h, 0.0, 1.15)) * 0.075 *
        (sin(lp.y * 8.0 - a + fi * 1.7) * 0.65 + sin(lp.y * 14.0 + 2.0 * a + fi) * 0.35);
      vec2 q = vec2(lp.x / halfW, lp.y / h);
      float d = chairSd(q);
      if (i == 1) d = standSd(q);
      else if (i == 2) d = fernSd(q);
      d *= halfW;
      if (d < dUv) {
        dUv = d;
        tone = clamp(lp.y / h, 0.0, 1.0);
      }
    }
  }
  float soft = EDGE > 0.2 ? 1.0 : 0.0;
  float core = fillw(dUv, 0.06);
  float pen = smoothstep(0.0, 1.0, clamp(-dUv / 0.085, 0.0, 1.0));
  vec2 pctr = vec2(0.08, 0.0) + vec2(p_shift * cos(a + ph), 0.03 * p_shift * sin(a + ph));
  float pr = length((uv - pctr) / vec2(0.90, p_width));
  float pmask = mix(fillw((pr - 0.99) * 0.6, 0.6), (1.0 - smoothstep(0.86, 1.02, pr)), soft);
  float cov = max(core, soft * 0.45 * pen) * pmask;
  vec3 col = c0 * mix(0.80, 0.58, tone);
  return vec4(col, cov);
}`,
});

/** Small stone fire bowl on the floor, with a coal bed glowing inside. */
export const hearthBowl = defineShape({
  name: 'hearth-bowl',
  about: 'A low stone fire bowl with a glowing coal bed inside, lit by its own fire.',
  params: { flicker: 0.55, phase: 0 },
  glsl: `vec4 shape(vec2 uv) {
  float r = length(uv);
  float a = U * 6.2831853;
  float ph = p_phase * 6.2831853;
  float ang = atan(uv.y, uv.x);
  float seg = ang / 6.2831853 + 0.5;
  float lane = abs(fract(seg * 7.0) - 0.5) * 2.0;
  float seam = smoothstep(0.82, 1.0, lane);
  float soft = EDGE > 0.2 ? 1.0 : 0.0;
  vec3 stone = mix(c0 * 0.72, c1, (1.0 - smoothstep(0.64, 0.90, r)) * 0.85);
  stone = mix(stone, c0 * 0.34, seam * 0.8);
  stone = mix(stone, c2, (1.0 - smoothstep(0.63, 0.72, r)) * 0.85 * (0.7 + 0.3 * cos(a + ph)));
  float cn = vnoise(uv * 7.0 + vec2(PLAY * 17.0, PLAY * 9.0) + 0.4 * vec2(cos(a), sin(a)));
  float coal = smoothstep(0.50, 0.72, cn);
  float pulse = 0.72 + 0.28 * sin(a + ph + cn * 9.0) * (0.4 + 0.6 * p_flicker);
  vec3 bed = mix(c0 * 0.30, c2, clamp(coal * pulse, 0.0, 1.0));
  float ring = fillw(abs(r - 0.77) - 0.145, 0.35);
  vec3 col = mix(bed, stone, ring);
  float dOut = r - 0.92;
  return vec4(inked(col, dOut), fillw(dOut, 0.5));
}`,
});

/** A cluster of flickering flame tongues rising from the hearth. */
export const hearthFlame = defineShape({
  name: 'hearth-flame',
  about: 'Three swaying tongues of flame rising from a fire bowl, guttering and waving.',
  params: { sway: 0.35, flicker: 0.55, phase: 0 },
  glsl: `float tongueSd(vec2 uv, float x0, float w, float h, float lean, float swayPhase, float a, float ph) {
  float baseY = -0.82;
  float t = (uv.y - baseY) / h;
  float tc = clamp(t, 0.0, 1.0);
  float prof = sin(clamp(tc * 0.88 + 0.12, 0.0, 1.0) * 3.14159265);
  float wid = w * pow(max(prof, 0.0), 0.7) * (0.86 + 0.14 * sin(tc * 5.0 + swayPhase));
  float cx = x0 + lean * pow(tc, 1.5) + 0.06 * sin(tc * 4.5 + a * 2.0 + swayPhase) * tc;
  cx = clamp(cx, -0.54, 0.54);
  float dx = abs(uv.x - cx);
  float d = dx - wid;
  if (t < -0.02 || t > 1.04) d = max(d, 0.04);
  return d;
}
vec4 shape(vec2 uv) {
  float a = U * 6.2831853;
  float ph = p_phase * 6.2831853;
  float hs = 1.0 + 0.18 * p_flicker * (sin(2.0 * a + ph) * 0.65 + sin(3.0 * a + ph * 2.0) * 0.35);
  float leanA = p_sway * (0.55 * sin(a + ph) + 0.25 * sin(2.0 * a + ph + 1.1));
  float d1 = tongueSd(uv, -0.31, 0.36, 0.92 * hs, leanA * 0.9 + 0.12 * sin(a + 1.7), 0.0, a, ph);
  float d2 = tongueSd(uv, 0.02, 0.46, 1.22 * hs, leanA + 0.10 * sin(2.0 * a + 0.5), 1.3, a, ph);
  float d3 = tongueSd(uv, 0.31, 0.34, 0.78 * hs, leanA * 0.85 + 0.10 * sin(a + 2.9), 2.4, a, ph);
  float d = min(d1, min(d2, d3));
  float cov = fillw(d, 0.55);
  float heat = clamp((uv.y + 0.92) / 1.9, 0.0, 1.0);
  float coreness = clamp(1.0 + d * 2.4, 0.0, 1.0);
  vec3 col = mix(c1, c0, smoothstep(0.2, 0.85, coreness * (1.0 - 0.45 * heat)));
  col = mix(col, c2, smoothstep(0.32, 1.0, heat) * 0.85 * (1.0 - 0.5 * coreness));
  col *= 0.82 + 0.18 * (1.0 - 0.5 * p_flicker * (1.0 - sin(a * 2.0 + ph)));
  return vec4(col, cov);
}`,
});
