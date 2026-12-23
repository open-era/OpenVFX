import { defineShape } from '../core/define.ts';

// The timber well frame is designed in three dimensions and drawn through the same 30 degree floor view that
// fx.mesh uses: a world point (x right, y up, z away) lands at (x, 0.866 * y + 0.5 * z) on the effect plane.
// `part` picks which piece of the frame this layer draws so the effect can name and recolour each piece alone.
export const wellFrame = defineShape({
  name: 'wooden-well-frame',
  about: 'A timber well frame with crossbeam, pulley wheel and rope, its stone curb, seen obliquely in three dimensions.',
  params: {
    part: 0, lean: 0, pitch: 0, spin: 0, swing: 0, span: 0.92, height: 1.83,
    wellR: 1.25, curbH: 0.42, wheelR: 0.42, timber: 0.26, quadL: 1.75, quadY: 0.8, grain: 0.0,
  },
  glsl: `const float ELEV = 0.8660254;
const float DEP = 0.5;
const float TURN = 6.2831853;
const float TAU2 = 3.14159265;

vec2 lin3(vec3 q) {
  float c = cos(p_lean), s = sin(p_lean);
  float cp = cos(p_pitch), sp = sin(p_pitch);
  float aH = ELEV * cp + DEP * sp;
  float aD = DEP * cp - ELEV * sp;
  return vec2(q.x * c + q.y * s, (q.y * c - q.x * s) * aH + q.z * aD);
}

vec2 off3() {
  float c = cos(p_lean), s = sin(p_lean);
  float cp = cos(p_pitch), sp = sin(p_pitch);
  float aH = ELEV * cp + DEP * sp;
  return vec2(-p_curbH * s, ELEV * p_curbH - p_curbH * c * aH);
}

vec3 frameShift(vec2 S) {
  float c = cos(p_lean), s = sin(p_lean);
  float cp = cos(p_pitch), sp = sin(p_pitch);
  float aH = ELEV * cp + DEP * sp;
  float aD = DEP * cp - ELEV * sp;
  vec2 d = S - off3();
  return vec3(d.x * c - (d.y / aH) * s, d.x * s + (d.y / aH) * c, aD);
}

float faceD(vec3 org, vec3 ex, vec3 ey, vec2 S, out vec2 q, out float la, out float lb) {
  vec2 A = lin3(ex);
  vec2 B = lin3(ey);
  vec2 O2 = off3() + lin3(org);
  float det = A.x * B.y - A.y * B.x;
  vec2 dd = S - O2;
  la = length(A);
  lb = length(B);
  q = vec2(-40.0);
  if (abs(det) < 1e-6) return 1.0;
  q = vec2(B.y * dd.x - B.x * dd.y, A.x * dd.y - A.y * dd.x) / det;
  float d = min(min(q.x, 1.0 - q.x) * la, min(q.y, 1.0 - q.y) * lb);
  return -d;
}

vec2 wheelPt(vec2 S, float Dw, float Hc) {
  float c = cos(p_lean), s = sin(p_lean);
  float cp = cos(p_pitch), sp = sin(p_pitch);
  float aH = ELEV * cp + DEP * sp;
  float aD = DEP * cp - ELEV * sp;
  vec2 d = S - off3() - vec2(0.0, Dw * aD);
  float xl = d.x;
  float hl = d.y / aH;
  vec2 xh = vec2(xl * c - hl * s, xl * s + hl * c);
  return vec2(xh.x, xh.y - Hc);
}

void paint(inout vec4 acc, vec3 rgb, float cov) {
  cov = clamp(cov, 0.0, 1.0);
  acc.rgb = rgb * cov + acc.rgb * (1.0 - cov);
  acc.a = cov + acc.a * (1.0 - cov);
}

float edgeDetail(float la, float lb, float toUv, float k) {
  return clamp(max(la, lb) * toUv * k, 0.06, 0.3);
}

float inkScale(float widthUv) {
  return clamp(0.10 / max(widthUv, 0.02), 1.0, 3.0);
}

vec3 alongX(float w) {
  return vec3(w, 0.0, 0.0);
}

vec3 woodCol(vec2 q, float alongV, float seedv) {
  float al = mix(q.x, q.y, alongV);
  float ac = mix(q.y, q.x, alongV);
  float w = ac * 8.0 + 0.6 * sin(al * 4.5 + seedv * 3.7 + ac * 2.5) + 0.25 * sin(al * 12.0 + seedv * 8.1);
  float line = sin(w * 2.3 + seedv * 4.0);
  vec3 col = mix(c0, c1, smoothstep(0.1, 0.95, line) * 0.52);
  col = mix(col, c1, 0.22 * smoothstep(0.2, 1.0, sin(w * 0.65 + 1.3 + seedv * 2.0)));
  vec2 kp = vec2(0.25 + 0.5 * fract(seedv * 0.31), 0.3 + 0.4 * fract(seedv * 0.57));
  vec2 kd = (q - kp) * vec2(mix(2.6, 1.0, alongV), mix(1.0, 2.6, alongV));
  float kn = length(kd);
  col = mix(col, c1 * 0.72, (1.0 - smoothstep(0.025, 0.075, kn)) * 0.55);
  return col;
}

void wellPart(vec2 S, float toUv, inout vec4 acc) {
  float R = p_wellR;
  float Rm = R * 0.64;
  float Hc = p_curbH;
  float soft = smoothstep(0.2, 0.6, EDGE);
  // soft ground shadow around the well foot
  vec2 sg = vec2(S.x, 2.0 * S.y);
  float ds = (length(sg) - R * 1.18) * 0.72;
  float shCov = fillw(ds * toUv, 0.5);
  paint(acc, mix(c1, c0, 0.22) * 0.34, shCov * mix(1.0, 0.62, soft));

  float Dtop = 2.0 * (S.y - ELEV * Hc);
  float rT = length(vec2(S.x, Dtop));
  // mouth: dark shaft with the far inner wall visible
  if (rT < Rm + 0.1) {
    float Dfar = sqrt(max(0.0, Rm * Rm - S.x * S.x));
    float Hf = (S.y - DEP * Dfar) / ELEV;
    float depth = clamp((Hc - Hf) / 0.95, 0.0, 1.0);
    vec3 col = mix(c1 * 0.48, c1 * 0.08, smoothstep(0.08, 0.95, depth));
    float band = floor(Hf / 0.20);
    float jy = abs(fract(Hf / 0.20 + 0.5) - 0.5);
    float jx = abs(fract(S.x / Rm * 3.0 + band * 0.5 + 0.5) - 0.5);
    float mortar = 1.0 - smoothstep(0.02, 0.10, min(0.5 - jy, (0.5 - jx) * 0.5));
    col = mix(col, c1 * 0.22, mortar * 0.5 * (1.0 - smoothstep(0.6, 0.95, depth)));
    float dIn = (rT - Rm) * 0.72;
    paint(acc, col, fillw(dIn * toUv, 0.4));
  }
  // top ring of cap stones
  float dRing = max(Rm - rT, rT - R) * 0.72;
  if (dRing < 0.12) {
    float ang = atan(Dtop, S.x) / TURN;
    float cell = ang * 12.0;
    float bi = floor(cell + 0.5);
    float f = abs(cell - bi);
    float mortar = 1.0 - smoothstep(0.015, 0.055, 0.5 - f);
    float hb = hash21(vec2(bi + 9.0, 2.3 + floor(p_grain)));
    float rr = clamp((rT - Rm) / max(R - Rm, 0.01), 0.0, 1.0);
    vec3 col = mix(c1, c0, 0.30 + 0.44 * hb);
    col *= 0.76 + 0.34 * (0.5 * (1.0 - rr) + 0.5 * hb);
    float moss = smoothstep(0.55, 0.85, vnoise(vec2(ang * 26.0, rr * 5.0 + 3.0)));
    col = mix(col, c2, 0.58 * smoothstep(0.36, 0.9, hb) + 0.34 * moss);
    col = mix(col, c2, 0.36 * (1.0 - smoothstep(0.0, 0.20, rr)));
    col = mix(col, c1 * 0.74, 0.35 * smoothstep(0.86, 1.0, rr));
    col = mix(col, c1 * 0.42, mortar);
    col = inked(col, dRing * toUv);
    paint(acc, col, fillw(dRing * toUv, 0.3));
  }
  // outer front wall of stone blocks
  float Xc = clamp(S.x, -R, R);
  float sq = sqrt(max(0.0, R * R - Xc * Xc));
  float yb = DEP * (-sq);
  float yt = ELEV * Hc + DEP * (-sq);
  if (S.y > yb - 0.12 && S.y < yt + 0.12 && abs(S.x) < R + 0.1) {
    float dW = -min(min(S.y - yb, yt - S.y), R - abs(S.x));
    if (dW < 0.12) {
      float Hh = clamp((S.y - DEP * (-sq)) / ELEV, 0.0, Hc);
      float v = Hh / Hc;
      float rowH = Hc * 0.5;
      float row = floor(Hh / rowH);
      float fy = abs(fract(Hh / rowH + 0.5) - 0.5);
      float th = atan(-sq, Xc);
      float ta = -th / TAU2;
      float cell = ta * 10.0 + row * 0.5;
      float bi = floor(cell + 0.5);
      float fx = abs(cell - bi);
      float mh = 1.0 - smoothstep(0.015, 0.07, 0.5 - fy);
      float mv = 1.0 - smoothstep(0.02, 0.08, 0.5 - fx);
      float mortar = max(mh, mv);
      float hb = hash21(vec2(bi + 4.0, row * 3.0 + 1.7 + floor(p_grain * 0.5)));
      vec3 col = mix(c1, c0, 0.28 + 0.42 * hb);
      col *= 0.66 + 0.30 * (0.5 - 0.5 * (Xc / R)) + 0.12 * (1.0 - v);
      float moss = smoothstep(0.60, 0.92, vnoise(vec2(ta * 22.0, v * 6.0)));
      col = mix(col, c2, 0.42 * moss * (1.0 - smoothstep(0.05, 0.62, v)) + 0.44 * smoothstep(0.55, 0.95, hb));
      col = mix(col, c1 * 0.40, mortar * 0.85);
      col = inked(col, dW * toUv);
      paint(acc, col, fillw(dW * toUv, 0.25));
    }
  }
}

void postsPart(vec2 S, float toUv, inout vec4 acc) {
  float t = p_timber;
  float baseH = p_curbH;
  float topH = p_curbH + p_height;
  float spn = p_span;
  for (int side = 0; side < 2; side++) {
    float sx = side == 0 ? -1.0 : 1.0;
    vec3 org = vec3(sx * spn - t * 0.5, baseH, -t * 0.5);
    vec3 ex = vec3(t, 0.0, 0.0);
    vec3 ey = vec3(0.0, p_height, 0.0);
    vec2 q; float la; float lb;
    float d = faceD(org, ex, ey, S, q, la, lb);
    if (d < 0.16) {
      float cov = fillw(d * toUv, edgeDetail(la, lb, toUv, 0.35));
      if (cov > 0.002) {
        vec3 col = woodCol(q, 1.0, p_grain + sx * 4.3);
        col *= 0.85 + 0.09 * (1.0 - q.x) + 0.10 * q.y;
        col = mix(col, c2, 0.40 * (1.0 - smoothstep(0.0, 0.12, q.x)));
        col = mix(col, c1, 0.35 * smoothstep(0.86, 1.0, q.x));
        float b1 = 1.0 - smoothstep(0.065, 0.085, q.y);
        float b2 = smoothstep(0.76, 0.777, q.y) * (1.0 - smoothstep(0.89, 0.907, q.y));
        float band = max(b1, b2);
        vec3 iron = mix(c2, c0, 0.22) * (0.78 + 0.26 * (1.0 - q.x));
        vec2 rv = vec2((q.x - 0.5) * la, (q.y - 0.5) * lb);
        float riv = 1.0 - smoothstep(0.014, 0.03, length(rv + vec2(0.0, 0.5 * (0.5 - 0.025) * lb * 0.0)));
        float b1r = (1.0 - smoothstep(0.014, 0.03, length(vec2((q.x - 0.5) * la, (q.y - 0.028) * lb))));
        float b2r = (1.0 - smoothstep(0.014, 0.03, length(vec2((q.x - 0.5) * la, (q.y - 0.835) * lb))));
        iron = mix(iron, c2, 0.5 * max(b1r, b2r));
        col = mix(col, iron, band);
        col = inked(col, d * toUv);
        paint(acc, col, cov);
      }
    }
  }
  for (int side = 0; side < 2; side++) {
    float sx = side == 0 ? -1.0 : 1.0;
    vec2 A = vec2(sx * (spn - t * 0.62), baseH + p_height * 0.50);
    vec2 B = vec2(sx * spn * 0.42, topH - 0.012);
    vec2 dir = normalize(B - A);
    vec2 nrm = vec2(-dir.y, dir.x) * 0.058;
    float zf = -t * 0.5 - 0.03;
    vec3 org = vec3(A.x + nrm.x, A.y + nrm.y, zf);
    vec3 ex = vec3(B.x - A.x, B.y - A.y, 0.0);
    vec3 ey = vec3(-nrm.x * 2.0, -nrm.y * 2.0, 0.0);
    vec2 q; float la; float lb;
    float d = faceD(org, ex, ey, S, q, la, lb);
    if (d < 0.16) {
      float cov = fillw(d * toUv, edgeDetail(la, lb, toUv, 0.4));
      if (cov > 0.002) {
        vec3 col = woodCol(q, 0.0, p_grain + sx * 7.9) * 0.88;
        col = mix(col, c2, 0.30 * (1.0 - smoothstep(0.0, 0.16, q.y)));
        col = mix(col, c1, 0.35 * smoothstep(0.84, 1.0, q.y));
        float p1 = length(vec2((q.x - 0.08) * la, (q.y - 0.5) * lb));
        float p2 = length(vec2((q.x - 0.92) * la, (q.y - 0.5) * lb));
        col = mix(col, c2, 1.0 - smoothstep(0.026, 0.05, min(p1, p2)));
        col = inked(col, d * toUv * inkScale(0.116 * toUv));
        paint(acc, col, cov);
      }
    }
  }
}

void beamPart(vec2 S, float toUv, inout vec4 acc) {
  float t = p_timber;
  float tb = t + 0.03;
  float halfL = p_span * 1.42;
  float H0 = p_curbH + p_height - 0.012;
  float bh = 0.42;
  float H1 = H0 + bh;
  {
    vec3 org = vec3(-halfL, H1, -tb * 0.5);
    vec3 ex = vec3(2.0 * halfL, 0.0, 0.0);
    vec3 ey = vec3(0.0, 0.0, tb);
    vec2 q; float la; float lb;
    float d = faceD(org, ex, ey, S, q, la, lb);
    if (d < 0.14) {
      float cov = fillw(d * toUv, edgeDetail(la, lb, toUv, 0.3));
      if (cov > 0.002) {
        vec3 col = woodCol(q, 0.0, p_grain + 11.3);
        col = mix(col, c0, 0.30);
        col *= 0.88 + 0.16 * (1.0 - q.y);
        col = mix(col, c1, 0.35 * (1.0 - smoothstep(0.0, 0.3, q.y)));
        col = inked(col, d * toUv);
        paint(acc, col, cov);
      }
    }
  }
  {
    vec3 org = vec3(-halfL, H0, -tb * 0.5);
    vec3 ex = vec3(2.0 * halfL, 0.0, 0.0);
    vec3 ey = vec3(0.0, bh, 0.0);
    vec2 q; float la; float lb;
    float d = faceD(org, ex, ey, S, q, la, lb);
    if (d < 0.18) {
      float cov = fillw(d * toUv, edgeDetail(la, lb, toUv, 0.12));
      if (cov > 0.002) {
        vec3 col = woodCol(q, 0.0, p_grain + 6.1);
        col *= 0.85 + 0.15 * q.y;
        col = mix(col, c1, 0.35 * (1.0 - smoothstep(0.0, 0.16, q.y)));
        float xw = mix(-halfL, halfL, q.x);
        float end = min(q.x, 1.0 - q.x);
        col = mix(col, c1 * 0.8, (1.0 - smoothstep(0.015, 0.06, end)) * 0.55);
        float dBand = abs(abs(xw) - halfL * 0.80) - 0.065;
        float band = 1.0 - smoothstep(-0.008, 0.012, dBand);
        vec3 iron = mix(c2, c0, 0.25) * (0.76 + 0.26 * q.y);
        float ry = min(abs(q.y - 0.30), abs(q.y - 0.70));
        float rx = abs(abs(xw) - halfL * 0.80);
        iron = mix(iron, c2, 0.5 * (1.0 - smoothstep(0.018, 0.034, length(vec2(rx, ry * bh)))));
        col = mix(col, iron, band);
        float px = abs(xw) - p_span;
        float pd = length(vec2(px, (q.y - 0.5) * bh));
        col = mix(col, c2, 1.0 - smoothstep(0.035, 0.06, pd));
        col = inked(col, d * toUv);
        paint(acc, col, cov);
      }
    }
  }
}

void pulleyPart(vec2 S, float toUv, inout vec4 acc) {
  float R = p_wheelR;
  float Hc = p_curbH + p_height - R - 0.34;
  float Dw = -0.11;
  {
    vec2 P = wheelPt(S, Dw + 0.13, Hc);
    float r = length(P);
    float d = max(R * 0.76 - r, r - R) * 0.95;
    if (d < 0.12) {
      vec3 col = mix(c1, c0, 0.25) * 0.60;
      col = inked(col, d * toUv);
      paint(acc, col, fillw(d * toUv, 0.25));
    }
  }
  vec2 P = wheelPt(S, Dw, Hc);
  float r = length(P);
  float best = 1e3;
  float along = 0.0;
  float across = 0.0;
  float cs = cos(-p_spin), sn = sin(-p_spin);
  vec2 Q = vec2(P.x * cs - P.y * sn, P.x * sn + P.y * cs);
  for (int k = 0; k < 6; k++) {
    float a = float(k) * 1.0471976;
    float ca = cos(-a), sa = sin(-a);
    vec2 Rk = vec2(Q.x * ca - Q.y * sa, Q.x * sa + Q.y * ca);
    vec2 c = vec2(R * 0.46, 0.0);
    vec2 hh = vec2(R * 0.38, 0.048);
    vec2 dd = abs(Rk - c) - hh;
    float ds = length(max(dd, 0.0)) + min(max(dd.x, dd.y), 0.0);
    if (ds < best) { best = ds; along = Rk.x; across = Rk.y; }
  }
  if (best < 0.14) {
    vec3 col = mix(c0, c1, 0.25 + 0.30 * sin(along * 15.0 + across * 9.0 + p_grain * 4.0));
    col = mix(col, c2, 0.25 * (1.0 - smoothstep(-0.04, 0.01, across)));
    col *= 0.86 + 0.14 * smoothstep(-0.048, 0.048, across);
    col = inked(col, best * 0.95 * toUv * inkScale(0.096 * toUv));
    paint(acc, col, fillw(best * 0.95 * toUv, 0.12));
  }
  {
    float R0 = R * 0.76;
    float d = max(R0 - r, r - R) * 0.95;
    if (d < 0.14) {
      float ang = atan(P.y, P.x);
      float grain = sin(ang * 20.0 + r * 16.0 + p_grain * 4.0);
      vec3 col = mix(c0, c1, smoothstep(0.15, 0.9, grain) * 0.5);
      col = mix(col, c1, 0.25 * smoothstep(0.3, 1.0, sin(ang * 5.0 + r * 20.0 + 2.0)));
      float nx = P.x / R, ny = P.y / R;
      float l = clamp(0.5 - 0.5 * (nx * 0.55 - ny * 0.75), 0.0, 1.0);
      col *= 0.72 + 0.44 * l;
      col = mix(col, c1 * 0.8, 1.0 - smoothstep(0.004, 0.018, abs(r - R0)));
      float hi = smoothstep(0.86, 0.99, r / R) * smoothstep(0.55, 0.95, l);
      col = mix(col, c2, hi * 0.75);
      col = mix(col, c1 * 0.7, 0.4 * smoothstep(0.965, 1.0, r / R));
      col = inked(col, d * toUv);
      paint(acc, col, fillw(d * toUv, 0.25));
    }
  }
  {
    float d = (r - 0.135) * 0.95;
    if (d < 0.1) {
      float nx = P.x / 0.135, ny = P.y / 0.135;
      float l = clamp(0.5 - 0.5 * (nx * 0.55 - ny * 0.75), 0.0, 1.0);
      vec3 col = mix(c1, c0, 0.35 + 0.3 * l);
      col = mix(col, c2, 0.5 * smoothstep(0.82, 1.0, r / 0.135) * l);
      col = inked(col, d * 0.95 * toUv);
      paint(acc, col, fillw(d * 0.95 * toUv, 0.12));
    }
  }
}

void pulleyFront(vec2 S, float toUv, inout vec4 acc) {
  float R = p_wheelR;
  float Hc = p_curbH + p_height - R - 0.34;
  float H0 = p_curbH + p_height;
  for (int side = 0; side < 2; side++) {
    float sx = side == 0 ? -1.0 : 1.0;
    float cx = sx * 0.20;
    vec3 org = vec3(cx - 0.036, Hc, -0.20);
    vec3 ex = alongX(0.072);
    vec3 ey = vec3(0.0, H0 - Hc + 0.025, 0.0);
    vec2 q; float la; float lb;
    float d = faceD(org, ex, ey, S, q, la, lb);
    if (d < 0.14) {
      float cov = fillw(d * toUv, edgeDetail(la, lb, toUv, 0.4));
      if (cov > 0.002) {
        vec3 col = mix(c0, c1, 0.35) * (0.78 + 0.30 * (1.0 - q.x));
        col = mix(col, c1, 0.35 * smoothstep(0.75, 1.0, q.x));
        col = mix(col, c2, 0.40 * (1.0 - smoothstep(0.0, 0.22, q.x)));
        float rd = min(length(vec2((q.x - 0.5) * la, (q.y - 0.06) * lb)), length(vec2((q.x - 0.5) * la, (q.y - 0.56) * lb)));
        col = mix(col, c2, 1.0 - smoothstep(0.016, 0.032, rd));
        col = inked(col, d * toUv * inkScale(0.072 * toUv));
        paint(acc, col, cov);
      }
    }
  }
  vec2 P = wheelPt(S, -0.24, Hc);
  float ca = cos(-p_spin), sa = sin(-p_spin);
  vec2 Q = vec2(P.x * ca - P.y * sa, P.x * sa + P.y * ca);
  {
    vec2 c = vec2(0.19, 0.0);
    vec2 hh = vec2(0.19, 0.045);
    vec2 dd = abs(Q - c) - hh;
    float d = length(max(dd, 0.0)) + min(max(dd.x, dd.y), 0.0);
    if (d < 0.12) {
      vec3 col = mix(c0, c1, 0.30) * (0.78 + 0.26 * smoothstep(-0.045, 0.045, Q.y));
      col = mix(col, c2, 0.45 * (1.0 - smoothstep(-0.04, -0.01, Q.y)));
      col = inked(col, d * 0.95 * toUv * inkScale(0.09 * toUv));
      paint(acc, col, fillw(d * 0.95 * toUv, 0.12));
    }
  }
  {
    float d = (length(Q - vec2(0.38, 0.0)) - 0.085) * 0.95;
    if (d < 0.1) {
      float l = clamp(0.5 - 0.5 * (((Q.x - 0.38) / 0.085) * 0.55 - (Q.y / 0.085) * 0.75), 0.0, 1.0);
      vec3 col = mix(c1, c0, 0.4 + 0.3 * l);
      col = mix(col, c2, 0.5 * smoothstep(0.7, 0.98, length(Q - vec2(0.38, 0.0)) / 0.085) * l);
      col = inked(col, d * 0.95 * toUv);
      paint(acc, col, fillw(d * 0.95 * toUv, 0.12));
    }
  }
  vec2 Pw = wheelPt(S, -0.11, Hc);
  {
    float d = (length(Pw) - 0.062) * 0.95;
    if (d < 0.08) {
      vec3 col = mix(c0, c2, 0.55 + 0.3 * (1.0 - smoothstep(0.0, 0.3, Pw.y / 0.062)));
      col = inked(col, d * 0.95 * toUv);
      paint(acc, col, fillw(d * 0.95 * toUv, 0.1));
    }
  }
}

void ropeLine(inout vec4 acc, vec2 P, vec2 A, vec2 B, float hw, float toUv, float lit) {
  vec2 ab = B - A;
  float lenAB = max(length(ab), 1e-4);
  vec2 dir = ab / lenAB;
  vec2 nrm = vec2(-dir.y, dir.x);
  float tt = clamp(dot(P - A, dir) / lenAB, 0.0, 1.0);
  vec2 cp = A + dir * (tt * lenAB);
  float d = length(P - cp) - hw;
  if (d < 0.10) {
    float across = dot(P - cp, nrm) / hw;
    float along = tt * lenAB;
    float cyl = sqrt(max(0.0, 1.0 - clamp(across * across, 0.0, 1.0)));
    float twist = sin(along * 30.0 - across * 2.6 + p_grain * 3.0);
    vec3 col = mix(c0, c2, 0.30 * smoothstep(0.2, 0.9, twist));
    col *= 0.78 + 0.30 * cyl;
    float hi = smoothstep(0.15, 0.8, across * lit) * cyl;
    col = mix(col, c1, hi * (0.32 + 0.20 * smoothstep(-0.4, 0.6, twist)));
    col = inked(col, d * 0.95 * toUv * inkScale(2.0 * hw * toUv));
    paint(acc, col, fillw(d * 0.95 * toUv, 0.2));
  }
}

void ropeArc(inout vec4 acc, vec2 P, float Rw, float hw, float toUv) {
  float r = length(P);
  float d = max(abs(r - Rw) - hw, -P.y - hw * 0.3);
  if (d < 0.10) {
    float phi = atan(P.y, P.x);
    float across = (r - Rw) / hw;
    float along = phi * Rw;
    float cyl = sqrt(max(0.0, 1.0 - clamp(across * across, 0.0, 1.0)));
    float twist = sin(along * 30.0 - across * 2.6 + p_grain * 3.0);
    vec3 col = mix(c0, c2, 0.30 * smoothstep(0.2, 0.9, twist));
    col *= 0.76 + 0.32 * cyl;
    float hi = smoothstep(0.10, 0.8, across) * cyl;
    col = mix(col, c1, hi * (0.32 + 0.20 * smoothstep(-0.4, 0.6, twist)));
    col = inked(col, d * 0.95 * toUv * inkScale(2.0 * hw * toUv));
    paint(acc, col, fillw(d * 0.95 * toUv, 0.2));
  }
}

void ropePart(vec2 S, float toUv, inout vec4 acc) {
  float R = p_wheelR;
  float Hc = p_curbH + p_height - R - 0.34;
  float Rw = R * 0.985;
  float hw = 0.068;
  float Hend = 0.20;
  vec2 P = wheelPt(S, -0.16, Hc);
  vec2 A = vec2(-Rw + (Hc - Hend) * p_swing, Hend - Hc);
  vec2 B = vec2(-Rw, 0.0);
  ropeLine(acc, P, A, B, hw, toUv, 1.0);
  ropeArc(acc, P, Rw, hw, toUv);
  float Htie = 0.86;
  vec2 C = vec2(Rw, 0.0);
  vec2 D = vec2(Rw, Htie - Hc);
  ropeLine(acc, P, C, D, hw, toUv, -1.0);
  float tieX = p_span - p_timber * 0.48;
  vec2 E = vec2(tieX, Htie - Hc);
  ropeLine(acc, P, D, E, hw, toUv, -1.0);
  float dk = (length(P - E) - hw * 1.9) * 0.95;
  if (dk < 0.1) {
    float tw = sin((P.x - E.x) * 22.0 + (P.y - E.y) * 18.0);
    vec3 col = mix(c0, c2, 0.32 * smoothstep(0.2, 0.9, tw));
    col = mix(col, c1, 0.45 * smoothstep(0.2, 0.9, -(P.y - E.y) / (hw * 1.9)));
    col = inked(col, dk * toUv * inkScale(3.8 * hw * toUv));
    paint(acc, col, fillw(dk * toUv, 0.15));
  }
  for (int k = 0; k < 3; k++) {
    float h = Htie - 0.06 + float(k) * 0.06;
    vec2 a = vec2(p_span - p_timber * 0.56, h - 0.035 - Hc);
    vec2 b = vec2(p_span + p_timber * 0.56, h + 0.045 - Hc);
    ropeLine(acc, P, a, b, hw * 0.85, toUv, 1.0);
  }
}

vec4 shape(vec2 uv) {
  vec2 S = vec2(uv.x * p_quadL, p_quadY + uv.y * p_quadL);
  float toUv = 1.0 / p_quadL;
  vec4 acc = vec4(0.0);
  if (p_part < 0.5) wellPart(S, toUv, acc);
  else if (p_part < 1.5) postsPart(S, toUv, acc);
  else if (p_part < 2.5) beamPart(S, toUv, acc);
  else if (p_part < 3.5) pulleyPart(S, toUv, acc);
  else if (p_part < 4.5) ropePart(S, toUv, acc);
  else pulleyFront(S, toUv, acc);
  return vec4(acc.rgb / max(acc.a, 1e-4), acc.a);
}`,
});

// The ordinary-shape fallback for the mist volume: a few soft curling lobes rising from the well mouth, drawn the
// same way in soft and flat themes.
export const wellMist = defineShape({
  name: 'well-mist-wisp',
  about: 'A soft curling wisp of damp air rising from a well mouth.',
  params: { width: 1, phase: 0 },
  thin: 'width',
  glsl: `vec4 shape(vec2 uv) {
  vec4 acc = vec4(0.0);
  float w = clamp(p_width, 0.05, 2.0);
  for (int i = 0; i < 3; i++) {
    float fi = float(i);
    float ph = U + fi * 0.29;
    float cx = 0.34 * sin(6.2831853 * ph + p_phase + fi * 2.1) * (0.45 + 0.35 * fi);
    float cy = -0.58 + 0.56 * fi + 0.09 * sin(6.2831853 * ph + fi * 2.3 + p_phase);
    float rad = w * (0.34 - 0.055 * fi);
    vec2 rel = uv - vec2(cx, cy);
    float r = length(rel) / rad;
    float dd = (r - 1.0) * rad;
    float cov = fillw(dd, rad);
    if (EDGE > 0.2) {
      cov = max(cov, EDGE * 0.45 * halo(max(dd, 0.0), rad * 1.4));
    }
    vec3 col = mix(c1, c0, smoothstep(0.35, 1.0, r) * 0.62);
    col = mix(col, c1, (1.0 - smoothstep(0.45, 0.95, r)) * 0.2);
    vec2 hl = rel + vec2(0.22, -0.26) * rad;
    col = mix(col, c2, 0.52 * (1.0 - clamp(length(hl) / (rad * 0.55), 0.0, 1.0)));
    float k = clamp(0.10 / max(1.6 * rad, 0.02), 1.0, 2.5);
    col = inked(col, dd * k);
    acc.rgb = col * cov + acc.rgb * (1.0 - cov);
    acc.a = cov + acc.a * (1.0 - cov);
  }
  return vec4(acc.rgb / max(acc.a, 1e-4), acc.a);
}`,
});
