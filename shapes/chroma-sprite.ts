// Chroma sprite: one hovering colour creature in three passes (aura behind, side fins, body) whose palette
// drains toward grey when sat is low and richly saturates as the front fill sweeps out from its chest.
// c0, c1 and c2 are the layer's three colour roles; no colour is written here.
import { defineShape } from '../core/define.ts';

export const chromaSprite = defineShape({
  name: 'chroma-sprite',
  about: 'A plump hovering sprite with long ears, side fins, brow gem and bright eyes. pass 0 aura, 1 fins, 2 floor pool, 3 body; sat drains colour, fill spreads saturation out from the chest.',
  params: { pass: 3, sat: 1, fill: 1, heat: 0, side: 1, spread: 0.88, rays: 9, phase: 0 },
  glsl: `vec3 drain(vec3 col, float s) {
  float l = 0.2126 * col.r + 0.7152 * col.g + 0.0722 * col.b;
  return mix(vec3(l), col, clamp(s, 0.0, 1.0));
}
float oval(vec2 q, vec2 r) {
  return (length(q / r) - 1.0) * min(r.x, r.y);
}
vec2 turnv(vec2 q, float a) {
  float c = cos(a), s = sin(a);
  return vec2(c * q.x + s * q.y, -s * q.x + c * q.y);
}
float frontSat(float s, float fill, float r) {
  float m = 1.0 - smoothstep(fill - 0.18, fill + 0.14, r);
  return s * mix(0.24, 1.0, m);
}
vec4 shape(vec2 uv) {
  if (p_pass < 0.5) {
    float r = length(uv);
    float ang = atan(uv.y, uv.x);
    float fan = 0.5 + 0.5 * cos(ang * p_rays + p_phase);
    float rays = pow(fan, 4.0);
    float reachR = 0.52 + (0.34 + 0.10 * p_heat) * rays;
    float rayD = max(r - reachR, 0.36 - r);
    float ringD = abs(r - 0.84) - (0.030 + 0.012 * p_heat);
    float rayA = fillw(rayD, 0.26);
    float ringA = fillw(ringD, 0.12);
    float soft = EDGE * 0.9 * halo(max(r - 0.20, 0.0), 0.76) * (0.72 + 0.28 * p_heat);
    float a = max(max(rayA, ringA), soft);
    vec3 col = mix(c0, c2, clamp(rays * 1.2, 0.0, 1.0));
    col = mix(col, c1, ringA * 0.85);
    float fs = frontSat(p_sat, p_fill * 1.2, r);
    return vec4(drain(col, fs) * (0.90 + 0.10 * p_heat), a);
  }
  if (p_pass < 1.5) {
    vec2 q = vec2(uv.x * p_side, uv.y);
    vec2 root = vec2(0.14, 0.05);
    float sp = max(p_spread, 0.25);
    vec2 w = vec2(root.x + (q.x - root.x) / sp, q.y);
    float wa = oval(turnv(w - vec2(0.50, 0.21), 0.26), vec2(0.30, 0.095));
    float wb = oval(turnv(w - vec2(0.56, 0.03), 0.03), vec2(0.36, 0.105));
    float wc = oval(turnv(w - vec2(0.48, -0.15), -0.26), vec2(0.28, 0.09));
    float sh = oval(q - vec2(0.26, 0.02), vec2(0.13, 0.19));
    float d = min(min(wa, wb), min(wc, sh));
    float cov = fillw(d, 0.45);
    float rim = smoothstep(-0.10, -0.02, d) * cov;
    vec3 col = mix(c0, c2, (1.0 - smoothstep(0.20, 0.86, w.x)) * 0.55);
    col = mix(col, c1, rim * 0.55);
    float vein = max(abs(w.y - 0.03) - 0.016, max(0.26 - w.x, w.x - 0.84));
    col = mix(col, c1, fillw(vein, 0.07) * 0.6);
    float fs = frontSat(p_sat, p_fill * 1.15, length(q - root));
    return vec4(inked(drain(col, fs) * (0.94 + 0.08 * p_heat), d), cov);
  }
  if (p_pass < 2.5) {
    float r = length(uv);
    float coreD = r - 0.50;
    float bandD = abs(r - 0.80) - 0.085;
    float outerD = abs(r - 0.92) - 0.022;
    float soft = EDGE * 0.8 * halo(max(r - 0.25, 0.0), 0.72) * (0.6 + 0.4 * p_heat);
    float a = max(max(fillw(coreD, 0.6), fillw(bandD, 0.16)), max(fillw(outerD, 0.08), soft));
    vec3 col = mix(c1, c0, smoothstep(0.0, 0.80, r));
    col = mix(col, c2, fillw(bandD, 0.16) * 0.7);
    float fs = frontSat(p_sat, p_fill * 1.1, r);
    return vec4(drain(col, fs) * (0.92 + 0.08 * p_heat), a);
  }
  vec2 m = vec2(abs(uv.x), uv.y);
  float ear = oval(turnv(m - vec2(0.285, 0.66), -0.30), vec2(0.105, 0.27));
  float earIn = oval(turnv(m - vec2(0.292, 0.675), -0.30), vec2(0.048, 0.165));
  float head = oval(uv - vec2(0.0, 0.13), vec2(0.43, 0.385));
  float body = oval(uv - vec2(0.0, -0.23), vec2(0.345, 0.26));
  float feet = oval(m - vec2(0.155, -0.49), vec2(0.105, 0.07));
  float arms = oval(turnv(m - vec2(0.395, -0.095), 0.585), vec2(0.085, 0.135));
  float d = min(min(ear, head), min(body, min(feet, arms)));
  float cov = fillw(d, 0.45);
  float spot = oval(uv - vec2(0.0, -0.22), vec2(0.215, 0.17));
  float eye = oval(m - vec2(0.155, 0.145), vec2(0.068, 0.105));
  float glint = oval(m - vec2(0.135, 0.185), vec2(0.026, 0.036));
  float cheek = oval(m - vec2(0.285, -0.005), vec2(0.062, 0.038));
  float mouth = oval(uv - vec2(0.0, -0.02), vec2(0.055, 0.026));
  float gem = abs(uv.x) + abs(uv.y - 0.375) * 1.55 - 0.075;
  float gemHi = oval(uv - vec2(-0.020, 0.398), vec2(0.016, 0.024));
  float lower = 1.0 - smoothstep(-0.42, 0.34, uv.y);
  vec3 coat = mix(c0, c1, lower * 0.45);
  coat = mix(coat, c1, fillw(spot, 0.2));
  coat = mix(coat, c2, fillw(earIn, 0.12));
  coat = mix(coat, c2, fillw(cheek, 0.08) * 0.8);
  coat = mix(coat, c2, fillw(eye, 0.1));
  coat = mix(coat, mix(c2, c0, 0.72), fillw(glint, 0.05));
  coat = mix(coat, c2, fillw(gem, 0.07));
  coat = mix(coat, mix(c2, c0, 0.75), fillw(gemHi, 0.04));
  coat = mix(coat, c1, fillw(mouth, 0.05));
  float rimD = smoothstep(-0.09, -0.005, d) * cov;
  float upper = smoothstep(0.02, 0.55, uv.y);
  coat = mix(coat, c2, rimD * upper * (0.20 + 0.18 * p_heat));
  float fs = frontSat(p_sat, p_fill, length(uv - vec2(0.0, 0.04)));
  return vec4(inked(drain(coat, fs) * (0.92 + 0.10 * p_heat), d), cov);
}`,
});
