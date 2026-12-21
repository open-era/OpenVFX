import { defineShape } from '../core/define.ts';

export const hangingGarment = defineShape({
  name: 'hanging-garment',
  about: 'A coat or cloak on a wall hook, the sunlit patch behind it and its thrown moving shadow.',
  params: {
    pass: 0, breadth: 1, length: 1, swing: 0.15, offset: 0.2, softness: 0.055,
    depth: 0.86, cycles: 2, flutter: 0.45, profile: 0, phase: 0,
  },
  glsl: `float hgBar(vec2 v, vec2 a, vec2 b) {
  vec2 e = b - a;
  return length(v - a - e * clamp(dot(v - a, e) / max(dot(e, e), 1e-6), 0.0, 1.0));
}
float hgBox(vec2 v, vec2 h) {
  vec2 q = abs(v) - h;
  return min(max(q.x, q.y), 0.0) + length(max(q, 0.0));
}
float hgRound(vec2 v, vec2 h, float r) { return hgBox(v, h - r) - r; }
float hgHanger(vec2 g, float hb, float bw, float yTop) {
  float d = hgBar(g, vec2(-hb * 0.8, yTop + 0.025), vec2(hb * 0.8, yTop + 0.025)) - 0.027;
  d = min(d, hgBar(g, vec2(-hb * 0.8, yTop + 0.025), vec2(-(hb + bw * 0.08), yTop + 0.065)) - 0.025);
  d = min(d, hgBar(g, vec2(hb * 0.8, yTop + 0.025), vec2(hb + bw * 0.08, yTop + 0.065)) - 0.025);
  return d;
}
float hgSil(vec2 p, float bw, float yTop, float yHem, float profile, float flutter, float t, float cuffDx) {
  float hb = 0.28 * bw;
  float hemHalf = 0.35 * bw;
  float hang = clamp((yTop - p.y) / max(yTop - yHem, 0.001), 0.0, 1.0);
  float ripple = flutter * 0.16 * hang * (0.35 + 0.65 * hang);
  float fdx = ripple * (sin(2.0 * t + p.y * 8.0 + 0.7) + 0.45 * sin(3.0 * t - p.y * 15.0));
  vec2 f = vec2(p.x - fdx, p.y);
  float yb = yHem + flutter * 0.055 * sin(2.0 * t + f.x * 15.0);
  float d;
  if (profile > 0.5) {
    float ty = clamp((yTop - f.y) / max(yTop - yb, 0.001), 0.0, 1.0);
    float side = mix(0.085 + bw * 0.04, bw * 0.44, pow(ty, 0.85));
    d = max(max(abs(f.x) - side, f.y - yTop), yb - f.y);
    d = min(d, hgBar(f, vec2(-(bw * 0.44 - 0.06), yb), vec2(bw * 0.44 - 0.06, yb)) - 0.06);
    d = min(d, hgBar(f, vec2(-0.09, yTop - 0.015), vec2(0.09, yTop - 0.015)) - 0.045);
  } else {
    float ty = clamp((yTop - f.y) / max(yTop - yb, 0.001), 0.0, 1.0);
    float side = mix(hb, hemHalf, ty);
    d = max(max(abs(f.x) - side, f.y - yTop), yb - f.y);
    d = min(d, hgBar(f, vec2(-(hemHalf - 0.05), yb), vec2(hemHalf - 0.05, yb)) - 0.05);
    d = min(d, hgBar(f, vec2(-(hb - 0.04), yTop), vec2(hb - 0.04, yTop)) - 0.04);
    d = min(d, hgBar(f, vec2(-hb * 0.86, yTop - 0.04), vec2(-hb - bw * 0.075 + cuffDx, yTop - 0.66)) - 0.056 * bw);
    d = min(d, hgBar(f, vec2(hb * 0.86, yTop - 0.04), vec2(hb + bw * 0.075 + cuffDx * 0.85, yTop - 0.66)) - 0.056 * bw);
  }
  return d;
}
vec4 shape(vec2 uv) {
  float t = 6.2831853 * U * p_cycles + p_phase;
  float wave = sin(t) + 0.08 * sin(2.0 * t + 0.6);
  float reach = 0.42 * p_breadth + 0.95 * p_offset + 1.15 * p_swing + 0.06;
  float framing = 1.0 + 0.72 * max(0.0, reach - 0.86);
  vec2 w = uv * framing;
  vec2 pivot = vec2(0.0, 0.58);
  float yTop = 0.34;
  float yHem = yTop - 0.86 * p_length;
  float hb = 0.30 * p_breadth;

  // Sunlit window patch and plaster shades on the wall.
  vec2 pq = vec2(w.x - 0.06 + 0.12 * w.y, w.y);
  float poolD = hgRound(pq, vec2(0.76, 0.84), 0.16);
  float wall = fillw(poolD, 0.6);
  float beam = length(vec2((w.x - 0.06) * 0.88, w.y * 1.04));
  float light = 0.95 - 0.52 * beam + 0.06 * w.y;
  float mull = min(abs(w.x - 0.06), abs(w.y - 0.10)) - 0.018;
  light -= 0.08 * fillw(mull, 0.2);
  float grain = 0.03 * cos(43.0 * w.x + 7.0 * w.y) + 0.02 * cos(31.0 * w.y - 9.0 * w.x);
  vec3 spill = mix(c0, c1, 0.82 * smoothstep(0.25, 0.86, beam));
  vec3 plaster = mix(spill, c2, clamp(light - 0.30 * beam, 0.0, 1.0));
  plaster *= (1.0 + grain) * (1.0 - 0.22 * smoothstep(0.70, 0.92, beam));
  if (p_pass < 0.5) return vec4(plaster, wall);

  bool shadowPass = p_pass < 2.5;
  float cuffDx = p_flutter * 0.075 * sin(2.0 * t + 0.9);
  float ang;
  vec2 g;
  if (shadowPass) {
    float gap = 1.0 - smoothstep(0.02, 0.66, w.y);
    float lag = sin(t - 0.75) + 0.08 * sin(2.0 * t);
    vec2 disp = p_offset * (0.20 + gap) * vec2(0.78, -0.62) + vec2(0.42 * p_swing * gap * lag, 0.0);
    vec2 q = (w - pivot - disp) / 1.06;
    ang = p_swing * 1.28 * lag;
    g = vec2(q.x * cos(ang) + q.y * sin(ang), -q.x * sin(ang) + q.y * cos(ang)) + pivot;
  } else {
    vec2 q = w - pivot;
    ang = p_swing * wave;
    g = vec2(q.x * cos(ang) + q.y * sin(ang), -q.x * sin(ang) + q.y * cos(ang)) + pivot;
  }

  float dCloth = hgSil(g, p_breadth, yTop, yHem, p_profile, p_flutter, t, cuffDx);
  float dFull = min(dCloth, hgHanger(g, hb, p_breadth, yTop));
  dFull = min(dFull, hgBar(g, vec2(0.0, yTop + 0.02), vec2(0.0, 0.59)) - 0.014);
  dFull = min(dFull, abs(length(g - vec2(0.0, 0.60)) - 0.042) - 0.014);

  if (shadowPass) {
    float blur = p_softness * clamp(0.95 - 0.62 * w.y, 0.42, 1.45);
    vec3 shade = mix(plaster, 0.117 * c1 + 0.02 * c0, sqrt(p_depth));
    if (p_pass < 1.5) {
      float edge = 1.0 - smoothstep(0.0, blur, abs(dFull));
      if (EDGE < 0.2) edge = fillw(abs(dFull) - 0.49 * blur, 0.17);
      return vec4(mix(plaster, shade, EDGE < 0.2 ? 0.41 : 0.65), wall * edge);
    }
    float a = EDGE < 0.2 ? fillw(dFull, 0.13) : 1.0 - smoothstep(-0.48 * blur, 0.31 * blur, dFull);
    return vec4(shade, wall * a);
  }

  if (p_pass > 3.5) {
    float dBar = hgHanger(g, hb, p_breadth, yTop);
    float dStem = hgBar(g, vec2(0.0, yTop + 0.02), vec2(0.0, 0.59)) - 0.014;
    float dLoop = abs(length(g - vec2(0.0, 0.60)) - 0.042) - 0.014;
    float dMetal = min(dStem, dLoop);
    float dPlate = hgRound(w - vec2(0.0, 0.60), vec2(0.050, 0.085), 0.02);
    float dPeg = length(w - vec2(0.0, 0.60)) - 0.023;
    vec3 wood = mix(c1, c0, 0.34) * 0.55;
    float grainLine = fillw(abs(g.y - (yTop + 0.020)) - 0.005, 0.06) * fillw(dBar, 0.1);
    wood = mix(wood, mix(c0, c1, 0.25) * 0.85, grainLine);
    vec3 rgb = wood;
    rgb = mix(rgb, mix(c1, c0, 0.25) * 0.42, fillw(dPlate, 0.14));
    rgb = mix(rgb, mix(c0, c2, 0.5), fillw(dPeg, 0.12));
    rgb = mix(rgb, mix(c0, c2, 0.65), fillw(dMetal, 0.12));
    float dAll = min(min(dBar, dMetal), min(dPlate, dPeg));
    return vec4(inked(rgb, dAll * 5.0), fillw(dAll, 0.12));
  }

  // The garment itself, in its own swaying frame.
  float hang = clamp((yTop - g.y) / max(yTop - yHem, 0.001), 0.0, 1.0);
  float fdx = p_flutter * 0.16 * hang * (0.35 + 0.65 * hang)
    * (sin(2.0 * t + g.y * 8.0 + 0.7) + 0.45 * sin(3.0 * t - g.y * 15.0));
  vec2 f = vec2(g.x - fdx, g.y);
  float yb = yHem + p_flutter * 0.055 * sin(2.0 * t + f.x * 15.0);

  float edgeShade = 1.0 - smoothstep(0.0, 0.10, -dCloth);
  vec3 rgb = c0 * (1.0 - 0.36 * edgeShade);
  rgb *= 0.93 + 0.12 * smoothstep(yHem, yTop, g.y);
  vec3 trim = c1;

  if (p_profile > 0.5) {
    float fold = 0.5 + 0.5 * sin(f.x * (32.0 / max(p_breadth, 0.5)) + 3.2 * sin(2.0 * t + f.y * 5.0) * p_flutter);
    rgb *= 0.78 + 0.26 * fold;
    rgb = mix(rgb, trim, 0.62 * fillw(f.y - (yb + 0.045), 0.1));
    float neck = hgBar(f, vec2(-0.085, yTop - 0.02), vec2(0.085, yTop - 0.02)) - 0.048;
    rgb *= 1.0 - 0.32 * fillw(neck, 0.12);
    float clasp = length(f - vec2(0.0, yTop - 0.10)) - 0.038;
    float ring = abs(length(f - vec2(0.0, yTop - 0.10)) - 0.038) - 0.010;
    rgb = mix(rgb, trim, fillw(clasp, 0.1));
    rgb *= 1.0 - 0.32 * fillw(ring, 0.08);
  } else {
    float foldC = 0.5 + 0.5 * sin(f.x * (26.0 / max(p_breadth, 0.5)) + 0.6 * f.y
      + 2.4 * p_flutter * sin(2.0 * t + f.y * 4.0));
    rgb *= 0.82 + 0.20 * foldC;
    float yBelt = yTop - 0.38;
    float dBelt = hgBar(f, vec2(-hb * 0.86, yBelt), vec2(hb * 0.86, yBelt)) - 0.025;
    float dBuckle = hgRound(f - vec2(0.0, yBelt), vec2(0.042, 0.039), 0.012);
    float dCollar = hgBar(f, vec2(-hb * 0.50, yTop + 0.004), vec2(hb * 0.50, yTop + 0.004)) - 0.033;
    float dLapL = hgBar(f, vec2(-hb * 0.42, yTop), vec2(0.0, yTop - 0.20)) - 0.029;
    float dLapR = hgBar(f, vec2(hb * 0.42, yTop), vec2(0.0, yTop - 0.20)) - 0.029;
    float dLapel = min(dCollar, min(dLapL, dLapR));
    float dBtn = 1e9;
    for (int i = 0; i < 3; ++i) {
      float by = mix(yTop - 0.46, yHem + 0.12, float(i) * 0.5);
      dBtn = min(dBtn, length(f - vec2(0.065, by)) - 0.019);
    }
    float seamMask = fillw(abs(f.x - 0.016) - 0.008, 0.07) * fillw(f.y - (yTop - 0.19), 0.2)
      * fillw(yHem + 0.03 - f.y, 0.2);
    float shLx = -hb * 0.86;
    float shRx = hb * 0.86;
    float dArmL = hgBar(f, vec2(shLx, yTop - 0.04), vec2(-hb - 0.075 * p_breadth + cuffDx, yTop - 0.66)) - 0.056 * p_breadth;
    float dArmR = hgBar(f, vec2(shRx, yTop - 0.04), vec2(hb + 0.075 * p_breadth + cuffDx * 0.85, yTop - 0.66)) - 0.056 * p_breadth;
    float dArmMin = min(dArmL, dArmR);
    float armMask = fillw(dArmMin, 0.1);
    float cuffMask = fillw(max(dArmMin, f.y - (yTop - 0.64)), 0.12);
    rgb *= 1.0 - 0.12 * armMask;
    rgb = mix(rgb, c0 * 0.55, 0.85 * seamMask);
    rgb = mix(rgb, c0 * 0.62, fillw(dBelt, 0.12));
    rgb = mix(rgb, trim, fillw(dLapel, 0.1));
    rgb = mix(rgb, trim, 0.9 * cuffMask);
    rgb = mix(rgb, trim, fillw(dBuckle, 0.1));
    rgb = mix(rgb, c2, fillw(dBtn, 0.1));
  }
  return vec4(inked(rgb, dCloth * 4.0), fillw(dCloth, 0.12));
}`,
});
