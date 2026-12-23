import { defineShape } from '../core/define.ts';

// Geometry shared by the four layers of light.sliding-bamboo-reflection. Every coordinate is the shape
// quad's uv, -1..1. PLAY is fixed for the whole play, so all four layers draw the same grove (or dial).
const HELPERS = `
const float SB_TAU = 6.2831853;
vec4 sbCane(float i, float n, float spread, float girth) {
  float h1 = hash21(vec2(i * 7.13 + 1.7, PLAY * 53.0 + 2.3));
  float h2 = hash21(vec2(i * 3.71 + 4.1, PLAY * 71.0 + 5.9));
  float h3 = hash21(vec2(i * 5.17 + 2.9, PLAY * 37.0 + 8.1));
  float h4 = hash21(vec2(i * 9.31 + 6.3, PLAY * 29.0 + 1.3));
  float pos = n > 1.5 ? (i / (n - 1.0)) * 2.0 - 1.0 : 0.0;
  float r = girth * (0.80 + 0.42 * h2);
  float x = clamp(spread * pos + (h1 - 0.5) * 0.18 * (0.35 + spread), -(0.68 - r), 0.68 - r);
  float top = 0.58 - 0.18 * h3;
  float lean = (h4 - 0.5) * 0.08;
  return vec4(x, r, top, lean);
}
float sbCaneX(vec4 g, float y) {
  return g.x + g.w * (y + 0.7);
}
float sbCaneR(vec4 g, float y) {
  float t = clamp((y + 0.84) / (g.z + 0.84), 0.0, 1.0);
  return g.y * (1.0 - 0.10 * t);
}
float sbNodeY(float k, float i, float joints, float top) {
  float jit = (hash21(vec2(i * 11.3 + k * 2.7 + 0.5, PLAY * 89.0 + 4.2)) - 0.5) * 0.07;
  return mix(-0.72, top - 0.14, (k + 0.5 + jit) / max(joints, 1.0));
}
float sbBorderX(float x) {
  float t = clamp((1.0 - abs(x) - 0.06) / 0.16, 0.0, 1.0);
  return t * t * (3.0 - 2.0 * t);
}
float sbBorderY(float y) {
  float t = clamp((1.0 - abs(y) - 0.05) / 0.15, 0.0, 1.0);
  return t * t * (3.0 - 2.0 * t);
}
float sbNodeBump(float y, float i, float joints, float top) {
  float b = 0.0;
  for (int k = 0; k < 6; k++) {
    float fk = float(k);
    float act = step(fk, floor(joints + 0.5) - 0.5);
    float dy = y - sbNodeY(fk, i, joints, top);
    b += act * exp(-(dy * dy) / 0.0024);
  }
  return min(b, 1.0);
}
float sbBandCurve(float y) {
  return (y * y - 0.30) + 0.10 * sin(y * 5.0 + 1.3);
}
float sbBandCoord(vec2 p, float c, float angle, float bend) {
  return p.x - c + angle * (p.y - 0.05) + bend * sbBandCurve(p.y);
}
float sbBandCount(float bands) {
  return clamp(floor(bands + 0.5), 1.0, 3.0);
}
`;

/** The object layer: jointed bamboo canes, or (dial 1) a round clock dial with hour ticks and rings. */
export const bambooCanes = defineShape({
  name: 'bamboo-grove-dial',
  about: 'A small grove of jointed bamboo canes; dial 1 swaps them for a round clock dial.',
  params: { count: 3, spread: 0.6, girth: 0.1, joints: 4, dial: 0, only: -1 },
  thin: '',
  glsl: `${HELPERS}
vec4 shape(vec2 uv) {
  if (p_dial > 0.5) {
    vec2 q = uv;
    float r = length(q);
    float R = 0.86;
    float dFace = r - R;
    vec3 col = mix(c1, c0, 0.18 + 0.52 * smoothstep(0.18, R, r));
    col *= 0.94 + 0.06 * sin(r * 34.0 - PLAY * 12.0);
    float ang = atan(q.x, q.y + 0.00001);
    float a01 = ang / SB_TAU;
    float f12 = fract(a01 * 12.0 + 0.5) - 0.5;
    float hidx = floor(a01 * 12.0 + 0.5);
    float major = step(abs(mod(hidx, 3.0)), 0.5);
    float perp = r * sin(f12 * 0.5235988);
    float rIn = mix(0.64, 0.57, major);
    float rOut = 0.76;
    float hw = mix(0.016, 0.030, major);
    float tickM = fillw(max(abs(perp) - hw, max(rIn - r, r - rOut)), 0.10);
    col = mix(col, mix(c2, c0, 0.12 + 0.30 * major), tickM);
    float ring1 = fillw(abs(r - 0.47) - 0.010, 0.08);
    float ring2 = fillw(abs(r - 0.31) - 0.007, 0.08);
    col = mix(col, c2, 0.88 * max(ring1, ring2));
    float rimM = fillw(abs(r - (R - 0.046)) - 0.046, 0.10);
    col = mix(col, mix(c2, c0, 0.42), rimM);
    col = mix(col, c0 * 0.70, 0.85 * fillw(abs(r - (R - 0.098)) - 0.007, 0.07));
    col = inked(col, dFace * 2.4);
    return vec4(col, fillw(dFace, 0.14));
  }
  float n = clamp(floor(p_count + 0.5), 2.0, 5.0);
  vec3 col = vec3(0.0);
  float alpha = 0.0;
  for (int i = 0; i < 5; i++) {
    float fi = float(i);
    if (fi < n - 0.5 && (p_only < -0.5 || abs(fi - p_only) < 0.5)) {
      vec4 g = sbCane(fi, n, p_spread, p_girth);
      float y = uv.y;
      float cx = sbCaneX(g, y);
      float rr = sbCaneR(g, y) * (1.0 + 0.15 * sbNodeBump(y, fi, p_joints, g.z));
      float dx = uv.x - cx;
      float uc = clamp(dx / max(rr, 1e-4), -1.0, 1.0);
      float facing = sqrt(max(0.0, 1.0 - uc * uc));
      float dd = max(abs(dx) - rr, max(y - g.z, -0.84 - y));
      float cov = fillw(dd, 0.14);
      if (cov > 0.001) {
        float sideLit = smoothstep(-0.55, 0.45, uc);
        vec3 body = mix(c0, c1, clamp(0.10 + 0.78 * sideLit + 0.16 * facing, 0.0, 1.0));
        float shine = exp(-pow(abs((uc + 0.30) * 2.4), 2.0));
        body = mix(body, c2, 0.20 * shine * facing);
        float ringM = 0.0;
        float grooveM = 0.0;
        for (int k = 0; k < 6; k++) {
          float fk = float(k);
          float actK = step(fk, floor(p_joints + 0.5) - 0.5);
          float dy = y - sbNodeY(fk, fi, p_joints, g.z);
          ringM = max(ringM, fillw(abs(dy) - 0.019, 0.09) * actK);
          grooveM = max(grooveM, fillw(abs(abs(dy) - 0.033) - 0.007, 0.08) * actK);
        }
        body = mix(body, c0 * 0.62, 0.72 * grooveM);
        body = mix(body, c2, 0.82 * ringM * (0.45 + 0.55 * facing));
        float capTop = fillw(abs(y - g.z + 0.016) - 0.012, 0.08);
        float capBot = fillw(abs(y + 0.84 - 0.016) - 0.012, 0.08);
        float capM = clamp(capTop + capBot, 0.0, 1.0) * fillw(abs(dx) - rr * 0.96, 0.16);
        body = mix(body, c2, 0.66 * capM);
        vec3 cc = inked(body, dd * 2.2);
        col = mix(col, cc, cov);
        alpha = max(alpha, cov);
      }
    }
  }
  return vec4(col, alpha);
}`,
});

/** The leaves: leaf sprays on the canes, or (dial 1) the clock hands and centre hub. */
export const bambooLeaves = defineShape({
  name: 'bamboo-leaves-hands',
  about: 'Slender leaf sprays growing from the bamboo canes; dial 1 swaps them for a clock’s hands and hub.',
  params: { count: 3, spread: 0.6, girth: 0.1, joints: 4, dial: 0, frond: 0.42, only: -1 },
  thin: '',
  glsl: `${HELPERS}
vec4 shape(vec2 uv) {
  float n = clamp(floor(p_count + 0.5), 2.0, 5.0);
  if (p_dial > 0.5) {
    vec3 col = vec3(0.0);
    float alpha = 0.0;
    float ah = 2.618 + (PLAY - 0.5) * 0.45 - (U - 0.5) * 0.16;
    float am = 0.524 + (PLAY - 0.5) * 0.38 + (U - 0.5) * 0.62;
    for (int h = 0; h < 2; h++) {
      float ang = h == 0 ? ah : am;
      float len = h == 0 ? 0.40 : 0.61;
      float wb = h == 0 ? 0.058 : 0.042;
      vec2 dir = vec2(sin(ang), cos(ang));
      vec2 nr = vec2(dir.y, -dir.x);
      float t = dot(uv, dir) / len;
      float s = dot(uv, nr);
      float tt = clamp(t, 0.0, 1.0);
      float w = wb * (1.0 - tt) * (0.55 + 0.45 * sin(3.14159 * min(tt * 1.5, 1.0))) + 0.004;
      w = max(w, wb * 0.55 * (1.0 - smoothstep(0.0, 0.22, tt)));
      float dHand = max(abs(s) - w, max(-t * len, (t - 1.0) * len));
      float cov = fillw(dHand, 0.16);
      if (cov > 0.001) {
        vec3 hc = mix(c0, c1, clamp(0.45 + 0.9 * s / max(w, 1e-3), 0.0, 1.0));
        hc = mix(hc, c2, 0.5 * exp(-pow(abs(s / max(0.010, 0.28 * w)), 2.0)) * smoothstep(0.12, 0.35, tt));
        hc = inked(hc, dHand * 3.0);
        col = mix(col, hc, cov);
        alpha = max(alpha, cov);
      }
    }
    float hubD = length(uv) - 0.105;
    float hubCov = fillw(hubD, 0.14);
    vec3 hub = mix(c2, c0, 0.25 + 0.45 * smoothstep(0.0, 0.105, length(uv)));
    hub = mix(hub, c2, 0.85 * fillw(abs(length(uv) - 0.072) - 0.010, 0.08));
    hub = inked(hub, hubD * 2.6);
    col = mix(col, hub, hubCov);
    alpha = max(alpha, hubCov);
    return vec4(col, alpha);
  }
  vec3 col = vec3(0.0);
  float alpha = 0.0;
  for (int i = 0; i < 5; i++) {
    float fi = float(i);
    if (fi < n - 0.5 && (p_only < -0.5 || abs(fi - p_only) < 0.5)) {
      vec4 g = sbCane(fi, n, p_spread, p_girth);
      float side = g.x >= 0.0 ? 1.0 : -1.0;
      if (abs(g.x) < 0.05) side = hash21(vec2(fi * 3.3 + 1.1, PLAY * 19.0)) > 0.5 ? 1.0 : -1.0;
      for (int j = 0; j < 4; j++) {
        float fj = float(j);
        float cluster = floor(fj * 0.5);
        float pair = mod(fj, 2.0);
        float hA = hash21(vec2(fi * 4.3 + fj * 2.7 + 0.6, PLAY * 47.0 + 1.9));
        float hB = hash21(vec2(fi * 6.1 + fj * 3.9 + 1.4, PLAY * 23.0 + 6.7));
        float ay = g.z - 0.06 - 0.22 * cluster - 0.04 * pair;
        vec2 base = vec2(sbCaneX(g, ay), ay);
        float fan = pair > 0.5 ? 0.30 : -0.22;
        float dirAng = (side > 0.0 ? 0.88 : 3.14159 - 0.88) + side * (fan - 0.16 * cluster) + (hA - 0.5) * 0.28;
        vec2 dir = vec2(cos(dirAng), sin(dirAng));
        float bx = (dir.x > 0.0 ? (0.80 - base.x) : (base.x + 0.80)) / max(abs(dir.x), 0.05);
        float by = (dir.y > 0.0 ? (0.80 - base.y) : (base.y + 0.80)) / max(abs(dir.y), 0.05);
        float L = min(p_frond * (1.0 - 0.14 * cluster) * (0.84 + 0.30 * hB), min(bx, by) * 0.80);
        vec2 nr = vec2(-dir.y, dir.x);
        vec2 rel = uv - base;
        float t = dot(rel, dir) / max(L, 1e-3);
        float tt = clamp(t, 0.0, 1.0);
        float s = dot(rel, nr) - side * 0.26 * L * tt * tt;
        float w = 0.098 * p_frond * pow(max(0.0, sin(3.14159 * pow(tt, 0.85))), 0.68) * (0.84 + 0.26 * hA);
        float dleaf = max(abs(s) - w, max(-t * L, (t - 1.0) * L));
        float cov = fillw(dleaf, 0.16);
        if (cov > 0.001) {
          float tw = max(w, 1e-4);
          float shade = clamp(abs(s) / tw, 0.0, 1.0);
          float rib = exp(-pow(abs(s / max(0.010, 0.16 * tw)), 2.0));
          vec3 lc = mix(c1, c0, 0.08 + 0.70 * shade * shade);
          lc = mix(lc, c2, clamp(0.32 * smoothstep(0.52, 1.0, tt) + 0.58 * rib, 0.0, 1.0));
          lc = inked(lc, dleaf * 3.2);
          col = mix(col, lc, cov);
          alpha = max(alpha, cov);
        }
      }
    }
  }
  return vec4(col, alpha);
}`,
});

/** The moving light: pale reflected bands sliding across, bending around the canes or over the dial. */
export const slidingReflection = defineShape({
  name: 'sliding-bamboo-reflection',
  about: 'Pale reflected bands of light sliding across, wrapping bamboo canes or bowing over a clock dial.',
  params: {
    count: 3, spread: 0.6, girth: 0.1, joints: 4, dial: 0,
    bands: 2, gap: 0.62, width: 0.13, angle: 0.12, bend: 0.25, sweep: 0,
    stripLo: -2, stripHi: 2,
  },
  thin: '',
  glsl: `${HELPERS}
vec4 shape(vec2 uv) {
  float stripM = step(p_stripLo, uv.x) * (1.0 - step(p_stripHi, uv.x));
  float w = p_width;
  if (w < 0.0015) return vec4(0.0);
  float nb = sbBandCount(p_bands);
  float soft = step(0.2, EDGE);
  float caneCov = 0.0;
  float face = 1.0;
  float dialCov = 0.0;
  if (p_dial > 0.5) {
    dialCov = fillw(length(uv) - 0.86, 0.14);
  }
  if (p_dial <= 0.5) {
    float n = clamp(floor(p_count + 0.5), 2.0, 5.0);
    for (int i = 0; i < 5; i++) {
      float fi = float(i);
      if (fi < n - 0.5) {
        vec4 g = sbCane(fi, n, p_spread, p_girth);
        float cx = sbCaneX(g, uv.y);
        float rr = sbCaneR(g, uv.y) * (1.0 + 0.15 * sbNodeBump(uv.y, fi, p_joints, g.z));
        float dx = uv.x - cx;
        float cov = fillw(abs(dx) - rr, 0.14);
        float uc = clamp(dx / max(rr, 1e-4), -1.0, 1.0);
        float fc = sqrt(max(0.0, 1.0 - uc * uc));
        if (cov > caneCov) {
          caneCov = cov;
          face = fc;
        }
      }
    }
  }
  vec3 col = vec3(0.0);
  float alpha = 0.0;
  for (int m = 0; m < 3; m++) {
    float fm = float(m);
    float bandOn = step(fm, nb - 0.5);
    float c = p_sweep + fm * p_gap;
    float sx = sbBandCoord(uv, c, p_angle, p_bend);
    float q = sx;
    if (p_dial <= 0.5) q = sx / max(0.30, mix(1.0, face, caneCov));
    float wv = w * sbBorderX(uv.x) * sbBorderY(uv.y);
    float a = 0.0;
    vec3 bc = vec3(0.0);
    float lift = max(caneCov, dialCov);
    if (wv > 0.0008 && bandOn > 0.5) {
      if (soft > 0.5) {
        float coreP = halo(abs(q), wv * 0.55);
        float midP = halo(abs(q), wv * 1.5);
        float wideP = halo(abs(q), wv * 2.6);
        a = clamp(coreP * 0.92 + midP * 0.42 + wideP * 0.16, 0.0, 1.0);
        bc = mix(mix(c0, c1, clamp(0.15 + 0.80 * midP + 0.35 * wideP, 0.0, 1.0)), c2, clamp(coreP * 0.95 + 0.35 * lift * midP, 0.0, 1.0));
        a = clamp(a * (0.55 + 0.60 * lift), 0.0, 1.0);
      } else {
        float ww = wv * mix(0.62, 1.0, lift);
        float bandM = fillw(abs(q) - ww, 0.32);
        float innerM = fillw(abs(q) - ww * 0.42, 0.22);
        float midM = fillw(abs(q) - ww * 0.74, 0.26);
        a = bandM;
        bc = mix(mix(c0, c1, midM), c2, innerM);
        bc = mix(bc, c2, 0.55 * lift * bandM);
      }
      col = mix(col, bc, a);
      alpha = max(alpha, a);
    }
  }
  return vec4(col, alpha * stripM);
}`,
});

/** Highlights: joint glints on the canes or lit dial marks, plus tiny specks riding each band. */
export const jointGlints = defineShape({
  name: 'bamboo-joint-glints',
  about: 'Bright highlights at joints or dial marks where a band crosses, with specks riding the light.',
  params: {
    count: 3, spread: 0.6, girth: 0.1, joints: 4, dial: 0,
    bands: 2, gap: 0.62, width: 0.13, angle: 0.12, bend: 0.25, sweep: 0, glint: 0.55,
  },
  thin: '',
  glsl: `${HELPERS}
vec4 shape(vec2 uv) {
  if (p_width < 0.0015) return vec4(0.0);
  float nb = sbBandCount(p_bands);
  float soft = step(0.2, EDGE);
  float n = clamp(floor(p_count + 0.5), 2.0, 5.0);
  float gs = 0.55 + 0.75 * p_glint;
  vec3 col = vec3(0.0);
  float alpha = 0.0;
  float prox = 0.0;
  for (int m = 0; m < 3; m++) {
    float fm = float(m);
    float c = p_sweep + fm * p_gap;
    float sx = sbBandCoord(uv, c, p_angle, p_bend);
    prox = max(prox, exp(-(sx * sx) / (p_width * p_width * 1.8 + 1e-4)) * step(fm, nb - 0.5));
  }
  if (p_dial <= 0.5) {
    for (int i = 0; i < 5; i++) {
      float fi = float(i);
      if (fi < n - 0.5) {
        vec4 g = sbCane(fi, n, p_spread, p_girth);
        for (int k = 0; k < 6; k++) {
          float fk = float(k);
          float actK = step(fk, floor(p_joints + 0.5) - 0.5);
          float ny = sbNodeY(fk, fi, p_joints, g.z);
          float cx = sbCaneX(g, ny);
          float rr = sbCaneR(g, ny) * 1.14 * gs;
          float ry = 0.036 * gs;
          float dd = length(vec2((uv.x - cx) / max(rr, 1e-4), (uv.y - ny) / max(ry, 1e-4))) - 1.0;
          float ds = dd * ry;
          float lp = 0.0;
          for (int m = 0; m < 3; m++) {
            float fm = float(m);
            float c = p_sweep + fm * p_gap;
            float sx = sbBandCoord(vec2(cx, ny), c, p_angle, p_bend);
            lp = max(lp, exp(-(sx * sx) / (p_width * p_width * 2.0 + 1e-4)) * step(fm, nb - 0.5));
          }
          float lit = fillw(ds, 0.10) * actK * (0.50 + 0.50 * lp);
          if (soft > 0.5) lit = max(lit, (0.24 + 0.62 * lp) * halo(max(ds, 0.0), 0.065 * gs) * actK);
          vec3 gc = mix(c1, c0, clamp(0.2 + 0.8 * lp, 0.0, 1.0));
          col = mix(col, gc, lit);
          alpha = max(alpha, lit);
        }
      }
    }
  } else {
    float r = length(uv);
    float ang = atan(uv.x, uv.y + 0.00001);
    float a01 = ang / SB_TAU;
    float f12 = fract(a01 * 12.0 + 0.5) - 0.5;
    float hidx = floor(a01 * 12.0 + 0.5);
    float major = step(abs(mod(hidx, 3.0)), 0.5);
    float perp = r * sin(f12 * 0.5235988);
    float rIn = mix(0.64, 0.57, major);
    float hw = mix(0.016, 0.030, major);
    float tickD = max(abs(perp) - hw, max(rIn - r, r - 0.76));
    float gate = soft > 0.5 ? smoothstep(0.08, 0.55, prox) : step(0.35, prox);
    float tLit = fillw(tickD, 0.10) * gate;
    if (soft > 0.5) tLit = max(tLit, 0.45 * halo(abs(tickD), 0.05) * prox);
    col = mix(col, mix(c1, c0, prox), tLit);
    alpha = max(alpha, tLit);
    float ringD = min(abs(r - 0.47) - 0.010, abs(r - 0.31) - 0.007);
    float rLit = fillw(ringD, 0.08) * (soft > 0.5 ? smoothstep(0.05, 0.5, prox) : step(0.3, prox));
    col = mix(col, c0, rLit);
    alpha = max(alpha, rLit);
    float hubP = 0.0;
    for (int m = 0; m < 3; m++) {
      float fm = float(m);
      float c = p_sweep + fm * p_gap;
      float sx = sbBandCoord(vec2(0.0, 0.0), c, p_angle, p_bend);
      hubP = max(hubP, exp(-(sx * sx) / (p_width * p_width * 1.6 + 1e-4)) * step(fm, nb - 0.5));
    }
    float sr = length(uv);
    float ang2 = atan(uv.y, uv.x + 0.00001);
    float ray = pow(abs(cos(ang2 * 2.0)), 6.0);
    float reach = gs * (0.05 + 0.14 * hubP) * (0.45 + 0.55 * ray);
    float sd = sr - reach;
    float st = fillw(sd, 0.10) * smoothstep(0.04, 0.4, hubP);
    if (soft > 0.5) st = max(st, 0.65 * halo(max(sd, 0.0), 0.07 * gs) * hubP);
    col = mix(col, c0, st);
    alpha = max(alpha, st);
  }
  for (int s = 0; s < 6; s++) {
    float fs = float(s);
    float bidx = floor(fs * 0.5);
    float act = step(bidx, nb - 0.5);
    float h1 = hash21(vec2(fs * 3.7 + 1.1, PLAY * 41.0 + 7.3));
    float h2 = hash21(vec2(fs * 5.3 + 2.9, PLAY * 67.0 + 3.1));
    float c = p_sweep + bidx * p_gap;
    float yy = mix(-0.70, 0.68, h2);
    float xx = c - p_angle * (yy - 0.05) - p_bend * sbBandCurve(yy) + (h1 - 0.5) * p_width * 1.3;
    float bob = 0.02 * sin(U * 9.0 + h2 * 21.0);
    float tw = 0.5 + 0.5 * sin(U * 19.0 + h1 * 33.0 + c * 4.0);
    float edge = clamp((0.88 - abs(xx)) / 0.12, 0.0, 1.0) * clamp((0.88 - abs(yy + bob)) / 0.12, 0.0, 1.0);
    float sz = 0.019 * (0.6 + 0.65 * h1) * (0.65 + 0.55 * p_glint) * edge;
    float ds = length(uv - vec2(xx, yy + bob)) - sz;
    float sm = fillw(ds, 0.10) * act;
    if (soft > 0.5) sm = max(sm, 0.55 * halo(max(ds, 0.0), sz * 3.6) * tw * act);
    vec3 sc = mix(c1, c0, tw);
    col = mix(col, sc, sm);
    alpha = max(alpha, sm);
  }
  return vec4(col, alpha);
}`,
});

/** Solid round clock-dial body: a coin cut from a circular outline, facing the viewer with real thickness. */
export const dialCoin = {
  kind: 'extrude' as const, depth: 0.16, bevel: 0.025,
  outline: Array.from({ length: 20 }, (_, i) => {
    const a = (i / 20) * Math.PI * 2;
    return [Math.cos(a) * 0.78, Math.sin(a) * 0.78] as const;
  }),
};
