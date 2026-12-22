import { defineShape } from '../core/define.ts';

/**
 * Whole-screen stepped monochrome scan: tone-stepped bands that jump forward one step at a time, a bright scan
 * head that jumps with them, stepped afterimage bars left at each previous step, and a side step gauge.
 * layer: 0 bands, 1 scan head, 2 afterimage bars, 3 side gauge.
 */
export const monochromeStepScan = defineShape({
  name: 'monochrome-step-scan',
  about: 'Stepped monochrome scan bands with a jumping scan head, afterimage bars and a side step gauge.',
  params: {
    layer: 0, bands: 4, steps: 6, step: 0, duty: 0.46, offset: 0,
    head: 0.045, echo: 3, ticks: 12, fine: 30,
  },
  glsl: `float bandCov(float q, float lo, float hi) {
  return fillw(max(lo - q, q - hi), max(hi - lo, 0.001));
}
vec4 shape(vec2 uv) {
  vec2 q = (uv - ANCHOR) * vec2(ASPECT, 1.0);
  // ty: 0 at the top of the screen, 1 at the bottom.
  float ty = 0.5 - 0.5 * uv.y;
  float bands = max(floor(p_bands + 0.5), 1.0);
  float steps = max(floor(p_steps + 0.5), 1.0);
  float scroll = clamp(p_step / steps, 0.0, 1.0);
  float headY = 1.0 - 2.0 * scroll;
  float H = max(2.0 * p_head, PIXEL);
  float fine = p_fine;
  if (PIXEL > 0.0) fine = max(1.0, floor(1.0 / max(PIXEL * 2.0, 1e-4)));
  float fineMod = 0.74 + 0.26 * (0.5 + 0.5 * cos(6.2831853 * ty * fine));

  if (p_layer < 0.5) {
    float d = clamp(p_duty, 0.08, 0.92);
    if (PIXEL > 0.0) d = clamp(max(d, PIXEL * bands * 1.9), 0.08, 0.92);
    float s = (ty - scroll) * bands + p_offset;
    float b = fract(s);
    float e1 = d * 0.42;
    float u0 = e1 + (1.0 - d) * 0.26;
    float u1 = u0 + d * 0.28;
    float v0 = u1 + (1.0 - d) * 0.20;
    float v1 = v0 + d * 0.30;
    float covA = bandCov(b, 0.0, e1);
    float covB = bandCov(b, u0, u1);
    float covC = bandCov(b, v0, v1);
    float sum = covA + covB + covC;
    vec3 tone = (c0 * (covA * 0.95) + c1 * (covB * 0.80) + c2 * (covC * 0.86)) / max(sum, 1e-4);
    float a = max(covA * 0.92, max(covB * 0.62, covC * 0.78));
    return vec4(tone, a * fineMod);
  }
  if (p_layer < 1.5) {
    float dh = abs(q.y - headY) - 0.5 * H;
    float line = fillw(dh, H);
    float glow = halo(max(dh, 0.0), H * 2.2);
    float rim = smoothstep(0.0, 0.5 * H, abs(q.y - headY));
    vec3 tone = mix(c0, c1, 0.12 + 0.55 * rim);
    return vec4(tone, max(line, 0.42 * EDGE * glow));
  }
  if (p_layer < 2.5) {
    vec3 acc = vec3(0.0);
    float total = 0.0;
    float eh = max(H * 0.7, PIXEL);
    for (int i = 1; i <= 6; i++) {
      float fi = float(i);
      float on = step(fi - 0.5, p_echo);
      float yy = 1.0 - 2.0 * fract(scroll - fi / steps);
      float dh = abs(q.y - yy) - 0.5 * eh;
      float cov = fillw(dh, eh) * on;
      float fade = pow(0.68, fi - 1.0);
      acc += mix(c1, c0, fade) * (cov * fade);
      total += cov * fade;
    }
    return vec4(acc / max(total, 1e-4), min(total, 1.0));
  }
  float n = max(floor(p_ticks + 0.5), 2.0);
  float gx = -ASPECT + 0.12;
  float railW = max(0.022, PIXEL);
  float rail = fillw(abs(q.x - gx) - 0.5 * railW, railW);
  float tt = ty * n - 0.5;
  float idx = clamp(floor(tt + 0.5), 0.0, n - 1.0);
  float ytickQ = 1.0 - 2.0 * (idx + 0.5) / n;
  float cur = clamp(floor(scroll * n), 0.0, n - 1.0);
  float isCur = step(abs(idx - cur), 0.25);
  float thick = max(mix(0.028, 0.05, isCur), PIXEL);
  float len = max(mix(0.11, 0.22, isCur), PIXEL * 2.0);
  float dx = max(gx - q.x, q.x - (gx + len));
  float dy = abs(q.y - ytickQ) - 0.5 * thick;
  float tick = fillw(max(dx, dy), max(thick, len * 0.5));
  float railA = rail * 0.7;
  float tickA = tick * mix(0.78, 1.0, isCur);
  float a = max(railA, tickA);
  vec3 tone = mix(c1, mix(c2, c0, isCur), clamp(tickA / max(a, 1e-4), 0.0, 1.0));
  return vec4(tone, a);
}`,
});
