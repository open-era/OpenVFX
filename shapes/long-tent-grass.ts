import { defineShape } from '../core/index.ts';

/** Low sun disc with thin cloud bands cut through its lower half and a soft halo around it. */
export const meadowLowSun = defineShape({
  name: 'meadow-low-sun',
  about: 'A low sun disc sliced by thin cloud bands, with a soft halo and no rim.',
  params: { radius: 0.55, halo: 0.9, bands: 3 },
  glsl: `vec4 shape(vec2 uv) {
  float r = length(uv);
  float d = r - p_radius;
  if (p_bands > 0.5) d = max(d, 0.024 * p_radius - abs(uv.y + 0.20 * p_radius));
  if (p_bands > 1.5) d = max(d, 0.032 * p_radius - abs(uv.y + 0.42 * p_radius));
  if (p_bands > 2.5) d = max(d, 0.020 * p_radius - abs(uv.y + 0.64 * p_radius));
  vec3 discCol = mix(c0, c1, smoothstep(0.0, p_radius, r));
  float disc = fillw(d, 0.6);
  float glow = EDGE * p_halo * halo(max(d, 0.0), p_radius * 0.62);
  float a = max(disc, glow);
  vec3 rgb = mix(c2, discCol, smoothstep(0.0, 0.75, disc));
  return vec4(inked(rgb, d), a);
}`,
});

/** Long canvas ridge tent silhouette: sagging ridge, panel seams, big scalloped valance, doorway, awning, poles and ropes. */
export const longTentSilhouette = defineShape({
  name: 'long-tent-silhouette',
  about: 'A long tent silhouette with panel seams, scalloped valance, doorway, awning, poles and guy ropes.',
  params: { flutter: 0.6, rise: 1, scallops: 5 },
  thin: 'rise',
  glsl: `float tentSeg(vec2 p, vec2 a, vec2 b) {
  vec2 pa = p - a;
  vec2 ba = b - a;
  float h = clamp(dot(pa, ba) / max(dot(ba, ba), 1e-5), 0.0, 1.0);
  return length(pa - ba * h);
}

vec4 shape(vec2 uv) {
  float A = max(ASPECT, 0.4);
  float rise = max(p_rise, 0.001);
  vec2 w = uv / 0.92;
  vec2 q = vec2(w.x * A, -1.0 + (w.y + 1.0) / rise);
  float x = q.x;
  float y = q.y;
  float base = -1.0;
  float xl = -0.82 * A;
  float er = 0.60 * A;
  float aw = 0.86 * A;
  float rl = -0.60 * A;
  float rr = 0.44 * A;
  float ey = -0.30;
  float ry = 0.68;

  // Sagging ridge line and the roof top silhouette of the main body.
  float sR = clamp((x - rl) / max(rr - rl, 1e-4), 0.0, 1.0);
  float ridgeY = ry - 0.10 * sin(sR * 3.14159265);
  float tL = clamp((x - xl) / max(rl - xl, 1e-4), 0.0, 1.0);
  float tR = clamp((x - rr) / max(er - rr, 1e-4), 0.0, 1.0);
  float topY = x < rl ? mix(ey, ry, tL) : (x > rr ? mix(ry, ey, tR) : ridgeY);
  float dB = max(y - topY, max(base - y, max(xl - x, x - er)));

  // Lean-to awning off the right roof slope, with a scalloped hanging edge.
  float ax = mix(rr, er, clamp((ry - 0.22) / max(ry - ey, 1e-4), 0.0, 0.95));
  float awT = clamp((x - ax) / max(aw - ax, 1e-4), 0.0, 1.0);
  float ay = mix(0.20, 0.04, awT);
  float wob = sin(6.2831853 * (2.0 * U) + x * 1.7);
  float scA = awT * max(p_scallops, 1.0) * 3.14159265 + 0.35 * p_flutter * wob;
  float hangA = 0.10 + 0.16 * abs(sin(scA)) * (0.8 + 0.2 * p_flutter);
  float aBot = ay - 0.03 - hangA;
  float dA = max(max(y - ay, aBot - y), max(ax - x, x - aw));

  // Poles on the ridge ends and under the awning.
  float dP = tentSeg(q, vec2(rl, ry - 0.06), vec2(rl, ry + 0.22)) - 0.045;
  dP = min(dP, tentSeg(q, vec2(rr, ry - 0.06), vec2(rr, ry + 0.17)) - 0.045);
  dP = min(dP, tentSeg(q, vec2(aw - 0.05, ay - 0.01), vec2(aw - 0.05, base)) - 0.040);
  float pmx = mix(ax, aw, 0.50);
  dP = min(dP, tentSeg(q, vec2(pmx, ay - 0.02), vec2(pmx, base)) - 0.036);

  // Guy ropes to stakes on the ground.
  float dR = tentSeg(q, vec2(rl, ry - 0.12), vec2(-0.92 * A, base + 0.02)) - 0.024;
  dR = min(dR, tentSeg(q, vec2(rr, ry - 0.16), vec2(0.92 * A, base + 0.02)) - 0.024);
  dR = min(dR, tentSeg(q, vec2(aw, 0.02), vec2(0.89 * A, base + 0.02)) - 0.022);
  dR = min(dR, length(q - vec2(-0.92 * A, base + 0.06)) - 0.05);
  dR = min(dR, length(q - vec2(0.92 * A, base + 0.06)) - 0.05);

  float dSil = min(min(dB, dA), min(dP, dR));

  // Canvas shading: a deep silhouette, wall to roof, with lighter awning, poles and ropes.
  float roofT = smoothstep(ey, ry - 0.05, y);
  vec3 wallCol = mix(c0 * 0.35, c0 * 0.72, smoothstep(base, ey, y));
  vec3 roofCol = mix(c0 * 0.72, mix(c0, c1, 0.38), roofT);
  vec3 bodyCol = mix(wallCol, roofCol, smoothstep(ey - 0.02, ey + 0.06, y));
  vec3 col = bodyCol;
  if (dA < dB) col = mix(c0, c1, 0.62);
  if (dP < min(dB, dA)) col = mix(c0, c1, 0.55);
  if (dR < min(min(dB, dA), dP)) col = mix(c0, c1, 0.30);

  // Scalloped trim along the awning's hanging edge.
  if (dA < dB) {
    float trim = 1.0 - smoothstep(0.02, 0.09, y - aBot);
    col = mix(col, mix(c2, c1, 0.25), trim * 0.85);
  }

  // Vertical canvas panel seams across the main body.
  float seamU = (x - xl) / max(er - xl, 1e-4);
  float seamD = abs(fract(seamU * 5.0 + 0.5) - 0.5) * (er - xl) / 5.0;
  col = mix(col, mix(c0, c1, 0.55), fillw(seamD - 0.020, 0.035) * 0.55 * fillw(dB, 0.3));

  // Scalloped valance trim under the main eave.
  float midx = 0.5 * (xl + er);
  float halfW = 0.5 * (er - xl);
  float nx = clamp((x - midx) / max(halfW, 1e-4), -1.0, 1.0);
  float yE = ey + 0.02 - 0.035 * (1.0 - nx * nx);
  float scV = clamp((x - xl) / max(er - xl, 1e-4), 0.0, 1.0) * 8.0 * 3.14159265
            + 0.30 * p_flutter * sin(6.2831853 * (2.0 * U) + 0.4);
  float hangV = 0.09 + 0.18 * abs(sin(scV)) * (0.82 + 0.18 * p_flutter);
  float dV = max(max(yE - hangV - y, y - yE), max(xl - x, x - er));

  // Pointed doorway flap in the canvas wall.
  float dxd = abs(x + 0.10 * A);
  float dD = max(dxd * 1.15 + y + 0.46, dxd - 0.10 * A);

  // Bright rim just under the roof edge.
  float dRim = max(abs(y - (topY - 0.075)) - 0.035, max(xl - x, x - er));

  col = mix(col, c0 * 0.22, fillw(dD, 0.16));
  col = mix(col, mix(c2, c0, 0.12), fillw(dV, 0.22));
  col = mix(col, mix(c2, c1, 0.18), fillw(dRim, 0.22));

  float a = fillw(dSil, 0.55) * (1.0 - smoothstep(1.02, 1.09, max(abs(w.x), abs(w.y))));
  return vec4(inked(col, dSil * 1.2), a);
}`,
});

/** Two rows of slender curving grass blades leaning into the wind, smeared into blurred ghost copies with seed heads. */
export const windBlurredGrass = defineShape({
  name: 'wind-blurred-grass',
  about: 'Slender grass blades curving with a steady wind and smearing into thin blurred ghost copies.',
  params: { row: 0, count: 26, bend: 1, blur: 1, breadth: 1, cycles: 2, grow: 1, soft: 0 },
  thin: 'grow',
  glsl: `vec4 shape(vec2 uv) {
  float grow = p_grow;
  if (grow < 0.02) return vec4(0.0);
  vec2 z = uv / 0.86;
  float y01 = (z.y + 1.0) * 0.5;
  if (y01 < 0.0) return vec4(0.0);
  float A = max(ASPECT, 0.5);
  float row = p_row;
  float count = max(4.0, p_count * mix(1.0, 0.78, row));
  float waveK = 1.7;
  float phase0 = 6.2831853 * (p_cycles * U) + PLAY * 1.7;
  float u = z.x;
  float gustPx = 0.5 + 0.5 * sin(phase0 + u * waveK + row * 0.6);
  float ampPx = p_bend * (0.020 + 0.045 * gustPx) * mix(1.0, 0.8, row);
  float shear = (p_bend * 0.05 + ampPx) * y01 * y01;
  float track = (u - shear) * count * 0.5;

  float bestD = 10.0;
  vec3 bestCol = c0;
  float alpha = 0.0;
  for (int i = -2; i <= 2; i++) {
    float n = floor(track) + float(i);
    float r1 = hash21(vec2(n + 41.0, PLAY * 5.0 + row * 7.0));
    float r2 = hash21(vec2(n + 67.0, 3.0 + row + PLAY * 3.0));
    float cx = clamp((n + 0.18 + 0.64 * r1) * 2.0 / count, -0.80, 0.62);
    float gustB = 0.5 + 0.5 * sin(phase0 + cx * waveK + row * 0.6);
    float ampB = p_bend * (0.020 + 0.045 * gustB) * mix(1.0, 0.8, row);
    float leanU = p_bend * 0.05 + ampB * sin(phase0 + cx * waveK + row * 0.6 + 1.3) + (r1 - 0.5) * 0.035;
    float h = mix(0.50, 0.98, r2) * mix(1.0, 0.78, row) * grow;
    float t = y01 / max(h, 1e-4);
    float dx = (u - cx - leanU * t * t) * A;
    float taper = pow(max(1.0 - t, 0.0), 0.85);
    float bell = sin(clamp((t - 0.70) / 0.30, 0.0, 1.0) * 3.14159265);
    float plume = step(0.55, r2) * 0.55 * bell;
    float w = (0.15 + 0.09 * r2) * p_breadth * mix(1.0, 0.82, row) * max(taper, plume);
    float vLim = max(-y01, y01 - h) * 2.4;
    float smear = p_blur * (0.045 + 0.040 * gustB) * mix(1.0, 0.75, row) * t * A;
    float dCore = max(abs(dx) - w, vLim);
    float dG1 = max(abs(dx - smear) - w * 0.86, vLim);
    float dG2 = max(abs(dx + smear * 0.62) - w * 0.78, vLim);
    float coreCov = fillw(dCore, 0.035);
    float g1Cov = fillw(dG1, 0.05);
    float g2Cov = fillw(dG2, 0.065);
    float aG1 = mix(1.0, 0.44, p_soft) * g1Cov;
    float aG2 = mix(0.0, 0.27, p_soft) * g2Cov;
    float a = max(coreCov, max(aG1, aG2));
    float hm = smoothstep(0.0, 0.9, t);
    vec3 coreRgb = mix(c1, c0, hm);
    vec3 ghostRgb = mix(c2, coreRgb, 0.15 + 0.35 * hm);
    vec3 rgb = coreRgb;
    float gBest = coreCov;
    if (aG1 > gBest) { rgb = ghostRgb; gBest = aG1; }
    if (aG2 > gBest) { rgb = mix(c2, ghostRgb, 0.4); }
    float dMin = min(dCore, min(dG1, dG2));
    if (dMin < bestD) { bestD = dMin; bestCol = rgb; }
    alpha = max(alpha, a);
  }
  if (alpha < 0.004) return vec4(0.0);
  alpha *= (1.0 - smoothstep(1.02, 1.09, max(abs(z.x), abs(z.y))));
  return vec4(inked(bestCol, bestD * 0.8), alpha);
}`,
});
