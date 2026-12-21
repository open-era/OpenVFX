// Custom shapes for tech.indicator-city-streets: a status-light panel, its row of LED indicators, and the
// street grid those lights grow into (roads, blocks, lamps and flowing traffic), all on one shared layout.
import { defineShape } from '../core/define.ts';

// Shared timeline and street-grid layout. Time runs 0..3.4 effect seconds: the indicator row wakes and
// spreads, vertical then horizontal streets grow out from it, lamps light as the street fronts reach them,
// traffic starts to flow, and the end of the play shrinks the whole map away through the layer size.
const LAYOUT = `
const float DUR = 3.4;
float tseg(float x, float a, float b) { return clamp((x - a) / max(b - a, 1e-4), 0.0, 1.0); }
float eout(float x) { float f = 1.0 - clamp(x, 0.0, 1.0); return 1.0 - f * f * f; }
float ein(float x) { float c = clamp(x, 0.0, 1.0); return c * c * c; }
float h11(float a) { return hash21(vec2(a * 0.37 + 0.11, a * 1.73 + 0.57)); }
float halfC() { return (p_lights - 1.0) * 0.5; }
float compactPitch() { return p_lamp * 2.5 + 0.02; }
float showAt(float t) { return eout(tseg(t, p_calm > 0.5 ? 0.02 : 0.0, p_calm > 0.5 ? 0.12 : 0.18)); }
float openAt(float t) { return ein(tseg(t, p_calm > 0.5 ? 0.20 : 0.56, p_calm > 0.5 ? 0.44 : 0.98)); }
float sStart() { return p_calm > 0.5 ? 0.22 : 0.50; }
float sDur() { return p_calm > 0.5 ? 0.26 : 0.46; }
float spreadAt(float t) { return eout(tseg(t, sStart(), sStart() + sDur())); }
float pitchAt(float t) { return mix(compactPitch(), p_spacing, spreadAt(t)); }
float invEout(float v) { return 1.0 - pow(clamp(1.0 - v, 0.0, 1.0), 1.0 / 3.0); }
float litAt(float t, float k) {
  float flip = h11(p_seed * 17.0) < 0.5 ? 0.0 : 1.0;
  float idx = mix(k, p_lights - 1.0 - k, flip);
  float jit = (h11(k * 5.1 + p_seed * 29.0) - 0.5) * 0.05;
  float start = p_calm > 0.5 ? 0.05 + 0.01 * k : 0.20 + idx * 0.060 + jit;
  return eout(tseg(t, start, start + (p_calm > 0.5 ? 0.06 : 0.09)));
}
float vStart(float k) {
  float jit = (h11(k * 4.3 + p_seed * 23.0) - 0.5) * 0.08;
  return p_calm > 0.5 ? 0.20 : 0.92 + 0.035 * abs(k - halfC()) + jit;
}
float vDur() { return p_calm > 0.5 ? 0.34 : 0.82 / max(p_grow, 0.1); }
float hStart(float aj) {
  float jit = (h11(aj * 3.7 + p_seed * 13.5) - 0.5) * 0.06;
  return p_calm > 0.5 ? 0.26 + 0.02 * aj : 1.22 + 0.055 * (aj - 1.0) + jit;
}
float hDur() { return p_calm > 0.5 ? 0.34 : 0.72 / max(p_grow, 0.1); }
float vGrow(float t, float k) { float s = vStart(k); return eout(tseg(t, s, s + vDur())); }
float hGrow(float t, float aj) { float s = hStart(aj); return eout(tseg(t, s, s + hDur())); }
float roadFrac(float t, float aj) { return aj < 0.5 ? spreadAt(t) : hGrow(t, aj); }
`;

const SHARED = {
  lights: 5,
  spacing: 0.62,
  rows: 2,
  road: 0.1,
  lamp: 0.1,
  traffic: 1,
  tfspeed: 1,
  grow: 1,
  seed: 0.37,
  calm: 0,
};

/** The status-light housing: rounded plate, recessed face, rim band and two mounting screws. */
export const indicatorPanel = defineShape({
  name: 'indicator-panel',
  about: 'A small status-light housing that opens flat onto the growing street row.',
  params: { ...SHARED },
  glsl: `${LAYOUT}
vec4 shape(vec2 uv) {
  vec2 q = uv * SIZE;
  float t = T;
  float open = openAt(t);
  float app = showAt(t);
  if (app <= 0.002 || open >= 0.999) return vec4(0.0);
  float c = halfC();
  float rowHalf = c * compactPitch();
  float padX = p_lamp * 2.4 + 0.08;
  float hw = mix(rowHalf + padX, rowHalf, open) * app;
  float hh = (p_lamp * 1.55 + 0.075) * (1.0 - open) * app;
  if (hw <= 0.004 || hh <= 0.004) return vec4(0.0);
  vec2 a = abs(q);
  float rad = min(hh * 0.6, 0.09);
  vec2 dq = a - (vec2(hw, hh) - rad);
  float d = length(max(dq, 0.0)) + min(max(dq.x, dq.y), 0.0) - rad;
  float su = clamp(hh * 2.5 / SIZE.y, 0.05, 1.0);
  float cov = fillw(d / SIZE.y, su);
  if (cov <= 0.001) return vec4(0.0);
  vec3 col = c0 * (0.66 + 0.34 * smoothstep(-hh, hh, q.y));
  float inset = max(p_lamp * 0.66, 0.04);
  col = mix(col, c2 * 0.52, fillw((d + inset) / SIZE.y, su * 0.6));
  float rimW = max(p_lamp * 0.15, 0.016);
  float rim = cov * (1.0 - fillw((d + rimW) / SIZE.y, su * 0.6));
  col = mix(col, c1, rim * 0.95);
  float sx = rowHalf + padX * 0.52;
  float sr = p_lamp * 0.28;
  float sOn = step(sr, hh * 0.72) * step(sr, (hw - rowHalf) * 0.5);
  float sd = length(vec2(a.x - sx, q.y));
  col = mix(col, c1 * 0.9, fillw((sd - sr) / SIZE.y, 0.12) * sOn);
  col = mix(col, c0 * 0.45, fillw((sd - sr * 0.36) / SIZE.y, 0.1) * sOn);
  float inkK = 0.10 * SIZE.y / max(p_lamp, 0.01);
  col = inked(col, (d / SIZE.y) * inkK);
  float glowA = EDGE * 0.26 * halo(max(d / SIZE.y, 0.0), clamp(p_lamp * 2.2 / SIZE.y, 0.03, 0.25));
  return vec4(col, max(cov, glowA));
}`,
});

/** The indicator lights themselves: recessed LED sockets that light in a chase, then become street lamps. */
export const indicatorLights = defineShape({
  name: 'indicator-lights',
  about: 'A row of indicator LEDs that switch on in sequence and turn into the lamps of the main avenue.',
  params: { ...SHARED },
  glsl: `${LAYOUT}
vec4 shape(vec2 uv) {
  vec2 q = uv * SIZE;
  float t = T;
  float app = showAt(t);
  if (app <= 0.002) return vec4(0.0);
  float c = halfC();
  float sp = pitchAt(t);
  float k = clamp(floor(q.x / max(sp, 1e-4) + c + 0.5), 0.0, p_lights - 1.0);
  vec2 lp = q - vec2((k - c) * sp, 0.0);
  float lit = litAt(t, k);
  float sprd = spreadAt(t);
  float r = p_lamp * 0.95 * app;
  float bh = r * 0.86;
  float cr = r * 0.36;
  vec2 dq = abs(lp) - (vec2(bh) - cr);
  float boxD = length(max(dq, 0.0)) + min(max(dq.x, dq.y), 0.0) - cr;
  float discD = length(lp) - r;
  float d = mix(boxD, discD, sprd);
  float su = clamp(r * 2.6 / SIZE.y, 0.05, 0.6);
  float body = fillw(d / SIZE.y, su);
  vec3 off = mix(c1 * 0.34, c1 * 0.78, fillw((d + r * 0.34) / SIZE.y, su * 0.7));
  vec3 on = mix(c0 * 0.92, c2, fillw((length(lp) - r * 0.48) / SIZE.y, su * 0.8));
  vec3 col = mix(off, on, lit);
  float flash = lit * (1.0 - lit) * 4.0;
  col = mix(col, c2, clamp(flash, 0.0, 1.0) * 0.5);
  float inkK = 0.10 * SIZE.y / max(p_lamp, 0.01);
  col = inked(col, (d / SIZE.y) * inkK);
  float haloR = min(r * 2.8, sp * 0.48) / SIZE.y;
  float glowA = EDGE * (0.08 + 0.80 * lit) * halo(max(d / SIZE.y, 0.0), max(haloR, 0.02)) * app;
  return vec4(col, max(body, glowA));
}`,
});

/** The street grid that grows out from the indicator row: roads, kerbs, centre dashes and city blocks. */
export const streetGrid = defineShape({
  name: 'street-grid',
  about: 'A street network whose avenues and cross streets extend from the indicator lights, with blocks between.',
  params: { ...SHARED },
  glsl: `${LAYOUT}
vec4 shape(vec2 uv) {
  vec2 q = uv * SIZE;
  float t = T;
  float c = halfC();
  float sp = pitchAt(t);
  float vh = p_rows * p_spacing;
  float halfW = c * sp;
  float px = PIXEL * SIZE.y;
  float lineH = max(p_road * 0.5, 0.62 * px);
  float roadW = lineH * 2.0;
  float sRoad = clamp(roadW * 2.0 / SIZE.y, 0.05, 1.0);
  if (abs(q.x) > max(halfW, c * p_spacing) + lineH + 0.3 || abs(q.y) > vh + lineH + 0.3) return vec4(0.0);

  // Vertical streets grow up and down from each indicator light on the main avenue.
  float kf = q.x / max(sp, 1e-4) + c;
  float k = floor(kf + 0.5);
  float dx = abs(q.x - (k - c) * sp);
  bool vValid = k >= -0.25 && k <= p_lights - 0.75;
  float vg = vValid ? vGrow(t, k) : 0.0;
  float reachY = vg * vh;
  float dV = 1e3;
  if (vValid && reachY > 0.004) {
    vec2 dq = vec2(dx - lineH, abs(q.y) - reachY);
    dV = length(max(dq, 0.0)) + min(max(dq.x, dq.y), 0.0);
  }

  // Horizontal streets grow outward from the middle of the main avenue.
  float j = floor(q.y / max(p_spacing, 1e-4) + 0.5);
  float aj = abs(j);
  bool rValid = aj <= p_rows + 0.25;
  float hr = aj < 0.5 ? 1.0 : (rValid ? hGrow(t, aj) : 0.0);
  float reachX = hr * halfW;
  float dy = abs(q.y - j * p_spacing);
  float dH = 1e3;
  if (rValid && reachX > 0.004) {
    vec2 dq = vec2(dy - lineH, abs(q.x) - reachX);
    dH = length(max(dq, 0.0)) + min(max(dq.x, dq.y), 0.0);
  }

  // City blocks fill in once their bounding streets have reached them.
  float bi = floor(kf);
  float bj = floor(q.y / max(p_spacing, 1e-4));
  bool bValid = bi >= -0.25 && bi <= p_lights - 1.75 && bj >= -p_rows - 0.25 && bj <= p_rows - 0.75;
  float blkCov = 0.0;
  vec3 blockCol = c2;
  if (bValid) {
    float vgL = vGrow(t, bi);
    float vgR = vGrow(t, bi + 1.0);
    float xa = (bi - c) * sp;
    float xb = (bi + 1.0 - c) * sp;
    float ya = bj * p_spacing;
    float yb = (bj + 1.0) * p_spacing;
    float yNeed = max(abs(ya), abs(yb)) / max(vh, 1e-4);
    float halfW0 = c * p_spacing;
    float xNeed = halfW0 > 1e-4 ? max(abs(xa), abs(xb)) / halfW0 : 1.0;
    float hL = roadFrac(t, abs(bj));
    float hR = roadFrac(t, abs(bj + 1.0));
    float blkOn = step(yNeed, min(vgL, vgR)) * step(xNeed, min(hL, hR)) * step(0.998, spreadAt(t));
    if (blkOn > 0.5) {
      vec2 bc = vec2((bi + 0.5 - c) * sp, (bj + 0.5) * p_spacing);
      float gap = max(0.032, p_road * 0.42);
      float bw = max(sp * 0.5 - gap - lineH * 0.35, 0.02);
      float bh = max(p_spacing * 0.5 - gap - lineH * 0.35, 0.02);
      vec2 lq = q - bc;
      float rad = min(bw, bh) * 0.16;
      vec2 dqb = abs(lq) - (vec2(bw, bh) - rad);
      float dBlk = length(max(dqb, 0.0)) + min(max(dqb.x, dqb.y), 0.0) - rad;
      float sBlk = clamp(min(bw, bh) * 3.0 / SIZE.y, 0.05, 0.6);
      blkCov = fillw(dBlk / SIZE.y, sBlk);
      // Rooftop parcels: a seeded grid of lots and courts inside each block.
      vec2 bu = (lq + vec2(bw, bh)) / vec2(max(2.0 * bw, 1e-4), max(2.0 * bh, 1e-4));
      float ph = hash21(vec2(bi * 3.1 + p_seed * 41.0, bj * 5.3 + p_seed * 17.0));
      vec2 cells = vec2(ph > 0.42 ? 3.0 : 2.0, ph > 0.71 ? 3.0 : 2.0);
      vec2 cellc = floor(bu * cells);
      vec2 cellf = fract(bu * cells);
      float pg = 0.085;
      float parcel = step(pg, cellf.x) * step(cellf.x, 1.0 - pg) * step(pg, cellf.y) * step(cellf.y, 1.0 - pg);
      float tone = hash21(cellc + vec2(bi * 7.0 + 2.0, bj * 11.0 + p_seed * 31.0));
      float litWin = step(0.76, hash21(cellc * 1.7 + vec2(bi * 13.0 + p_seed * 5.0, bj * 19.0)));
      vec3 parcelCol = c2 * mix(0.42, 0.80, tone);
      parcelCol = mix(parcelCol, mix(c2, c1, 0.5) * 0.88, litWin * 0.45);
      blockCol = mix(c2 * 0.25, parcelCol, parcel);
      float rimB = fillw((dBlk + min(bw, bh) * 0.09) / SIZE.y, sBlk * 0.6);
      blockCol = mix(blockCol, c2 * 0.95, (1.0 - rimB) * 0.7);
    }
  }

  float dRoad = min(dV, dH);
  float cov = blkCov;
  vec3 col = blockCol;
  if (dRoad < 1e2) {
    float roadCov = fillw(dRoad / SIZE.y, sRoad);
    if (roadCov > 0.001) {
      float kw = max(clamp(p_road * 0.22, 0.014, 0.038), 0.62 * px);
      float inner = fillw((dRoad + kw) / SIZE.y, sRoad * 0.2);
      float kerb = roadCov * (1.0 - inner);
      float onH = step(dV, dH);
      float along = mix(q.y, q.x, onH);
      float across = mix(dx, dy, onH);
      float other = mix(dV, dH, onH);
      float rid = mix(k, j, onH);
      float period = max(p_spacing * 0.5, 0.2);
      float f = fract(along / period + h11(rid * 3.7 + p_seed * 13.0 + onH * 5.0));
      float dashAlong = step(0.28, f) * step(f, 0.72);
      float dashHalf = max(p_road * 0.085, 0.55 * px);
      float dashCov = fillw((across - dashHalf) / SIZE.y, sRoad * 0.5) * dashAlong * step(lineH * 1.08, other);
      vec3 rc = mix(c0, c1, kerb * 0.92);
      rc = mix(rc, c1, clamp(dashCov, 0.0, 1.0) * 0.95);
      vec3 base = blkCov > 0.001 ? blockCol : rc;
      col = mix(base, rc, roadCov);
      cov = max(cov, roadCov);
    }
  }
  float glowA = EDGE * 0.34 * halo(max(dRoad / SIZE.y, 0.0), clamp(roadW * 2.4 / SIZE.y, 0.04, 0.4));
  if (glowA > 0.001) {
    col = mix(col, c0, glowA * (1.0 - cov) * 0.85);
    cov = max(cov, glowA);
  }
  if (cov <= 0.001) return vec4(0.0);
  return vec4(col, cov);
}`,
});

/** Street lamps that light at each intersection as the growing streets reach it. */
export const streetLamps = defineShape({
  name: 'street-lamps',
  about: 'Street lamps with a ring rim that switch on as the street fronts arrive, then gently twinkle.',
  params: { ...SHARED },
  glsl: `${LAYOUT}
vec4 shape(vec2 uv) {
  vec2 q = uv * SIZE;
  float t = T;
  float c = halfC();
  float sp = pitchAt(t);
  float px = PIXEL * SIZE.y;
  float kf = q.x / max(sp, 1e-4) + c;
  float k = clamp(floor(kf + 0.5), 0.0, p_lights - 1.0);
  float jr = floor(q.y / max(p_spacing, 1e-4) + 0.5);
  float j = clamp(jr, -p_rows, p_rows);
  if (abs(jr - j) > 0.24 || abs(j) < 0.25) return vec4(0.0);
  vec2 lp = q - vec2((k - c) * sp, j * p_spacing);
  float needY = abs(j) / p_rows;
  float needX = c > 1e-4 ? abs(k - c) / c : 0.0;
  float tV = vStart(k) + vDur() * invEout(needY);
  float tH = hStart(abs(j)) + hDur() * invEout(needX);
  float tArr = max(tV, tH);
  float on = smoothstep(tArr, tArr + 0.08, t);
  if (on <= 0.002) return vec4(0.0);
  float tw = p_calm > 0.5 ? 1.0 : (0.86 + 0.14 * sin(t * (2.2 + 1.6 * h11(k * 7.1 + j * 13.7 + p_seed * 19.0)) + 6.2832 * h11(k * 2.3 + j * 5.9 + p_seed * 7.0)));
  float len = length(lp);
  float r = p_lamp * 0.82 * on;
  float sL = clamp(p_lamp * 2.6 / SIZE.y, 0.05, 0.5);
  float body = fillw((len - r) / SIZE.y, sL);
  float ringR = p_lamp * 1.14 * on;
  float rw = max(p_lamp * 0.20, 0.6 * px);
  float ringCov = fillw((abs(len - ringR) - rw * 0.5) / SIZE.y, sL * 0.7);
  float bright = mix(0.80, 1.0, tw);
  vec3 col = mix(c2, c0, body) * bright;
  float cov = max(body, ringCov);
  float haloR = min(p_lamp * 2.8, min(sp, p_spacing) * 0.48);
  float glowA = EDGE * 0.72 * on * tw * halo(max((len - p_lamp * 0.82) / SIZE.y, 0.0), max(haloR / SIZE.y, 0.03));
  if (glowA > 0.001) {
    col = mix(col, c1, glowA * (1.0 - cov) * 0.85);
    cov = max(cov, glowA);
  }
  return vec4(col, cov);
}`,
});

/** Moving traffic lights flowing along the lanes of every lit street. */
export const trafficFlow = defineShape({
  name: 'traffic-flow',
  about: 'Short bright headlights with an accent tail that stream along the lanes of the finished streets.',
  params: { ...SHARED },
  glsl: `${LAYOUT}
vec4 shape(vec2 uv) {
  vec2 q = uv * SIZE;
  float t = T;
  float c = halfC();
  float sp = pitchAt(t);
  float vh = p_rows * p_spacing;
  float halfW = c * sp;
  float px = PIXEL * SIZE.y;
  float roadW = max(p_road, 0.8 * px);
  float lineH = roadW * 0.5;
  if (abs(q.x) > halfW + roadW + 0.05 || abs(q.y) > vh + roadW + 0.05) return vec4(0.0);
  float hl = max(p_road * 1.15, 0.09 + px);
  float hwid = max(p_road * 0.34, 0.8 * px);
  float gap = max(1.65 / max(p_traffic, 0.2), hl * 2.8);
  float speed = p_tfspeed * p_spacing * 1.25 * (p_calm > 0.5 ? 0.16 : 1.0);

  float dCar = 1e3;
  float srel = 0.0;

  // Lanes on the horizontal streets.
  float j = floor(q.y / max(p_spacing, 1e-4) + 0.5);
  float aj = abs(j);
  float dy = abs(q.y - j * p_spacing);
  if (aj <= p_rows + 0.25 && dy <= roadW) {
    float hr = aj < 0.5 ? 1.0 : hGrow(t, aj);
    float reachX = hr * halfW;
    if (reachX > 0.002 && abs(q.x) < reachX) {
      float ll = (q.y - j * p_spacing) >= 0.0 ? 1.0 : -1.0;
      float yc = j * p_spacing + ll * lineH * 0.45;
      float ph = h11(j * 7.1 + ll * 3.3 + p_seed * 23.0);
      float spd = speed * (0.8 + 0.4 * h11(j * 2.7 + ll * 5.1 + p_seed * 11.0));
      float s = q.x * ll;
      float f = fract(s / gap - t * spd / gap + ph);
      float dc = abs(f - 0.5) * gap;
      vec2 dq = vec2(dc - hl, abs(q.y - yc) - hwid);
      dCar = length(max(dq, 0.0)) + min(max(dq.x, dq.y), 0.0);
      srel = clamp((f - 0.5) * gap / hl, -1.0, 1.0);
    }
  }
  // Lanes on the vertical streets.
  float kf = q.x / max(sp, 1e-4) + c;
  float k = floor(kf + 0.5);
  float dx = abs(q.x - (k - c) * sp);
  if (k >= -0.25 && k <= p_lights - 0.75 && dx <= roadW) {
    float vg = vGrow(t, k);
    float reachY = vg * vh;
    if (reachY > 0.002 && abs(q.y) < reachY) {
      float ll = (q.x - (k - c) * sp) >= 0.0 ? 1.0 : -1.0;
      float xc = (k - c) * sp + ll * lineH * 0.45;
      float ph = h11(k * 9.3 + ll * 4.7 + p_seed * 29.0 + 2.0);
      float spd = speed * (0.8 + 0.4 * h11(k * 3.1 + ll * 6.3 + p_seed * 17.0));
      float s = q.y * ll;
      float f = fract(s / gap - t * spd / gap + ph);
      float dc = abs(f - 0.5) * gap;
      vec2 dq = vec2(dc - hl, abs(q.x - xc) - hwid);
      float dV = length(max(dq, 0.0)) + min(max(dq.x, dq.y), 0.0);
      if (dV < dCar) { dCar = dV; srel = clamp((f - 0.5) * gap / hl, -1.0, 1.0); }
    }
  }
  if (dCar > 1e2) return vec4(0.0);
  float sC = clamp(p_road * 2.8 / SIZE.y, 0.05, 0.5);
  float cov = fillw(dCar / SIZE.y, sC);
  if (cov <= 0.001) return vec4(0.0);
  vec3 col = mix(c1, c0, smoothstep(0.05, 0.9, srel));
  float glowA = EDGE * 0.60 * halo(max(dCar / SIZE.y, 0.0), clamp(p_road * 3.2 / SIZE.y, 0.04, 0.22));
  if (glowA > 0.001) {
    col = mix(col, c1, glowA * (1.0 - cov) * 0.75);
    cov = max(cov, glowA);
  }
  return vec4(col, cov);
}`,
});
