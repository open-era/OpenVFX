import { defineShape } from '../core/define.ts';

export const letterPaper = defineShape({
  name: 'rain-letter-paper',
  about: 'A deckle-edged sheet with a turned corner and a fine margin rule.',
  params: { fold: 0.3 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 q = uv * vec2(1.0, 0.86);
  float tooth = vnoise(q * vec2(34.0, 58.0) + PLAY * 8.0) - 0.5;
  float edge = max(abs(q.x) - 0.93, abs(q.y) - 0.79) + tooth * 0.025;
  float corner = q.x + q.y - 1.72 + p_fold;
  float d = max(edge, corner * 0.707);
  float flap = max(0.93 - p_fold - q.x, 0.79 - p_fold - q.y);
  float grain = vnoise(q * vec2(14.0, 92.0) + PLAY * 10.0);
  float damp = 0.5 + 0.5 * sin(3.7 * q.x + 2.3 * q.y + grain);
  vec3 paper = mix(c0, c1, 0.22 + grain * 0.12 + 0.14 * damp);
  paper = mix(paper, c2, 0.11 + 0.14 * (1.0 - damp) + 0.19 * smoothstep(-0.17, 0.0, d));
  float baseline = abs(fract((q.y + 0.091) / 0.245 + 0.5) - 0.5) * 0.245;
  float ruled = fillw(max(baseline - 0.012, abs(q.y + 0.091) - 0.55), 0.025);
  float binding = fillw(q.x + 0.79, 0.045);
  paper = mix(paper, c2, max(0.71 * binding, 0.52 * ruled));
  paper = mix(paper, c2, 0.74 * stroke(q.x + 0.747, 0.019));
  paper = mix(paper, c1, 0.29 * fillw(flap - 0.035, 0.08));
  paper = mix(paper, mix(c1, c2, 0.43), fillw(flap, 0.08));
  return vec4(inked(paper, d), fillw(d, 0.12));
}`,
});

export const writtenLines = defineShape({
  name: 'rain-written-lines',
  about: 'Uneven pen strokes with breaks that widen as water lifts the ink.',
  params: { weight: 0.024, jitter: 0, a: 0, b: 0, c: 0, d: 0 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 q = uv * vec2(1.0, 0.86);
  float row = clamp(floor(q.y / 0.245 + 0.5), -2.0, 2.0);
  float phase = 15.0 * row + PLAY * 12.0;
  float t = q.x * 39.0 + phase + 1.7 * sin(12.0 * q.x + row);
  float nib = 0.018 * sin(t) + 0.013 * sin(1.67 * t) + 0.008 * sin(t * 0.26);
  float ascender = pow(max(0.0, cos(t * 0.73)), 6.0);
  nib += 0.057 * ascender * sin(phase + q.x * 17.0);
  float v = q.y - row * 0.245 - nib;
  float end = 0.68 - 0.12 * sin(phase) - 0.29 * step(row, -1.5) - 0.33 * step(1.5, row);
  float word = abs(fract((q.x + 0.08 * row) * 2.36 + PLAY) - 0.5);
  float line = max(max(-0.64 - q.x, q.x - end), (word - 0.453) * 0.42);
  float cut = min(length(q - vec2(-0.19 + p_jitter, 0.0)) - p_a,
                  length(q - vec2(0.34 - p_jitter, 0.245)) - p_b);
  cut = min(cut, length(q - vec2(0.17 + p_jitter, -0.49)) - p_c);
  cut = min(cut, length(q - vec2(-0.43 - p_jitter, 0.49)) - p_d);
  float w = max(PIXEL * 0.57, p_weight * (1.0 + sin(t * 0.43) * 0.28));
  float dist = max(max(abs(v) - w, line), -cut);
  vec3 ink = mix(c0, c1, 0.23 + 0.17 * sin(t * 0.35));
  return vec4(inked(ink, dist * 3.8), fillw(dist, 0.035));
}`,
});

export const wick = defineShape({
  name: 'rain-ink-wick',
  about: 'Absorbed water pulls a broken ink line into paper fibres, leaving a tide mark.',
  params: { soak: 0.6, fringe: 0.2 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 q = uv;
  float fibre = vnoise(q * vec2(32.0, 5.0) + 9.0 * SEED);
  float pulp = vnoise(q * 6.0 + 12.0 * SEED);
  q.y += (fibre - 0.5) * p_fringe + 0.11 * (pulp - 0.5);
  float r = length(q * vec2(1.0, 1.15)) + 0.19 * (pulp - 0.5);
  float dist = r - 0.75;
  float stain = 1.0 - smoothstep(0.04, 0.15 + 0.26 * p_soak, abs(q.y));
  float rim = smoothstep(0.55, 0.74, r);
  float dry = smoothstep(0.07, 0.47, r);
  float pigment = (stain * (0.24 + 0.88 * dry) + 0.31 * rim) * (0.56 + 0.54 * fibre);
  vec3 wash = mix(c0, c1, 0.18 + 0.35 * pulp + 0.34 * rim);
  wash = mix(wash, c2, clamp(pigment, 0.0, 1.0));
  return vec4(wash, fillw(dist, 0.19));
}`,
});

export const rainBead = defineShape({
  name: 'rain-letter-bead',
  about: 'A bead flattens into a broken meniscus with two glints on its rim.',
  params: { opening: 0.3 },
  glsl: `vec4 shape(vec2 uv) {
  float r = length(uv);
  float d = max(r - 0.83, p_opening * (0.76 + 0.10 * uv.x) - r);
  float shine = min(length(uv - vec2(-0.37, 0.43)) - 0.17, length(uv - vec2(-0.08, 0.59)) - 0.08);
  vec3 water = mix(c0, c1, smoothstep(-0.7, 0.53, uv.y));
  water = mix(water, c2, max(fillw(shine, 0.09), 0.84 * stroke(r - 0.71, 0.10)));
  return vec4(inked(water, d * 1.8), fillw(d, 0.12));
}`,
});
