import { defineShape } from '../core/define.ts';

export const topplingMushrooms = defineShape({
  name: 'toppling-mushrooms',
  about: 'A row of toadstools that each tip over in turn from left to right, then wither away.',
  params: {
    count: 4, gap: 1.15, stalk: 1, capR: 0.55, dome: 0.8, stemW: 0.3, spots: 1,
    start: 0.22, step: 0.35, tumble: 0.48, lean: 1.38, bounce: 0.11, fadeA: 2.38, fadeB: 2.94,
    cx: 0.45, cy: 0.55,
  },
  glsl: `vec4 shape(vec2 uv) {
  vec2 P = uv * SIZE + vec2(p_cx, p_cy);
  vec3 acc = vec3(0.0);
  float accA = 0.0;
  float R0 = max(p_capR, 0.01);
  float H0 = max(p_stalk, 0.01);
  float keep = 1.0 - smoothstep(0.0, 1.0, clamp((T - p_fadeA) / max(p_fadeB - p_fadeA, 0.01), 0.0, 1.0));
  if (keep <= 0.004) return vec4(0.0);
  float halfRow = 0.5 * (p_count - 1.0);
  for (int k = 0; k < 6; k++) {
    float fi = float(k);
    if (fi < p_count) {
      float fx = (fi - halfRow) * p_gap;
      vec2 rel = P - vec2(fx, 0.0);
      float reach = 1.2 * p_stalk + 2.2 * p_capR;
      if (dot(rel, rel) < reach * reach) {
        float seedA = fract(PLAY * (5.17 + fi * 3.71) + fi * 0.618);
        float seedB = fract(PLAY * (9.43 + fi * 5.31) + 0.37 + fi * 0.41);
        float seedC = fract(PLAY * (13.9 + fi * 2.27) + 0.71 + fi * 0.29);
        float seedD = fract(PLAY * (17.3 + fi * 4.93) + 0.11 + fi * 0.53);
        float R = R0 * (0.94 + 0.12 * seedA);
        float H = H0 * (0.97 + 0.06 * seedB);
        float domeH = p_dome * (0.93 + 0.14 * seedC) * R;
        float leanI = p_lean * (0.90 + 0.20 * seedD);
        float tau = T - (p_start + fi * p_step);
        float tip = 0.0;
        if (tau > 0.0) {
          float s = clamp(tau / max(p_tumble, 0.01), 0.0, 1.0);
          float e = 0.45 * s * s * (3.0 - 2.0 * s) + 0.55 * s * s;
          tip = leanI * e;
          float tr = tau - p_tumble;
          if (tr > 0.0) tip -= leanI * p_bounce * 0.5 * (1.0 - cos(12.0 * tr)) * exp(-5.0 * tr);
        }
        float ct = cos(tip);
        float st = sin(tip);
        // world offset from the foot, turned back upright and scaled by the withering keep.
        float ux = (rel.x * ct - rel.y * st) / keep;
        float uy = (rel.x * st + rel.y * ct) / keep;
        float swBase = p_stemW * R;
        float flare = 1.0 - smoothstep(0.0, 0.42 * H, uy);
        float sw = swBase * (1.0 + 0.48 * flare);
        float stemD = max(max(abs(ux) - sw, uy - (H + 0.03 * R)), -uy);
        float xr = ux / R;
        float yr = uy - H;
        float crownH = max(domeH, 0.01);
        float underH = 0.27 * R;
        float crown = (length(vec2(xr, max(yr, 0.0) / crownH)) - 1.0) * min(R, crownH);
        float under = (length(vec2(xr, min(yr, 0.0) / underH)) - 1.0) * min(R, underH);
        float capD = max(crown, under);
        float d = min(stemD, capD) * keep;
        if (d < 0.09) {
          float side = clamp(0.5 - 0.5 * ux / max(sw, 0.01), 0.0, 1.0);
          vec3 stalk = mix(c1, c0, 0.26 + 0.62 * side);
          stalk *= 0.86 + 0.14 * smoothstep(0.0, 0.35 * H, uy);
          float collarD = abs(uy - (H - 0.26 * R)) - 0.07 * R;
          float collar = fillw(collarD, 0.07) * smoothstep(sw + 0.006, sw - 0.012, abs(ux));
          stalk = mix(stalk, c2, 0.88 * collar);
          float crown01 = clamp(yr / crownH, 0.0, 1.0);
          float lightSide = clamp(0.55 + 0.45 * (-xr * 0.55 + crown01 * 0.62), 0.0, 1.0);
          vec3 skin = mix(c1, c0, lightSide);
          vec2 q = vec2(xr, yr / crownH);
          float turn = (fract(PLAY * 7.3) - 0.5) * 0.24;
          float tc = cos(turn);
          float ts = sin(turn);
          vec2 qc = q - vec2(0.0, 0.5);
          qc = vec2(qc.x * tc - qc.y * ts, qc.x * ts + qc.y * tc);
          q = qc + vec2(0.0, 0.5);
          float sp = p_spots * (0.92 + 0.16 * fract(PLAY * 3.17));
          float sd = length((q - vec2(-0.34, 0.62)) * vec2(1.0, 1.32)) - 0.150 * sp;
          sd = min(sd, length((q - vec2(0.27, 0.72)) * vec2(1.04, 1.30)) - 0.128 * sp);
          sd = min(sd, length((q - vec2(0.57, 0.42)) * vec2(1.18, 1.45)) - 0.112 * sp);
          sd = min(sd, length((q - vec2(-0.08, 0.36)) * vec2(1.05, 1.50)) - 0.104 * sp);
          sd = min(sd, length((q - vec2(-0.62, 0.30)) * vec2(1.26, 1.50)) - 0.088 * sp);
          float spot = fillw(sd * R, 0.10) * smoothstep(0.0, 0.07, crown01);
          skin = mix(skin, c2, 0.92 * spot);
          float flutes = 0.5 + 0.5 * cos(22.0 * xr);
          vec3 gill = mix(c1, c2, 0.35 + 0.65 * flutes);
          gill *= 0.82 + 0.18 * smoothstep(-0.03, 0.0, yr);
          vec3 cap = mix(gill, skin, smoothstep(-0.012, 0.014, yr));
          vec3 paint = mix(stalk, cap, fillw(capD, 0.32));
          float a = fillw(d, 0.42);
          if (a > 0.002) {
            acc = inked(paint, d) * a + acc * (1.0 - a);
            accA = a + accA * (1.0 - a);
          }
        }
      }
    }
  }
  float outA = clamp(accA, 0.0, 1.0);
  return vec4(outA > 0.002 ? acc / outA : vec3(0.0), outA);
}`,
});

export const topplingRipples = defineShape({
  name: 'toppling-ripples',
  about: 'Ground ripples that spread out from where each cap lands, an accent ring with an inked edge.',
  params: { count: 4, gap: 1.15, reach: 1.15, rad: 0.6, start: 0.22, step: 0.35, tumble: 0.48, dur: 0.34, cx: 0.45, cy: 0.1 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 P = uv * SIZE + vec2(p_cx, p_cy);
  vec3 acc = vec3(0.0);
  float accA = 0.0;
  float halfRow = 0.5 * (p_count - 1.0);
  for (int k = 0; k < 6; k++) {
    float fi = float(k);
    if (fi < p_count) {
      float s = (T - (p_start + fi * p_step + p_tumble)) / max(p_dur, 0.01);
      if (s > 0.0 && s < 0.93) {
        float e = 1.0 - pow(1.0 - s, 3.0);
        float fx = (fi - halfRow) * p_gap + p_reach;
        vec2 q = P - vec2(fx, p_cy);
        float r = length(vec2(q.x, q.y / 0.40));
        float radius = p_rad * (0.26 + 0.74 * e);
        float w = max(p_rad * 0.24 * (1.0 - s), 0.065);
        float d = abs(r - radius) - w;
        float band = fillw(d, 0.26);
        if (band > 0.002) {
          vec3 paint = mix(c1, c0, clamp(0.38 + 0.62 * (1.0 - abs(r - radius) / max(w, 0.01)), 0.0, 1.0));
          acc = inked(paint, d) * band + acc * (1.0 - band);
          accA = band + accA * (1.0 - band);
        }
      }
    }
  }
  float outA = clamp(accA, 0.0, 1.0);
  return vec4(outA > 0.002 ? acc / outA : vec3(0.0), outA);
}`,
});
