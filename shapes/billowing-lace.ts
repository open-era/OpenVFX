import { defineShape } from '../core/index.ts';

// A pleated lace curtain and its cast floor shadow share one panel pattern.
// pass 0: cast lace shadow on the floor; pass 1: the hanging lace curtain; pass 2: the light pool it shades.
export const billowingLace = defineShape({
  name: 'billowing-lace',
  about: 'Pleated billowing lace curtain with openwork rosettes, a scalloped eyelet hem and its breathing cast shadow.',
  params: { pass: 0, pleats: 6, billow: 1, rate: 1, phase: 0, skew: 0, openness: 1, softness: 1 },
  glsl: `float laceCov(float d, float w) {
  float e = max(w, 0.0008);
  return 1.0 - smoothstep(-e, e, d);
}

// q = (u across the panel -1..1, v hem 0 .. heading 1). Returns (weave, fold, trim, panel).
vec4 lacePanel(vec2 q, float pleats, float ro, float halfCol, float rowHalf, float worldH, float wEdge, float wHole, float pull, float th, float breath) {
  float u = q.x;
  float v = q.y;
  float sc = 0.5 + 0.5 * cos(u * pleats * 3.1415926);
  float hem = 0.075 + 0.035 * sc + 0.012 * pull * (breath - 0.4) + 0.014 * pull * sin(th - 5.0 * u);
  float edgeU = (0.66 + 0.03 * pull * sin(th - 1.9 * v) * (0.35 + 0.65 * v)) * (1.0 - 0.07 * smoothstep(0.55, 0.95, v));
  float headY = 0.95;
  float edge = max(wEdge, 0.35 * PIXEL);
  float holeW = max(wHole, 0.30 * PIXEL);

  // Three staggered rows of six-petal openwork rosettes between the hem border and the heading band.
  float ry = (v - 0.25) / 0.575 * 3.0;
  float rIdx = floor(ry);
  float ly = fract(ry) * 2.0 - 1.0;
  float coff = 0.5 * mod(rIdx + 1.0, 2.0);
  float col = (u * 0.5 + 0.5) * pleats + coff;
  float lx = fract(col) * 2.0 - 1.0;
  float asp = rowHalf / max(halfCol, 0.001);
  float rs = ro * clamp(asp / 0.95, 0.55, 1.0);
  vec2 f = vec2(lx, ly * asp);
  float rad = length(f);
  vec2 fd = f + vec2(0.0001, 0.0);
  float ang = atan(fd.y, fd.x);
  float pa = mod(ang + 0.523599, 1.047198) - 0.523599;
  vec2 lo = rad * vec2(cos(pa), sin(pa));
  float petal = length((lo - vec2(0.50, 0.0)) * vec2(0.68, 1.0)) - 0.19 * rs;
  float eye = rad - 0.10 * rs;
  float rose = min(petal, eye);
  float corner = (1.0 - abs(lx)) + (asp - abs(f.y)) - 0.30 * rs;
  float sideDot = length(vec2(1.0 - abs(lx), f.y)) - 0.17 * rs;
  float bodyHole = min(rose, min(corner, sideDot));
  float bodyReg = max(max(hem + 0.095 - v, v - 0.83), abs(u) - (edgeU - 0.06));
  float bodyH = max(bodyHole, bodyReg);

  // Scalloped hem border with a row of picot eyelets, two per pleat.
  float hb = v - hem;
  float hx = fract((u * 0.5 + 0.5) * pleats * 2.0) * 2.0 - 1.0;
  float hy = 0.094 * worldH / max(halfCol, 0.001);
  float rHem = min(0.42 * ro, 0.80 * hy);
  vec2 hq = vec2(hx, ((hb - 0.047) / 0.047) * hy);
  float hemHole = max(length(hq) - rHem, max(-hb, hb - 0.094));

  // Gathered heading band with an eyelet row.
  float hy2 = 0.115 * worldH / max(halfCol, 0.001);
  float rHead = min(0.42 * ro, 0.80 * hy2);
  vec2 hq2 = vec2(hx, ((v - 0.8875) / 0.0575) * hy2);
  float headHole = max(length(hq2) - rHead, max(0.83 - v, v - 0.945));

  float dH = min(bodyH, min(hemHole, headHole));
  float dIn = min(edgeU - abs(u), min(v - hem, headY - v));
  float panel = laceCov(-dIn, edge);
  float hole = laceCov(dH, holeW);
  float weave = panel * (1.0 - hole);

  // Pleat folds, bending with the billow wave.
  float pf = u * pleats * 3.1415926 + 0.70 * pull * sin(th - 2.2 * v);
  float fold = 0.5 + 0.5 * cos(pf);

  // Dense trims: hem band, heading band and side borders.
  float hemTrim = laceCov(-max(hb, 0.094 - hb), holeW);
  float headTrim = laceCov(-max(v - 0.835, 0.95 - v), holeW);
  float dSide = edgeU - abs(u);
  float sideTrim = laceCov(-dSide, edge) * (1.0 - laceCov(-(dSide - 0.06), holeW));
  float trim = clamp(max(hemTrim, headTrim) + sideTrim, 0.0, 1.0) * panel;
  return vec4(weave, fold, trim, panel);
}

vec4 shape(vec2 uv) {
  float tau = 6.2831853;
  float th = tau * (U * p_rate + p_phase);
  float breath = 0.5 - 0.5 * cos(th);
  float pull = max(0.0, p_billow);
  float pleats = max(2.0, floor(p_pleats + 0.5));
  float ro = clamp(p_openness, 0.5, 1.6);
  float soft = step(0.2, EDGE);

  if (p_pass < 0.5) {
    // Cast shadow on the floor: hem at uv.y = +1 beside the curtain, heading toward the viewer at uv.y = -1.
    float t = clamp((1.0 - uv.y) * 0.5, 0.0, 1.0);
    float tb = 1.0 + (0.07 + 0.03 * pull) * (breath - 0.38);
    float sw = (0.78 + (0.23 + 0.03 * pull) * t) * tb;
    float slant = p_skew * (0.08 * t + 0.05 * t * t);
    float swing = 0.04 * pull * sin(th - 1.7 * t) * (0.3 + 0.7 * t);
    float u = (uv.x - slant) / sw + swing;
    float halfCol = SIZE.x * sw / pleats;
    float rowHalf = 0.1917 * SIZE.y;
    float wE = soft > 0.5 ? (0.014 + 0.028 * t) * p_softness : 0.005;
    float wH = soft > 0.5 ? (0.004 + 0.007 * t) * p_softness : 0.004;
    vec4 lf = lacePanel(vec2(u, t), pleats, ro, halfCol, rowHalf, SIZE.y, wE, wH, pull, th, breath);
    vec3 col = mix(c0 * 0.82, mix(c0, c1, 0.5), smoothstep(0.06, 0.72, lf.y));
    col = mix(col, c2, 0.48 * smoothstep(0.74, 1.0, lf.y));
    col = mix(col, c2, 0.34 * lf.z);
    if (soft > 0.5) {
      float dens = 0.60 + 0.26 * (1.0 - smoothstep(0.05, 0.9, lf.y));
      dens = mix(dens, 0.92, lf.z);
      dens *= mix(1.0, 0.85, t) * (0.92 + 0.08 * breath);
      return vec4(col, clamp(lf.x * dens, 0.0, 1.0));
    }
    return vec4(col, lf.x);
  }

  if (p_pass < 1.5) {
    // The hanging lace curtain: v = 0 hem at uv.y = -1, v = 1 heading at uv.y = +1.
    float v = clamp((uv.y + 1.0) * 0.5, 0.0, 1.0);
    float grow = 1.0 + 0.14 * pull * (breath - 0.45);
    float foldSway = 0.09 * pull * sin(th - 2.4 * v) * (0.2 + 0.6 * v);
    float u = (uv.x + foldSway) / grow;
    float halfCol = SIZE.x * grow / pleats;
    float rowHalf = 0.1917 * SIZE.y;
    float wE = soft > 0.5 ? 0.022 : 0.005;
    float wH = soft > 0.5 ? 0.011 : 0.004;
    vec4 lf = lacePanel(vec2(u, v), pleats, ro, halfCol, rowHalf, SIZE.y, wE, wH, pull, th, breath);
    vec3 col = mix(c0 * 0.68, mix(c0, c1, 0.65), smoothstep(0.05, 0.58, lf.y));
    col = mix(col, c2, 0.58 * smoothstep(0.68, 1.0, lf.y));
    col = mix(col, mix(c1, c2, 0.4), 0.55 * lf.z);
    col *= mix(0.76, 1.0, smoothstep(0.0, 0.32, v));
    if (soft > 0.5) {
      float sheer = 0.58 + 0.20 * lf.y;
      sheer = mix(sheer, 0.95, lf.z);
      return vec4(col, clamp(lf.x * sheer, 0.0, 1.0));
    }
    return vec4(col, lf.x);
  }

  // Light pool on the floor that the cast shadow falls across, slightly wider than the shadow.
  float t = clamp((1.0 - uv.y) * 0.5, 0.0, 1.0);
  float tbS = 1.0 + (0.07 + 0.03 * pull) * (breath - 0.35);
  float swS = (0.67 + (0.12 + 0.02 * pull) * t) * tbS;
  float slant = p_skew * (0.08 * t + 0.05 * t * t);
  float u = (uv.x - slant) / swS;
  float pool;
  if (soft > 0.5) {
    float fx = 1.0 - smoothstep(0.55, 0.90, abs(u));
    float fy = smoothstep(0.0, 0.16, t) * (1.0 - smoothstep(0.86, 1.0, t));
    pool = fx * fy;
  } else {
    pool = laceCov(abs(u) - 0.88, 0.008) * laceCov(max(0.02 - t, t - 0.97), 0.008);
  }
  float lum = clamp(0.18 + 0.62 * (1.0 - u * u) + 0.12 * breath - 0.10 * t, 0.0, 1.0);
  vec3 col = mix(c0, c1, smoothstep(soft > 0.5 ? 0.28 : 0.02, soft > 0.5 ? 0.68 : 0.35, lum));
  col = mix(col, c2, smoothstep(0.60, 0.96, lum) * (soft > 0.5 ? 0.72 : 0.85));
  float a = soft > 0.5 ? pool * (0.36 + 0.30 * lum) * (0.74 + 0.26 * breath) : pool;
  return vec4(col, clamp(a, 0.0, 1.0));
}`,
});
