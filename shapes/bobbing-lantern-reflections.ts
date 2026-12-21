import { defineShape } from '../core/define.ts';

/** A wet sand slab with a glossy band under the waterline, ripples and twinkling glints. */
export const bobbingSand = defineShape({
  name: 'bobbing-sand',
  about: 'A wet beach slab with glossy sheen and sparse wet glints near the waterline.',
  params: { phase: 0, turns: 2, sparkle: 0.6 },
  glsl: `float rbox(vec2 p, vec2 b, float r) {
  vec2 v = abs(p) - b + r;
  return length(max(v, 0.0)) + min(max(v.x, v.y), 0.0) - r;
}
vec4 shape(vec2 uv) {
  vec2 q = uv;
  float tw = 6.2831853 * p_turns * U;
  float top = 0.90 + 0.022 * sin(q.x * 6.5 - tw + p_phase) + 0.012 * sin(q.x * 14.0 + tw * 2.0 + 0.8);
  float bot = -0.92 + 0.035 * q.x * q.x;
  float sil = rbox(q, vec2(0.96, 0.94), 0.22);
  float d = max(max(q.y - top, bot - q.y), sil);
  float yy = clamp((top - q.y) / max(top - bot, 0.001), 0.0, 1.0);
  float ripple = 0.5 + 0.5 * sin(q.x * 13.0 + q.y * 9.0 + 0.8 * sin(q.x * 4.5 + tw));
  vec3 col = mix(c0 * 0.60, c0 * 0.94, 0.40 + 0.60 * ripple);
  float wet = 1.0 - smoothstep(0.0, 0.48, yy);
  float streak = sin(q.y * 24.0 + q.x * 2.4 + 1.5 * sin(q.x * 6.0 + tw) + 0.9);
  float sheen = smoothstep(0.50, 0.90, streak) * smoothstep(0.03, 0.16, yy) * (1.0 - smoothstep(0.30, 0.66, yy));
  if (EDGE < 0.2) sheen = step(0.42, sheen);
  col = mix(col, c1, clamp(0.10 * wet + 0.52 * sheen, 0.0, 1.0));
  vec2 g = q * vec2(11.0, 9.0) + vec2(2.7, 5.3);
  vec2 cell = floor(g);
  vec2 fr = fract(g) - 0.5;
  float h = hash21(cell + floor(PLAY * 21.0));
  float on = step(1.0 - 0.34 * p_sparkle, h);
  on *= 1.0 - smoothstep(0.08, 0.24, length(fr * vec2(0.75, 1.7)));
  on *= smoothstep(0.02, 0.12, yy) * (1.0 - smoothstep(0.58, 0.92, yy));
  float flick = 0.50 + 0.50 * sin(tw * 2.0 + h * 37.0 + p_phase);
  on *= flick;
  if (EDGE < 0.2) on = step(0.42, on);
  col = mix(col, mix(c1, c2, 0.82), on * 0.95);
  return vec4(inked(col, d * 1.5), fillw(d, 0.22));
}`,
});

/** A lens of rolling water with bright crests and a foaming shoreline. */
export const bobbingSwell = defineShape({
  name: 'bobbing-swell',
  about: 'A lens of rolling water with bright moving crests and a foaming shoreline.',
  params: { phase: 0, turns: 2, crest: 1, freq: 3.6 },
  glsl: `float rbox(vec2 p, vec2 b, float r) {
  vec2 v = abs(p) - b + r;
  return length(max(v, 0.0)) + min(max(v.x, v.y), 0.0) - r;
}
vec4 shape(vec2 uv) {
  vec2 q = uv;
  float tw = 6.2831853 * p_turns * U;
  float a = p_freq * q.x - tw + p_phase;
  float top = 0.88 - 0.05 * q.x * q.x + 0.014 * sin(q.x * 4.6 + 0.8 - tw);
  float shore = -0.86 + (0.04 + 0.03 * p_crest) * sin(q.x * 4.8 - tw + p_phase + 0.6)
                     + 0.022 * sin(q.x * 8.2 - tw * 2.0 + p_phase * 1.7 + 1.3);
  float sil = rbox(q, vec2(0.94, 0.88), 0.20);
  float d = max(max(q.y - top, shore - q.y), sil);
  float depth = clamp((top - q.y) / max(top - shore, 0.001), 0.0, 1.0);
  float sw = sin(a + q.y * 1.6);
  float sw2 = sin(p_freq * 2.0 * q.x - tw * 2.0 + p_phase * 2.0 + q.y * 3.0 + 1.7);
  float lift = 0.5 + 0.5 * sw;
  vec3 col = mix(c0 * 0.64, c0, 0.28 + 0.72 * depth);
  col = mix(col, c1, clamp((lift - 0.42) * 1.10 * p_crest + 0.14 * depth, 0.0, 1.0) * 0.58);
  float crestVal = lift + 0.10 * sw2;
  float ridge = smoothstep(0.70, 0.91, crestVal) * (0.40 + 0.60 * p_crest);
  float lap = q.y - shore;
  float foamW = (0.040 + 0.050 * p_crest) * (0.65 + 0.35 * sin(q.x * 12.0 - tw * 2.0 + p_phase * 2.3 + 0.4));
  float foam = 1.0 - smoothstep(0.0, max(foamW, 0.01) + 0.012, lap);
  if (EDGE < 0.2) {
    ridge = step(0.74, crestVal) * (0.40 + 0.60 * p_crest);
    foam = step(0.42, foam);
  }
  col = mix(col, c2, clamp(0.68 * ridge, 0.0, 1.0));
  col = mix(col, mix(c1, c2, 0.75), clamp(0.88 * foam, 0.0, 1.0));
  vec2 g = q * vec2(9.0, 7.0) + vec2(3.1, 1.7);
  vec2 cell = floor(g);
  vec2 fr = fract(g) - 0.5;
  float h = hash21(cell + floor(PLAY * 23.0));
  float gl = step(0.85, h) * (1.0 - smoothstep(0.10, 0.24, length(fr * vec2(1.0, 2.0))));
  gl *= smoothstep(0.12, 0.30, depth) * (1.0 - smoothstep(0.78, 0.94, depth));
  gl *= 0.50 + 0.50 * sin(tw * 2.0 + h * 31.0 + p_phase);
  if (EDGE < 0.2) gl = step(0.45, gl);
  col = mix(col, c1, 0.55 * gl);
  return vec4(inked(col, d * 1.5), fillw(d, 0.22));
}`,
});

/** A round paper lantern with bamboo hoops, a wooden cap and a float ring. */
export const bobbingLantern = defineShape({
  name: 'bobbing-lantern',
  about: 'A glowing paper lantern with visible ribs, a dark cap and a small wooden float ring.',
  params: { power: 1 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 q = uv;
  float x = abs(q.x);
  float y = q.y;
  float w = 0.60 - 0.18 * y * y;
  float body = max(x - w, abs(y - 0.02) - 0.56);
  float capT = max(x - 0.34, abs(y - 0.625) - 0.078);
  float capB = max(x - 0.34, abs(y + 0.615) - 0.078);
  float knob = length(vec2(q.x, y - 0.735)) - 0.056;
  float sled = max(x - 0.68, abs(y + 0.735) - 0.078);
  float wood = min(min(capT, capB), min(knob, sled));
  float d = min(body, wood);
  float heart = length(vec2(q.x * 1.65, (y - 0.04) * 1.15));
  vec3 paper = mix(c1, c0, 1.0 - smoothstep(0.0, 0.72, heart));
  paper = mix(paper, c2, (1.0 - smoothstep(0.0, 0.50, heart)) * (0.42 + 0.46 * p_power));
  if (EDGE < 0.2) {
    paper = mix(c1 * 0.74, c0, 1.0 - step(0.56, heart));
    paper = mix(paper, c2, (1.0 - step(0.28, heart)) * 0.85);
  }
  paper *= 0.82 + 0.18 * p_power;
  float ribs = min(abs(x - 0.21 - 0.05 * y * y) - 0.026, abs(x - 0.42) - 0.020);
  ribs = min(ribs, min(abs(y - 0.29) - 0.020, abs(y + 0.25) - 0.020));
  float rm = fillw(ribs, 0.06) * (1.0 - fillw(wood, 0.16));
  vec3 col = mix(paper, c1 * 0.52, rm * 0.82);
  vec3 woodCol = mix(c1 * 0.30, c1 * 0.62, 0.5 + 0.5 * sin(q.x * 11.0 + y * 7.0));
  woodCol = mix(woodCol, c0 * 0.85, fillw(abs(y + 0.735) - 0.018, 0.05) * 0.65);
  col = mix(col, woodCol, fillw(wood, 0.18));
  return vec4(inked(col, d * 1.7), fillw(d, 0.21));
}`,
});

/** A swaying, broken lantern reflection stretched across wet sand with wet glints. */
export const bobbingReflection = defineShape({
  name: 'bobbing-reflection',
  about: 'A wavering broken streak of reflected lantern light with scattered wet-sand glints.',
  params: { phase: 0, turns: 2, power: 0.9, sway: 0.2, width: 0.27, length: 1.3, glitter: 0.6 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 q = uv * SIZE;
  float tw = 6.2831853 * p_turns * U;
  float halfL = p_length * 0.5;
  float t = clamp((halfL - q.y) / max(p_length, 0.001), 0.0, 1.0);
  float ph = p_phase - tw;
  float xc = p_sway * (0.35 + 0.65 * t) * sin(ph + t * 3.7)
           + p_sway * 0.24 * t * sin(2.0 * ph + 1.1 + t * 7.2);
  float dx = q.x - xc;
  float w = p_width * (0.62 + 0.55 * sin(3.1415926 * clamp(t * 0.9 + 0.06, 0.0, 1.0)));
  float br = 0.5 + 0.5 * sin(t * 34.0 + ph * 2.0 + 1.3 * sin(t * 8.0 + ph));
  float gap = smoothstep(0.14, 0.38, br);
  if (EDGE < 0.2) gap = step(0.34, br);
  float edge = max(abs(dx) - w * (0.86 + 0.14 * sin(ph * 2.0 + t * 11.0)), abs(q.y) - halfL);
  float cov = fillw(edge, 0.18) * gap;
  float across = clamp(abs(dx) / max(w, 0.001), 0.0, 1.0);
  float topGlow = 1.0 - smoothstep(0.0, 0.62, t);
  float hot = pow(max(0.0, 1.0 - across), 1.7) * (0.45 + 0.55 * topGlow) * (0.35 + 0.65 * p_power);
  vec3 col = mix(c0 * 0.66, c0, 0.42 + 0.58 * (1.0 - across));
  col = mix(col, c1, clamp(hot + 0.24 * topGlow, 0.0, 1.0) * 0.94);
  vec2 g = vec2(q.x * 5.6, q.y * 8.0) + vec2(3.7 + p_phase, 6.1);
  vec2 cell = floor(g);
  vec2 fr = fract(g) - 0.5;
  float h = hash21(cell + floor(PLAY * 19.0));
  float on = step(1.0 - 0.40 * p_glitter, h);
  vec2 sc = vec2(0.30 + 0.16 * fract(h * 7.3), 0.09);
  on *= 1.0 - smoothstep(0.4, 1.0, length(fr / sc));
  float flick = 0.45 + 0.55 * sin(2.0 * ph + h * 33.0);
  on *= flick;
  on *= 1.0 - smoothstep(0.78, 0.94, max(abs(uv.x), abs(uv.y)));
  if (EDGE < 0.2) on = step(0.42, on);
  col = mix(col, mix(c2, c1, 0.55 + 0.35 * flick), on * 0.9);
  return vec4(col, max(cov, on * 0.95));
}`,
});
