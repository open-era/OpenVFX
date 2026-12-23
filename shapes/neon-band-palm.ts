import { defineShape } from '../core/define.ts';

// Design space: uv is -1..1 across the palm's quad. The trunk stands on uv.y = -0.97 and its crown sits at
// uv (0.0, 0.42). The trunk leans from x = -0.26 at the roots to x = 0 at the crown, with ring scars along it.
const TRUNK = `
const float PALM_Y0 = -0.72;
const float PALM_Y1 = 0.42;
float palmT(float y) { return clamp((y - PALM_Y0) / (PALM_Y1 - PALM_Y0), 0.0, 1.0); }
float palmCx(float t) {
  float k = clamp(t, 0.0, 1.0);
  return -0.26 + 0.26 * pow(k, 1.7) + 0.05 * sin(3.14159 * k);
}
float palmR(float t, float bands, float girth) {
  float k = clamp(t, 0.0, 1.0);
  float r = mix(0.082, 0.048, pow(k, 0.9)) + 0.020 * exp(-7.0 * k);
  r *= 1.0 + 0.085 * (0.5 + 0.5 * cos(6.2831853 * max(bands, 1.0) * k + 0.6));
  return r * girth;
}
`;

/** A leaning palm: a ringed trunk, a crown of arched fronds fanning from the top, and three hanging nuts. */
export const palmTree = defineShape({
  name: 'neon-palm-tree',
  about: 'A ringed palm trunk leaning up to a crown of arched fronds and three hanging nuts, with a neon rim that follows a climbing level and a front wipe that removes it from the top as reveal falls.',
  params: {
    reveal: 1, fronds: 7, reach: 0.76, droop: 0.6, girth: 1, sway: 0.04, phase: 0,
    bands: 8, level: 0, charge: 0, spread: 1.32, breadth: 0.13, leaflets: 8, flare: 0,
  },
  glsl: `${TRUNK}
vec4 shape(vec2 uv) {
  float t = palmT(uv.y);
  float cx = palmCx(t);
  float r = palmR(t, p_bands, p_girth);
  float dxu = uv.x - cx;
  float dxn = dxu / max(r, 1e-4);
  float ridge = 0.5 + 0.5 * cos(6.2831853 * max(p_bands, 1.0) * t + 0.6);
  float d = max(abs(dxu) - r, max(PALM_Y0 - uv.y, uv.y - (PALM_Y1 + 0.035)));
  // Trunk body: lit from the right, ring grooves darker, ring crests catching accent.
  float litT = smoothstep(-0.9, 0.8, dxn);
  vec3 col = mix(c1, c0, 0.16 + 0.64 * litT);
  col *= 0.66 + 0.34 * (0.35 + 0.65 * ridge);
  col = mix(col, c2, 0.34 * smoothstep(0.6, 0.96, ridge) * litT);
  // Neon rim light left by the climbing band.
  float bandY = mix(PALM_Y0, PALM_Y1, p_level);
  float dy = uv.y - bandY;
  float nearBand = exp(-abs(dy) * 8.0) * p_charge;
  float passed = (1.0 - smoothstep(-0.30, 0.05, dy)) * p_charge;
  float edge = smoothstep(-0.055, -0.004, d);
  col = mix(col, mix(c2, c0, 0.35), edge * clamp(0.16 + 0.58 * passed + 0.62 * nearBand, 0.0, 0.9));
  // Crown fronds.
  vec2 C = vec2(0.0, PALM_Y1);
  float nF = clamp(floor(p_fronds + 0.5), 3.0, 8.0);
  for (int i = 0; i < 8; i++) {
    float fi = float(i);
    if (fi < nF - 0.5) {
      float side = (fi / max(nF - 1.0, 1.0)) * 2.0 - 1.0;
      float sc = abs(side);
      float ang = 1.5707963 + side * p_spread + p_sway * sin(p_phase + fi * 1.37) * (0.4 + 0.6 * sc);
      float jitter = 0.94 + 0.12 * hash21(vec2(fi + 1.0, PLAY * 17.0));
      float L = max(p_reach * (0.88 + 0.16 * sc) * jitter, 0.05);
      float droop = p_droop * (0.62 + 0.50 * sc);
      float ca = cos(ang);
      float sa = sin(ang);
      vec2 q = uv - C;
      vec2 pl = vec2(ca * q.x + sa * q.y, -sa * q.x + ca * q.y);
      float A = droop * L;
      float s = clamp(length(pl) / L, 0.0, 1.0);
      for (int k = 0; k < 3; k++) {
        float X = L * s - A * sa * s * s;
        float Y = -A * ca * s * s;
        float dX = L - 2.0 * A * sa * s;
        float dY = -2.0 * A * ca * s;
        float g = (X - pl.x) * dX + (Y - pl.y) * dY;
        float h = dX * dX + dY * dY - 2.0 * A * sa * (X - pl.x) - 2.0 * A * ca * (Y - pl.y);
        s = clamp(s - g / max(h, 0.08 * L * L), 0.0, 1.0);
      }
      float X = L * s - A * sa * s * s;
      float Y = -A * ca * s * s;
      float rx = pl.x - X;
      float ry = pl.y - Y;
      float rS = length(vec2(rx, ry));
      float prof = pow(max(sin(3.14159 * pow(s, 0.85)), 0.0), 0.8) * (1.0 - 0.42 * s);
      float leaf = 0.58 + 0.42 * abs(sin(3.14159 * p_leaflets * s + fi * 1.7 + PLAY * 3.0));
      float w = max(p_breadth * prof * leaf, 0.004);
      float dF = rS - w;
      if (dF < d) {
        d = dF;
        float dX = L - 2.0 * A * sa * s;
        float dY = -2.0 * A * ca * s;
        float tl = max(sqrt(dX * dX + dY * dY), 1e-4);
        float nx = -dY / tl;
        float ny = dX / tl;
        float gy = nx * sa + ny * ca;
        float lat = (rx * nx + ry * ny) / max(rS, 1e-4);
        float sgn = gy >= 0.0 ? 1.0 : -1.0;
        float litF = clamp(0.5 + 0.5 * lat * sgn, 0.0, 1.0);
        vec3 fc = mix(c1, c0, 0.22 + 0.66 * litF);
        fc *= 0.76 + 0.24 * prof;
        float rib = 1.0 - smoothstep(0.0, max(w * 0.28, 0.008), rS);
        fc = mix(fc, c2, 0.72 * rib);
        fc = mix(fc, c0, 0.35 * smoothstep(0.55, 0.95, s) * clamp(0.25 + 0.35 * p_charge, 0.0, 0.6));
        col = fc;
      }
    }
  }
  // Three nuts hanging under the crown.
  vec2 nut1 = C + vec2(-0.078, -0.055);
  vec2 nut2 = C + vec2(-0.005, -0.075);
  vec2 nut3 = C + vec2(0.078, -0.045);
  float dN = min(length(uv - nut1), min(length(uv - nut2), length(uv - nut3))) - 0.048;
  if (dN < d) {
    d = dN;
    vec3 nc = mix(c1, c0, 0.22);
    float sp = 1.0 - smoothstep(0.0, 0.024, length(uv - nut1 - vec2(-0.012, 0.014)));
    nc = mix(nc, c2, 0.65 * sp);
    col = nc;
  }
  // Brief flare over the whole crown when the band arrives.
  float crownHot = p_flare * exp(-length(uv - C) * 2.0);
  col = mix(col, c0, clamp(crownHot * 0.55, 0.0, 0.7));
  // Front wipe: the tree is removed from the top down as p_reveal falls.
  float cutY = mix(-1.14, 1.02, clamp(p_reveal, 0.0, 1.0));
  d = max(d, uv.y - cutY);
  float cov = fillw(d, 0.12) * step(0.0008, p_reveal);
  return vec4(inked(col, d * 2.2), cov);
}`,
});

/** A glowing ribbon winding up the front of the trunk with a bright hoop ring at its leading edge. */
export const palmBand = defineShape({
  name: 'neon-palm-band',
  about: 'A bright neon ribbon spiralling up the front of a palm trunk, its soft halo, and a glowing hoop ring around the trunk at the leading edge.',
  params: { level: 0, turns: 2.4, width: 0.055, glow: 1.1, girth: 1, bands: 8, tail: 0.52, show: 1 },
  glsl: `${TRUNK}
vec4 shape(vec2 uv) {
  float t = palmT(uv.y);
  float cx = palmCx(t);
  float r = palmR(t, p_bands, p_girth);
  float dx = uv.x - cx;
  float th = asin(clamp(dx / max(r, 1e-4), -1.0, 1.0));
  float turns = max(p_turns, 0.2);
  float k = 6.2831853 * turns / (PALM_Y1 - PALM_Y0);
  float dphi = th - 6.2831853 * turns * t;
  dphi = atan(sin(dphi), cos(dphi));
  float perp = abs(r * dphi) / sqrt(1.0 + (r * k) * (r * k));
  float over = max(abs(dx) - r, 0.0);
  float dS = length(vec2(perp, over));
  // Along the strip: 0 at the tail behind the band, 1 at the head.
  float tail = max(p_tail, 0.05);
  float a = (t - (p_level - tail)) / tail;
  float yMask = smoothstep(PALM_Y0 - 0.01, PALM_Y0 + 0.04, uv.y) * (1.0 - smoothstep(PALM_Y1 - 0.01, PALM_Y1 + 0.04, uv.y));
  float env = smoothstep(0.0, 0.14, a) * (1.0 - smoothstep(1.0, 1.03, a)) * yMask;
  float ac = clamp(a, 0.0, 1.0);
  float s = clamp(p_show, 0.0, 1.0);
  float cut = step(0.03, s);
  float wS = p_width * (0.42 + 0.58 * ac) * max(s, 0.05);
  // Hoop ring around the trunk at the head.
  float yh = mix(PALM_Y0, PALM_Y1, p_level);
  float xh = palmCx(p_level);
  float rh = palmR(p_level, p_bands, p_girth);
  vec2 ax = vec2(max(rh * 1.34, 0.012), max(rh * 0.38, 0.010));
  vec2 e = (uv - vec2(xh, yh)) / ax;
  float rho = length(e);
  float gr = length(e / ax) / max(rho, 1e-4);
  float dR = abs(rho - 1.0) / max(gr, 1e-4);
  float wR = p_width * 0.95 * max(s, 0.05);
  float covS = fillw(dS - wS, 0.05) * env * cut;
  float covR = fillw(dR - wR, 0.05) * cut;
  float body = max(covS, covR);
  float soft = smoothstep(0.15, 0.45, EDGE);
  float glowR = wR * (1.8 + 2.2 * p_glow);
  float glowS = wS * (1.8 + 2.2 * p_glow);
  float hS = halo(max(dS - wS * 0.5, 0.0), glowS) * env * 0.62;
  float hR = halo(max(dR - wR * 0.5, 0.0), glowR) * 0.60;
  float border = smoothstep(-1.0, -0.84, uv.y) * (1.0 - smoothstep(0.86, 1.0, uv.y));
  float haloA = clamp(max(hS, hR), 0.0, 1.0) * soft * border;
  float hotS = 1.0 - smoothstep(wS * 0.15, wS * 0.95, dS);
  float hotR = 1.0 - smoothstep(wR * 0.15, wR * 0.95, dR);
  float bodyHot = max(hotS * env * covS, hotR * covR);
  vec3 col = mix(c1, c0, clamp(body * 0.85 + haloA * 0.35, 0.0, 1.0));
  col = mix(col, c2, clamp(bodyHot, 0.0, 1.0) * 0.58);
  float alpha = clamp(max(body, haloA * 0.72), 0.0, 1.0) * mix(cut, s, soft);
  return vec4(col, alpha);
}`,
});

/** Glowing rings left around the trunk where the band has passed, bright at first and dimming behind it. */
export const palmAfterglow = defineShape({
  name: 'neon-palm-afterglow',
  about: 'Six thin glowing rings around the trunk at fixed heights that light up as the band passes each and dim behind it.',
  params: { level: 0, width: 0.032, glow: 1.1, girth: 1, bands: 8, show: 1 },
  glsl: `${TRUNK}
vec4 shape(vec2 uv) {
  float soft = smoothstep(0.15, 0.45, EDGE);
  float s = clamp(p_show, 0.0, 1.0);
  float cut = step(0.03, s);
  float cov = 0.0;
  float haloA = 0.0;
  vec3 csum = vec3(0.0);
  float wsum = 1e-4;
  for (int i = 0; i < 6; i++) {
    float ti = 0.09 + 0.81 * float(i) / 5.0;
    float y = mix(PALM_Y0, PALM_Y1, ti);
    float cx = palmCx(ti);
    float r = palmR(ti, p_bands, p_girth);
    vec2 ax = vec2(max(r * 1.22, 0.012), max(r * 0.36, 0.010));
    vec2 e = (uv - vec2(cx, y - r * 0.03)) / ax;
    float rho = length(e);
    float gr = length(e / ax) / max(rho, 1e-4);
    float dr = abs(rho - 1.0) / max(gr, 1e-4);
    float age = p_level - ti;
    float on = smoothstep(-0.010, 0.015, age) * (1.0 - smoothstep(0.14, 0.80, age));
    float hot = smoothstep(-0.010, 0.012, age) * (1.0 - smoothstep(0.015, 0.13, age));
    float w = p_width * clamp(on * 1.4, 0.0, 1.0) * max(s, 0.05);
    float ci = fillw(dr - w, 0.035) * step(0.02, on) * cut;
    float hi = halo(max(dr - w * 0.4, 0.0), p_width * (4.0 + 6.0 * p_glow)) * on * 0.55;
    vec3 rc = mix(c1, c0, clamp(0.3 + 0.7 * on, 0.0, 1.0));
    rc = mix(rc, c2, hot * 0.55);
    csum += rc * (ci + hi);
    wsum += ci + hi;
    cov = max(cov, ci);
    haloA = max(haloA, hi);
  }
  vec3 col = csum / wsum;
  float border = smoothstep(-1.0, -0.84, uv.y) * (1.0 - smoothstep(0.86, 1.0, uv.y));
  float alpha = clamp(max(cov, haloA * soft * border), 0.0, 1.0) * mix(cut, s, soft);
  return vec4(col, alpha);
}`,
});
