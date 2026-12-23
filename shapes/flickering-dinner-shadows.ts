// Shapes for a dinner table lit by one flickering candle: the woven tablecloth, the plates and cutlery laid on
// it, the long cast shadows that shift and stretch as the flame gutters, the warm pool of lamplight, the flame
// itself and the upright candle and tumblers that stand on the cloth (their 2D fallbacks).
import { defineShape } from '../core/define.ts';

// Shared signed-distance helpers. Ground-space shapes work in effect units: P = uv * SIZE, with the candle
// standing at ground (0.0, 0.05), the plates at (+-1.35, -0.45) radius 0.56, the tumblers at (+-0.95, 0.30) and
// the cutlery beside the plates (knives at +-0.61, forks at +-2.09, centred on y = -0.45).
const HELP = `
float sdBox(vec2 p, vec2 b) { vec2 q = abs(p) - b; return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0); }
float sdRoundBox(vec2 p, vec2 b, float r) { return sdBox(p, b - vec2(r)) - r; }
float sdSeg(vec2 p, vec2 a, vec2 b) {
  vec2 pa = p - a; vec2 ba = b - a;
  float h = clamp(dot(pa, ba) / max(dot(ba, ba), 1e-5), 0.0, 1.0);
  return length(pa - ba * h);
}
float sdOval(vec2 p, vec2 r) {
  float k0 = length(p / r);
  float k1 = length(p / (r * r));
  return k0 * (k0 - 1.0) / max(k1, 1e-4);
}
`;

/** The tablecloth seen from above: woven linen, soft folds and a warm wash of lamplight round the candle. */
export const dinnerCloth = defineShape({
  name: 'dinner-cloth',
  about: 'A woven tablecloth seen from above, lit by the flickering candle at its centre: c0 the lit weave, c1 the shaded fold and hem, c2 the warm wash of lamplight.',
  params: { power: 1, warm: 1, flat: 0 },
  glsl: `${HELP}
vec4 shape(vec2 uv) {
  vec2 P = uv * SIZE;
  float d = sdRoundBox(P, vec2(2.45, 1.25), 0.15);
  float cover = fill(d);
  // linen weave and broad creases
  float wv = sin(P.x * 24.0 + vnoise(P * 1.9 + 3.0) * 2.2) * sin(P.y * 24.0 + vnoise(P * 2.3 + 7.0) * 2.2);
  float fold = vnoise(P * 1.05 + vec2(2.3, 7.1)) - 0.5;
  float fold2 = vnoise(P * 2.6 + vec2(11.0, 3.0)) - 0.5;
  // lamplight falling off from the candle at (0.0, 0.05)
  vec2 L = P - vec2(0.0, 0.05);
  float r = length(L * vec2(0.82, 1.04));
  float nearL = clamp(1.0 - r / 2.85, 0.0, 1.0);
  float lamp = 0.70 + 0.30 * p_power;
  float lit = clamp(nearL * lamp * 1.28 + fold * 0.16 + fold2 * 0.07 + 0.06, 0.0, 1.0);
  if (p_flat > 0.5) lit = 0.20 + 0.34 * step(0.28, lit) + 0.46 * step(0.64, lit);
  float shade = smoothstep(0.12, 0.95, lit);
  vec3 paint = mix(c1, c0, shade * 0.80);
  // warm pool of lamplight in the middle of the cloth
  float warm = smoothstep(0.52, 1.0, nearL) * clamp(p_warm, 0.0, 1.4) * (0.42 + 0.58 * lamp);
  paint = mix(paint, c2, clamp(warm * mix(0.45, 0.80, p_flat), 0.0, 0.85));
  // hem band near the edge
  float hem = stroke(abs(d + 0.085), 0.018);
  paint = mix(paint, c1, hem * 0.55);
  // weave texture and edge fall-off
  paint *= 1.0 - 0.10 * clamp(wv, 0.0, 1.0) * mix(0.6, 1.0, p_flat);
  float edge = smoothstep(0.0, 0.22, -d);
  paint = mix(paint, c1 * 0.72, (1.0 - edge) * 0.55);
  return vec4(inked(paint, d / SIZE.y), cover);
}`,
});

const PLATE = `
const vec2 LAMP_PT = vec2(0.0, 0.05);
vec3 platePaint(vec2 P, vec2 C, float R, float power, float fl) {
  vec2 q = P - C;
  float rr = length(q) / R;
  vec2 dirL = normalize(LAMP_PT - C);
  vec2 dirP = q / max(length(q), 1e-4);
  float toward = dot(dirP, dirL);
  float lit = clamp(0.62 + 0.42 * toward, 0.0, 1.0) * (0.80 + 0.20 * power);
  if (fl > 0.5) lit = 0.24 + 0.38 * step(0.36, lit) + 0.38 * step(0.64, lit);
  float hi = smoothstep(0.42, 0.95, lit);
  vec3 paint;
  if (rr < 0.72) {
    paint = mix(c0, c1, hi * 0.72);
    paint *= 0.70 + 0.30 * lit;
  } else if (rr < 0.83) {
    paint = mix(c0, c1, hi * 0.32);
    paint *= 0.46 + 0.22 * lit;
  } else {
    paint = mix(c0, c1, hi * 0.55);
    paint *= 0.78 + 0.30 * lit;
  }
  // accent band around the rim
  float bd = stroke(abs(rr - 0.90) * R, 0.028);
  paint = mix(paint, c2, bd * 0.9);
  // warm glint on the side facing the candle
  float glint = smoothstep(0.55, 0.95, toward) * smoothstep(0.80, 0.96, rr) * (1.0 - smoothstep(0.94, 1.0, rr));
  paint = mix(paint, c2, glint * (0.35 + 0.45 * power));
  return paint;
}
`;

/** A woven runner laid along the middle of the cloth under the candle, its stripes and stitch motifs catching the light. */
export const dinnerRunner = defineShape({
  name: 'dinner-runner',
  about: 'A woven table runner down the middle of the tablecloth under the candle, with border stripes and stitched diamond motifs: c0 the runner, c1 the border stripes, c2 the bright motifs.',
  params: { power: 1, flat: 0 },
  glsl: `${HELP}
vec4 shape(vec2 uv) {
  vec2 P = uv * SIZE;
  float d = sdRoundBox(P, vec2(2.32, 0.34), 0.05);
  float cover = fill(d);
  float wv = sin(P.x * 34.0 + vnoise(P * 2.0) * 1.5) * sin(P.y * 34.0 + vnoise(P * 2.4 + 5.0) * 1.5);
  // lamp light from the candle at ground (0.0, 0.05), which is (0.0, -0.23) from the runner's centre
  float rr = length(P - vec2(0.0, -0.23)) / 2.9;
  float lit = clamp(1.0 - rr, 0.0, 1.0) * (0.72 + 0.28 * p_power);
  if (p_flat > 0.5) lit = 0.25 + 0.40 * step(0.32, lit) + 0.35 * step(0.62, lit);
  float shade = smoothstep(0.10, 0.95, lit);
  vec3 paint = mix(c0 * 0.66, c0, 0.35 + 0.65 * shade);
  // border stripes along both long edges
  float stripe = stroke(abs(abs(P.y) - 0.24), 0.035);
  paint = mix(paint, c1, stripe * 0.85);
  // stitched diamond motifs along the middle
  vec2 mq = vec2(fract(P.x * 0.62 + 0.5) - 0.5, P.y);
  float dia = abs(mq.x) + abs(mq.y) * 0.9 - 0.10;
  float motif = fillw(dia, 0.12);
  paint = mix(paint, c2, motif * 0.75);
  paint *= 1.0 - 0.12 * clamp(wv, 0.0, 1.0);
  paint = mix(paint, c1, (1.0 - smoothstep(0.0, 0.16, -d)) * 0.35);
  return vec4(inked(paint, d / SIZE.y), cover);
}`,
});

/** Two dinner plates and the candle dish lying flat on the cloth, shaded from the candle at the centre. */
export const dinnerPlate = defineShape({
  name: 'dinner-plate',
  about: 'Two ceramic dinner plates and the round candle dish lying on the cloth, rim-lit and glazed from the candle: c0 the lit ceramic, c1 the shaded well, c2 the rim band and glint.',
  params: { power: 1, flat: 0 },
  glsl: `${HELP}${PLATE}
vec4 shape(vec2 uv) {
  vec2 P = uv * SIZE;
  vec2 CL = vec2(-1.35, -0.45);
  vec2 CR = vec2(1.35, -0.45);
  vec2 CD = vec2(0.0, 0.05);
  float R = 0.56;
  float RD = 0.36;
  float dL = length(P - CL) - R;
  float dR = length(P - CR) - R;
  float dD = length(P - CD) - RD;
  float d = min(min(dL, dR), dD);
  vec3 paint;
  if (dL <= dR && dL <= dD) paint = platePaint(P, CL, R, p_power, p_flat);
  else if (dR <= dD) paint = platePaint(P, CR, R, p_power, p_flat);
  else paint = platePaint(P, CD, RD, p_power, p_flat);
  return vec4(inked(paint, d / SIZE.y), fill(d));
}`,
});

const METAL = `
float knifeSDF(vec2 q) {
  float dHandle = sdSeg(q, vec2(0.0, -0.285), vec2(0.0, -0.03)) - 0.036;
  float dEnd = length(q - vec2(0.0, -0.275)) - 0.046;
  float dBlade = sdSeg(q - vec2(0.006, 0.0), vec2(0.0, -0.015), vec2(0.0, 0.255)) - 0.050;
  return min(min(dHandle, dEnd), dBlade);
}
float forkSDF(vec2 q) {
  float dEnd = sdSeg(q, vec2(0.0, -0.30), vec2(0.0, -0.24)) - 0.038;
  float dShaft = sdSeg(q, vec2(0.0, -0.24), vec2(0.0, 0.02)) - 0.024;
  float dHead = sdRoundBox(q - vec2(0.0, 0.075), vec2(0.066, 0.045), 0.02);
  float t0 = sdSeg(q, vec2(-0.048, 0.07), vec2(-0.048, 0.285)) - 0.012;
  float t1 = sdSeg(q, vec2(-0.016, 0.07), vec2(-0.016, 0.295)) - 0.012;
  float t2 = sdSeg(q, vec2(0.016, 0.07), vec2(0.016, 0.295)) - 0.012;
  float t3 = sdSeg(q, vec2(0.048, 0.07), vec2(0.048, 0.285)) - 0.012;
  return min(min(min(dEnd, dShaft), dHead), min(min(t0, t1), min(t2, t3)));
}
vec3 metalPaint(vec2 q, float X, float power, float fl) {
  vec2 L = vec2(0.0, 0.05);
  vec2 dirL = normalize(L - vec2(X, -0.45));
  float across = clamp(q.x / 0.075, -1.0, 1.0);
  float lit = clamp(0.55 - 0.55 * across * sign(X) + 0.36 * dirL.y, 0.0, 1.0) * (0.76 + 0.24 * power);
  if (fl > 0.5) lit = 0.26 + 0.40 * step(0.36, lit) + 0.34 * step(0.64, lit);
  vec3 paint = mix(c0, c1, smoothstep(0.38, 0.96, lit));
  float glint = smoothstep(0.68, 0.94, lit) * (1.0 - smoothstep(0.18, 0.85, abs(across)));
  paint = mix(paint, c2, glint * 0.65);
  return paint;
}
`;

/** A fork and a knife beside each plate: slim silver pieces with a bright glint toward the candle. */
export const dinnerCutlery = defineShape({
  name: 'dinner-cutlery',
  about: 'A fork and a knife beside each plate, catching the candle along one edge: c0 the lit silver, c1 the shaded side, c2 the bright glint.',
  params: { power: 1, flat: 0 },
  glsl: `${HELP}${METAL}
vec4 shape(vec2 uv) {
  vec2 P = uv * SIZE;
  float yC = -0.45;
  vec2 kL = P - vec2(-0.61, yC);
  vec2 kR = P - vec2(0.61, yC);
  vec2 fL = P - vec2(-2.09, yC);
  vec2 fR = P - vec2(2.09, yC);
  float dKL = knifeSDF(kL);
  float dKR = knifeSDF(kR);
  float dFL = forkSDF(fL);
  float dFR = forkSDF(fR);
  float d = min(min(dKL, dKR), min(dFL, dFR));
  vec3 paint;
  if (dKL <= dKR && dKL <= dFL && dKL <= dFR) paint = metalPaint(kL, -0.61, p_power, p_flat);
  else if (dKR <= dFL && dKR <= dFR) paint = metalPaint(kR, 0.61, p_power, p_flat);
  else if (dFL <= dFR) paint = metalPaint(fL, -2.09, p_power, p_flat);
  else paint = metalPaint(fR, 2.09, p_power, p_flat);
  return vec4(inked(paint, d / SIZE.y), fill(d));
}`,
});

/** The cast shadows of the plates, tumblers and cutlery on the cloth, shifting as the candle gutters. */
export const dinnerShadows = defineShape({
  name: 'dinner-shadows',
  about: 'Cast shadows on the tablecloth: long tapered tumbler shadows, plate crescents and thin cutlery shadows that shift, stretch and soften as the candle flickers. c0 the umbra, c1 the soft penumbra.',
  params: { power: 1, len: 1, swing: 0, blur: 0.08, strength: 0.85, offset: 0.11, flat: 0 },
  glsl: `${HELP}
float shMask(float d, float b, float fl) {
  if (fl > 0.5) return step(d, 0.0);
  return 1.0 - smoothstep(-b, b, d);
}
vec4 shape(vec2 uv) {
  vec2 P = uv * SIZE;
  vec2 L = vec2(0.0, 0.05);
  float fl = p_flat;
  float b = max(p_blur, 0.012);
  float cov = 0.0;
  float dNear = 100.0;
  // --- two tall tumblers cast long tapered shadows that reach out and bend as the flame gutters
  for (int i = 0; i < 2; i++) {
    float sx = i == 0 ? -1.0 : 1.0;
    vec2 G = vec2(0.95 * sx, 0.30);
    vec2 outDir = normalize(G - L);
    vec2 perp = vec2(-outDir.y, outDir.x);
    float Lg = 0.88 * p_len * (0.62 + 0.55 * (1.0 - p_power));
    vec2 q = P - G;
    float along = dot(q, outDir);
    float across = dot(q, perp);
    float s = clamp(along / max(Lg, 0.05), 0.0, 1.0);
    across -= p_swing * s * s;
    float w = mix(0.112, 0.205, s);
    float dBody = max(abs(across) - w, max(-along - 0.03, along - Lg));
    float dCap = length(vec2(across, along - Lg)) - 0.205;
    float dSh = min(dBody, dCap);
    float dContact = length(q) - 0.155;
    float dd = min(dSh, dContact);
    cov = max(cov, shMask(dd, b, fl));
    dNear = min(dNear, dd);
  }
  // --- two plates and the candle dish: soft shadows sliding out from the candle as it dims
  for (int i = 0; i < 2; i++) {
    float sx = i == 0 ? -1.0 : 1.0;
    vec2 C = vec2(1.35 * sx, -0.45);
    vec2 outDir = normalize(C - L);
    float off = p_offset * (0.55 + 0.75 * (1.0 - p_power));
    vec2 C2 = C + outDir * off;
    float dd = length(P - C2) - 0.572;
    cov = max(cov, shMask(dd, b, fl));
    dNear = min(dNear, dd);
  }
  {
    vec2 CD = vec2(0.0, 0.05);
    float dd = length(P - CD) - (0.372 + p_offset * 0.18);
    cov = max(cov, shMask(dd, b * 0.8, fl));
    dNear = min(dNear, dd);
  }
  // --- cutlery: slim soft shadows that slip away from their pieces
  for (int i = 0; i < 4; i++) {
    float sx = (i == 0 || i == 2) ? -1.0 : 1.0;
    float X = (i < 2 ? 0.61 : 2.09) * sx;
    vec2 C = vec2(X, -0.45);
    vec2 outDir = normalize(C - L);
    vec2 perp = vec2(-outDir.y, outDir.x);
    float off = p_offset * (0.55 + 0.80 * (1.0 - p_power));
    vec2 C2 = C + outDir * off + perp * p_swing * 0.45;
    float dSeg = sdSeg(P, C2 + vec2(0.0, -0.30), C2 + vec2(0.0, 0.30)) - (i < 2 ? 0.050 : 0.052);
    cov = max(cov, shMask(dSeg, b * 0.9, fl));
    dNear = min(dNear, dSeg);
  }
  // keep everything on the cloth
  float clothD = sdRoundBox(P, vec2(2.45, 1.25), 0.15);
  cov *= fl > 0.5 ? step(clothD, 0.0) : (1.0 - smoothstep(-0.03, 0.02, clothD));
  float fringe = fl > 0.5 ? 0.0 : smoothstep(-b * 2.0, b * 0.4, dNear);
  vec3 paint = mix(c0, c1, fringe * 0.65);
  float a = fl > 0.5 ? cov : cov * p_strength;
  return vec4(paint, a);
}`,
});

/** The warm pool of lamplight spilled across the cloth from the candle. */
export const dinnerLamplight = defineShape({
  name: 'dinner-lamplight',
  about: 'A warm, flickering pool of candlelight on the cloth that swells and dims with the flame: c0 the hot centre, c1 the warm middle, c2 the outer spill.',
  params: { power: 1, strength: 1, flat: 0 },
  glsl: `vec4 shape(vec2 uv) {
  float r = length(uv);
  float shimmer = 0.90 + 0.10 * sin(r * 9.0 - U * 50.2655 + vnoise(uv * 2.4 + U * 12.566) * 2.4);
  float a = pow(clamp(1.0 - r, 0.0, 1.0), 2.6) * p_strength * (0.42 + 0.58 * p_power) * 0.78 * shimmer;
  vec3 paint = mix(c2, c0, (1.0 - smoothstep(0.2, 0.9, r)));
  paint = mix(paint, c1, (1.0 - smoothstep(0.05, 0.5, r)));
  return vec4(paint, clamp(a, 0.0, 1.0));
}`,
});

/** The candle flame: tear-shaped body with a bright core and soft halo, leaning with the draught. */
export const candleFlame = defineShape({
  name: 'candle-flame',
  about: 'A flickering candle flame with a bright core, warm body and soft halo that dims and leans as it gutters: c0 the hot core, c1 the warm body, c2 the outer flame and halo.',
  params: { power: 1, lean: 0, flat: 0, phase: 0 },
  glsl: `${HELP}
float flameW(float t, float power) {
  float prof = pow(max(1.0 - t, 0.0), 1.15) * (0.30 + 0.70 * smoothstep(0.0, 0.26, t));
  return 0.44 * prof * (0.72 + 0.28 * power);
}
vec4 shape(vec2 uv) {
  float fl = p_flat;
  float y0 = -0.64;
  float y1 = 0.76;
  float t = clamp((uv.y - y0) / (y1 - y0), 0.0, 1.0);
  float wob = 0.030 * sin(U * 25.1327 + p_phase * 6.2832 + t * 7.0) * t * (1.0 - 0.35 * t);
  float cx = p_lean * t * t + wob;
  float w = flameW(t, p_power);
  float dx = abs(uv.x - cx) - w;
  float dy = max(y0 + 0.02 - uv.y, uv.y - y1);
  float dOut = max(dx, dy);
  float dMid = max(abs(uv.x - cx * 0.72) - w * 0.56, max(y0 + 0.12 - uv.y, uv.y - (y1 - 0.22)));
  float dCore = max(abs(uv.x - cx * 0.45) - w * 0.30, max(y0 + 0.26 - uv.y, uv.y - (y1 - 0.42)));
  float body = fillw(dOut, 0.35);
  float mid = fillw(dMid, 0.25);
  float core = fillw(dCore, 0.18);
  vec3 paint = mix(c0, c1, mid * 0.55);
  paint = mix(paint, c1, core);
  vec2 hc = vec2(p_lean * 0.2, 0.02);
  float hr = length((uv - hc) * vec2(1.0, 0.92));
  float aH = fl > 0.5 ? 0.0 : halo(max(hr, 0.0), 0.95) * (0.26 + 0.40 * p_power);
  vec3 haloCol = mix(c2, c0, (1.0 - smoothstep(0.12, 0.72, hr)));
  float a = max(body, aH);
  vec3 col = mix(haloCol, paint, body);
  if (fl > 0.5) return vec4(inked(paint, dOut), body);
  return vec4(col, a);
}`,
});

/** Upright wax candle with melted top and wax drips: the 2D projection of the candle column. */
export const candleBody = defineShape({
  name: 'candle-body',
  about: 'A thick pillar candle standing on the cloth, its top melted into a shallow bowl with wax drips down the sides: c0 the lit wax, c1 the shaded wax and wick, c2 the warm glow of the flame on the rim.',
  params: { power: 1, flat: 0 },
  glsl: `${HELP}
vec4 shape(vec2 uv) {
  float fl = p_flat;
  float body = sdRoundBox(uv - vec2(0.0, -0.05), vec2(0.68, 0.90), 0.07);
  // melted bowl at the top
  float dip = sdOval(uv - vec2(0.0, 1.05), vec2(0.56, 0.34));
  float d = max(body, -dip);
  // wax drips down the sides
  float dripL = sdOval(uv - vec2(-0.68, 0.42), vec2(0.14, 0.30));
  float dripL2 = sdOval(uv - vec2(-0.67, 0.10), vec2(0.10, 0.20));
  float dripR = sdOval(uv - vec2(0.69, 0.28), vec2(0.13, 0.27));
  d = min(d, min(min(dripL, dripL2), dripR));
  // wick rising from the melted bowl
  float dWick = sdSeg(uv, vec2(0.0, 0.66), vec2(0.02, 0.86)) - 0.030;
  float qx = clamp(uv.x / 0.72, -1.0, 1.0);
  float cyl = sqrt(max(0.0, 1.0 - qx * qx));
  float vert = smoothstep(-0.95, 0.72, uv.y);
  float lit = (0.34 + 0.66 * cyl) * (0.52 + 0.48 * vert) * (0.82 + 0.18 * p_power);
  float warm = smoothstep(0.10, 0.82, uv.y) * (0.35 + 0.65 * cyl) * (0.55 + 0.45 * p_power);
  if (fl > 0.5) {
    lit = 0.24 + 0.38 * step(0.34, lit) + 0.38 * step(0.62, lit);
    warm = step(0.30, warm) * 0.8;
  }
  vec3 paint = mix(c1, c0, smoothstep(0.10, 0.92, lit));
  paint = mix(paint, c2, clamp(warm * 0.62, 0.0, 0.85));
  // melt pool rim highlight
  float rim = stroke(abs(length(uv - vec2(0.0, 1.05)) - 0.345), 0.028);
  paint = mix(paint, c2, rim * 0.45);
  // wick and its ember tip
  float wick = fillw(dWick, 0.12);
  vec3 wickCol = mix(c1, c0, 0.2);
  paint = mix(paint, wickCol, wick);
  float tip = fillw(length(uv - vec2(0.02, 0.87)) - 0.035, 0.08);
  paint = mix(paint, c2, tip * (0.6 + 0.4 * p_power));
  float a = max(fill(d), wick);
  return vec4(inked(paint, d), a);
}`,
});

/** A tumbler of wine standing on the cloth: the 2D projection of the glass column. */
export const dinnerGlass = defineShape({
  name: 'dinner-glass',
  about: 'A tapered glass tumbler with wine at the bottom and a cut-glass highlight on the side facing the candle: c0 the glass, c1 the wine and shaded side, c2 the rim and glints.',
  params: { power: 1, flat: 0, side: 1 },
  glsl: `${HELP}
vec4 shape(vec2 uv) {
  float fl = p_flat;
  float t = clamp((uv.y + 0.95) / 1.81, 0.0, 1.0);
  float hw = mix(0.62, 0.80, t);
  float dSide = abs(uv.x) - hw;
  float d = max(dSide, max(-0.95 - uv.y, uv.y - 0.86));
  // rounded foot
  float foot = sdOval(uv - vec2(0.0, -0.95), vec2(0.62, 0.14));
  d = min(d, foot);
  // wine sitting in the lower half with a curved surface
  float surf = 0.14 - 0.06 * (uv.x / 0.72) * (uv.x / 0.72);
  float liq = fl > 0.5 ? step(uv.y, surf) : clamp((surf - uv.y) * 40.0, 0.0, 1.0);
  liq *= 1.0 - smoothstep(-0.35, -0.05, dSide);
  // glass body with cut facets and a highlight on the candle side
  float facet = 0.5 + 0.5 * sin(uv.x * 21.0 + 1.1 + t * 2.0);
  float lit = (0.46 + 0.42 * facet) * (0.72 + 0.28 * p_power);
  if (fl > 0.5) lit = 0.26 + 0.38 * step(0.35, lit) + 0.36 * step(0.64, lit);
  vec3 paint = mix(c1, c0, smoothstep(0.05, 0.95, lit));
  paint = mix(paint, c1, liq * 0.82);
  // wavy surface glint of the wine
  float glintSurf = stroke(abs(uv.y - surf), 0.022) * (1.0 - smoothstep(0.30, 0.58, abs(uv.x)));
  paint = mix(paint, c2, glintSurf * 0.75);
  // rim ring and side highlight facing the candle
  float rim = stroke(abs(uv.y - 0.82), 0.024) * (1.0 - smoothstep(0.70, 0.84, abs(uv.x)));
  paint = mix(paint, c2, rim * 0.85);
  float hx = -0.40 * p_side;
  float hl = fillw(abs(uv.x - hx) - 0.055, 0.10) * (0.5 + 0.5 * smoothstep(-0.9, 0.7, uv.y));
  paint = mix(paint, c2, hl * (0.30 + 0.40 * p_power));
  // feet shadow
  paint = mix(paint, c1, (1.0 - smoothstep(-0.95, -0.70, uv.y)) * 0.45);
  return vec4(inked(paint, d), fill(d));
}`,
});
