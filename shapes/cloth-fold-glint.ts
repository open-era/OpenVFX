import { defineShape } from '../core/index.ts';

// All passes sample the same material coordinates, including the turned hem.
export const pleatedSilk = defineShape({
  name: 'pleated-silk',
  about: 'Billowing satin with a scalloped hem, a gathered neck and a moving specular lobe.',
  params: {
    span: 0.8, length: 0.78, folds: 3.6, hem: 0.09, beam: 0.42,
    gather: 0, pouch: 0, curl: 0, sweep: 0, light: 1, pass: 0,
  },
  glsl: `vec4 shape(vec2 uv) {
    float y = uv.y / p_length;
    float bag = smoothstep(0.18, 0.93, p_pouch);
    float pinch = exp(-27.0 * (y - 0.55) * (y - 0.55));
    float belly = sqrt(max(0.01, 1.0 - pow(max(0.0, -y - 0.31) * 1.34, 2.0)));
    float wide = mix(0.94 - 0.055 * y, (0.97 - 0.29 * smoothstep(-0.24, 0.58, y)) * belly, bag);
    wide -= 0.42 * p_gather * pinch;
    float lean = (1.0 - bag) * (0.085 * y + 0.082 * p_curl * cos(y * 3.1));
    float x = (uv.x / p_span - lean) / max(0.09, wide);
    float bow = (0.105 + 0.08 * p_curl) * (1.0 - x * x) * sin(2.7 * y + (PLAY * 6.283185) * 0.35);
    float f = 3.141593 * p_folds * (x + bow + 0.042 * sin(4.7 * x + 2.1 * y)) + (PLAY * 6.283185);
    float ridge = cos(f + 0.28 * sin(f + 1.4 * y));
    float edge = 0.072 * sin(f - 0.57) + (0.13 * x - 0.09 * x * x) * (1.0 - bag);
    float bottom = mix(y + 0.89 - edge, y + 0.89 - 0.13 * x * x - 0.14 * pow(abs(x), 6.0) - 0.009 * sin(f), bag);
    float top = 0.89 + edge * 0.6 - y;
    float d = max(max(-bottom, -top) * p_length, (abs(x) - 1.0) * wide * p_span);
    float crest = 0.5 + 0.5 * ridge;
    float tone = 0.08 + 0.92 * smoothstep(-0.95, 0.77, ridge);
    if (EDGE < 0.2) { tone = floor(tone * 4.0 + 0.5) * 0.25; }
    if (p_pass < 0.5) {
      // The inner fold holds the second dye; the exposed shoulder shows the facing yarn.
      float facing = smoothstep(-0.08, 0.75, sin(f + 0.32)) * smoothstep(-0.92, -0.25, ridge);
      vec3 dye = mix(c0, c1, tone);
      dye = mix(dye, c2, 0.84 * facing);
      float shade = 1.0 - 0.48 * pow(abs(1.0 - crest), 6.0);
      dye *= shade * (0.97 + 0.05 * y) * (1.0 - bag * 0.35 * pinch);
      return vec4(inked(dye, d), fillw(d, 0.15));
    }
    if (p_pass < 1.5) {
      float braid = abs(bottom - p_hem) - 0.29 * p_hem;
      float stitch = abs(bottom - 1.62 * p_hem) - 0.009;
      float seam = max(d, min(braid, min(stitch, abs(top - 0.048) - 0.013)));
      float neck = p_span * (0.68 - 0.42 * p_gather + 0.035);
      vec2 q = vec2(uv.x, uv.y - 0.55 * p_length);
      float wrap = max(abs(q.x) - neck, abs(q.y + 0.026 * (1.0 - q.x * q.x / (neck * neck))) - 0.036);
      vec2 knot = q - vec2(neck * 0.72, -0.02);
      float loop = abs(length((knot - vec2(0.103, 0.051)) * vec2(0.6, 1.0)) - 0.074) - 0.018;
      float tie = max(abs(knot.y + 0.13) - 0.14, abs(knot.x + knot.y * 0.43 + 0.026 * sin(knot.y * 21.0)) - 0.018);
      float cord = min(min(loop, tie), min(wrap, length(knot) - 0.062));
      cord = max(cord, 0.04 - 0.10 * bag);
      vec3 thread = mix(c1, c0, 0.46 + 0.54 * crest);
      if (cord < seam) { thread = c0 * (0.86 + 0.14 * cos(97.0 * (q.x - q.y))); }
      return vec4(thread, fillw(min(seam, cord), 0.036));
    }
    float across = x + 0.39 * y + 0.14 * sin(f) - p_sweep;
    float lit = exp(-across * across / (p_beam * p_beam)) * p_light;
    float spec = lit * pow(crest, 3.0) * smoothstep(0.0, 0.36, min(top, bottom));
    if (p_pass < 2.5) {
      vec3 gleam = mix(c0 * 1.28, max(c0 * 1.9, c1), 0.32 + 0.68 * spec);
      float band = max(d, (0.105 - spec) * 0.16);
      float a = EDGE < 0.2 ? fillw(band, 0.045) : fillw(d, 0.08) * sqrt(spec);
      return vec4(gleam, a);
    }
    float hot = max(d, (0.61 - spec) * 0.09);
    return vec4(max(c0, c1 * 2.25), fillw(hot, 0.038));
  }`,
});
