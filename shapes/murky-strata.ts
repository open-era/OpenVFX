import { defineShape } from '../core/define.ts';

// A cross-section of murky liquid: at the start it is a cloudy swirl of mixed tones, and as `split`
// rises the suspended matter drops out into wavy horizontal bands. `layer` 1 paints the pale cleared
// top band growing down from the surface, with its meniscus sheen and the settling front.
export const murkyStrata = defineShape({
  name: 'murky-strata',
  about: 'A rounded body of murky liquid resolving into wavy horizontal strata with a clear band on top.',
  params: { layer: 0, split: 0, clear: 0, bands: 4, wave: 0.42, turb: 0.72, phase: 0, time: 0, gloss: 0.7 },
  glsl: `float strataBox(vec2 q, vec2 b, float r) {
  vec2 d = abs(q) - b + r;
  return length(max(d, 0.0)) + min(max(d.x, d.y), 0.0) - r;
}
vec3 strataTint(float t) {
  vec3 col = mix(c1, c0, smoothstep(0.0, 0.50, t));
  return mix(col, c2, smoothstep(0.32, 0.88, t));
}
vec4 shape(vec2 uv) {
  vec2 centre = vec2(0.0, -0.03);
  vec2 halfSize = vec2(0.93, 0.80);
  float body = strataBox(uv - centre, halfSize, 0.22);
  if (body > 0.28) return vec4(0.0);
  body += (0.022 * sin(uv.x * 5.2 + p_time * 1.1 + p_phase * 6.283185)
         + 0.010 * sin(uv.x * 9.4 - p_time * 0.8 + p_phase * 3.1)) * smoothstep(0.28, 0.70, uv.y);
  float inside = fillw(body, 0.15);
  float v = clamp((uv.y - centre.y + halfSize.y) / (2.0 * halfSize.y), 0.0, 1.0);
  float n = max(2.0, floor(p_bands + 0.5));
  float sep = clamp(p_split, 0.0, 1.0);
  float t = p_time;
  float ph = p_phase * 6.283185;
  float wav = p_wave * (0.55 * sin(3.1 * uv.x + ph + t * 0.55)
    + 0.30 * sin(5.9 * uv.x - t * 0.42 + ph * 1.7 + uv.y * 2.4)
    + 0.17 * sin(9.7 * uv.x + t * 0.31 + ph * 0.6 + uv.y * 4.8));
  float qy = v * n + wav * mix(1.7, 1.0, sep);
  float edge = mix(0.44, max(0.032, PIXEL * n * 0.5), sep);
  float lineW = max(0.048, PIXEL * n * 0.5);
  if (p_layer < 0.5) {
    vec2 ng = vec2(uv.x * ASPECT, uv.y) * 2.5 + vec2(ph, ph * 0.37);
    float swell = 0.5 + 0.5 * sin(ng.y * 2.4 + t * 0.35 + 1.6 * sin(ng.x * 1.8 - t * 0.25 + ph));
    float swirl = mix(fbm(ng + vec2(0.20 * t, -0.14 * t) + 0.4 * vec2(swell, 1.0 - swell)),
                      fbm(ng * 1.7 - 4.3 + vec2(t * 0.12, ph)), 0.35);
    float c = clamp(p_turb, 0.0, 1.0);
    vec3 murk = mix(c1, c0, smoothstep(0.5 - 0.28 * c, 0.5 + 0.28 * c, swirl));
    murk = mix(murk, c2, 0.44 * c * smoothstep(0.56, 0.90, fbm(ng * 2.1 + 9.0 + vec2(-t * 0.10, ph * 2.0))));
    murk *= (0.70 + 0.40 * v) * (0.84 + 0.30 * fbm(ng * 3.3 + vec2(t * 0.08, 5.0)));
    vec3 col = strataTint(0.0);
    float boundary = 1.0;
    for (int k = 1; k < 6; k++) {
      float kf = float(k);
      float live = step(kf + 0.5, n);
      col = mix(col, strataTint(kf / max(n - 1.0, 1.0)), smoothstep(kf - edge, kf + edge, qy) * live);
      boundary = min(boundary, abs(qy - kf) + (1.0 - live) * 8.0);
    }
    col *= (0.86 + 0.18 * v) * (0.80 + 0.26 * smoothstep(0.0, 0.6, fract(qy)));
    float seam = smoothstep(lineW, lineW * 0.22, boundary) * smoothstep(0.42, 0.92, sep) * clamp(p_gloss, 0.0, 1.2);
    col = mix(col, c2, 0.48 * seam);
    col *= 1.0 + 0.09 * (1.0 - 0.45 * sep) * (fbm(ng * 4.3 + vec2(t * 0.1, 2.0)) - 0.5);
    vec3 mixed = mix(murk, col, smoothstep(0.02, 0.56, sep));
    return vec4(inked(mixed, body * 2.2), inside);
  }
  float clearAmt = clamp(p_clear, 0.0, 1.0);
  float lower = n - clearAmt;
  float mask = smoothstep(lower - edge, lower + edge, qy) * smoothstep(0.0, 0.08, clearAmt);
  float fromFront = clamp(qy - lower, 0.0, 2.0);
  vec3 pale = mix(c1, c0, smoothstep(0.02, 0.44, fromFront));
  vec2 wg = vec2(uv.x * ASPECT * 2.8, uv.y * 4.1) + vec2(t * 0.16, ph);
  float wisp = fbm(wg + 0.5 * vec2(sin(wg.y * 1.7 + t * 0.2), cos(wg.x * 1.5 - t * 0.16)));
  pale = mix(pale, c2, 0.20 * wisp * (1.0 - smoothstep(0.06, 0.85, fromFront)));
  float rim = (1.0 - smoothstep(0.03, 0.11, abs(body + 0.09))) * smoothstep(0.16, 0.44, uv.y);
  float glint = 0.55 + 0.45 * sin(uv.x * 8.5 + t * 1.3 + ph);
  pale = mix(pale, c0, clamp(p_gloss, 0.0, 1.2) * rim * glint * 0.75);
  float frontLine = smoothstep(lineW * 1.05, lineW * 0.22, abs(qy - lower)) * smoothstep(0.03, 0.24, clearAmt) * clamp(p_gloss, 0.0, 1.2);
  pale = mix(pale, c0, 0.45 * frontLine);
  return vec4(inked(pale, body * 2.2), inside * mask);
}`,
});
