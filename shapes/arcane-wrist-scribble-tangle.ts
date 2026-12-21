// Shapes for arcane.wrist-scribble-tangle: tangled scribbled ink lines wound in 3D around a vertical wrist, with
// front and back branches of the cylinder solved per pixel and a simple forearm silhouette for 2D fallbacks.
import { defineShape } from '../core/define.ts';

/**
 * Tangled scribbled lines wrapped around an upright wrist cylinder.
 * Designed in space: every stroke is a curve in the unrolled cylinder surface (arc length x world height), wrapped
 * around a cylinder and projected with the 30 degree elevated view so rings read as ellipses and front loops pass
 * over the arm while back loops sit behind it. `back` selects the far half of the surface.
 * Paint with color 'primary' (front ink), color2 'secondary' (deep back/shade ink), color3 'accent' (hot stroke runs).
 */
export const scribbleWrap = defineShape({
  name: 'wrist-scribble-wrap',
  about: 'Tangled scribbled ink lines wrapped front and back around a vertical wrist cylinder, drawn on over time.',
  params: {
    rc: 0.34,
    band: 0.36,
    thick: 0.025,
    tangle: 0.7,
    loops: 3,
    tails: 2,
    phase: 0,
    draw: 1,
    seed: 0.3,
    back: 0,
  },
  glsl: `const float TAU6 = 6.2831853;

// Perpendicular distance in the unrolled cylinder surface from (U, V) to the graph V = f(U).
// f and fp are in screen-height units; 0.75 accounts for the 30 degree elevation foreshortening of world height.
float inkDist(float V, float f, float fp) {
  return abs(V - f) / sqrt(0.75 + fp * fp);
}

vec4 shape(vec2 uv) {
  float Rc = max(p_rc, 0.08);
  float ax = abs(uv.x);
  if (ax >= Rc) return vec4(0.0);
  float back = step(0.5, p_back);
  // Front half: theta in [-PI/2, PI/2]; far half: theta in [PI/2, 3PI/2] (same screen x, mirrored in depth).
  float thF = asin(clamp(uv.x / Rc, -1.0, 1.0));
  float cosT = cos(thF);
  float c3 = mix(cosT, -cosT, back);
  float s = mix(thF, 3.14159265 - thF, back) / TAU6;
  // V is the screen y a point of world height 0.866*h would project to on the cylinder surface.
  float V = uv.y + 0.5 * Rc * c3;

  float B = max(p_band, 0.05);
  if (abs(V) > B * 1.9 + p_thick * 4.0) return vec4(0.0);
  float tg = clamp(p_tangle, 0.0, 2.0);
  float loops = max(1.0, floor(p_loops + 0.5));
  float tails = max(0.0, floor(p_tails + 0.5));
  float prog = clamp(p_draw, 0.0, 1.0) * (loops + tails);
  float w = s + p_phase;
  float minHalf = 0.55 * PIXEL;

  float best = 1.0;
  vec3 col = c0;

  // Closed wavy loops that wind once round the wrist, tilted and wobbled so they cross and tangle.
  for (int i = 0; i < 5; i++) {
    float fi = float(i);
    if (fi < loops) {
      float rev = clamp(prog - fi, 0.0, 1.0);
      if (rev > 0.001) {
        float start = 0.11 + fi * 0.17 + p_seed;
        float delta = fract(w - start);
        if (delta < rev) {
          float ci = ((fi + 0.5) / loops - 0.5) * 1.15 * B;
          float odd = mod(fi, 2.0);
          float k2 = 2.0 + odd;
          float k3 = 4.0 + odd;
          float a1 = B * (0.30 + 0.10 * tg);
          float a2 = B * (0.16 + 0.14 * tg);
          float a3 = B * (0.05 + 0.10 * tg);
          float p1 = fi * 2.17 + p_seed * 3.0 + 0.4;
          float p2 = fi * 1.31 + 0.8;
          float p3 = fi * 0.93 + 2.1;
          float th1 = TAU6 * w + p1;
          float th2 = TAU6 * k2 * w + p2;
          float th3 = TAU6 * k3 * w + p3;
          float f = ci + a1 * sin(th1) + a2 * sin(th2) + a3 * sin(th3);
          float fp = (a1 * cos(th1) + a2 * k2 * cos(th2) + a3 * k3 * cos(th3)) / Rc;
          float d = inkDist(V, f, fp);
          float press = 0.78 + 0.26 * sin(TAU6 * 2.0 * w + fi * 1.7) + 0.10 * sin(TAU6 * 5.0 * s + fi * 2.3);
          float hw = max(p_thick * max(0.45, press), minHalf);
          float sd = d - hw;
          if (sd < best) {
            best = sd;
            float grad = 0.32 + 0.68 * (0.5 + 0.5 * sin(TAU6 * w + fi * 1.9 + p_seed * 5.0));
            // Alternate loops between the primary/accent and primary/secondary ramps so every colour role is painted.
            float oddI = step(0.5, mod(fi, 2.0));
            vec3 fcol = mix(mix(c0, c2, grad), mix(c0, c1, grad), oddI);
            vec3 bcol = mix(c1, c0, 0.20 + 0.22 * grad);
            col = mix(fcol, bcol, back);
          }
        }
      }
    }
  }

  // Open spiral strokes winding round more than a turn and crossing the loops diagonally.
  for (int j = 0; j < 3; j++) {
    float fj = float(j);
    if (fj < tails) {
      float rev = clamp(prog - loops - fj, 0.0, 1.0);
      if (rev > 0.001) {
        float s0 = 0.06 + 0.31 * fj + p_seed * 1.7;
        float L = 1.22 + 0.26 * fj + 0.18 * fract(p_seed * 2.3);
        float oddJ = mod(fj, 2.0);
        float dir = mix(1.0, -1.0, oddJ);
        float base = (fj < 0.5 ? -0.30 : (fj < 1.5 ? 0.10 : -0.02)) * B;
        float slope = dir * (0.74 + 0.16 * tg) * B / L;
        float k0 = floor(s0 - w);
        float head = s0 + rev * L;
        for (int cc = 0; cc < 2; cc++) {
          float ww = w + k0 + float(cc);
          if (ww >= s0 && ww <= head) {
            float dw = ww - s0;
            float qa = 0.09 * B * (0.5 + tg);
            float qb = 0.04 * B;
            float q1 = TAU6 * 2.0 * ww + fj * 1.9 + p_seed * 4.0;
            float q2 = TAU6 * 4.0 * ww + fj * 2.7;
            float f = base + slope * dw + qa * sin(q1) + qb * sin(q2);
            float fp = (slope / TAU6 + qa * 2.0 * cos(q1) + qb * 4.0 * cos(q2)) / Rc;
            float d = inkDist(V, f, fp);
            float press = 0.82 + 0.20 * sin(TAU6 * 3.0 * ww + fj * 2.1);
            float hw = max(p_thick * max(0.5, press) * 0.94, minHalf);
            float sd = d - hw;
            if (sd < best) {
              best = sd;
              float gt = clamp(dw / L, 0.0, 1.0);
              vec3 fcol = mix(c1, c2, gt);
              vec3 bcol = mix(c1, c0, 0.18 + 0.20 * gt);
              col = mix(fcol, bcol, back);
            }
          }
        }
      }
    }
  }

  if (best > 0.09) return vec4(0.0);
  // The line is a small detail of the quad, so its edge softness follows its own half-width, not the quad's.
  float a = fillw(best, clamp(p_thick * 3.5, 0.08, 0.3));
  if (a < 0.002) return vec4(0.0);
  return vec4(col, a);
}`,
});

/**
 * Plain forearm and wrist silhouette used where the wrist column mesh cannot draw (Canvas 2D fallbacks).
 * Paint with color 'primary' (skin lit side), color2 'secondary' (shade and wrist creases) and color3 'accent' (rim).
 * Spans |uv.x| <= 0.87 and |uv.y| <= 0.9.
 */
export const wristArm = defineShape({
  name: 'wrist-arm-fallback',
  about: 'A simple upright forearm and wrist silhouette shaded with a soft highlight, rim accent and wrist creases.',
  params: {},
  glsl: `vec4 shape(vec2 uv) {
  float taper = 0.87 * (1.0 - 0.06 * smoothstep(-0.5, 0.9, uv.y));
  vec2 q = vec2(uv.x / taper, uv.y / 0.9);
  float r = length(q);
  float d = (r - 1.0) * 0.42;
  float a = fillw(d, 0.5);
  if (a < 0.002) return vec4(0.0);
  float nx = uv.x / taper;
  vec3 col = mix(c0, c1, clamp(0.12 + 0.88 * smoothstep(-0.1, 0.95, nx), 0.0, 1.0));
  float sp = (nx + 0.38) / 0.24;
  float spec = exp(-sp * sp);
  col = mix(col, c0, spec * 0.55);
  float rim = smoothstep(0.55, 0.95, nx);
  col = mix(col, c2, rim * 0.35);
  float c1s = (uv.y + 0.28) / 0.045;
  float c2s = (uv.y + 0.40) / 0.032;
  float crease = exp(-c1s * c1s) * (0.5 + 0.5 * cos(uv.x * 3.2));
  float crease2 = exp(-c2s * c2s) * (0.5 + 0.5 * cos(uv.x * 3.0 + 0.8));
  col = mix(col, c1, clamp(crease * 0.35 + crease2 * 0.25, 0.0, 0.6));
  col = inked(col, d);
  return vec4(col, a);
}`,
});

/**
 * Clenched fist sitting on top of the forearm column, so the prop reads as a wrist and arm.
 * Paint with color 'primary' (knuckles lit side, gold for skin unless recoloured), color2 'secondary' (shade and
 * knuckle creases) and color3 'accent' (rim). `top` is the arm top in quad uv and `ar` the arm radius in quad uv.
 */
export const wristFist = defineShape({
  name: 'wrist-fist',
  about: 'A flat-topped clenched fist with finger grooves and a folded thumb, shaded and outlined like the forearm below it.',
  params: { top: 0.53, ar: 0.21 },
  glsl: `vec4 shape(vec2 uv) {
  float ar = max(p_ar, 0.08);
  vec2 q = uv - vec2(0.0, p_top + 0.61 * ar);
  float rx = 1.16 * ar;
  float ry = 0.94 * ar;
  float cr = ry * 0.45;
  vec2 bb = abs(q) - vec2(rx - cr, ry - cr);
  float d = length(max(bb, 0.0)) + min(max(bb.x, bb.y), 0.0) - cr;
  vec2 tq = (q - vec2(-rx * 0.72, -ry * 0.10)) * vec2(1.0, 0.74);
  float td = length(tq) - ry * 0.42;
  d = min(d, td);
  float a = fillw(d, 0.4);
  if (a < 0.002) return vec4(0.0);
  float nx = clamp(q.x / rx, -1.0, 1.0);
  vec3 col = mix(c0, c1, smoothstep(-0.25, 0.9, nx));
  float sp = (nx + 0.44) / 0.25;
  float spec = exp(-sp * sp);
  col = mix(col, c0, spec * 0.42);
  float rim = smoothstep(0.5, 0.95, nx);
  col = mix(col, c2, rim * 0.32);
  float groove = 0.0;
  for (int i = 0; i < 3; i++) {
    float fx = (float(i) - 1.0) * 0.44 * rx;
    float bend = q.y / ry;
    float curve = fx + 0.10 * rx * bend * bend;
    float cs = (q.x - curve) / (0.065 * rx);
    float band = smoothstep(-ry * 0.05, ry * 0.3, q.y) * (1.0 - smoothstep(ry * 0.72, ry * 0.98, q.y));
    groove = max(groove, exp(-cs * cs) * band);
  }
  col = mix(col, c1, groove * 0.6);
  float tcs = (td - 0.08 * ry) / (0.15 * ry);
  col = mix(col, c1, exp(-tcs * tcs) * 0.45);
  float ws = (q.y + ry * 0.80) / (0.06 * ry);
  float fold = exp(-ws * ws) * smoothstep(rx * 0.2, rx * 0.95, abs(q.x));
  col = mix(col, c1, fold * 0.35);
  col = inked(col, d);
  return vec4(col, a);
}`,
});
