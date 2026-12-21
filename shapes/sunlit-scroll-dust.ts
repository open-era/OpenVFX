import { defineShape } from '../core/define.ts';

/** Viewed along the roll axes: the cut edges at the near end show the wound paper. */
export const scrollLeaf = defineShape({
  name: 'sunlit-scroll-leaf',
  about: 'An open manuscript with bowed edges, ruled margins and two spiral rolls.',
  params: { curl: 0.12, slant: 0.07, sun: 0.5 },
  glsl: `vec4 shape(vec2 uv) {
    float x = uv.x - uv.y * p_slant;
    float a = abs(x);
    float y = uv.y - 0.12 * pow(min(a / 0.72, 1.0), 3.0) - 0.045 * x;
    float edge = 0.009 * (vnoise(vec2(x * 39.0, PLAY * 7.0)) - 0.5);
    float paper = max(a - 0.72, abs(y) - 0.64 + edge);
    float r = p_curl;
    float dx = (a - 0.72) / r;
    float dy = (y + 0.73) / (1.32 * r);
    float lip = length(vec2(dx, dy));
    float tube = length(vec2(dx, (y - clamp(y, -0.73, 0.63)) / (1.32 * r))) - 1.0;
    float d = min(paper, tube * r);
    float grain = vnoise(vec2(x * 42.0, y * 90.0 + PLAY));
    float light = 1.0 - smoothstep(0.05, 0.52, abs(x + 0.18 * y - 0.05));
    float shade = smoothstep(0.32, 0.73 - r, a);
    vec3 page = mix(c0, c2, 0.14 + 0.28 * light * p_sun + 0.07 * grain);
    page *= 0.91 - 0.36 * shade + 0.07 * grain;
    float frame = abs(max(a - (0.61 - r), abs(y) - 0.51));
    float row = (y + 0.38) / 0.125;
    float word = hash21(vec2(floor(x * 13.0), floor(row) + PLAY));
    float line = max(abs(fract(row) - 0.5) - 0.135, (a - (0.54 - r)) * 8.0);
    float writing = step(0.0, row) * step(row, 6.0) * step(0.22, word) * (1.0 - smoothstep(-0.04, 0.04, line));
    vec3 script = mix(c1, c0, 0.35) * 0.34;
    page = mix(page, script, max(0.76 * writing, 0.87 * stroke(frame, 0.012)));
    float shine = 1.0 - smoothstep(0.0, 0.95, abs(dx + 0.29 * sign(x)));
    vec3 roll = mix(c1 * 0.58, mix(c0, c1, 0.32), shine);
    roll = mix(roll, c2, 0.66 * pow(shine, 5.0));
    float rim = abs(abs(y + 0.02) - 0.56);
    roll = mix(roll, c1 * 0.65, 0.76 * stroke(rim, 0.036));
    float turn = fract(lip * 1.65 - atan(dy, dx + 0.0001) * 0.159155);
    float coil = smoothstep(0.08, 0.24, turn) * (1.0 - smoothstep(0.77, 0.94, turn));
    vec3 endPaper = mix(script, c0, max(smoothstep(0.77, 0.85, lip), coil * smoothstep(0.04, 0.42, lip)));
    roll = mix(roll, endPaper, 1.0 - smoothstep(0.91, 1.0, lip));
    vec3 surface = mix(page, roll, 1.0 - smoothstep(-0.04, 0.04, tube));
    return vec4(inked(surface, d * 2.1), fillw(d, 0.16));
  }`,
});

export const paperDust = defineShape({
  name: 'parchment-dusting',
  about: 'Fine powder in the gutter and on the exposed edges of the paper rolls.',
  params: { slant: 0.08, curl: 0.125, coat: 0, grain: 0.16 },
  glsl: `vec4 shape(vec2 uv) {
    float x = uv.x - uv.y * p_slant;
    float a = abs(x);
    float y = uv.y - 0.12 * pow(min(a / 0.72, 1.0), 3.0) - 0.045 * x;
    vec2 cell = vec2(x * 19.0, y * 11.0);
    vec2 id = floor(cell);
    float h = hash21(id + PLAY);
    vec2 shift = vec2(hash21(id + 1.9), hash21(id - 3.7));
    float gutter = 1.0 - smoothstep(0.0, 0.19, abs(a - 0.72 + p_curl));
    float gather = smoothstep(h, h + 0.19, p_coat * (0.53 + 0.53 * gutter));
    float speck = length(fract(cell) - 0.23 - shift * 0.54) - p_grain * gather * (0.67 + 0.6 * shift.x);
    float cut = max(a - 0.72 - p_curl * 0.68, abs(y) - 0.58);
    float dust = fillw(max(speck, cut * 12.0), 0.12) * smoothstep(0.0, 0.25, gather);
    return vec4(mix(c0, c1, step(0.46, shift.y)), dust);
  }`,
});

export const archiveSun = defineShape({
  name: 'archive-sun',
  about: 'A feathered window shaft with a narrow split of light beside the main band.',
  params: { slope: 0.52, breadth: 0.32, strength: 1 },
  glsl: `vec4 shape(vec2 uv) {
    float v = uv.y * 0.5 + 0.5;
    float x = uv.x + p_slope * (v - 0.42);
    float w = p_breadth * (1.0 - 0.27 * v);
    float fade = smoothstep(0.0, 0.26, v) * (1.0 - smoothstep(0.62, 1.0, v));
    float k = x / w;
    float beam = 1.0 - smoothstep(0.35, 1.0, abs(k));
    float split = 1.0 - smoothstep(0.04, 0.22, abs(k - 1.19));
    float seam = 1.0 - smoothstep(0.04, 0.12, abs(k + 0.58));
    float rays = (0.49 * beam + 0.32 * split + 0.26 * seam) * fade * p_strength;
    if (EDGE < 0.2) {
      float band = min(abs(k - 1.19) - 0.048, min(abs(k + 0.58) - 0.09, abs(k - 0.1) - 0.16));
      rays = fillw(band + 0.2 * (1.0 - fade * p_strength), 0.1);
    }
    return vec4(mix(c0, c1, 0.42 * beam), rays);
  }`,
});
