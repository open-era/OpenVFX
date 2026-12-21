import { defineShape } from '../core/define.ts';

// The dish centre in shape uv coordinates. The petals hinge around it, the pedestal sits under it,
// and the feed mast rises from it to the focus above the rim.
const CENTRE_Y = '0.10';

/** Hinged reflector panels that fold upright into a bud and splay open into a tilted dish. */
export const dishPetals = defineShape({
  name: 'dish-petals',
  about: 'Radially hinged reflector panels unfolding from an upright bud into a tilted parabolic dish with ribs and rim.',
  params: { open: 0, panels: 6, squash: 0.62, phase: 0, frost: 0, fold: 1.12 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 q = uv - vec2(0.0, ${CENTRE_Y});
  float N = clamp(floor(p_panels + 0.5), 4.0, 8.0);
  float S = max(p_squash, 0.15);
  float R = 0.80;
  float r0 = 0.085;
  float rhub = 0.20;
  float tanHalf = tan(3.14159265 / N) * 0.97;

  float bestD = 1e3;
  vec3 paint = c0;
  for (int i = 0; i < 8; i++) {
    float fi = float(i);
    if (fi < N - 0.5) {
      float st = 0.5 - 0.5 * cos(fi * 2.399 + 0.6);
      float oi = clamp(p_open * 1.22 - 0.22 * st, 0.0, 1.0);
      float beta = p_fold * (1.0 - oi);
      float cb = cos(beta);
      float sb = sin(beta);
      float phi = p_phase + fi * 6.2831853 / N;
      float cs = cos(phi);
      float sn = sin(phi);
      vec2 ar = vec2(cs * cb, S * sn * cb + sb);
      vec2 at = vec2(-sn, S * cs);
      float det = ar.x * at.y - at.x * ar.y;
      if (abs(det) > 0.055) {
        vec2 h0 = vec2(cs, S * sn) * r0;
        vec2 dv = q - h0;
        float a = (dv.x * at.y - dv.y * at.x) / det;
        float t = (ar.x * dv.y - ar.y * dv.x) / det;
        float s = r0 + a;
        float pn = clamp(a / max(R - r0, 1e-3), 0.0, 1.0);
        float bend = mix(0.50, 1.0, oi);
        float hw = s * tanHalf * bend * (0.86 + 0.14 * pn);
        float dSide = abs(t) - hw;
        float dRim = s - sqrt(max(R * R - t * t, 0.0));
        float dIn = -a;
        float d = max(max(dSide, dRim), dIn);
        if (d < bestD) {
          bestD = d;
          float edgeN = clamp(abs(t) / max(hw, 1e-4), 0.0, 1.0);
          vec3 col = mix(c1, c0, smoothstep(0.0, 1.0, 0.20 + 0.80 * pn));
          col = mix(col, c0, 0.30 * smoothstep(0.55, 1.0, edgeN));
          float ridge = 1.0 - smoothstep(0.0, 0.030, abs(t));
          col = mix(col, c2, 0.55 * ridge * smoothstep(0.05, 0.30, pn));
          float rimBand = smoothstep(-0.075, -0.018, dRim);
          col = mix(col, c2, 0.74 * rimBand);
          float edgeBand = smoothstep(-0.045, -0.012, dSide) * step(0.15, pn);
          col = mix(col, c2, 0.34 * edgeBand);
          if (p_frost > 0.001) {
            float fn = fbm(q * 6.0 + vec2(fi * 1.7, 0.4));
            float frost = p_frost * (0.30 + 0.70 * smoothstep(0.34, 0.72, fn));
            col = mix(col, c2, 0.62 * frost);
          }
          paint = col;
        }
      }
    }
  }

  // Central hub over the hinge roots.
  vec2 hq = vec2(q.x, q.y / S);
  float hr = length(hq);
  float hubD = hr - rhub;
  vec3 hubPaint = mix(c1, c0, smoothstep(0.0, rhub, hr));
  hubPaint = mix(hubPaint, c2, 1.0 - smoothstep(0.0, 0.045, abs(hubD + 0.042)));
  hubPaint = mix(hubPaint, c2, 1.0 - smoothstep(0.0, 0.040, hr));
  if (hubD < 0.0 || hubD < bestD) {
    if (hubD < 0.0 || bestD > 0.0) {
      paint = hubPaint;
      bestD = hubD;
    }
  }

  float dd = bestD * 1.8;
  return vec4(inked(paint, dd), fill(dd));
}`,
});

/** Pedestal column, base foot and swivel collar sitting under the dish hub. */
export const dishPedestal = defineShape({
  name: 'dish-pedestal',
  about: 'Flared pedestal column, wide base foot and swivel collar holding the unfolding dish.',
  params: { open: 0 },
  glsl: `vec4 shape(vec2 uv) {
  float yt = -0.05;
  float yb = -0.47;
  float k = clamp((yt - uv.y) / (yt - yb), 0.0, 1.0);
  float hw = mix(0.065, 0.135, k);
  float dCol = max(abs(uv.x) - hw, max(uv.y - yt, yb - uv.y));

  float yf = uv.y + 0.515;
  float footW = mix(0.30, 0.22, clamp((yf + 0.055) / 0.11, 0.0, 1.0));
  float dFoot = max(abs(uv.x) - footW, abs(yf) - 0.055);

  vec2 cv = vec2(uv.x / 0.15, (uv.y + 0.025) / 0.085);
  float cLen = length(cv);
  float dCollar = (cLen - 1.0) * 0.085;

  float d = min(min(dCol, dFoot), dCollar);

  vec3 col = mix(c1, c0, smoothstep(-0.17, 0.17, uv.x));
  float band = 1.0 - smoothstep(0.0, 0.030, abs(abs(uv.x) - max(hw - 0.045, 0.0)));
  col = mix(col, c2, 0.45 * band * step(uv.y, yt) * step(yb, uv.y));
  col = mix(col, c2, 0.55 * smoothstep(-0.045, -0.010, dCol));

  vec3 footCol = mix(c1, c0, smoothstep(-0.30, 0.30, uv.x));
  footCol = mix(footCol, c2, 0.62 * smoothstep(-0.040, -0.010, dFoot));

  vec3 collarCol = mix(c0, c1, smoothstep(0.0, 0.6, cLen));
  collarCol = mix(collarCol, c2, 0.85 * smoothstep(0.72, 0.98, cLen));

  vec3 paint = col;
  if (dFoot < 0.0) paint = footCol;
  if (dCollar < 0.0) paint = collarCol;

  float dd = d * 2.4;
  return vec4(inked(paint, dd), fill(dd));
}`,
});

/** Telescoping feed mast and receiver horn that rise from the hub to the focus as the dish opens. */
export const dishFeed = defineShape({
  name: 'dish-feed',
  about: 'Telescoping central feed mast topped by a small receiver horn above the dish.',
  params: { open: 0, top: 0.66 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 c = vec2(0.0, ${CENTRE_Y});
  float eo = smoothstep(0.0, 1.0, clamp(p_open, 0.0, 1.0));
  vec2 F = vec2(0.0, mix(0.22, p_top, eo));

  vec2 pa = uv - c;
  vec2 ba = F - c;
  float h = clamp(dot(pa, ba) / max(dot(ba, ba), 1e-5), 0.0, 1.0);
  float rodR = mix(0.024, 0.034, eo);
  float dRod = length(pa - ba * h) - rodR;

  float hs = mix(0.55, 1.0, eo);
  vec2 hv = uv - F;
  vec2 hu = vec2(hv.x / (0.135 * hs), hv.y / (0.090 * hs));
  float dHorn = (length(hu) - 1.0) * (0.090 * hs);
  vec2 hi = vec2(hv.x / (0.064 * hs), (hv.y + 0.007 * hs) / (0.038 * hs));
  float dIn = (length(hi) - 1.0) * (0.038 * hs);

  float d = min(dRod, dHorn);

  vec3 rodCol = mix(c1, c0, 0.5 + 0.5 * clamp(uv.x / 0.028, -1.0, 1.0));
  rodCol = mix(rodCol, c2, 1.0 - smoothstep(0.0, 0.012, abs(uv.x + 0.010)));
  vec3 hornCol = mix(c1, c0, smoothstep(-0.85, 0.65, hv.x / (0.115 * hs) + 0.45 * hv.y / (0.078 * hs)));
  hornCol = mix(hornCol, c2, 0.85 * smoothstep(-0.040, -0.008, dHorn));
  if (dIn < 0.0) hornCol = mix(c2, c0, smoothstep(0.0, 0.032 * hs, -dIn));

  vec3 paint = rodCol;
  if (dHorn < 0.0) paint = hornCol;

  float dd = d * 2.4;
  return vec4(inked(paint, dd), fill(dd));
}`,
});
