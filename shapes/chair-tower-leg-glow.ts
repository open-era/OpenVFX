// Shapes for light.chair-tower-leg-glow: a tower of stacked chair frames whose seats and backs are glass panes,
// with bright highlights that slide down the four legs of every tier and dim out. Both shapes work in a 3D
// orthographic projection (a yawed, elevated ground view) shared with the 3D leg columns of the effect:
//   screen x = X * cos(yaw) - Y * sin(yaw)
//   screen y = 0.5 * (X * sin(yaw) + Y * cos(yaw)) + 0.866 * Z
// Coordinates are normalised to the quad's reference half-height, so distances are in uv units and the
// theme's fill(), stroke(), halo() and inked() helpers behave as intended.
import { defineShape } from '../core/define.ts';

/** The stacked glass chair panes: translucent shelves with lit edges, a side face and a backrest pane on top. */
export const chairGlassStack = defineShape({
  name: 'chair-glass-stack',
  about: 'A tower of stacked glass chair panes in a three-quarter ground view: c0 primary glass sheen, c1 secondary glass body, c2 accent lit edges.',
  params: {
    yaw: -0.28,
    halfX: 0.5,
    halfY: 0.34,
    height: 0.85,
    tiers: 3,
    slab: 0.02,
    back: 0.12,
    baseY: -0.35,
    lit: 1,
    sheen: 0,
    solid: 0,
  },
  glsl: `
vec4 shape(vec2 uv) {
  float S = clamp(p_solid, 0.0, 1.0);
  float yaw = p_yaw;
  float c = cos(yaw);
  float sn = sin(yaw);
  float nT = max(1.0, floor(p_tiers + 0.5));
  float H = max(p_height, 0.05);
  float th = H / nT;
  float pX = max(p_halfX, 0.02);
  float pY = max(p_halfY, 0.02);
  float slab = max(p_slab, 0.004);
  float backH = max(p_back, 0.01);
  float lit = clamp(p_lit, 0.0, 1.5);
  float baseY = p_baseY;

  vec2 q = uv * vec2(ASPECT, 1.0);
  float xs = q.x;
  float yd = q.y;
  float vy = yd - baseY;

  float gXtop = sqrt(c * c + 4.0 * sn * sn);
  float gYtop = sqrt(sn * sn + 4.0 * c * c);
  float yTop = 0.8660254 * (H + backH) + 0.5 * (pX * abs(sn) + pY * c) + baseY;
  float yBot = baseY - 0.16;
  float bandY = mix(yTop + 0.12, yBot - 0.18, clamp(p_sheen, 0.0, 1.0));
  float band = exp(-pow(abs((yd - bandY) / 0.34), 2.0)) * lit;

  vec3 pm = vec3(0.0);
  float a = 0.0;

  // Backrest pane standing at the far edge of the top tier.
  {
    float Xb = (xs + pY * sn) / c;
    float zb = (vy - 0.5 * (Xb * sn + pY * c)) / 0.8660254;
    float dXb = (abs(Xb) - pX) * c;
    float dZb = max(H - zb, zb - (H + backH)) * 0.8660254;
    float dB = max(dXb, dZb);
    float farB = clamp((zb - H) / backH, 0.0, 1.0);
    if (S > 0.5) {
      vec3 cB = mix(c1, c2, clamp(0.28 + 0.34 * farB + 0.75 * band, 0.0, 1.0));
      cB = inked(cB, dB);
      float aB = fill(dB);
      pm += (1.0 - a) * cB * aB;
      a += (1.0 - a) * aB;
    } else {
      float aB = fill(dB) * (0.34 + 0.36 * band);
      vec3 cB = mix(c1, c2, clamp(0.18 + 0.30 * farB + 0.85 * band, 0.0, 1.0));
      pm += (1.0 - a) * cB * aB;
      a += (1.0 - a) * aB;
      float eB = stroke(dB, 0.016);
      vec3 cE = mix(c2, c0, 0.32 + 0.28 * band);
      pm += (1.0 - a) * cE * eB * 0.85;
      a += (1.0 - a) * eB * 0.85;
    }
  }

  for (int i = 0; i < 5; i++) {
    float fi = float(i);
    if (fi < nT) {
      float zT = (fi + 1.0) * th;
      float zt = zT + slab;
      // Right side face, X = +pX.
      float Yr = (pX * c - xs) / sn;
      float zr = (vy - 0.5 * (pX * sn + Yr * c)) / 0.8660254;
      float dYr = (abs(Yr) - pY) * abs(sn);
      float dZr = max(zT - zr, zr - zt) * 0.8660254;
      float dR = max(dYr, dZr);
      // Front face, Y = -pY.
      float Xf = (xs - pY * sn) / c;
      float zf = (vy - 0.5 * (Xf * sn - pY * c)) / 0.8660254;
      float dXf = (abs(Xf) - pX) * c;
      float dZf = max(zT - zf, zf - zt) * 0.8660254;
      float dF = max(dXf, dZf);
      // Top face, Z = zt.
      float vt = 2.0 * (vy - 0.8660254 * zt);
      float Xt = xs * c + vt * sn;
      float Yt = -xs * sn + vt * c;
      float dXt = (abs(Xt) - pX) / gXtop;
      float dYt = (abs(Yt) - pY) / gYtop;
      float dT = max(dXt, dYt);
      float farT = clamp((Yt + pY) / (2.0 * pY), 0.0, 1.0);
      if (S > 0.5) {
        float aR = fill(dR);
        vec3 cR = inked(mix(c1, c2, 0.35), dR);
        pm += (1.0 - a) * cR * aR;
        a += (1.0 - a) * aR;
        float aF = fill(dF);
        vec3 cF = inked(mix(c2, c0, 0.35), dF);
        pm += (1.0 - a) * cF * aF;
        a += (1.0 - a) * aF;
        float aT = fill(dT);
        vec3 cT = mix(c1, c2, clamp(0.20 + 0.40 * farT + 0.75 * band, 0.0, 1.0));
        cT = inked(cT, dT);
        pm += (1.0 - a) * cT * aT;
        a += (1.0 - a) * aT;
      } else {
        float aR = fill(dR) * 0.55;
        vec3 cR = mix(c1, c2, 0.25);
        pm += (1.0 - a) * cR * aR;
        a += (1.0 - a) * aR;
        float aF = fill(dF) * 0.85;
        vec3 cF = mix(c2, c0, clamp(0.42 + 0.32 * band, 0.0, 1.0));
        pm += (1.0 - a) * cF * aF;
        a += (1.0 - a) * aF;
        float aT = fill(dT) * (0.30 + 0.42 * band);
        vec3 cT = mix(c1, c0, 0.34 + 0.32 * farT);
        cT = mix(cT, c2, clamp(0.22 + 0.70 * band, 0.0, 1.0));
        pm += (1.0 - a) * cT * aT;
        a += (1.0 - a) * aT;
        float eT = stroke(dT, 0.017);
        vec3 cE = mix(c2, c0, 0.38 + 0.25 * band);
        pm += (1.0 - a) * cE * eT * 0.9;
        a += (1.0 - a) * eT * 0.9;
      }
    }
  }
  return vec4(a > 1e-4 ? pm / a : vec3(0.0), clamp(a, 0.0, 1.0));
}`,
});

/** Bright highlights that travel down the four legs of each stacked tier and dim out, with a soft bloom. */
export const chairLegGlow = defineShape({
  name: 'chair-leg-glow',
  about: 'Highlights sliding down the legs of a chair tower and dimming out: c0 core hot head, c1 primary glowing body, c2 accent outer bloom and tail.',
  params: {
    yaw: -0.28,
    spread: 0.4,
    height: 0.8,
    tiers: 3,
    legR: 0.08,
    baseY: -0.35,
    start: 0.05,
    travel: 0.45,
    stagger: 0.12,
    glow: 1,
    solid: 0,
  },
  glsl: `
vec4 shape(vec2 uv) {
  float S = clamp(p_solid, 0.0, 1.0);
  float c = cos(p_yaw);
  float sn = sin(p_yaw);
  float nT = max(1.0, floor(p_tiers + 0.5));
  float H = max(p_height, 0.05);
  float th = H / nT;
  float s = max(p_spread, 0.02);
  float legR = max(p_legR, 0.004);
  float rHot = legR * 0.62;
  float rBody = legR * (1.45 + 0.45 * p_glow);
  float rOuter = legR * (2.30 + 0.90 * p_glow);
  float life = max(p_travel, 0.06);

  vec2 q = uv * vec2(ASPECT, 1.0);
  float xs = q.x;
  float yd = q.y;

  float sumOuter = 0.0;
  float sumBody = 0.0;
  float sumHot = 0.0;
  float bestD = 1e3;
  float bestEnv = 0.0;
  float bestHot = 0.0;

  for (int i = 0; i < 5; i++) {
    float fi = float(i);
    if (fi < nT) {
      float z0 = fi * th;
      float z1 = z0 + th;
      for (int ci = 0; ci < 4; ci++) {
        float sx = (ci == 0 || ci == 3) ? 1.0 : -1.0;
        float sy = (ci < 2) ? 1.0 : -1.0;
        float X = sx * s;
        float Y = sy * s;
        float cx = X * c - Y * sn;
        float gy = 0.5 * (X * sn + Y * c) + p_baseY;
        float yBot = gy + 0.8660254 * z0;
        float yTop = gy + 0.8660254 * z1;
        float jit = hash21(vec2(float(ci) + 1.7, fi * 3.1 + 0.5) + floor(SEED * 89.0)) * 0.07;
        float delay = (sy > 0.0 ? 0.055 : 0.0) + jit;
        float startT = p_start + (nT - 1.0 - fi) * p_stagger + delay;
        float g = (T - startT) / life;
        if (g > 0.0 && g < 1.0) {
          float head = 1.0 - g;
          float env = smoothstep(0.0, 0.10, g) * pow(1.0 - g, 1.35);
          env *= (sy > 0.0 ? 0.72 : 1.0);
          float yHead = mix(yBot, yTop, head);
          float yA = max(yBot, yHead - 0.10 * 0.8660254 * th);
          float yB = min(yTop, yHead + 0.92 * 0.8660254 * th);
          float cy = clamp(yd, yA, yB);
          float d = length(vec2(xs - cx, yd - cy));
          float tt = clamp((yd - yBot) / max(0.8660254 * th, 1e-4), 0.0, 1.0);
          float along = exp(-abs(tt - head) / (tt > head ? 0.26 : 0.10));
          float e = env * along;
          sumOuter += e * halo(max(d, 0.0), rOuter);
          sumBody += e * halo(max(d, 0.0), rBody);
          float hot = clamp(1.0 - abs(tt - head) / 0.22, 0.0, 1.0);
          sumHot += env * hot * halo(max(d, 0.0), rHot * 2.4);
          float dcap = d - rHot * (0.72 + 0.40 * hot);
          if (dcap < bestD) {
            bestD = dcap;
            bestEnv = env * along;
            bestHot = env * hot;
          }
        }
      }
    }
  }

  if (S > 0.5) {
    float cov = fillw(bestD, 0.25);
    vec3 col = mix(c2, c1, clamp(bestEnv * 1.3, 0.0, 1.0));
    col = mix(col, c0, clamp(bestHot * 2.1, 0.0, 1.0));
    col = inked(col, bestD);
    return vec4(col, cov);
  }
  float a = 1.0 - exp(-(sumOuter * 0.60 + sumBody * 1.15 + sumHot * 2.2));
  vec3 col = mix(c2, c1, clamp(sumBody * 1.5 + sumHot * 1.1, 0.0, 1.0));
  col = mix(col, c0, clamp(sumHot * 2.8, 0.0, 1.0));
  return vec4(col, clamp(a, 0.0, 1.0));
}`,
});
