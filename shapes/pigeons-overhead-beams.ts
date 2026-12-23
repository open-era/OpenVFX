import { defineShape } from '../core/define.ts';

export const timberBeams = defineShape({
  name: 'pigeon-timber-beams',
  about: 'Two weathered timber beams spanning overhead, with rounded ends, a lit top face and wood grain.',
  params: { span: 0.72, farSpan: 0.6, nearV: -0.22, farV: 0.22, nearR: 0.32, farR: 0.26, grain: 1 },
  glsl: `
float beamDist(vec2 p, float hl, float r, float cy) {
  vec2 q = abs(p - vec2(0.0, cy)) - vec2(max(hl - r, 0.0), 0.0);
  return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - r;
}
vec3 beamPaint(vec2 p, float hl, float r, float cy, float seed) {
  float t = clamp((p.y - cy) / max(r * 0.72, 0.01), -1.0, 1.0);
  float grain = 0.5 + 0.5 * sin(p.x * 17.0 + seed * 7.0 + sin(p.x * 5.5 + seed * 2.3) * 1.6 + t * 1.8);
  vec3 base = mix(c0, c1, (1.0 - smoothstep(-0.95, -0.15, t)));
  base = mix(base, c2, 0.72 * smoothstep(0.05, 0.85, t));
  base *= 0.88 + 0.12 * grain;
  float cap = smoothstep(hl - r * 0.62, hl - r * 0.42, abs(p.x)) * (1.0 - smoothstep(0.35, 0.85, abs(t)));
  base = mix(base, c1, 0.4 * cap);
  return base;
}
vec4 shape(vec2 uv) {
  float dN = beamDist(uv, p_span, p_nearR, p_nearV);
  float dF = beamDist(uv, p_farSpan, p_farR, p_farV);
  vec3 pN = beamPaint(uv, p_span, p_nearR, p_nearV, p_grain);
  vec3 pF = beamPaint(uv, p_farSpan, p_farR, p_farV, p_grain + 3.7);
  float aN = fillw(dN, 0.08);
  float aF = fillw(dF, 0.08);
  vec3 col = mix(pF, pN, aN);
  float a = max(aN, aF);
  float d = min(dN, dF);
  return vec4(inked(col, 2.0 * d), a);
}`,
});

export const beamShadow = defineShape({
  name: 'pigeon-beam-shadow',
  about: 'Soft shadows pooled on the floor beneath the overhead beams.',
  params: { span: 0.63, farSpan: 0.5, nearV: -0.575, farV: 0.725, depth: 0.24 },
  glsl: `
vec4 shape(vec2 uv) {
  float dN = length(vec2(uv.x / max(p_span + 0.08, 0.05), (uv.y - p_nearV) / p_depth)) - 1.0;
  float dF = length(vec2(uv.x / max(p_farSpan + 0.07, 0.05), (uv.y - p_farV) / max(p_depth * 0.85, 0.05))) - 1.0;
  float d = min(dN, dF);
  float soft = 1.0 - smoothstep(-0.78, 0.1, d);
  float hard = fillw(d, 0.3);
  float cov = mix(hard, soft, step(0.2, EDGE));
  vec3 col = mix(c1 * 0.30, c0 * 0.38, smoothstep(-0.6, 0.2, d));
  return vec4(col, cov);
}`,
});

export const pigeonFlock = defineShape({
  name: 'pigeon-flock',
  about: 'A flock of pigeons fluttering down in pairs onto the beams, wings beating, then folding and settling.',
  params: {
    count: 6, flutter: 0.95, flapRate: 2.6, sizeK: 1, span: 1.15, farSpan: 0.94,
    drop: 1, nearY: 1.5, farY: 2.08, mid: 2.7, dur: 3.6,
  },
  glsl: `
float ovalD(vec2 q, vec2 r) { return (length(q / r) - 1.0) * min(r.x, r.y); }
float xfAt(float w) { return w < 0.5 ? 0.70 : w < 1.5 ? 0.62 : w < 2.5 ? 0.34 : 0.86; }
float srelAt(float w) { return w < 0.5 ? 0.0 : w < 1.5 ? 0.18 : w < 2.5 ? 0.46 : 0.66; }
float dropAt(float w) { return w < 0.5 ? 1.0 : w < 1.5 ? 0.86 : w < 2.5 ? 0.94 : 0.80; }
float twistAt(float w) { return w < 0.5 ? 0.85 : w < 1.5 ? -0.72 : w < 2.5 ? 0.58 : -0.80; }
vec4 shape(vec2 uv) {
  vec2 q = vec2(uv.x * SIZE.x, uv.y * SIZE.y + p_mid);
  float un = 1.0 / max(SIZE.x, SIZE.y);
  float bs = 0.20 * p_sizeK;
  vec3 col = vec3(0.0);
  float alpha = 0.0;
  float bestD = 9.0;
  float softish = step(0.2, EDGE);
  for (int i = 0; i < 8; i++) {
    float fi = float(i);
    if (fi < p_count - 0.5) {
      float w = floor(fi * 0.5);
      float pair = mod(fi, 2.0);
      float isNear = mod(w, 2.0) < 0.5 ? 1.0 : 0.0;
      float bSpan = mix(p_farSpan, p_span, isNear);
      float bY = mix(p_farY, p_nearY, isNear);
      float landY = bY + 0.1467 * bSpan + 0.68 * bs;
      float xf = xfAt(w);
      float startAt = p_flutter * srelAt(w);
      float age = T - startAt;
      float e = exp(-5.0 * max(age, 0.0) / max(p_flutter, 0.05));
      float sgn = pair < 0.5 ? 1.0 : -1.0;
      float tw = twistAt(w) * e;
      float rad = bSpan * xf * (1.0 + 0.5 * e);
      float odd = step(0.5, mod(p_count, 2.0));
      float single = odd * step(abs(fi - (p_count - 1.0)), 0.1);
      float bx = mix(rad * cos(tw) * sgn, bSpan * xf, single);
      float by = landY + p_drop * dropAt(w) * e + mix(0.28 * sgn * rad * sin(tw), 0.0, single);
      float land = startAt + p_flutter;
      float tOff = p_dur - 0.72;
      float off = clamp((T - tOff) / max(p_dur - tOff, 0.1), 0.0, 1.0);
      float beat = sin(6.2831853 * p_flapRate * max(age, 0.0) + fi * 1.3);
      float fly = smoothstep(land - 0.12, land + 0.26, T);
      float open = mix(1.0, 0.16 + 0.10 * beat, fly);
      open = max(open, 0.78 * (0.6 + 0.4 * beat) * smoothstep(0.0, 0.35, off));
      float sp = clamp(open, 0.0, 1.0);
      float vis = smoothstep(0.0, 0.08, age);
      float fadeOut = mix(1.0, 1.0 - smoothstep(0.30, 0.95, off), softish);
      float sc = 1.0 - smoothstep(0.35, 0.85, off);
      float liftY = 0.20 * off * off;
      float scb = bs * sc;
      vec2 r = (q - vec2(bx, by + liftY)) / max(scb, 0.001);
      float bodyD = ovalD(r, vec2(0.52, 0.72));
      float headD = length(r - vec2(0.16, 0.86)) - 0.33;
      float beakD = ovalD(r - vec2(0.53, 0.79), vec2(0.17, 0.07));
      float tailT = clamp((-r.y - 0.42) / 0.80, 0.0, 1.0);
      float tailD = max(abs(r.x) - (0.15 + 0.23 * tailT), max(r.y + 0.42, -1.22 - r.y));
      float wl = mix(0.34, 0.98, sp);
      float ww = mix(0.16, 0.26, sp);
      float ang = (0.40 + 0.55 * beat * sp) * sp + (1.0 - sp) * 0.15;
      vec2 dirR = vec2(cos(ang), sin(ang));
      vec2 dirL = vec2(-cos(ang), sin(ang));
      vec2 pR = r - vec2(0.20, 0.18);
      vec2 pL = r - vec2(-0.20, 0.18);
      float aR = dot(pR, dirR); float bR = dot(pR, vec2(-dirR.y, dirR.x));
      float aL = dot(pL, dirL); float bL = dot(pL, vec2(-dirL.y, dirL.x));
      float wingR = ovalD(vec2(aR - wl * 0.55, bR), vec2(wl * 0.55, ww));
      float wingL = ovalD(vec2(aL - wl * 0.55, bL), vec2(wl * 0.55, ww));
      float wingD = min(wingR, wingL);
      float body = min(min(bodyD, headD), tailD);
      float dAll = min(body, min(wingD, beakD));
      vec3 bcol = c0;
      bcol = mix(bcol, c1, 0.55 * (1.0 - smoothstep(-0.1, 0.45, r.y)) * smoothstep(-0.7, 1.0, r.x));
      bcol = mix(bcol, c1, (1.0 - smoothstep(-0.9, -0.3, r.y)));
      bcol = mix(bcol, c2, 0.78 * smoothstep(0.5, 0.74, r.y));
      vec3 wcol = mix(c1, c2, smoothstep(0.25, 0.7, abs(r.x) / max(wl, 0.1) + 0.08 * sin(r.y * 14.0)));
      wcol *= 0.86 + 0.14 * sin(r.y * 16.0 + r.x * 5.0);
      bcol = mix(bcol, wcol, fillw(wingD, 0.06));
      bcol = mix(bcol, c2, 0.9 * fillw(beakD, 0.05));
      bcol = mix(bcol, c0 * 0.16, fillw(length(r - vec2(0.28, 0.94)) - 0.055, 0.04));
      float dUV = dAll * scb * un;
      float cov = fillw(dUV, 0.045) * vis * fadeOut * step(0.002, sc);
      col = mix(col, bcol, cov);
      alpha = max(alpha, cov);
      bestD = min(bestD, dUV);
    }
  }
  if (alpha < 0.002) return vec4(0.0);
  return vec4(inked(col, 2.0 * bestD), alpha);
}`,
});
