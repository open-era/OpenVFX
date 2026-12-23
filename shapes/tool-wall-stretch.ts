import { defineShape } from '../core/define.ts';

// Tool silhouettes and the 3D projection shared by the hanging tools and their cast shadows.
// Wall coordinates: w = uv + vec2(0, 0.67), where w.y = 0 is the floor line and 1 wall radius is 2.5 units.
const TOOL_KIT = `float sdBoxR(vec2 p, vec2 b, float r) {
  vec2 q = abs(p) - b + r;
  return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - r;
}
float sdSeg(vec2 p, vec2 a, vec2 b, float r) {
  vec2 pa = p - a;
  vec2 ba = b - a;
  float h = clamp(dot(pa, ba) / dot(ba, ba), 0.0, 1.0);
  return length(pa - ba * h) - r;
}
float sawSdf(vec2 q) {
  float along = clamp((0.11 - q.y) / 0.36, 0.0, 1.0);
  float xr = mix(0.086, 0.040, along);
  float tip = (0.5 - abs(fract((q.y + 0.25) * 11.0) - 0.5)) * 2.0;
  float blade = max(q.x - (xr + 0.023 * tip), max(-0.072 - q.x, max(q.y - 0.11, -0.25 - q.y)));
  float handle = max(sdBoxR(q - vec2(0.015, 0.168), vec2(0.10, 0.072), 0.036), -(length(q - vec2(0.035, 0.170)) - 0.036));
  return min(blade, handle);
}
float hammerSdf(vec2 q) {
  float handle = sdBoxR(q - vec2(0.0, -0.045), vec2(0.028, 0.19), 0.024);
  handle = min(handle, length(q - vec2(0.0, -0.232)) - 0.036);
  float head = sdBoxR(q - vec2(0.0, 0.185), vec2(0.105, 0.042), 0.018);
  float face = sdBoxR(q - vec2(-0.118, 0.185), vec2(0.034, 0.052), 0.014);
  float claw = min(sdSeg(q, vec2(0.085, 0.185), vec2(0.155, 0.130), 0.030), sdSeg(q, vec2(0.155, 0.130), vec2(0.132, 0.062), 0.017));
  return min(min(handle, head), min(face, claw));
}
float wrenchSdf(vec2 q) {
  float handle = sdBoxR(q - vec2(0.0, -0.012), vec2(0.019, 0.145), 0.016);
  float ring = abs(length(q - vec2(0.0, -0.175)) - 0.038) - 0.014;
  float jaw = length(q - vec2(0.0, 0.135)) - 0.068;
  float notch = sdBoxR(q - vec2(0.0, 0.208), vec2(0.029, 0.070), 0.004);
  return min(min(handle, ring), max(jaw, -notch));
}
float driverSdf(vec2 q) {
  float grip = sdBoxR(q - vec2(0.0, 0.100), vec2(0.050, 0.080), 0.038);
  float collar = sdBoxR(q - vec2(0.0, 0.022), vec2(0.030, 0.020), 0.012);
  float shaft = sdBoxR(q - vec2(0.0, -0.070), vec2(0.014, 0.090), 0.008);
  float tip = sdBoxR(q - vec2(0.0, -0.155), vec2(0.030, 0.022), 0.006);
  return min(min(grip, collar), min(shaft, tip));
}
float toolX(int i, float spread) {
  float bx = 0.16;
  if (i == 0) bx = -0.76;
  else if (i == 1) bx = -0.39;
  else if (i == 2) bx = -0.03;
  return -0.3 + (bx + 0.3) * spread;
}
float toolY(int i) {
  if (i == 0) return 0.507;
  if (i == 1) return 0.507;
  if (i == 2) return 0.551;
  return 0.581;
}
float toolSdf(int i, vec2 q) {
  if (i == 0) return sawSdf(q);
  if (i == 1) return hammerSdf(q);
  if (i == 2) return wrenchSdf(q);
  return driverSdf(q);
}
`;

export const workWall = defineShape({
  name: 'tool-wall-planks',
  about: 'A wall of horizontal timber planks raked by a warm pool of lamplight.',
  params: { rows: 7, grain: 1, lx: -0.26, ly: 1.06, pool: 1.95 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 w = uv + vec2(0.0, 0.67);
  float frame = max(max(-0.94 - uv.x, uv.x - 0.94), max(-0.67 - uv.y, uv.y - 0.85));
  float span = 1.54;
  float course = w.y * p_rows / span;
  float row = floor(course);
  float fy = fract(course);
  float seam = min(fy, 1.0 - fy) * span / p_rows;
  float seed = hash21(vec2(row + 0.5, p_grain));
  float warp = vnoise(vec2(w.x * 1.8 + seed * 5.0, row * 2.7 + p_grain));
  float grain = vnoise(vec2(w.x * 3.4 + seed * 7.0, (w.y + warp * 0.045) * 44.0 + seed * 13.0));
  float streak = vnoise(vec2(w.x * 8.0 + seed * 3.0, w.y * 96.0 + warp * 8.0));
  float bevel = smoothstep(0.0, 0.032, seam);
  vec2 dl = (w - vec2(p_lx, p_ly)) * vec2(0.95, 1.06);
  float pool = 1.0 - smoothstep(p_pool * 0.10, p_pool, length(dl));
  float lit = 0.44 + 0.56 * pool;
  vec3 base = mix(c1, c0, 0.20 + 0.34 * lit);
  base = mix(base, c2, 0.13 + 0.27 * pool + 0.13 * seed);
  float tone = (0.58 + 0.32 * lit) * (0.72 + 0.19 * bevel + 0.17 * grain) * (0.95 + 0.05 * streak);
  vec3 col = base * tone;
  col *= 0.63 + 0.37 * smoothstep(0.003, 0.015, seam);
  col += c0 * 0.07 * smoothstep(0.0, 0.02, seam) * (1.0 - smoothstep(0.025, 0.06, seam)) * lit;
  return vec4(inked(col, frame * 2.2), fillw(frame, 0.11));
}`,
});

export const hangingTools = defineShape({
  name: 'tool-rail-tools',
  about: 'A peg rail carrying a hand saw, claw hammer, open wrench and screwdriver in lamplight.',
  params: { lx: -0.26, ly: 1.06, spread: 1, count: 4, grain: 1 },
  glsl: `${TOOL_KIT}
vec4 shape(vec2 uv) {
  vec2 w = uv + vec2(0.0, 0.67);
  float frame = max(max(-0.932 - uv.x, uv.x - 0.932), max(-0.665 - uv.y, uv.y - 0.842));
  float wallMask = fillw(frame, 0.1);
  if (wallMask < 0.002) return vec4(0.0);
  vec3 col = vec3(0.0);
  float cov = 0.0;
  float dRail = sdBoxR(w - vec2(0.0, 0.848), vec2(0.935, 0.034), 0.016);
  float rg = 0.5 + 0.5 * sin(w.x * 21.0 + p_grain * 5.0 + 2.0 * vnoise(vec2(w.x * 2.6, w.y * 16.0)));
  vec3 rail = mix(c1, c0, 0.30 + 0.28 * rg) * (0.66 + 0.30 * rg);
  rail *= 0.82 + 0.28 * smoothstep(0.815, 0.882, w.y);
  float ca = fillw(dRail, 0.08);
  col = mix(col, inked(rail, dRail * 4.0), ca);
  cov = max(cov, ca);
  for (int i = 0; i < 4; i++) {
    if (float(i) < p_count) {
      vec2 pc = vec2(toolX(i, p_spread), 0.822);
      float dPeg = length(w - pc) - 0.026;
      float pa = fillw(dPeg, 0.08);
      vec3 peg = mix(c1, c0, 0.42) * 0.85;
      peg = mix(peg, c2, 0.4 * (1.0 - smoothstep(-0.02, 0.01, w.y - 0.822)));
      col = mix(col, inked(peg, dPeg * 5.0), pa);
      cov = max(cov, pa);
    }
  }
  for (int i = 0; i < 4; i++) {
    if (float(i) < p_count) {
      vec2 c = vec2(toolX(i, p_spread), toolY(i));
      vec2 q = w - c;
      vec2 ql = q / 1.3;
      float d = toolSdf(i, ql) * 1.3;
      float ta = fillw(d, 0.08);
      float dir = c.x > p_lx ? 1.0 : -1.0;
      float wide = i == 0 ? 0.11 : (i == 1 ? 0.13 : (i == 2 ? 0.07 : 0.05));
      float lit = clamp(0.5 - 0.5 * (ql.x / wide) * dir, 0.0, 1.0);
      float near = clamp(1.12 - 0.34 * length(c - vec2(p_lx, p_ly)), 0.68, 1.15);
      vec3 steel = mix(mix(c1, c0, 0.20 + 0.45 * lit), c2, 0.28 + 0.34 * lit) * (0.70 + 0.36 * lit);
      vec3 wood = mix(c1, c0, 0.18 + 0.30 * lit) * (0.62 + 0.34 * lit);
      wood *= 0.92 + 0.08 * sin(ql.x * 68.0 + ql.y * 11.0 + float(i) * 2.0);
      vec3 cc = steel;
      if (i == 0) {
        cc = ql.y > 0.112 ? wood : steel;
        if (ql.y < 0.11 && ql.x > 0.050) cc = mix(cc, c2, 0.55);
      } else if (i == 1) {
        cc = ql.y > 0.128 ? steel : wood;
        if (ql.y > 0.128 && ql.y < 0.165 && ql.x < 0.02) cc = mix(cc, c2, 0.4);
      } else if (i == 2) {
        cc = steel;
        if (ql.y < 0.10 && abs(ql.x) < 0.006) cc *= 0.68;
        if (length(ql - vec2(0.0, -0.175)) < 0.03) cc = mix(cc, c1, 0.55);
      } else {
        cc = ql.y > 0.012 ? mix(c2, c0, 0.36 + 0.44 * lit) * (0.70 + 0.32 * lit) : steel;
        if (ql.y > 0.012) cc *= 0.86 + 0.14 * cos(ql.x * 92.0);
      }
      cc *= near;
      col = mix(col, inked(cc, d * 3.5), ta);
      cov = max(cov, ta);
    }
  }
  return vec4(col, cov * wallMask);
}`,
});

export const toolCast = defineShape({
  name: 'tool-shadow-cast',
  about: 'Tool silhouettes projected across the planks from a sliding low lamp, with a soft penumbra.',
  params: { lx: -0.26, ly: 1.06, zL: 1.6, spread: 1, standoff: 0.16, lean: 1, count: 4, softness: 0.03,
    tone: 0.3, rows: 7, grain: 1, fringe: 0 },
  glsl: `${TOOL_KIT}
float castOne(int i, vec2 w, vec2 L, float zL, float standoff, float lean, float spread) {
  float cx = toolX(i, spread);
  float cy = toolY(i);
  float zf = 0.41;
  float lf = 0.60;
  if (i == 0) { zf = 0.69; lf = 0.95; }
  else if (i == 1) { zf = 1.0; lf = 1.15; }
  else if (i == 2) { zf = 0.56; lf = 0.85; }
  float z0 = standoff * zf;
  float slope = standoff * lf * lean;
  float wy = w.y - L.y;
  float py = cy - L.y;
  float a = zL - z0;
  float den = wy * slope - zL;
  if (den > -0.001) return 9.0;
  float qy = (zL * py - wy * a) / den;
  float depth = a + slope * qy;
  if (depth < 0.015) return 9.0;
  float scale = zL / depth;
  float qx = (w.x - L.x) * depth / zL - (cx - L.x);
  return toolSdf(i, vec2(qx, qy) / 1.3) * 1.3 * scale;
}
vec4 shape(vec2 uv) {
  vec2 w = uv + vec2(0.0, 0.67);
  float frame = max(max(-0.925 - uv.x, uv.x - 0.925), max(-0.66 - uv.y, uv.y - 0.838));
  vec2 L = vec2(p_lx, p_ly);
  float d = 9.0;
  for (int i = 0; i < 4; i++) {
    if (float(i) < p_count) {
      d = min(d, castOne(i, w, L, p_zL, p_standoff, p_lean, p_spread));
    }
  }
  float span = 1.54;
  float course = w.y * p_rows / span;
  float row = floor(course);
  float fy = fract(course);
  float seam = min(fy, 1.0 - fy) * span / p_rows;
  float seed = hash21(vec2(row + 0.5, p_grain));
  float grain = vnoise(vec2(w.x * 3.4 + seed * 7.0, w.y * 44.0 + seed * 13.0));
  float bevel = smoothstep(0.0, 0.032, seam);
  vec3 wood = mix(c0, c1, 0.22 + 0.24 * seed) * (0.76 + 0.24 * bevel + 0.16 * grain);
  float mask = fillw(frame, 0.09);
  float soft = p_softness * (0.62 + 0.58 * clamp(w.y, 0.0, 1.5));
  if (p_fringe > 0.5) {
    float wide = mix(fillw(d - p_softness * 0.65, 0.08), 1.0 - smoothstep(-soft * 1.9, soft * 1.9, d), EDGE);
    vec3 tone = mix(c1, c0, 0.26 + 0.25 * seed) * min(0.8, p_tone * 1.72);
    tone *= 0.80 + 0.20 * bevel + 0.12 * grain;
    return vec4(tone, mask * wide);
  }
  float core = mix(fillw(d, 0.07), 1.0 - smoothstep(-soft * 0.72, soft * 0.55, d), EDGE);
  return vec4(wood * p_tone, mask * core);
}`,
});

export const floorSpill = defineShape({
  name: 'tool-floor-spill',
  about: 'A grounded pool of contact shadow and warm lamp spill along the foot of the wall.',
  params: { lamp: 0, warm: 0.5, tone: 0.3 },
  glsl: `vec4 shape(vec2 uv) {
  float r = length(uv);
  float mask = fillw(r - 0.88, 0.3);
  vec2 sp = (uv - vec2(clamp(p_lamp, -0.68, 0.68), -0.28)) * vec2(0.92, 1.25);
  float glow = 1.0 - smoothstep(0.05, 0.95, length(sp));
  vec3 shade = mix(c0, c1, 0.25 + 0.25 * uv.y) * p_tone * (0.62 - 0.22 * clamp(uv.y + 0.08, -1.0, 0.0));
  vec3 warm = mix(c0, c1, 0.45 + 0.35 * glow) * (0.95 + 0.26 * glow);
  vec3 col = mix(shade, warm, clamp(p_warm, 0.0, 1.0) * 0.86 * glow);
  return vec4(col, mask);
}`,
});
