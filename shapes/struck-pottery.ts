import { defineShape } from '../core/define.ts';

// A thrown clay pot whose wall shivers as a pulse of light runs down it. All four shapes share the same
// silhouette profile so the pulse, the tremor marks and the rim tap line up on the vessel.

export const struckVessel = defineShape({
  name: 'struck-vessel',
  about: 'A thrown ceramic cup with a rolled lip, quivering and warming as a pulse of light runs down its body.',
  params: {
    pos: 0,
    lit: 0,
    trail: 0.2,
    shiver: 0,
    phase: 0,
    belly: 1,
    neck: 0.8,
  },
  glsl: `vec4 shape(vec2 uv) {
  float y = uv.y;
  float h = clamp((y + 0.88) / 1.72, 0.0, 1.0);
  float bellyR = 0.34 + 0.28 * p_belly;
  float neckR = 0.26 + 0.22 * p_neck;
  float footR = 0.26;
  float up = smoothstep(0.0, 0.40, h);
  float down = smoothstep(0.48, 0.84, h);
  float lip = smoothstep(0.88, 1.0, h);
  float r0 = footR + (bellyR - footR) * up - (bellyR - neckR) * down + 0.10 * lip;
  float hc = 1.0 - p_pos;
  float ring = p_shiver * (0.35 + 0.65 * exp(-abs(h - hc) / 0.28));
  float sway = 0.07 * ring * sin(p_phase);
  float x = uv.x - sway;
  float r = r0 + 0.042 * ring * sin(h * 32.0 - p_phase * 1.8);
  float n = clamp(x / max(r, 0.01), -1.0, 1.0);
  float front = sqrt(max(0.0, 1.0 - n * n));
  float footY = -0.82 - 0.06 * front;
  float wall = abs(x) - r;
  float body = max(wall, max(footY - y, y - 0.84));
  float rimRx = neckR + 0.10 + 0.010 * ring * sin(p_phase * 1.9);
  vec2 m = vec2(x / rimRx, (y - 0.84) / 0.115);
  float lipD = (length(m) - 1.0) * 0.115;
  float holeD = (length(vec2(x / max(rimRx - 0.06, 0.05), (y - 0.84) / 0.058)) - 1.0) * 0.058;
  float d = min(body, lipD);
  float above = max(h - hc, 0.0);
  float below = max(hc - h, 0.0);
  float wash = exp(-above / max(p_trail, 0.02));
  float lead = exp(-below / 0.08);
  float glow = clamp(p_lit * (0.82 * wash + 0.42 * lead), 0.0, 1.4);
  float bandH = exp(-pow(abs((h - hc) / 0.075), 2.0));
  float hot = clamp(p_lit * bandH, 0.0, 1.0);
  float lit = clamp(0.04 + 0.48 * pow(front, 0.8) * (0.78 - 0.55 * n), 0.0, 1.0);
  float ridge = 0.5 + 0.5 * sin(h * 58.0 + 1.6 * sin(h * 11.0));
  vec3 bodyCol = mix(c1 * 0.55, c0, lit);
  bodyCol = mix(bodyCol, c1, 0.18 * ridge * front);
  float shine = pow(max(0.0, front * (0.62 - n)), 6.0);
  bodyCol = mix(bodyCol, c2, 0.28 * shine);
  bodyCol = mix(bodyCol, c0, clamp(0.62 * glow, 0.0, 0.85));
  bodyCol = mix(bodyCol, c0, clamp(0.80 * hot * front, 0.0, 0.9));
  bodyCol = mix(bodyCol, c2, clamp(0.10 * hot * front, 0.0, 0.2));
  vec3 lipCol = mix(mix(c1, c0, 0.42), c2, 0.75);
  lipCol = mix(lipCol, c0, clamp(0.45 * p_lit * exp(-abs(0.95 - hc) / 0.32), 0.0, 0.8));
  vec3 holeCol = mix(c1, c0, 0.06 + 0.22 * p_lit * exp(-abs(0.90 - hc) / 0.32));
  holeCol *= 0.45;
  float lipMask = fillw(max(lipD, -holeD), 0.14);
  float holeMask = fillw(holeD, 0.10);
  vec3 col = mix(bodyCol, lipCol, lipMask);
  col = mix(col, holeCol, holeMask);
  return vec4(inked(col, d), fillw(d, 0.32));
}`,
});

export const struckPulse = defineShape({
  name: 'struck-pulse',
  about: 'A band of light wobbling down the front of the pot, with ringing echoes in the glaze behind it.',
  params: {
    pos: 0,
    power: 0,
    band: 1,
    trail: 0.2,
    shiver: 0,
    phase: 0,
    belly: 1,
    neck: 0.8,
  },
  glsl: `vec4 shape(vec2 uv) {
  float y = uv.y;
  float h = clamp((y + 0.88) / 1.72, 0.0, 1.0);
  float bellyR = 0.34 + 0.28 * p_belly;
  float neckR = 0.26 + 0.22 * p_neck;
  float footR = 0.26;
  float up = smoothstep(0.0, 0.40, h);
  float down = smoothstep(0.48, 0.84, h);
  float lip = smoothstep(0.88, 1.0, h);
  float r0 = footR + (bellyR - footR) * up - (bellyR - neckR) * down + 0.10 * lip;
  float hc = 1.0 - p_pos;
  float ring = p_shiver * (0.35 + 0.65 * exp(-abs(h - hc) / 0.28));
  float sway = 0.07 * ring * sin(p_phase);
  float x = uv.x - sway;
  float r = r0 + 0.042 * ring * sin(h * 32.0 - p_phase * 1.8);
  float n = clamp(x / max(r, 0.01), -1.0, 1.0);
  float front = sqrt(max(0.0, 1.0 - n * n));
  float footY = -0.82 - 0.06 * front;
  float clipD = max(max(abs(x) - r, footY - y), y - 0.84);
  float clip = fillw(clipD, 0.22);
  float dh = h - hc;
  float wob = p_shiver * (0.034 * sin(x * 14.0 + p_phase * 2.6 + hc * 7.0) + 0.020 * sin(x * 29.0 - p_phase * 3.1));
  float dhw = dh - wob;
  float bw = 0.075 * p_band * (0.80 + 0.30 * sin(x * 11.0 + p_phase * 1.7 + hc * 5.0));
  float a = max(bw * p_power, 0.0);
  if (EDGE > 0.2) {
    float core = exp(-pow(abs(dhw / max(a * 0.45, 0.008)), 2.0));
    float halo = exp(-pow(abs(dhw / max(a * 2.3, 0.022)), 2.0));
    float passed = max(dh, 0.0);
    float trailGlow = exp(-passed / max(p_trail, 0.02)) * smoothstep(0.0, 0.05, passed);
    float ripple = 0.72 + 0.28 * sin(h * 46.0 + p_phase * 2.2);
    float alpha = (core + 0.50 * halo + 0.70 * trailGlow * ripple) * p_power;
    vec3 col = mix(c2, c1, clamp(smoothstep(0.0, 0.05, passed) + halo, 0.0, 1.0));
    col = mix(col, c0, clamp(0.15 + core * 1.1, 0.0, 1.0));
    return vec4(col, clamp(alpha, 0.0, 1.0) * clip);
  }
  float minHalf = max(0.030, 0.55 * PIXEL / 1.72);
  float halfW = max(a * 0.9, minHalf);
  float vis = step(0.06, p_power);
  float band = fillw(abs(dhw) - halfW, 0.12);
  float hotM = fillw(abs(dhw) - max(a * 0.38, minHalf * 0.6), 0.08);
  vec3 col = mix(c1, c0, hotM);
  float echoVis = smoothstep(0.05, 0.16, p_trail);
  float e1 = abs(dh - (0.17 + 0.022 * sin(x * 12.0 + p_phase * 2.4)));
  float e2 = abs(dh - (0.31 + 0.022 * sin(x * 12.0 - p_phase * 2.0 + 1.3)));
  float echo = max(fillw(e1 - max(0.026, minHalf * 0.8), 0.08), fillw(e2 - max(0.022, minHalf * 0.7), 0.08)) * echoVis;
  col = mix(col, c1, echo * (1.0 - band));
  float alpha = max(band, echo) * vis;
  return vec4(col, clamp(alpha, 0.0, 1.0) * clip);
}`,
});

export const struckTap = defineShape({
  name: 'struck-tap',
  about: 'A four-point glint star with a small round core where a knuckle or stick strikes the rim.',
  params: {
    power: 1,
    spin: 0,
  },
  glsl: `vec4 shape(vec2 uv) {
  float cs = cos(p_spin), sn = sin(p_spin);
  vec2 q = vec2(uv.x * cs - uv.y * sn, uv.x * sn + uv.y * cs);
  float L = 0.88 * (0.42 + 0.58 * p_power);
  float r = length(q);
  float rayH = max(abs(q.y) - 0.075 * L, abs(q.x) - L);
  float rayV = max(abs(q.x) - 0.065 * L, abs(q.y) - 0.78 * L);
  vec2 qd = vec2(q.x + q.y, q.x - q.y) * 0.70711;
  float rayD = max(abs(qd.y) - 0.050 * L, abs(qd.x) - 0.44 * L);
  float core = r - 0.18 * L;
  float d = min(min(rayH, rayV), min(rayD, core));
  if (EDGE > 0.2) {
    float cov = fillw(d, 0.20);
    float glow = halo(max(r - 0.10 * L, 0.0), 0.90 * L);
    vec3 col = mix(c2, mix(c1, c0, fillw(core, 0.2)), cov);
    float alpha = (cov + 0.66 * glow * (1.0 - cov)) * p_power;
    return vec4(col, clamp(alpha, 0.0, 1.0));
  }
  float vis = step(0.07, p_power);
  float cov = fillw(d, 0.15) * vis;
  vec3 col = mix(c1, c0, fillw(core, 0.18));
  return vec4(col, cov);
}`,
});

export const struckShiver = defineShape({
  name: 'struck-shiver',
  about: 'Short curved tremor marks quivering beside both walls of the pot around the travelling light.',
  params: {
    pos: 0,
    power: 1,
    count: 4,
    shiver: 0.6,
    phase: 0,
    belly: 1,
    neck: 0.8,
  },
  glsl: `vec4 shape(vec2 uv) {
  float y = uv.y;
  float h = clamp((y + 0.88) / 1.72, 0.0, 1.0);
  float bellyR = 0.34 + 0.28 * p_belly;
  float neckR = 0.26 + 0.22 * p_neck;
  float footR = 0.26;
  float hc = 1.0 - p_pos;
  float scale = 0.55 + 0.45 * p_power;
  float n = max(p_count, 1.0);
  float halfW = max(0.026, 0.65 * PIXEL);
  float best = 1.0;
  float bestIdx = 0.0;
  for (int i = 0; i < 7; i++) {
    float fi = float(i);
    if (fi < p_count) {
      float hk = clamp(hc + (fi - (n - 1.0) * 0.5) * 0.115, 0.02, 0.98);
      float yd = hk * 1.72 - 0.88;
      float up = smoothstep(0.0, 0.40, h);
      float down = smoothstep(0.48, 0.84, h);
      float lip = smoothstep(0.88, 1.0, h);
      float ry = footR + (bellyR - footR) * up - (bellyR - neckR) * down + 0.10 * lip;
      float wob = p_shiver * (0.035 * sin(p_phase * 2.1 + fi * 1.7) + 0.018 * sin(p_phase * 3.3 - fi * 0.9));
      float gap = 0.10 + 0.075 * p_shiver * (0.5 + 0.5 * sin(p_phase * 2.4 + fi * 0.8 + hk * 4.0)) + wob;
      float xo = ry + gap * scale;
      float len = 0.078 * scale * (0.72 + 0.28 * cos((fi - (n - 1.0) * 0.5) * 1.2));
      vec2 dq = vec2(abs(uv.x) - xo, max(abs(y - yd) - len, 0.0));
      float dseg = length(dq) - halfW;
      if (dseg < best) {
        best = dseg;
        bestIdx = fi;
      }
    }
  }
  float wctr = 1.0 - clamp(abs(bestIdx - (n - 1.0) * 0.5) / max(n * 0.5, 1.0), 0.0, 1.0);
  vec3 col = mix(c1, c0, 0.35 + 0.65 * wctr);
  col = mix(col, c2, 0.35 * wctr * wctr);
  if (EDGE > 0.2) {
    float cov = fillw(best, 0.16);
    float glow = halo(max(best, 0.0), 0.085);
    float alpha = (cov + 0.65 * glow * (1.0 - cov)) * (0.55 + 0.45 * wctr) * p_power;
    return vec4(col, clamp(alpha, 0.0, 1.0));
  }
  float vis = step(0.05, p_power);
  float cov = fillw(best, 0.10) * vis;
  return vec4(col, cov);
}`,
});
