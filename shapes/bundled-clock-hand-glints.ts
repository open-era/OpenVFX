// Shapes for light.bundled-clock-hand-glints: a tight fan of tapered clock hands, a travelling sheen overlay,
// four-point glints with tapered streaks, and a machined pivot hub. Coordinates are normalized to the quad.
import { defineShape } from '../core/define.ts';

export const clockHandBundle = defineShape({
  name: 'bundled-clock-hands',
  about: 'A tight fan of tapered clock hands with beveled faces, counterweight tails and an optional travelling sheen pass.',
  params: {
    turn: 0,
    fan: 0.34,
    hands: 5,
    reach: 1.15,
    breadth: 0.06,
    lift: 0.45,
    seed: 0.5,
    pass: 0,
    sweep: 0,
    sheen: 0.1,
    strength: 0.8,
    still: 0,
    floor: 0,
  },
  glsl: `float clockHand(vec2 q, float len, float hw) {
  float t = clamp(q.y / max(len, 1e-4), 0.0, 1.0);
  float prof = t < 0.16
    ? mix(0.58, 1.0, smoothstep(0.0, 0.16, t))
    : (1.0 - t) / 0.84;
  float blade = max(abs(q.x) - hw * prof, max(-q.y, q.y - len));
  float tail = 0.26 * len;
  vec2 pa = q - vec2(0.0, -tail);
  float h = clamp(pa.y / max(tail, 1e-4), 0.0, 1.0);
  float stem = length(vec2(pa.x, pa.y - tail * h)) - hw * 0.26;
  float weight = length(vec2(q.x * 1.25, q.y + tail * 0.68)) - hw * 0.84;
  return min(blade, min(stem, weight));
}

vec4 shape(vec2 uv) {
  vec2 pt = vec2(uv.x, uv.y + p_lift);
  float n = clamp(floor(p_hands + 0.5), 1.0, 7.0);
  float minW = PIXEL * 0.65;
  float bestD = 1e5;
  float bestI = 0.0;
  vec2 bestQ = vec2(0.0);
  float bestHW = max(p_breadth, 0.01);
  float bestT = 0.0;
  for (int i = 0; i < 7; i++) {
    float fi = float(i);
    if (fi < n) {
      float u = n > 1.0 ? fi / (n - 1.0) - 0.5 : 0.0;
      float ang = p_turn + u * p_fan + 0.014 * sin(fi * 2.1 + p_seed * 6.2831853);
      float len = p_reach * (0.70 + 0.30 * (0.5 + 0.5 * sin(fi * 2.17 + p_seed * 6.2831853)));
      float hw = max(p_breadth * (0.82 + 0.28 * (0.5 + 0.5 * cos(fi * 1.73 + p_seed * 4.317))), minW);
      float ca = cos(ang), sa = sin(ang);
      vec2 q = vec2(pt.x * ca - pt.y * sa, pt.x * sa + pt.y * ca);
      float d = clockHand(q, len, hw);
      if (d < bestD) {
        bestD = d;
        bestI = fi;
        bestQ = q;
        bestHW = hw;
        bestT = clamp(q.y / max(len, 1e-4), 0.0, 1.0);
      }
    }
  }

  float soft = smoothstep(0.15, 0.45, EDGE);
  float hard = 1.0 - soft;
  float body = fillw(bestD, 0.045);
  float haloA = soft * 0.20 * halo(max(bestD, 0.0), 0.05 + 0.5 * bestHW);

  if (p_pass < 0.5) {
    float prof = bestT < 0.16
      ? mix(0.58, 1.0, smoothstep(0.0, 0.16, bestT))
      : (1.0 - bestT) / 0.84;
    float side = clamp(bestQ.x / max(bestHW * prof, 1e-4), -1.0, 1.0);
    float shade = smoothstep(-0.95, 0.95, side);
    vec3 metal = mix(c1, c0, shade);
    float rq = (side + 0.16) / 0.18;
    float ridge = exp(-rq * rq)
      * smoothstep(0.02, 0.14, bestT) * (1.0 - smoothstep(0.80, 1.0, bestT));
    metal = mix(metal, c2, 0.74 * ridge);
    metal = mix(metal, c2, 0.28 * smoothstep(0.82, 0.99, bestT));
    metal = mix(metal, c1, 0.22 * mod(bestI, 2.0));
    metal = mix(metal, c1, 0.45 * step(bestQ.y, 0.0));
    metal = mix(metal, c1, 0.64 * smoothstep(-0.012, -0.001, bestD));
    float inkScale = max(1.0, 0.11 / max(bestHW, 0.02));
    return vec4(inked(metal, bestD * inkScale), max(body, haloA));
  }

  float s = fract(p_sweep + 0.13 * bestI + 0.07 * p_seed);
  float win = pow(max(sin(3.14159265 * s), 0.0), 0.72);
  win = mix(win, max(win, p_floor), p_still);
  float sw = max(p_sheen, 0.025);
  float dist = abs(bestT - s);
  float bq = dist / sw;
  float cq = dist / (sw * 0.34);
  float band = exp(-bq * bq) * win * p_strength;
  float core = exp(-cq * cq) * win * p_strength;
  float bodyA = mix(band, step(0.05, band), hard) * body;
  float glowA = soft * 0.34 * band * halo(max(bestD, 0.0), 0.06 + 0.55 * bestHW);
  vec3 col = mix(c0, c1, smoothstep(0.16, 0.82, core));
  float lq = (bestT - (s + sw * 0.75)) / (sw * 0.28);
  float lead = exp(-lq * lq) * win * p_strength;
  col = mix(col, c2, 0.45 * lead);
  return vec4(col, max(bodyA, glowA));
}`,
});

export const clockHandGlints = defineShape({
  name: 'bundled-clock-hand-glints',
  about: 'Four-point specular glints and tapered light streaks travelling out along the bundled clock hands.',
  params: {
    turn: 0,
    fan: 0.34,
    hands: 5,
    reach: 1.15,
    breadth: 0.06,
    lift: 0.45,
    seed: 0.5,
    sweep: 0,
    flare: 0.19,
    streak: 0.35,
    pulse: 1,
    still: 0,
    floor: 0,
  },
  glsl: `vec4 shape(vec2 uv) {
  vec2 pt = vec2(uv.x, uv.y + p_lift);
  float n = clamp(floor(p_hands + 0.5), 1.0, 7.0);
  float minW = PIXEL * 0.65;
  float soft = smoothstep(0.15, 0.45, EDGE);
  float hard = 1.0 - soft;
  float dAll = 1e5;
  vec3 colAll = c0;
  float shadeAll = 1.0;
  float glowAll = 0.0;
  for (int i = 0; i < 7; i++) {
    float fi = float(i);
    if (fi < n) {
      float u = n > 1.0 ? fi / (n - 1.0) - 0.5 : 0.0;
      float ang = p_turn + u * p_fan + 0.014 * sin(fi * 2.1 + p_seed * 6.2831853);
      float len = p_reach * (0.70 + 0.30 * (0.5 + 0.5 * sin(fi * 2.17 + p_seed * 6.2831853)));
      float hw = max(p_breadth * (0.82 + 0.28 * (0.5 + 0.5 * cos(fi * 1.73 + p_seed * 4.317))), minW);
      float s = fract(p_sweep + 0.19 * fi + 0.11 * p_seed);
      float win = max(sin(3.14159265 * s), 0.0);
      float pulse = max(pow(win, 0.8), p_floor * p_still) * p_pulse;
      float along = len * mix(0.08, 0.94, s);
      float ca = cos(ang), sa = sin(ang);
      vec2 center = vec2(sa, ca) * along;
      vec2 g = pt - center;
      vec2 gl = vec2(g.x * ca - g.y * sa, g.x * sa + g.y * ca);
      float starTurn = PIXEL > 0.0 ? 0.0 : 0.785398;
      vec2 sg = rot2(starTurn) * gl;
      float rad = length(sg);
      float theta = atan(sg.y, sg.x);
      float a = mod(theta + 0.785398, 1.570796) - 0.785398;
      float starR = p_flare * pulse * (0.11 + 0.89 * pow(max(cos(a * 2.0), 0.0), 7.0));
      float dStar = rad - starR;
      float tailLen = len * p_streak * pulse;
      float back = max(-gl.y, 0.0);
      float tt = clamp(back / max(tailLen, 1e-4), 0.0, 1.0);
      float tailW = hw * 1.15 * (1.0 - tt);
      float dStreak = max(abs(gl.x) - tailW, max(gl.y, -gl.y - tailLen));
      dStreak = max(dStreak, 0.004 - tailLen);
      float d = min(dStar, dStreak);
      float liveHand = mix(smoothstep(0.0, 0.08, pulse), step(0.02, pulse), hard);
      d = mix(1e5, d, liveHand);

      if (d < dAll) {
        dAll = d;
        float tRad = clamp(rad / max(p_flare * pulse, 1e-4), 0.0, 1.0);
        vec3 starCol = mix(c1, c0, smoothstep(0.06, 0.34, tRad));
        starCol = mix(starCol, c2, smoothstep(0.52, 0.94, tRad));
        float tTail = clamp(-gl.y / max(tailLen, 1e-4), 0.0, 1.0);
        vec3 tailCol = mix(c0, c1, 1.0 - smoothstep(0.0, 0.5, tTail));
        tailCol = mix(tailCol, c2, smoothstep(0.45, 1.0, tTail));
        float isStar = step(dStar, dStreak);
        colAll = mix(tailCol, starCol, isStar);
        shadeAll = mix(0.74, 1.0, isStar);
      }
      glowAll = max(glowAll, soft * 0.30 * pulse * halo(max(dStar, 0.0), p_flare * 0.7));
    }
  }
  float cov = fillw(dAll, 0.045);
  float body = cov * mix(shadeAll, 1.0, hard);
  return vec4(colAll, max(body, glowAll));
}`,
});

export const clockPivot = defineShape({
  name: 'bundled-clock-hub',
  about: 'A machined pivot cap with a beveled rim, recessed face and bright centre pin.',
  params: { radius: 0.78, gleam: 0.6 },
  glsl: `vec4 shape(vec2 uv) {
  float r = length(uv);
  float d = r - p_radius;
  float ring = smoothstep(p_radius * 0.60, p_radius * 0.66, r);
  float pin = 1.0 - smoothstep(p_radius * 0.40, p_radius * 0.48, r);
  vec3 col = mix(c1, c0, ring);
  col = mix(col, c2, pin);
  col = mix(col, c1, 0.42 * smoothstep(p_radius * 0.84, p_radius * 0.99, r));
  float gq = (uv.x * 0.65 + uv.y) / 0.12;
  float glint = exp(-gq * gq) * (1.0 - smoothstep(0.0, p_radius, r)) * p_gleam;
  col = mix(col, c2, 0.58 * glint);
  vec3 outCol = inked(col, d * max(1.0, 0.12 / max(p_radius, 0.1)));
  float soft = smoothstep(0.15, 0.45, EDGE);
  float haloA = soft * 0.34 * halo(max(d, 0.0), 0.14);
  return vec4(outCol, max(fillw(d, 0.28), haloA));
}`,
});
