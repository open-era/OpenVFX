import { defineShape } from '../core/define.ts';

export const conePuddle = defineShape({
  name: 'cone-puddle',
  about: 'A wet puddle with an inverted, tapered traffic-cone reflection bending and breaking in travelling ripples.',
  params: {
    pass: 0, depth: 0.62, ripples: 3.5, bend: 0.1, chop: 0.85, reach: 0.7, baseW: 0.15,
    axis: 0, srcX: 0.2, srcY: -0.34, phase: 0, glints: 1,
  },
  glsl: `vec4 shape(vec2 uv) {
  float x = uv.x;
  float y = uv.y;
  float dpt = max(p_depth, 0.08);
  float v = y / dpt;
  float seed = PLAY * 6.2831853;
  vec2 q = vec2(x, v + 0.43);
  float a = atan(q.y, q.x + 0.0001);
  float shore = length(q * vec2(1.0, 1.55)) - 0.73
              - 0.036 * sin(5.0 * a + seed) - 0.026 * cos(8.0 * a - seed)
              - 0.014 * sin(13.0 * a + seed * 2.0);
  float wet = fillw(shore, 0.14);
  float inside = fillw(shore + 0.02, 0.07);
  vec2 dp = vec2(x - p_srcX, v - p_srcY);
  float rr = length(dp);
  float k = 6.2831853 * p_ripples;
  float phase = k * rr - p_phase;
  float amp = exp(-0.8 * rr) * (0.35 + 0.65 * smoothstep(0.0, 0.16, rr));
  float wave = (sin(phase) + 0.32 * sin(2.0 * phase + 2.0 * x + 1.1)) * amp;
  if (p_pass < 0.5) {
    float sky = clamp(0.30 - 0.22 * v + 0.10 * sin(3.0 * x + v * 2.2 + seed), 0.0, 1.0);
    vec3 water = mix(c0, c1, sky * 0.3);
    water *= 0.88 + 0.14 * wave;
    float shoal = clamp(fillw(shore + 0.015, 0.08) - fillw(shore + 0.12, 0.10), 0.0, 1.0);
    float lip = fillw(abs(shore + 0.045) - 0.028, 0.05);
    water = mix(water, c2, clamp(0.55 * shoal + 0.45 * lip, 0.0, 1.0));
    return vec4(inked(water, shore * 1.6), wet);
  }
  if (p_pass < 1.5) {
    float sway = sin(7.0 * v + p_phase) * smoothstep(0.0, 0.45, -v);
    float bx = x - p_bend * (0.95 * wave + 0.5 * sway);
    float bv = v + p_bend * 0.26 * sin(phase + 1.2) * amp;
    float s = -bv / max(p_reach, 0.1);
    float sc = clamp(s, 0.0, 1.0);
    float halfW = max(p_baseW * (1.0 - 0.84 * sc), 0.004);
    float bandA = fillw(abs(s - 0.425) - 0.05, 0.03);
    float bandB = fillw(abs(s - 0.66) - 0.055, 0.03);
    float band = clamp(bandA + bandB, 0.0, 1.0);
    halfW *= 1.0 + 0.09 * band;
    float body = max(abs(bx - p_axis) - halfW, max(-s, s - 1.0) * p_reach * dpt);
    float plate = max(abs(bx - p_axis) - p_baseW * 1.39, (abs(bv - 0.005) - 0.045) * dpt);
    float sil = min(body, plate);
    float mask = fillw(sil, 0.085);
    float thr = -1.42 + 0.95 * p_chop;
    float cut = fillw(thr - wave, 0.10);
    float keep = mix(1.0, cut, fillw(0.05 - s, 0.12));
    vec3 col = mix(c0, c1, clamp(0.04 + 0.18 * sc + 0.10 * wave, 0.0, 1.0));
    col = mix(col, c2, 0.82 * band);
    return vec4(inked(col, sil * 1.3), mask * keep * inside);
  }
  float gx = k * dp.x / max(rr, 0.0001);
  float gy = k * dp.y / (max(rr, 0.0001) * dpt);
  float grad = max(length(vec2(gx, gy)), 0.0001);
  float dc = abs(fract((phase - 1.5707963) / 6.2831853 + 0.5) - 0.5);
  float crest = dc * 6.2831853 / grad;
  float thick = max(0.006 + 0.008 * p_glints, PIXEL * 0.52);
  float line = fillw(crest - thick * (0.55 + 0.45 * clamp(amp * 1.6, 0.0, 1.0)), 0.035);
  float dash = sin(7.0 * a + 22.0 * rr + p_phase);
  float ring = line * fillw(-0.05 - dash, 0.2);
  float dotC = fillw(length(vec2(x - p_srcX, (v - p_srcY) * dpt)) - 0.011 * (0.7 + 0.3 * p_glints), 0.05);
  float ringMask = clamp(ring + dotC * (1.0 - fillw(0.02 - rr, 0.14)), 0.0, 1.0);
  vec3 rc = mix(c0, c1, clamp(0.15 + 0.25 * sin(phase), 0.0, 1.0));
  return vec4(rc, ringMask * inside);
}`,
});
