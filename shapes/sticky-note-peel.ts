import { defineShape } from '../core/define.ts';

// One die-cut sticky note in three passes: the tacky footprint left on the surface,
// the note face (peeling from its bottom edge, then fluttering free) and the rolled underside.
export const stickyNotePeel = defineShape({
  name: 'sticky-note-peel',
  about: 'A square memo sheet with an accent header band, handwriting and a peeling curl.',
  params: { pass: 1, front: -1.05, slant: 0, curl: 0.16, free: 0, bow: 0, wave: 0, phase: 0, lines: 3, wear: 1 },
  glsl: `float roundBox2(vec2 p, vec2 b, float r) {
  vec2 q = abs(p) - b + r;
  return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - r;
}
float sdPaper(vec2 p) {
  return roundBox2(p, vec2(0.82, 0.82), 0.055);
}
float penMarks(vec2 q) {
  float top = 0.34;
  float gap = 0.25;
  float idx = floor((top - q.y) / gap + 0.5);
  if (idx < -0.5 || idx > p_lines - 0.5) return 1.0;
  float cy = top - idx * gap;
  float wob = 0.016 * sin(19.0 * q.x + 2.1 * idx + PLAY * 4.0)
            + 0.011 * sin(8.0 * q.x - 1.3 * idx + PLAY * 7.0);
  float pen = q.y - cy - wob;
  float endX = 0.42 + 0.16 * sin(2.3 * idx + PLAY * 6.1) + 0.06 * sin(4.7 * idx);
  float halfW = max(0.031, PIXEL * 0.55);
  float strokeD = max(abs(pen) - halfW, max(-0.58 - q.x, q.x - endX));
  float gapX = -0.05 + 0.09 * sin(3.1 * idx + PLAY * 3.0);
  float gapD = abs(q.x - gapX) - (0.04 + 0.02 * sin(1.7 * idx));
  return max(strokeD, -gapD);
}
vec3 noteFace(vec2 q) {
  float sheen = smoothstep(-0.9, 0.9, q.x * 0.5 - q.y * 0.4);
  vec3 col = mix(c0, c1, 0.20 + 0.16 * sheen);
  float fibre = vnoise(q * vec2(14.0, 48.0) + PLAY * 9.0);
  col = mix(col, c1, 0.06 * (fibre - 0.5));
  // header band in the accent tone
  float bandEdge = 0.52 + 0.025 * sin(q.x * 4.5 + PLAY * 2.2);
  float band = smoothstep(bandEdge - 0.006, bandEdge + 0.006, q.y);
  col = mix(col, c2, band);
  col = mix(col, c1, band * 0.12 * smoothstep(0.58, 0.82, q.y));
  // pale adhesive tab inside the band
  float tabD = roundBox2(q - vec2(-0.40, 0.665), vec2(0.19, 0.042), 0.02);
  col = mix(col, c0, fillw(tabD, 0.08) * 0.86);
  // two short ticks beside the tab
  float tick1 = roundBox2(q - vec2(0.02, 0.69), vec2(0.13, 0.016), 0.01);
  float tick2 = roundBox2(q - vec2(0.20, 0.64), vec2(0.19, 0.016), 0.01);
  col = mix(col, c0, fillw(min(tick1, tick2), 0.06) * 0.8);
  // rule line under the band
  float ruleD = abs(q.y - (bandEdge - 0.036)) - max(0.012, PIXEL * 0.5);
  col = mix(col, c1, fillw(ruleD, 0.08) * 0.8);
  vec3 inkPen = mix(c1, c2, 0.72);
  col = mix(col, inkPen, fillw(penMarks(q), 0.09));
  return col;
}
vec4 shape(vec2 uv) {
  if (p_pass < 0.5) {
    // Scuffed tacky band and pressed rim ghost left on the surface.
    float d = sdPaper(uv);
    vec2 st = uv * 7.5 + PLAY * 11.0;
    float tooth = 0.55 * vnoise(st) + 0.45 * vnoise(st * 2.7 + 3.1);
    float bandD = max(d + 0.02, abs(uv.y - 0.59) - 0.155) + (tooth - 0.5) * 0.11 * p_wear;
    float rimD = abs(d + 0.055) - 0.020 - 0.012 * (tooth - 0.5) * p_wear;
    float aBand = fillw(bandD, 0.26) * step(0.30, tooth + (1.0 - p_wear) * 0.30);
    float aRim = fillw(rimD, 0.14) * step(0.42, tooth + 0.15 * (1.0 - p_wear));
    float a = max(aBand, aRim);
    vec3 col = mix(c0, c1, 0.35 + 0.5 * tooth);
    col = mix(col, c2, aRim * 0.85);
    col = mix(col, c1, 0.45 * fillw(bandD + 0.03, 0.1) * (1.0 - tooth));
    return vec4(col, a);
  }
  float h = uv.y + p_slant * uv.x;
  if (p_pass < 1.5) {
    if (p_free < 0.5) {
      // The stuck part of the note above the crease, shaded near the lifted roll.
      float d = max(sdPaper(uv), p_front - h);
      vec3 col = noteFace(uv);
      float nearCrease = 1.0 - smoothstep(0.0, 0.30, h - p_front);
      col = mix(col, c1, 0.30 * nearCrease);
      return vec4(inked(col, d), fillw(d, 0.30));
    }
    // The whole sheet free in the air, flexing and rippling.
    vec2 q = uv;
    q.y += p_bow * (0.62 * q.x * q.x - 0.206) + p_wave * sin(q.x * 4.4 + p_phase) * 0.12;
    q.x += 0.18 * p_bow * q.y * q.y * sin(p_phase + 0.8);
    float d = sdPaper(q);
    vec3 col = noteFace(q);
    // the peel crease lingers as a soft band across the note
    float crease = (q.x + q.y) * 0.7071;
    col = mix(col, c1, 0.18 * (1.0 - smoothstep(0.0, 0.075, abs(crease - 0.04))));
    // a corner flaps over to show the paper back as it rocks
    float flap = smoothstep(0.25, 0.90, 0.5 + 0.5 * sin(p_phase + 2.1));
    float foldLine = 1.02 - 0.42 * flap;
    float diag = (q.x - q.y) * 0.7071;
    vec3 backCol = mix(c1, c0, 0.35 * smoothstep(foldLine, 1.08, diag));
    backCol = mix(backCol, c2, 0.22 * smoothstep(0.96, 1.14, diag));
    col = mix(col, backCol, smoothstep(foldLine - 0.02, foldLine + 0.02, diag));
    col = mix(col, c0, 0.55 * (1.0 - smoothstep(0.0, 0.05, abs(diag - foldLine))));
    float trough = smoothstep(-0.90, 0.35, q.x * q.x - 0.25 + 0.18 * q.y);
    col = mix(col, c1, 0.16 * trough);
    return vec4(inked(col, d), fillw(d, 0.30));
  }
  // Rolled underside tube along the moving crease.
  float r = max(p_curl, 0.02);
  float hC = p_front - r;
  float x = clamp((h - hC) / r, -1.0, 1.0);
  float cap = sqrt(max(0.0, 1.0 - x * x));
  float d = max(abs(h - hC) - r, sdPaper(uv));
  float lum = clamp(0.10 + 0.72 * clamp(0.30 * x + 0.95 * cap, 0.0, 1.0), 0.0, 1.0);
  vec3 back = mix(c0, c1, lum);
  back = mix(back, c0, smoothstep(0.72, 1.0, -x) * 0.7);
  back = mix(back, c1, smoothstep(0.86, 1.0, cap) * 0.4);
  back = mix(back, c2, 0.18 * smoothstep(0.55, 0.95, -x) * cap);
  return vec4(inked(back, d), fillw(d, 0.28));
}`,
});
