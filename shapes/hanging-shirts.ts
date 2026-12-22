import { defineShape } from '../core/define.ts';

/** A sleeveless dress hanging from its straps: fitted bodice, flared pleated skirt and a wavy hem that swings and lifts in the breeze. */
export const hangingDress = defineShape({
  name: 'hanging-shirts-dress',
  about: 'A hanging dress on straps with a flared pleated skirt whose folds and wavy hem swing with the gusts.',
  params: { sway: 0.12, lag: 0, waves: 1, flutter: 0.5, flare: 0.88, lift: 0.5 },
  glsl: `vec4 shape(vec2 uv) {
  float A = ASPECT;
  float tau = 6.2831853;
  float ph = tau * p_waves * U - p_lag;
  float swing = sin(ph) * p_sway;

  vec2 q = vec2(uv.x * A, uv.y);
  float x0 = q.x;
  float down = clamp((0.56 - q.y) / 1.44, 0.0, 1.0);
  // The shoulders stay on the line; the cloth bends farther sideways toward the hem.
  float bend = swing * pow(down, 1.45) + 0.014 * p_flutter * sin(q.y * 5.5 + ph) * down;
  float x = x0 - bend;
  float ux = x / A;

  float hemWave = p_flutter * (0.060 * sin(ux * 6.5 + ph + 0.4) + 0.026 * sin(ux * 11.0 - ph + 1.3));
  float hemLift = p_lift * 0.15 * smoothstep(-0.35, 0.85, ux) * (0.45 + 0.36 * sin(ph - 0.5));
  float hemY = -0.87 + hemWave + hemLift;

  float shoulderW = 0.34 * A;
  float waistW = 0.22 * A;
  float hemW = A * (0.46 + 0.23 * clamp(p_flare, 0.0, 1.1));
  float tBod = clamp((0.56 - q.y) / 0.46, 0.0, 1.0);
  float bodyT = tBod * tBod * (3.0 - 2.0 * tBod);
  float wBod = mix(shoulderW, waistW, bodyT);
  float tSki = clamp((0.10 - q.y) / (0.10 - hemY), 0.0, 1.0);
  float wSki = mix(waistW, hemW, pow(tSki, 0.82));
  float neckEdge = 0.56 - 0.022 * cos(ux * 2.4);

  float dBod = max(abs(x) - wBod, max(q.y - neckEdge, 0.10 - q.y));
  float dSki = max(abs(x) - wSki, max(q.y - 0.10, hemY - q.y));
  float dStrap = max(abs(abs(x) - 0.215 * A) - 0.055 * A, max(q.y - 0.90, 0.54 - q.y));
  float dBody = min(min(dBod, dSki), dStrap);

  // Pleats and folds down the skirt, deeper toward the hem and travelling with the gust.
  float foldWave = sin(ux * 13.0 + 1.4 * sin(tSki * 2.6 + ph * 0.9) + tSki * 1.2);
  float fold = smoothstep(-0.25, 0.65, foldWave);
  float skirtMask = smoothstep(0.04, 0.72, tSki);
  float lightSide = clamp(0.55 - 0.42 * ux + 0.16 * sin(ph + 0.7), 0.0, 1.0);
  vec3 cloth = mix(c1, c0, clamp(lightSide + 0.30 * (fold - 0.5) * skirtMask, 0.0, 1.0));
  float sheen = smoothstep(0.60, 0.97, lightSide + 0.22 * fold) * (0.25 + 0.75 * pow(tSki, 0.9));
  cloth = mix(cloth, c2, 0.52 * sheen);
  float crease = smoothstep(0.5, 0.96, 0.5 - 0.5 * foldWave) * skirtMask;
  cloth = mix(cloth, c1, 0.55 * crease);
  float hemBand = smoothstep(0.0, 0.04, q.y - hemY) * (1.0 - smoothstep(0.085, 0.135, q.y - hemY));
  cloth = mix(cloth, c2, 0.52 * hemBand * (0.55 + 0.45 * fold));
  float waistBand = 1.0 - smoothstep(0.03, 0.065, abs(q.y - 0.10));
  cloth = mix(cloth, c2, 0.6 * waistBand);
  // A centre placket with three small buttons down the bodice.
  float bodMask = smoothstep(0.12, 0.17, q.y) * (1.0 - smoothstep(0.51, 0.55, q.y));
  float placket = (1.0 - smoothstep(0.012, 0.03, abs(x))) * bodMask;
  cloth = mix(cloth, c2, 0.34 * placket);
  float buttons = min(min(length(vec2(x, q.y - 0.44)), length(vec2(x, q.y - 0.33))),
    length(vec2(x, q.y - 0.22))) - 0.028;
  cloth = mix(cloth, c2, 0.75 * fillw(buttons, 0.2) * bodMask);
  cloth = mix(cloth, c2, 0.18 * smoothstep(0.56, 0.60, q.y));

  float cov = fill(dBody);
  return vec4(inked(cloth, dBody), cov);
}`,
});

/** A soft oval shadow pooled on the floor beneath each hanging dress. */
export const dressShade = defineShape({
  name: 'hanging-shirts-shade',
  about: 'A soft contact shadow pooled on the ground under a hanging dress.',
  params: { soft: 0.85 },
  glsl: `vec4 shape(vec2 uv) {
  float r = length(uv);
  float d = r - 0.86;
  float a = fill(d) * (1.0 - p_soft * 0.35 * smoothstep(0.35, 0.86, r));
  vec3 col = mix(c1, c0, smoothstep(0.0, 0.85, r));
  return vec4(col, a);
}`,
});
