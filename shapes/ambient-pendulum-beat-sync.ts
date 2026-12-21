import { defineShape } from '../core/define.ts';

/**
 * The five shapes of the beat-synced pendulum row. They share one coordinate convention: each layer's quad sits at
 * the effect origin with its half-size in `SIZE`, and `q = uv * SIZE / shrink` is a point in effect units, so the
 * row, its strings, rail, swing trails and beat rings all line up exactly. Every layer is solid (no see-through
 * paint) and `shrink` closes it down to zero for the release, so the flat themes end clean too.
 */

/** One ball of the row. */
export const pendulumBalls = defineShape({
  name: 'pendulum-balls',
  about: 'A row of glossy swinging balls that flare hot on each beat.',
  params: { count: 5, spacing: 0.78, length: 2.55, fan: 0.12, swing: 0.42, beats: 4, dir: 1, railY: 1.5, radius: 0.32, shrink: 1 },
  thin: '',
  glsl: `float ballX(float i, float n, float spacing) {
  return (i - (n - 1.0) * 0.5) * spacing;
}
float ballLen(float i, float n, float length, float fan) {
  float norm = n > 1.5 ? (i / (n - 1.0)) * 2.0 - 1.0 : 0.0;
  return length * (1.0 - fan * abs(norm));
}
float ballHash(float i, float k) {
  return hash21(vec2(i * 1.37 + k * 7.1, floor(PLAY * 991.0) + 5.0));
}
vec4 shape(vec2 uv) {
  vec2 q = uv * SIZE / max(p_shrink, 0.001);
  float n = max(1.0, floor(p_count + 0.5));
  float ang = p_dir * p_swing * sin(3.14159265 * p_beats * U);
  float beatP = pow(clamp(1.0 - fract(U * p_beats), 0.0, 1.0), 3.2);
  float soft = smoothstep(0.15, 0.7, EDGE);
  float best = 1e5;
  vec3 body = c0;
  float haloA = 0.0;
  for (int j = 0; j < 8; j++) {
    float i = float(j);
    if (i < n) {
      float x = ballX(i, n, p_spacing);
      float L = ballLen(i, n, p_length, p_fan);
      vec2 c = vec2(x, p_railY) + L * vec2(sin(ang), -cos(ang));
      float rr = p_radius * (0.92 + 0.16 * ballHash(i, 2.0)) * (1.0 + 0.12 * beatP);
      vec2 d = q - c;
      float len = length(d);
      float dist = len - rr;
      float lit = clamp(dot(d / max(len, 0.0001), vec2(-0.45, 0.89)), -1.0, 1.0);
      vec3 col = mix(c1, c0, smoothstep(-0.85, 0.85, lit));
      col = mix(col, c2, pow(clamp(lit, 0.0, 1.0), 2.5) * 0.62);
      col = mix(col, c2, 0.3 * beatP);
      if (dist < best) { best = dist; body = col; }
      haloA = max(haloA, soft * (0.14 + 0.3 * beatP) * halo(max(dist, 0.0), rr + 0.04 * p_shrink));
    }
  }
  float cover = fillw(best, 0.09);
  vec3 rgb = mix(c2, inked(body, best * 0.55), cover);
  return vec4(rgb, max(cover, haloA));
}`,
});

/** The suspension strings from rail to ball. */
export const pendulumStrings = defineShape({
  name: 'pendulum-strings',
  about: 'Thin taut strings hanging from the rail to each ball.',
  params: { count: 5, spacing: 0.78, length: 2.55, fan: 0.12, swing: 0.42, beats: 4, dir: 1, railY: 1.5, width: 0.085, shrink: 1 },
  thin: '',
  glsl: `float ballX(float i, float n, float spacing) {
  return (i - (n - 1.0) * 0.5) * spacing;
}
float ballLen(float i, float n, float length, float fan) {
  float norm = n > 1.5 ? (i / (n - 1.0)) * 2.0 - 1.0 : 0.0;
  return length * (1.0 - fan * abs(norm));
}
vec4 shape(vec2 uv) {
  vec2 q = uv * SIZE / max(p_shrink, 0.001);
  float n = max(1.0, floor(p_count + 0.5));
  float ang = p_dir * p_swing * sin(3.14159265 * p_beats * U);
  float beatP = pow(clamp(1.0 - fract(U * p_beats), 0.0, 1.0), 2.5);
  vec2 dv = vec2(sin(ang), -cos(ang));
  float best = 1e5;
  float along = 0.0;
  for (int j = 0; j < 8; j++) {
    float i = float(j);
    if (i < n) {
      vec2 a = vec2(ballX(i, n, p_spacing), p_railY);
      vec2 b = a + ballLen(i, n, p_length, p_fan) * dv;
      vec2 ab = b - a;
      float t = clamp(dot(q - a, ab) / max(dot(ab, ab), 0.0001), 0.0, 1.0);
      float dc = length(q - a - ab * t);
      if (dc < best) { best = dc; along = t; }
    }
  }
  vec3 col = mix(c0, c1, smoothstep(0.0, 0.72, along));
  col = mix(col, c2, smoothstep(0.72, 1.0, along) * 0.8);
  col = mix(col, c2, 0.25 * beatP);
  float cov = stroke(best, p_width * 0.5);
  return vec4(col, cov);
}`,
});

/** The overhead rail and its pivot knobs. */
export const pendulumRail = defineShape({
  name: 'pendulum-rail',
  about: 'A rounded overhead rail with a knob at every pivot point.',
  params: { count: 5, spacing: 0.78, railY: 1.5, width: 0.18, beats: 4, shrink: 1 },
  thin: '',
  glsl: `float ballX(float i, float n, float spacing) {
  return (i - (n - 1.0) * 0.5) * spacing;
}
vec4 shape(vec2 uv) {
  vec2 q = uv * SIZE / max(p_shrink, 0.001);
  float n = max(1.0, floor(p_count + 0.5));
  float halfT = p_width * 0.5;
  float halfLen = max(0.0, (n - 1.0) * 0.5 * p_spacing) + p_width * 1.9;
  vec2 pq = vec2(max(abs(q.x) - (halfLen - halfT), 0.0), q.y - p_railY);
  float dBar = length(pq) - halfT;
  float dKnob = 1e5;
  float knobR = p_width * 0.85;
  for (int j = 0; j < 8; j++) {
    float i = float(j);
    if (i < n) {
      vec2 c = vec2(ballX(i, n, p_spacing), p_railY);
      dKnob = min(dKnob, length(q - c) - knobR);
    }
  }
  float d = min(dBar, dKnob);
  float beatP = pow(clamp(1.0 - fract(U * p_beats), 0.0, 1.0), 3.0);
  float topness = clamp((q.y - p_railY) / max(halfT, 0.001) * 0.5 + 0.5, 0.0, 1.0);
  vec3 col = mix(c0, c1, smoothstep(0.1, 0.9, topness));
  float onKnob = step(dKnob, dBar + 0.0001);
  col = mix(col, c2, onKnob * 0.9);
  col = mix(col, c1, 0.4 * beatP);
  float cov = fillw(d, 0.16);
  return vec4(inked(col, d * 0.55), cov);
}`,
});

/** The glowing arc each ball leaves behind as it swings. */
export const pendulumTrails = defineShape({
  name: 'pendulum-trails',
  about: 'Tapered glowing arcs swept behind the swinging balls.',
  params: { count: 5, spacing: 0.78, length: 2.55, fan: 0.12, swing: 0.42, beats: 4, dir: 1, railY: 1.5, width: 0.2, trail: 0.6, shrink: 1 },
  thin: '',
  glsl: `float ballX(float i, float n, float spacing) {
  return (i - (n - 1.0) * 0.5) * spacing;
}
float ballLen(float i, float n, float length, float fan) {
  float norm = n > 1.5 ? (i / (n - 1.0)) * 2.0 - 1.0 : 0.0;
  return length * (1.0 - fan * abs(norm));
}
vec4 shape(vec2 uv) {
  vec2 q = uv * SIZE / max(p_shrink, 0.001);
  float n = max(1.0, floor(p_count + 0.5));
  float phase = 3.14159265 * p_beats * U;
  float delta = max(p_trail, 0.0) * 3.0;
  float a0 = p_dir * p_swing * sin(phase);
  float amin = a0;
  float amax = a0;
  for (int kk = 1; kk <= 4; kk++) {
    float dph = delta * float(kk) * 0.25;
    float ak = p_dir * p_swing * sin(phase - dph);
    amin = min(amin, ak);
    amax = max(amax, ak);
  }
  float lo = min(amin, amax);
  float hi = max(amin, amax);
  float span = max(hi - lo, 0.0001);
  float cut = 1e5;
  float bestDc = 0.0;
  float bestW = 0.0;
  float bestS = 0.0;
  for (int j = 0; j < 8; j++) {
    float i = float(j);
    if (i < n) {
      vec2 pivot = vec2(ballX(i, n, p_spacing), p_railY);
      float L = ballLen(i, n, p_length, p_fan);
      vec2 rel = q - pivot;
      float th = atan(rel.x, -rel.y + 0.000001);
      float thc = clamp(th, lo, hi);
      vec2 np = pivot + L * vec2(sin(thc), -cos(thc));
      float dc = length(q - np);
      float s = clamp(abs(thc - a0) / span, 0.0, 1.0);
      float halfW = p_width * 0.5 * pow(1.0 - s, 0.6);
      float cand = dc - halfW;
      if (cand < cut) { cut = cand; bestDc = dc; bestW = halfW; bestS = s; }
    }
  }
  float on = step(0.002, p_trail);
  vec3 col = mix(c2, c0, smoothstep(0.0, 0.4, bestS));
  col = mix(col, c1, smoothstep(0.4, 0.95, bestS));
  return vec4(col, stroke(bestDc, bestW) * on);
}`,
});

/** One expanding ring from every ball on the beat. */
export const beatRings = defineShape({
  name: 'beat-rings',
  about: 'A ring of light spreading outward from each ball on every beat.',
  params: { count: 5, spacing: 0.78, length: 2.55, fan: 0.12, railY: 1.5, reach: 0.55, width: 0.22, shrink: 1 },
  thin: '',
  glsl: `float ballX(float i, float n, float spacing) {
  return (i - (n - 1.0) * 0.5) * spacing;
}
float ballLen(float i, float n, float length, float fan) {
  float norm = n > 1.5 ? (i / (n - 1.0)) * 2.0 - 1.0 : 0.0;
  return length * (1.0 - fan * abs(norm));
}
vec4 shape(vec2 uv) {
  vec2 q = uv * SIZE / max(p_shrink, 0.001);
  float n = max(1.0, floor(p_count + 0.5));
  float grow = 1.0 - pow(1.0 - U, 3.0);
  float rad = mix(0.08, p_reach, grow);
  float artPx = PIXEL * SIZE.y / max(p_shrink, 0.001);
  float pixelOn = step(0.00001, PIXEL);
  float halfW = p_width * 0.5 * clamp((1.0 - U) * 1.5, 0.0, 1.0);
  halfW = max(halfW, 0.72 * artPx * pixelOn);
  float cov = 0.0;
  float bandT = 0.5;
  float minBand = 1e5;
  for (int j = 0; j < 8; j++) {
    float i = float(j);
    if (i < n) {
      float x = ballX(i, n, p_spacing);
      float L = ballLen(i, n, p_length, p_fan);
      vec2 c = vec2(x, p_railY - L);
      float r = length(q - c);
      float cb = stroke(r - rad, halfW);
      if (cb > cov) {
        cov = cb;
        bandT = clamp((r - rad) / max(halfW, 0.0001) * 0.5 + 0.5, 0.0, 1.0);
      }
      minBand = min(minBand, abs(r - rad) - halfW);
    }
  }
  float soft = smoothstep(0.15, 0.7, EDGE);
  float flatK = 1.0 - soft;
  float cutU = mix(0.9, 0.68, pixelOn);
  cov *= mix(1.0, step(U, cutU), flatK);
  float bloom = soft * 0.55 * halo(max(minBand, 0.0), halfW * 2.2 + 0.05) * (1.0 - U);
  vec3 col = mix(c2, c0, smoothstep(0.0, 0.5, bandT));
  col = mix(col, c1, smoothstep(0.5, 1.0, bandT));
  float inkK = max(1.0, 0.04 / max(halfW * 0.7, 0.001));
  vec3 body = inked(col, minBand * inkK);
  vec3 rgb = mix(col, body, clamp(cov, 0.0, 1.0));
  float alpha = cov * mix(1.0, pow(max(1.0 - U, 0.0), 1.2), soft) + bloom;
  return vec4(rgb, clamp(alpha, 0.0, 1.0));
}`,
});
