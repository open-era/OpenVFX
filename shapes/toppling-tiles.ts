import { defineShape } from '../core/define.ts';

// The tiles stand in a 3D row on the floor and pivot forward, toward the viewer, about their front-bottom
// edge until their broad face lies flat on the ground. Everything is designed in world space and projected
// onto the layer's plane with a small 3D camera: x right, y up, d depth away from the viewer.
//   screen x = x - 0.17 * d   (a slight yaw so the slab thickness shows on the left edge and the top face)
//   screen y = y + 0.58 * d   (camera raised above the floor: deeper floor points sit higher)
// The floor layer (tileFloor) uses the same projection, so shadows and landing rings sit under the tiles.
const KERNEL = `vec2 ttPoint(float x, float y, float d) { return vec2(x - 0.17 * d, y + 0.58 * d); }
vec2 ttFace(vec2 P, vec2 A, vec2 e1, vec2 e2) {
  vec2 r = P - A;
  float det = e1.x * e2.y - e1.y * e2.x;
  return vec2((r.x * e2.y - r.y * e2.x) / det, (e1.x * r.y - e1.y * r.x) / det);
}
float ttEdge(vec2 ab, vec2 e1, vec2 e2) {
  float det = abs(e1.x * e2.y - e1.y * e2.x);
  float da = min(ab.x, 1.0 - ab.x) * det / max(length(e2), 1e-4);
  float db = min(ab.y, 1.0 - ab.y) * det / max(length(e1), 1e-4);
  return -min(da, db);
}
vec4 ttOver(vec4 top, vec4 bottom) { return top + bottom * (1.0 - top.a); }
vec3 ttFrontPaint(float a, float b, float w, float h, float seed) {
  float invR = 1.0 / max(SIZE.x, 0.001);
  float X = (a - 0.5) * w;
  float Y = (b - 0.5) * h;
  float lit = clamp(0.32 + 0.60 * smoothstep(0.0, 0.92, b) - 0.08 * (a - 0.5), 0.0, 1.0);
  vec3 paint = mix(c1, c0, lit);
  vec2 q = abs(vec2(X, Y)) - vec2(w * 0.5 - 0.115, h * 0.5 - 0.125);
  float frame = max(q.x, q.y);
  float groove = fillw((abs(frame) - 0.016) * invR, 0.08);
  paint = mix(paint, c1, 0.60 * groove);
  float topEdge = fillw((min(b, 1.0 - b) * h - 0.110) * invR, 0.12) * step(0.5, b);
  float leftEdge = fillw((min(a, 1.0 - a) * w - 0.055) * invR, 0.12) * step(a, 0.5);
  float rightEdge = fillw((min(a, 1.0 - a) * w - 0.045) * invR, 0.10) * step(0.5, a);
  paint = mix(paint, c2, clamp(0.68 * topEdge + 0.30 * leftEdge + 0.36 * rightEdge, 0.0, 1.0));
  float band = abs(X * 0.72 + Y - 0.16) - 0.145;
  paint = mix(paint, c2, 0.24 * fillw(band * invR, 0.22));
  float gr = vnoise(vec2(X, Y) * vec2(23.0, 19.0) + vec2(seed, seed * 0.37));
  paint *= 0.92 + 0.15 * gr;
  return paint;
}
vec3 ttBackPaint(float a, float b, float w, float h, float seed) {
  float invR = 1.0 / max(SIZE.x, 0.001);
  float X = (a - 0.5) * w;
  float Y = (b - 0.5) * h;
  float lit = clamp(0.46 + 0.42 * smoothstep(0.0, 0.85, b) - 0.06 * (a - 0.5), 0.0, 1.0);
  vec3 paint = mix(c1, c0, lit);
  vec2 q = abs(vec2(X, Y)) - vec2(w * 0.5 - 0.105, h * 0.5 - 0.115);
  float frame = max(q.x, q.y);
  float groove = fillw((abs(frame) - 0.016) * invR, 0.08);
  paint = mix(paint, c1, 0.55 * groove);
  float panel = fillw((frame + 0.02) * invR, 0.16);
  paint = mix(paint, c2, 0.20 * panel);
  float score = fillw((abs(abs(a - 0.5) * w - 0.17) - 0.013) * invR, 0.08);
  paint = mix(paint, c1, 0.42 * score * panel);
  float band = abs(X * 0.65 - Y + 0.10) - 0.15;
  paint = mix(paint, c2, 0.28 * fillw(band * invR, 0.22));
  paint = mix(paint, c2, 0.44 * fillw((min(b, 1.0 - b) * h - 0.10) * invR, 0.14) * step(b, 0.5));
  float gr = vnoise(vec2(X, Y) * vec2(23.0, 19.0) + vec2(seed * 1.7, seed * 0.41));
  paint *= 0.92 + 0.15 * gr;
  return paint;
}
vec3 ttTopPaint(float a, float b, float w, float seed) {
  vec3 paint = mix(c2, c0, 0.07 + 0.05 * b);
  paint *= 0.94 + 0.10 * vnoise(vec2((a - 0.5) * w * 20.0, b * 3.0 + seed));
  return paint;
}
vec3 ttSidePaint(float a, float b, float seed) {
  vec3 paint = mix(c1, c0, 0.10 + 0.30 * b);
  paint *= 0.94 + 0.10 * vnoise(vec2(a * 4.0 + seed, b * 12.0));
  return paint;
}`;

export const topplingTiles = defineShape({
  name: 'toppling-tiles',
  about: 'A row of upright slab tiles on a floor; each pivots forward about its front edge in turn and slaps flat, showing its thickness.',
  params: { count: 5, gap: 0.84, w: 0.54, h: 0.98, t: 0.16, start: 0.14, step: 0.2375, tumble: 0.46, bounce: 0.13, vanish: 1.9, cx: 0, cy: 0.16 },
  glsl: `${KERNEL}
vec4 shape(vec2 uv) {
  vec2 P = uv * SIZE + vec2(p_cx, p_cy);
  float invR = 1.0 / max(min(SIZE.x, SIZE.y), 0.001);
  vec4 acc = vec4(0.0);
  float halfRow = 0.5 * (p_count - 1.0);
  float fallT = max(p_tumble, 0.02);
  for (int k = 0; k < 8; k++) {
    float fi = float(k);
    if (fi < p_count) {
      float sA = fract(PLAY * (3.71 + fi * 2.39) + fi * 0.417);
      float sB = fract(PLAY * (6.13 + fi * 3.17) + 0.673 + fi * 0.231);
      float sC = fract(PLAY * (9.47 + fi * 4.03) + 0.291 + fi * 0.371);
      float wI = p_w * (0.95 + 0.10 * sA);
      float hI = p_h * (0.96 + 0.08 * sB);
      float tI = p_t * (0.94 + 0.12 * sC);
      float xk = (fi - halfRow) * p_gap + (sA - 0.5) * 0.04;
      float keep = 1.0 - smoothstep(0.0, 1.0, clamp((T - p_vanish - fi * p_step * 0.25) / 0.24, 0.0, 1.0));
      float bx0 = xk - wI * 0.55 - 0.17 * (tI + hI) - 0.08;
      float bx1 = xk + wI * 0.55 + 0.17 * (tI + hI) + 0.08;
      float by0 = -0.58 * (tI + hI) - 0.10;
      float by1 = hI + 0.58 * tI + 0.10;
      if (keep > 0.004 && P.x > bx0 && P.x < bx1 && P.y > by0 && P.y < by1) {
        float tau = T - (p_start + fi * p_step + (sC - 0.5) * 0.02);
        float theta = 0.0;
        if (tau > 0.0) {
          float s = clamp(tau / fallT, 0.0, 1.0);
          theta = 1.5707963 * pow(s, 3.0);
          if (tau > fallT && p_bounce > 0.0) {
            float tr = clamp((tau - fallT) / 0.34, 0.0, 1.0);
            theta -= p_bounce * sin(3.14159265 * tr);
          }
          theta = clamp(theta, 0.0, 1.5707963);
        }
        float ct = cos(theta);
        float st = sin(theta);
        vec2 pv = ttPoint(xk, 0.0, -tI * 0.5);
        vec2 pU = vec2(1.0, 0.0);
        vec2 pV = vec2(0.17 * st, ct - 0.58 * st);
        vec2 pE = vec2(-0.17 * ct, st + 0.58 * ct);
        vec2 fc = ttPoint(xk, 0.0, -tI * 0.5 - hI * 0.5);
        float seed = fi * 7.3 + PLAY * 11.0 + 1.0;
        // left side face: u = -w/2, spans v (height) and e (thickness)
        {
          vec2 A = pv - pU * (wI * 0.5);
          vec2 gA = fc + keep * (A - fc);
          vec2 g1 = keep * (pV * hI);
          vec2 g2 = keep * (pE * tI);
          vec2 ab = ttFace(P, gA, g1, g2);
          float dW = ttEdge(ab, g1, g2);
          if (dW < 0.04) {
            float cov = fillw(dW * invR, 0.24);
            if (cov > 0.002) {
              vec3 paint = ttSidePaint(ab.x, ab.y, seed);
              paint = inked(paint, dW * invR * 1.7);
              acc = ttOver(vec4(paint * cov, cov), acc);
            }
          }
        }
        // broad face that ends up lying on the floor (visible once the tile passes edge-on)
        if (pV.y < -0.02) {
          vec2 A = pv - pU * (wI * 0.5) + pE * tI;
          vec2 gA = fc + keep * (A - fc);
          vec2 g1 = keep * (pU * wI);
          vec2 g2 = keep * (pV * hI);
          vec2 ab = ttFace(P, gA, g1, g2);
          float dW = ttEdge(ab, g1, g2);
          if (dW < 0.04) {
            float cov = fillw(dW * invR, 0.28);
            if (cov > 0.002) {
              vec3 paint = ttBackPaint(ab.x, ab.y, wI, hI, seed);
              paint = inked(paint, dW * invR * 1.7);
              acc = ttOver(vec4(paint * cov, cov), acc);
            }
          }
        }
        // top face: v = h, spans u (width) and e (thickness); always visible
        {
          vec2 A = pv - pU * (wI * 0.5) + pV * hI;
          vec2 gA = fc + keep * (A - fc);
          vec2 g1 = keep * (pU * wI);
          vec2 g2 = keep * (pE * tI);
          vec2 ab = ttFace(P, gA, g1, g2);
          float dW = ttEdge(ab, g1, g2);
          if (dW < 0.03) {
            float cov = fillw(dW * invR, 0.16);
            if (cov > 0.002) {
              vec3 paint = ttTopPaint(ab.x, ab.y, wI, seed);
              paint = inked(paint, dW * invR * 1.7);
              acc = ttOver(vec4(paint * cov, cov), acc);
            }
          }
        }
        // front broad face: e = 0, visible until the tile passes edge-on
        if (pV.y > 0.02) {
          vec2 A = pv - pU * (wI * 0.5);
          vec2 gA = fc + keep * (A - fc);
          vec2 g1 = keep * (pU * wI);
          vec2 g2 = keep * (pV * hI);
          vec2 ab = ttFace(P, gA, g1, g2);
          float dW = ttEdge(ab, g1, g2);
          if (dW < 0.04) {
            float cov = fillw(dW * invR, 0.28);
            if (cov > 0.002) {
              vec3 paint = ttFrontPaint(ab.x, ab.y, wI, hI, seed);
              paint = inked(paint, dW * invR * 1.7);
              acc = ttOver(vec4(paint * cov, cov), acc);
            }
          }
        }
      }
    }
  }
  return vec4(acc.a > 0.002 ? acc.rgb / acc.a : vec3(0.0), acc.a);
}`,
});

export const tileFloor = defineShape({
  name: 'tile-floor',
  about: 'Soft dark contact shadows under standing and fallen tiles and a bright ring spreading where each tile slaps the floor.',
  params: { count: 5, gap: 0.84, w: 0.54, h: 0.98, t: 0.16, start: 0.14, step: 0.2375, tumble: 0.46, bounce: 0.13, vanish: 1.9, cx: 0, cy: 0.16 },
  glsl: `${KERNEL}
vec4 shape(vec2 uv) {
  vec2 P = uv * SIZE + vec2(p_cx, p_cy);
  float invR = 1.0 / max(min(SIZE.x, SIZE.y), 0.001);
  vec4 acc = vec4(0.0);
  float halfRow = 0.5 * (p_count - 1.0);
  float fallT = max(p_tumble, 0.02);
  for (int k = 0; k < 8; k++) {
    float fi = float(k);
    if (fi < p_count) {
      float sA = fract(PLAY * (3.71 + fi * 2.39) + fi * 0.417);
      float sB = fract(PLAY * (6.13 + fi * 3.17) + 0.673 + fi * 0.231);
      float sC = fract(PLAY * (9.47 + fi * 4.03) + 0.291 + fi * 0.371);
      float wI = p_w * (0.95 + 0.10 * sA);
      float hI = p_h * (0.96 + 0.08 * sB);
      float tI = p_t * (0.94 + 0.12 * sC);
      float xk = (fi - halfRow) * p_gap + (sA - 0.5) * 0.04;
      float keep = 1.0 - smoothstep(0.0, 1.0, clamp((T - p_vanish - fi * p_step * 0.25) / 0.24, 0.0, 1.0));
      if (keep > 0.004) {
        float tau = T - (p_start + fi * p_step + (sC - 0.5) * 0.02);
        float theta = 0.0;
        if (tau > 0.0) {
          float s = clamp(tau / fallT, 0.0, 1.0);
          theta = 1.5707963 * pow(s, 3.0);
          if (tau > fallT && p_bounce > 0.0) {
            float tr = clamp((tau - fallT) / 0.34, 0.0, 1.0);
            theta -= p_bounce * sin(3.14159265 * tr);
          }
          theta = clamp(theta, 0.0, 1.5707963);
        }
        float ct = cos(theta);
        float st = sin(theta);
        // contact shadow: the tile's footprint on the floor, in floor coordinates
        float dmin = -tI * 0.5 - hI * st;
        float dmax = -tI * 0.5 + tI * ct;
        float L = dmax - dmin;
        vec2 A = ttPoint(xk - wI * 0.5, 0.0, dmin);
        vec2 e1 = vec2(wI, 0.0);
        vec2 e2 = ttPoint(0.0, 0.0, L);
        vec2 sc = A + (e1 + e2) * 0.5;
        vec2 gA = sc + keep * (A - sc);
        vec2 g1 = keep * e1;
        vec2 g2 = keep * e2;
        vec2 ab = ttFace(P, gA, g1, g2);
        float dW = ttEdge(ab, g1, g2);
        if (dW < 0.08) {
          float cov = fillw((dW - 0.015) * invR, 0.55);
          if (cov > 0.002) {
            vec3 sh = mix(c0, c1, 0.08 * smoothstep(-0.20, 0.0, dW));
            float aS = cov * 0.62;
            acc = ttOver(vec4(sh * aS, aS), acc);
          }
        }
        // landing ring: a circle on the floor, drawn in the same projection
        float age = T - (p_start + fi * p_step + p_tumble);
        if (age > 0.0 && age < 0.42) {
          float s = age / 0.42;
          float Rr = (0.28 + 0.95 * s) * (hI * 0.62 + wI * 0.35);
          float thick = max(0.100 * (1.0 - s) + 0.026, 0.026);
          vec2 pc = ttPoint(xk, 0.0, -tI * 0.5 - hI * 0.5);
          vec2 q = P - pc;
          float df = q.y / 0.58;
          float xf = q.x + 0.17 * df;
          float r = length(vec2(xf, df));
          float rd = abs(r - Rr) - thick * 0.5;
          float covR = fillw(rd * invR, 0.12);
          if (covR > 0.002) {
            vec3 rc = mix(c2, c1, 0.78);
            acc = ttOver(vec4(rc * covR, covR), acc);
          }
        }
      }
    }
  }
  return vec4(acc.a > 0.002 ? acc.rgb / acc.a : vec3(0.0), acc.a);
}`,
});
