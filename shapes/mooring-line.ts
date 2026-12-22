import { defineShape } from '../core/define.ts';

export const hawser = defineShape({
  name: 'mooring-hawser', about: 'Twisted rope following a hanging parabola between a post and a bow eye.',
  params: { tip: 0.32, bow: 0, sag: 0.2, gauge: 0.037, twists: 15, strand: 0 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 q = uv - vec2(-0.78, 0.23);
  vec2 span = vec2(p_tip + 0.78, p_bow - 0.23);
  float t = clamp(q.x / span.x, 0.0, 1.0);
  for (int i = 0; i < 4; i++) {
    vec2 r = q - t * span + vec2(0.0, 4.0 * p_sag * t * (1.0 - t));
    vec2 v = span + vec2(0.0, 4.0 * p_sag * (2.0 * t - 1.0));
    t = clamp(t + dot(r, v) / dot(v, v), 0.0, 1.0);
  }
  vec2 delta = q - t * span + vec2(0.0, 4.0 * p_sag * t * (1.0 - t));
  vec2 tangent = normalize(span + vec2(0.0, 4.0 * p_sag * (2.0 * t - 1.0)));
  float h = dot(delta, vec2(-tangent.y, tangent.x)) / p_gauge;
  float lay = cos(6.2831853 * (t * p_twists + p_strand) + 2.55 * h);
  float d = length(delta) - p_gauge * (0.95 + 0.07 * lay);
  vec3 dye = mix(c1, c0, smoothstep(-0.88, -0.1, h) * smoothstep(-1.0, -0.32, lay));
  dye = mix(dye, c2, smoothstep(0.12, 0.96, lay) * (1.0 - smoothstep(0.07, 0.6, abs(h - 0.38))));
  return vec4(inked(dye, 5.0 * d), fillw(d, p_gauge));
}`,
});

export const piling = defineShape({
  name: 'mooring-piling', about: 'Cut timber piling with a broad cap, grain and two rope turns.',
  params: { gauge: 0.037, cx: -0.8, sx: 1, sy: 1 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 q = vec2(uv.x * p_sx - p_cx, uv.y * p_sy);
  float body = max(abs(q.x) - 0.105, abs(q.y - 0.018) - 0.385);
  float cap = max(abs(q.x) - 0.146, abs(q.y - 0.402) - 0.049);
  float grain = sin(80.0 * q.x + 0.8 * sin(q.y * 18.0 + PLAY));
  vec3 dye = mix(c0, c1, 0.18 + 0.15 * grain + 0.46 * smoothstep(-0.06, 0.08, q.x));
  if (cap < body) dye = mix(c0, c2, smoothstep(0.36, 0.45, q.y));
  float turns = max(abs(q.x) - 0.124, abs(abs(q.y - 0.23 + 0.13 * q.x) - p_gauge) - 0.86 * p_gauge);
  if (turns < 0.0) dye = mix(c1, c2, 0.5 + 0.46 * cos(95.0 * q.x + 65.0 * q.y));
  float d = min(min(body, cap), turns);
  return vec4(inked(dye, d * 3.0), fillw(d, 0.15));
}`,
});

export const skiff = defineShape({
  name: 'mooring-skiff', about: 'A little launch in profile with a striped hull and two wheelhouse windows.',
  params: { tip: 0.32, bow: 0, beam: 0.53 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 q = (uv - vec2(p_tip, p_bow)) / p_beam;
  float side = max(-q.x - 0.04 - 0.52 * q.y, q.x - 0.95 - 0.19 * q.y);
  float hull = max(side, max(q.y - 0.045 + 0.055 * sin(3.14 * q.x), -q.y - 0.36));
  float cabin = max(abs(q.x - 0.55) - 0.293 + 0.23 * q.y, abs(q.y - 0.145) - 0.205);
  float roof = max(abs(q.x - 0.55) - 0.285, abs(q.y - 0.323) - 0.052);
  float rail = max(abs(q.x - 0.45) - 0.50, abs(q.y - 0.025 + 0.055 * sin(3.14 * q.x)) - 0.04);
  vec3 dye = mix(c0, c2, smoothstep(-0.29, -0.09, q.y));
  if (abs(q.y + 0.21) < 0.032) dye = c1;
  if (cabin < 0.0 && hull > 0.0) {
    float pane = max(abs(abs(q.x - 0.55) - 0.108) - 0.084, abs(q.y - 0.165) - 0.087);
    dye = mix(c1, c0, fillw(pane, 0.1));
  }
  if (roof < 0.0) dye = c2;
  if (rail < 0.0) dye = c1;
  float d = min(min(hull, cabin), min(roof, rail)) * p_beam;
  return vec4(inked(dye, d * 3.3), fillw(d, 0.16));
}`,
});

export const wavelets = defineShape({
  name: 'mooring-wavelets', about: 'Broken wave crests and two shorter reflections under the mooring.',
  params: { phase: 0, tip: 0.32, bow: 0, beam: 0.53, drift: 1 },
  glsl: `vec4 shape(vec2 uv) {
  float x = uv.x + 0.046 * sin(p_phase) * p_drift;
  float wake = uv.x - p_tip - 0.47 * p_beam;
  float lift = 1.0 - smoothstep(0.35 * p_beam, 0.88 * p_beam, abs(wake));
  float surface = mix(-0.355, p_bow - 0.35 * p_beam, lift);
  float crest = uv.y - surface + 0.018 * sin(18.0 * x + p_phase) * p_drift;
  float gap = min(abs(wake) - 0.49 * p_beam, min(abs(x + 0.75) - 0.18, abs(x + 0.29) - 0.13));
  float line = max(abs(crest) - 0.017, max(gap, abs(uv.x) - 0.95));
  float glint = max(abs(uv.y - surface + 0.073 + 0.014 * cos(16.0 * x)) - 0.012,
    min(abs(x + 0.71) - 0.14, abs(x - p_tip - 0.45 * p_beam) - 0.32 * p_beam));
  return vec4(mix(c0, c1, step(glint, line)), fillw(min(line, glint), 0.04));
}`,
});
