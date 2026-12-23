// Shapes for status.alert: a bold tapered exclamation mark (wedge over dot) and crisp radial comic burst lines.
import { defineShape } from '../core/define.ts';

/**
 * A bold exclamation mark: a tapered wedge over a round dot. c0 is the body colour ('bad'), c1 is the subtle inner
 * highlight. Scales smoothly via p_scale so flat themes pop, overshoot and shrink away cleanly with zero alpha ghosts.
 */
export const alertMark = defineShape({
  name: 'alert-mark',
  about: 'A bold exclamation mark made of a tapered wedge over a round dot.',
  params: { scale: 1, bold: 1, gloss: 0.65 },
  glsl: `vec4 shape(vec2 uv) {
  float s = max(p_scale, 0.005);
  vec2 q = uv / s;
  float b = clamp(p_bold, 0.5, 1.6);

  // Bold tapered upright wedge: wider at top, narrower at bottom tip, crisp bevelled corners.
  float halfH = 0.36;
  float cy = 0.24;
  vec2 pw = vec2(abs(q.x), q.y - cy);
  float wTop = 0.205 * b;
  float wBot = 0.075 * b;
  vec2 ea = vec2(wBot, -halfH);
  vec2 eb = vec2(wTop, halfH);
  vec2 ba = eb - ea;
  vec2 pa = pw - ea;
  float k = clamp(dot(pa, ba) / dot(ba, ba), 0.0, 1.0);
  float dSide = length(pa - ba * k);
  float dTop = length(vec2(max(pw.x - wTop, 0.0), pw.y - halfH));
  float dBot = length(vec2(max(pw.x - wBot, 0.0), pw.y + halfH));
  float wAtY = mix(wBot, wTop, clamp((pw.y + halfH) / (2.0 * halfH), 0.0, 1.0));
  float inWedge = step(pw.y, halfH) * step(-halfH, pw.y) * step(pw.x, wAtY);
  float dWedge = (min(dSide, min(dTop, dBot)) * (1.0 - 2.0 * inWedge) - 0.04) * s;

  // Bold round dot sitting cleanly below the wedge tip with clear separation gap.
  float dotR = 0.145 * b;
  float dDot = (length(q - vec2(0.0, -0.42)) - dotR) * s;

  float d = min(dWedge, dDot);
  float body = fill(d);
  float bound = (1.0 - smoothstep(0.78, 0.97, max(abs(uv.x), abs(uv.y))));
  float haloA = EDGE * 0.72 * halo(max(d, 0.0), 0.18 * s + 0.03) * bound;

  // Subtle deeper tone (c2) toward bottom tip and dot, crisp inner highlight (c1) along upper-left face.
  float depth = (1.0 - smoothstep(-0.45, 0.18, q.y)) * 0.42;
  vec3 baseCol = mix(c0, c2, depth);
  float hiWedge = smoothstep(0.045 * s, -0.025 * s, dWedge + 0.075 * s) * (1.0 - smoothstep(-0.1, 0.14, q.x)) * smoothstep(-0.08, 0.45, q.y);
  float hiDot = smoothstep(0.035 * s, -0.02 * s, dDot + 0.05 * s) * (1.0 - smoothstep(-0.09, 0.09, q.x));
  vec3 col = mix(baseCol, c1, clamp((hiWedge + hiDot) * p_gloss, 0.0, 0.85));
  float a = max(body, haloA) * step(0.02, p_scale);
  return vec4(inked(col, d), a);
}`,
});

/**
 * Short radial comic burst lines flicking out around the top of the exclamation mark. Up to 6 symmetric lines fan
 * around +y; animate p_slide (0..1) outward and p_width down to 0 so flat themes vanish without alpha ghosts.
 */
export const alertLines = defineShape({
  name: 'alert-lines',
  about: 'Short radial burst lines flicking outward in a fan above a character.',
  params: { lines: 3, slide: 0.5, width: 0.07, spread: 0.95, reach: 0.92 },
  glsl: `vec4 shape(vec2 uv) {
  float n = clamp(floor(p_lines + 0.5), 2.0, 6.0);
  float w = max(p_width, 0.0);
  float r0 = mix(0.42, 0.68, p_slide) * p_reach;
  float r1 = mix(0.68, 0.94, p_slide) * p_reach;
  float dMin = 10.0;
  for (int i = 0; i < 6; i++) {
    float fi = float(i);
    float on = step(fi + 0.5, n);
    float norm = n > 1.5 ? (fi / (n - 1.0) - 0.5) * 2.0 : 0.0;
    float ang = 1.5707963 - norm * p_spread;
    vec2 dir = vec2(cos(ang), sin(ang));
    vec2 p0 = dir * r0;
    vec2 p1 = dir * r1;
    vec2 seg = p1 - p0;
    float proj = clamp(dot(uv - p0, seg) / max(dot(seg, seg), 1e-4), 0.0, 1.0);
    // Taper slightly narrower at the inner tail and bolder at the outer tip.
    float halfW = w * mix(0.55, 1.1, proj) * 0.5;
    float dLine = length(uv - (p0 + seg * proj)) - halfW;
    dMin = min(dMin, mix(10.0, dLine, on));
  }
  float px = max(PIXEL, 0.7071 * length(fwidth(uv)));
  float body = fillw(dMin, max(w, 0.07)) * step(0.65 * px, w);
  float bound = (1.0 - smoothstep(0.84, 0.98, length(uv)));
  float glowA = EDGE * 0.65 * halo(max(dMin, 0.0), w * 1.4 + 0.025) * bound * step(0.004, w);
  float a = max(body, glowA);
  float inkD = dMin * max(1.0, 0.095 / max(w * 0.5, 0.001));
  return vec4(inked(mix(c0, c1, 0.3), inkD), a);
}`,
});
