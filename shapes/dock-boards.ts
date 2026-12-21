import { defineShape } from '../core/index.ts';

const SDF = `
float sdRoundBox(vec2 p, vec2 b, float r) {
  float rr = min(r, min(b.x, b.y));
  vec2 q = abs(p) - b + rr;
  return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - rr;
}
`;

// One seam light's heat over time, shared by the seam glow and the flash so they ignite together.
const HEAT = `
float fireHeat(float idx, float n) {
  float dt = T - (p_start + p_span * (idx / max(n - 1.0, 1.0)));
  float h = 0.0;
  if (dt > 0.0) {
    if (dt < 0.05) {
      float x = 1.0 - dt / 0.05;
      h = 1.0 - x * x * x;
    } else {
      float g = dt - 0.05;
      if (g < p_hold) {
        h = 1.0;
      } else {
        float d = (g - p_hold) / max(p_decay, 1e-3);
        if (d < 1.0) {
          float q = 1.0 - d;
          h = q * q;
        }
      }
    }
  }
  return h;
}
`;

export const dockPlanks = defineShape({
  name: 'dock-planks',
  about: 'A patch of sawn dock boards with dark seams, grain, bevels and staggered ends.',
  params: { pitch: 0.7, gap: 0.085, boards: 7, len: 1.2, reveal: 1 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 q = uv * SIZE;
  float sc = max(SIZE.y, 1e-4);
  float pitch = max(p_pitch, 0.02);
  float nb = max(p_boards, 1.0);
  float rev = clamp(p_reveal, 0.0, 1.0);
  float cx = q.x + 0.5 * (nb - 1.0) * pitch;
  float jf = floor(cx / pitch + 0.5);
  float inside = step(0.0, jf) * step(jf, nb - 1.0);
  float j = clamp(jf, 0.0, nb - 1.0);
  float dx = cx - j * pitch;
  float gapHalf = p_gap * pitch;
  float halfW = max(0.5 * pitch - gapHalf, 0.01);
  float grain = hash21(vec2(j + 3.0, PLAY * 37.0));
  float grain2 = hash21(vec2(j + 11.0, PLAY * 53.0));
  float end = p_len * rev * (0.80 + 0.20 * grain);
  float lim = mix(halfW, 0.5 * pitch, inside);
  float d = max(abs(dx) - lim, abs(q.y) - end);
  float cov = fillw(d / sc, 0.25) * step(0.01, rev);
  float inGap = step(halfW, abs(dx));
  float ux = dx / halfW;
  float warp = 0.55 * sin(q.y * 2.6 + grain * 19.0) + 0.35 * sin(q.y * 6.1 + grain2 * 31.0);
  float band = 0.5 + 0.5 * sin(ux * 5.5 + warp + grain * 23.0);
  float fine = 0.5 + 0.5 * sin(ux * 21.0 + warp * 2.3 + grain2 * 17.0);
  float tone = clamp(0.62 * band + 0.38 * fine, 0.0, 1.0);
  vec3 base = mix(c0, c1, 0.10 + 0.42 * tone);
  float rim = smoothstep(halfW - 0.10 * pitch, halfW, abs(dx));
  base *= 1.0 - 0.30 * rim;
  vec3 wood = base * (0.42 + 0.20 * grain + 0.10 * tone);
  float kx = (grain - 0.5) * halfW * 1.3;
  float ky = (grain2 - 0.5) * end * 1.5;
  vec2 kd = vec2((dx - kx) / max(0.20 * halfW, 1e-3), (q.y - ky) / max(0.26 * end, 1e-3));
  wood *= 1.0 - 0.26 * exp(-dot(kd, kd));
  wood = mix(wood, c2 * 0.8, 0.10 * smoothstep(0.55, 0.95, tone));
  vec3 seam = mix(c0, c1, 0.15) * 0.10;
  vec3 tint = mix(wood, seam, inGap);
  float bevel = smoothstep(halfW - 0.045 * pitch, halfW - 0.012 * pitch, abs(dx)) * (1.0 - inGap);
  tint = mix(tint, c2, 0.65 * bevel);
  float endLine = smoothstep(end - 0.045 * p_len, end - 0.006 * p_len, abs(q.y));
  tint = mix(tint, mix(c2, c0, 0.25) * 0.75, 0.6 * endLine);
  vec2 nd = vec2(dx, abs(q.y) - 0.76 * end);
  float nail = (1.0 - smoothstep(0.016, 0.038, length(nd))) * (1.0 - inGap);
  tint = mix(tint, c2, 0.75 * nail);
  return vec4(inked(tint, d / sc), cov);
}`,
});

export const dockSeams = defineShape({
  name: 'dock-seams',
  about: 'Warm light spilling out of a dock seam and across the faces of the boards either side.',
  params: { pitch: 0.7, n: 6, len: 1.2, gap: 0.085, start: 0.06, span: 0.84, hold: 0.3, decay: 0.22 },
  glsl: `${SDF}${HEAT}vec4 shape(vec2 uv) {
  vec2 q = uv * SIZE;
  float sc = max(SIZE.y, 1e-4);
  float pitch = max(p_pitch, 0.02);
  float n = max(p_n, 1.0);
  float L = max(p_len, 1e-3);
  float flatness = 1.0 - step(0.2, EDGE);
  float fi = (q.x + 0.5 * (n - 1.0) * pitch) / pitch;
  float idx = floor(fi + 0.5);
  float valid = step(0.0, idx) * step(idx, n - 1.0);
  float xg = (idx - 0.5 * (n - 1.0)) * pitch;
  float dx = q.x - xg;
  float t = clamp(abs(dx) / (0.5 * pitch), 0.0, 1.0);
  float yy = (mod(idx, 2.0) < 0.5 ? 1.0 : -1.0) * L * (0.34 - 0.10 * (mod(idx, 3.0) / 2.0));
  float frac = clamp(idx / max(n - 1.0, 1.0), 0.0, 1.0);
  float boost = 0.80 + 0.42 * frac;
  float h = fireHeat(idx, n) * valid;
  float dy = q.y - yy;
  float endFade = 1.0 - smoothstep(0.68, 0.98, abs(q.y) / L);
  float ady = dy / (0.55 * L);
  float along = exp(-ady * ady) * endFade;
  float hot = clamp(h * boost, 0.0, 1.25);
  if (flatness > 0.5) {
    float hs = clamp(h, 0.0, 1.0);
    float bw = max(p_gap * pitch + 0.03, 0.75 * PIXEL * SIZE.y);
    float b1 = max(bw * hs, 1e-4);
    float l1 = max(L * (0.26 + 0.62 * hs) * boost * hs, 1e-4);
    float dOut = sdRoundBox(vec2(dx, dy), vec2(b1, l1), b1 * 0.8);
    float dIn = sdRoundBox(vec2(dx, dy), vec2(b1 * 0.45, l1 * 0.70), b1 * 0.40);
    float mOut = fillw(dOut / sc, 0.2) * step(0.002, h);
    float mIn = fillw(dIn / sc, 0.2) * step(0.002, h);
    vec3 tint = mix(c1, c2, mIn);
    return vec4(tint, mOut * step(0.01, valid));
  }
  float lineW = max(2.0 * p_gap, 0.05);
  float lt = t / lineW;
  float line = exp(-lt * lt) * 1.25;
  float e = max(1.0 - t, 0.0);
  float mid = e * e * 1.05 + e * e * e * 0.75;
  float spill = e * e * e * 0.35;
  float k = hot * along * valid;
  float w2 = line * k;
  float w1 = mid * k;
  float w0 = spill * k;
  float tot = w0 + w1 + w2;
  if (tot < 0.003) return vec4(0.0);
  vec3 rgb = (w0 * c0 + w1 * c1 + w2 * c2) / tot;
  return vec4(rgb, clamp(tot, 0.0, 1.0));
}`,
});

export const dockLights = defineShape({
  name: 'dock-lights',
  about: 'A chain of bright seam flashes, one in each gap, each with a core, a cross flare and a soft halo.',
  params: { pitch: 0.7, n: 6, len: 1.2, flash: 0.62, scale: 1, start: 0.06, span: 0.84, hold: 0.3, decay: 0.22 },
  glsl: `${SDF}${HEAT}vec4 shape(vec2 uv) {
  vec2 q = uv * SIZE;
  float pitch = max(p_pitch, 0.02);
  float n = max(p_n, 1.0);
  float L = max(p_len, 1e-3);
  float flatness = 1.0 - step(0.2, EDGE);
  float fi = (q.x + 0.5 * (n - 1.0) * pitch) / pitch;
  float base = floor(fi + 0.5);
  vec3 accRgb = vec3(0.0);
  float accA = 0.0;
  for (int o = -1; o <= 1; o++) {
    float idx = base + float(o);
    float ok = step(0.0, idx) * step(idx, n - 1.0);
    float h = fireHeat(idx, n) * ok;
    if (h > 0.001) {
      float frac = clamp(idx / max(n - 1.0, 1.0), 0.0, 1.0);
      float boost = 0.80 + 0.42 * frac;
      float R = max(p_flash * p_scale * boost, 1e-3);
      float xg = (idx - 0.5 * (n - 1.0)) * pitch;
      float yy = (mod(idx, 2.0) < 0.5 ? 1.0 : -1.0) * L * (0.34 - 0.10 * (mod(idx, 3.0) / 2.0));
      vec2 pl = (q - vec2(xg, yy)) / R;
      if (flatness > 0.5) {
        vec2 ap = abs(pl) / max(h, 1e-4);
        float k = R / max(SIZE.y, 1e-4);
        float dOut = ((ap.x + ap.y) * 0.62 - 0.53) * k;
        float dBar = sdRoundBox(ap, vec2(0.98, 0.15), 0.12) * k;
        float dRay = sdRoundBox(ap, vec2(0.13, 0.90), 0.11) * k;
        float dCore = sdRoundBox(ap, vec2(0.24, 0.46), 0.20) * k;
        float mOut = fillw(dOut, 0.16);
        float mBar = fillw(min(dBar, dRay), 0.16);
        float mCore = fillw(dCore, 0.16);
        float mAny = max(mOut, max(mBar, mCore));
        if (mAny > 0.001) {
          vec3 it = c0;
          it = mix(it, c1, mBar);
          it = mix(it, c2, mCore);
          accRgb = it * mAny + accRgb * (1.0 - mAny);
          accA = mAny + accA * (1.0 - mAny);
        }
      } else {
        float r2 = dot(pl, pl);
        float rr = sqrt(r2);
        float win = 1.0 - smoothstep(0.66, 0.93, rr);
        float cx = pl.x / 0.11;
        float cy = pl.y / 0.32;
        float core = exp(-cx * cx - cy * cy);
        float bx = pl.x / 0.50;
        float by = pl.y / 0.08;
        float bar = exp(-by * by - bx * bx);
        float rx = pl.x / 0.05;
        float ry = pl.y / 0.58;
        float ray = exp(-rx * rx - ry * ry);
        float halo = exp(-r2 / 0.28);
        float w2 = clamp(core * 1.7, 0.0, 1.35) * h;
        float w1 = clamp(bar * 1.20 + ray * 1.05, 0.0, 1.3) * h * 1.1;
        float w0 = clamp(halo * 0.70, 0.0, 1.0) * h * 0.85;
        w0 *= win;
        w1 *= win;
        w2 *= win;
        accRgb += w0 * c0 + w1 * c1 + w2 * c2;
        accA += w0 + w1 + w2;
      }
    }
  }
  if (accA < 0.002) return vec4(0.0);
  vec3 rgb = accRgb / max(accA, 1e-4);
  return vec4(rgb, clamp(accA, 0.0, 1.0));
}`,
});
