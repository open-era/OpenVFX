import { defineShape } from '../core/define.ts';

/**
 * A long slatted wooden bench for the flex effect. One quad holds the whole bench: detail 0 the bowed seat plank,
 * 1 the backrest slats and uprights, 2 the fixed end frames, 3 the warm strain glint that rides the seat and
 * 4 a soft ground shadow that uses the layer's own quad. All geometry is in the quad's height units (uv.y), so it
 * scales cleanly with the quad when the effect closes by size.
 */
export const woodenBench = defineShape({
  name: 'wooden-bench',
  about: 'A long wooden bench: a gently bowed slatted seat, flexing backrest, fixed end frames, strain glint and shadow.',
  params: {
    bend: 0,
    hump: 0,
    humpX: 0,
    backBend: 0,
    strain: 0,
    grain: 0.65,
    slats: 3,
    backTop: 0.75,
    plank: 0.15,
    detail: 0,
    soft: 0,
  },
  glsl: `float benchArch(float x, float A) {
  float xn = x / max(0.001, 0.95 * A);
  return max(0.0, 1.0 - xn * xn);
}
float benchBow(float x, float A) {
  float a = benchArch(x, A);
  float d = (x - p_humpX) / max(0.01, 0.30 * A);
  return (p_bend + p_hump * exp(-d * d)) * a;
}
vec4 shape(vec2 uv) {
  vec2 pt = vec2(uv.x * ASPECT, uv.y);
  float A = max(0.35, ASPECT);
  float ph = PLAY * 6.2831853;
  if (p_detail < 0.5) {
    // Seat: one long plank, bowed by the flex, with wandering grain, a knot and sawn ends.
    float L = 0.95 * A;
    float hy = max(0.02, p_plank * 0.5);
    float mid = -0.15 - hy;
    float yb = pt.y - mid - benchBow(pt.x, A);
    float rr = min(0.042, hy * 0.85);
    vec2 box = vec2(abs(pt.x), abs(yb)) - vec2(L - rr, hy - rr);
    float d = length(max(box, 0.0)) + min(max(box.x, box.y), 0.0) - rr;
    float g = clamp(yb / hy, -1.0, 1.0);
    float wan = 0.55 * sin(pt.x * 0.85 + ph) + 0.26 * sin(pt.x * 1.95 + ph * 1.7 + 1.0);
    float gr = 0.5 + 0.5 * sin((g * 1.55 + wan * 0.85) * 5.4 + ph * 2.0);
    float fine = 0.5 + 0.5 * sin((g * 2.4 + wan * 1.35) * 12.0 + ph * 3.1);
    float lit = clamp(0.48 + 0.40 * g + 0.10 * benchArch(pt.x, A), 0.0, 1.0);
    vec3 wood = mix(c1, c0, clamp(0.24 + 0.66 * lit + 0.16 * (gr - 0.5), 0.0, 1.0));
    wood = mix(wood, c1 * 0.58, (1.0 - gr) * 0.42 * p_grain);
    wood = mix(wood, c0, fine * 0.10 * p_grain);
    wood = mix(wood, c2, smoothstep(0.02, 0.72, g) * (0.62 + 0.24 * fine));
    wood = mix(wood, c1 * 0.50, (1.0 - smoothstep(-0.98, -0.45, g)) * 0.55);
    float kx = (fract(PLAY * 3.71 + 0.17) * 2.0 - 1.0) * 0.62 * L;
    float ky = (fract(PLAY * 7.19 + 0.53) * 2.0 - 1.0) * 0.42;
    float kr = length(vec2((pt.x - kx) * 0.62, (g - ky) * 1.45));
    float knot = 1.0 - smoothstep(0.10, 0.30, kr);
    float ring = 1.0 - smoothstep(0.035, 0.11, abs(kr - 0.26));
    wood = mix(wood, c1 * 0.48, max(knot * 0.75, ring * 0.55) * p_grain);
    float cap = smoothstep(L - 0.085, L - 0.030, abs(pt.x));
    float er = length(vec2((abs(pt.x) - L) * 0.55, g * 1.5));
    float ering = 0.5 + 0.5 * sin(er * 22.0 + ph);
    vec3 capWood = mix(c2, mix(c1, c0, 0.35 + 0.45 * ering), 0.38);
    wood = mix(wood, capWood, cap * 0.85);
    return vec4(inked(wood, d * 0.95), fillw(d, 0.24));
  }
  if (p_detail < 1.5) {
    // Backrest: horizontal slats and two uprights, bowed a little more at the top.
    float top = p_backTop;
    float seatTop = -0.15;
    float H = max(0.15, top - seatTop);
    float arch = benchArch(pt.x, A);
    float v = clamp((pt.y - seatTop) / H, 0.0, 1.0);
    float yv = pt.y - p_backBend * arch * v * v;
    float vBot = seatTop + 0.15;
    float vTop = top - 0.035;
    float n = clamp(floor(p_slats + 0.5), 2.0, 5.0);
    float cellH = max(0.03, (vTop - vBot) / n);
    float cell = (yv - vBot) / cellH;
    float idx = floor(cell);
    float kk = clamp(idx, 0.0, n - 1.0);
    float cy = vBot + (kk + 0.5) * cellH;
    float yb = yv - cy;
    float hy = cellH * (idx > n - 1.5 ? 0.36 : 0.29);
    float r = min(0.035, hy * 0.75);
    float hx = 0.90 * A;
    vec2 box = vec2(abs(pt.x) - (hx - r), abs(yb) - (hy - r));
    float dSlat = length(max(box, 0.0)) + min(max(box.x, box.y), 0.0) - r;
    float halfW = 0.060;
    float upY0 = -0.17;
    float upY1 = top + benchArch(0.82 * A, A) * p_backBend;
    float upMid = (upY0 + upY1) * 0.5;
    float upHalf = max(0.05, (upY1 - upY0) * 0.5);
    float ru = min(0.028, halfW * 0.6);
    vec2 ub = vec2(abs(abs(pt.x) - 0.82 * A) - (halfW - ru), abs(pt.y - upMid) - (upHalf - ru));
    float dUp = length(max(ub, 0.0)) + min(max(ub.x, ub.y), 0.0) - ru;
    float useUp = step(dUp, dSlat);
    float d = min(dUp, dSlat);
    float g = mix(clamp(yb / hy, -1.0, 1.0), clamp((abs(pt.x) - 0.82 * A) / halfW, -1.0, 1.0), useUp);
    float wan = 0.52 * sin(pt.x * 0.95 + ph + 1.7) + 0.24 * sin(pt.x *2.3 + ph * 1.4);
    float gr = 0.5 + 0.5 * sin((g * 1.6 + wan * 0.85) * 5.2 + ph * 2.6);
    float fine = 0.5 + 0.5 * sin((g * 2.4 + wan * 1.30) * 12.0 + ph * 0.7);
    float lit = clamp(0.44 + 0.40 * g + 0.16 * v, 0.0, 1.0);
    vec3 wood = mix(c1, c0, clamp(0.18 + 0.64 * lit + 0.16 * (gr - 0.5), 0.0, 1.0));
    wood = mix(wood, c1 * 0.56, (1.0 - gr) * 0.40 * p_grain);
    wood = mix(wood, c0, fine * 0.10 * p_grain);
    wood = mix(wood, c2, smoothstep(0.05, 0.75, g) * (0.58 + 0.24 * fine));
    wood = mix(wood, c1 * 0.50, (1.0 - smoothstep(-0.98, -0.45, g)) * 0.50);
    return vec4(inked(wood, d * 0.95), fillw(d, 0.22));
  }
  if (p_detail < 2.5) {
    // End frames: two tapered posts on foot pads, a low stretcher and a knee brace at each end.
    float GY = -0.95;
    float top = -0.15 - p_plank;
    float legAX = 0.82 * A;
    float xl = abs(pt.x) - legAX;
    float tG = clamp((top - pt.y) / max(0.01, top - GY), 0.0, 1.0);
    float hw = 0.050 + 0.024 * tG;
    float midY = (GY + top) * 0.5;
    float halfH = (top - GY) * 0.5;
    float r = 0.02;
    vec2 pq = abs(vec2(xl, pt.y - midY)) - vec2(hw - r, halfH - r);
    float dPost = length(max(pq, 0.0)) + min(max(pq.x, pq.y), 0.0) - r;
    vec2 fq = abs(vec2(xl, pt.y - (GY + 0.05))) - vec2(0.155 - r, 0.05 - r);
    float dFoot = length(max(fq, 0.0)) + min(max(fq.x, fq.y), 0.0) - r;
    vec2 sq = abs(vec2(pt.x, pt.y - (GY + 0.26))) - vec2(legAX - r, 0.042 - r);
    float dStr = length(max(sq, 0.0)) + min(max(sq.x, sq.y), 0.0) - r;
    vec2 pa = vec2(abs(pt.x), pt.y);
    vec2 ba = vec2(legAX - 0.07, top - 0.26) - vec2(legAX - 0.34, top - 0.01);
    vec2 pa2 = pa - vec2(legAX - 0.34, top - 0.01);
    float h = clamp(dot(pa2, ba) / max(0.0001, dot(ba, ba)), 0.0, 1.0);
    vec2 bpos = vec2(legAX - 0.34, top - 0.01) + ba * h;
    float dBrace = length(pa - bpos) - 0.030;
    float d = min(min(dPost, dFoot), min(dStr, dBrace));
    float gr = 0.5 + 0.5 * sin((pt.x * 2.6 + 0.32 * sin(pt.y * 3.1 + ph)) * 5.6 + ph * 1.9);
    float fine = 0.5 + 0.5 * sin((pt.x * 3.9 + 0.50 * sin(pt.y * 4.6 + ph)) * 11.0 + ph * 0.8);
    float shadeY = clamp((pt.y - GY) / max(0.1, top - GY), 0.0, 1.0);
    vec3 wood = mix(c1, c0, clamp(0.30 + 0.42 * shadeY + 0.14 * (gr - 0.5) + 0.10 * sin(pt.x * 1.1 + ph), 0.0, 1.0));
    wood = mix(wood, c1 * 0.56, (1.0 - gr) * 0.38 * p_grain);
    wood = mix(wood, c0, fine * 0.10 * p_grain);
    float footTop = (1.0 - smoothstep(0.0, 0.030, abs(pt.y - (GY + 0.10)))) * step(abs(xl), 0.155);
    float strTop = (1.0 - smoothstep(0.0, 0.030, abs(pt.y - (GY + 0.302)))) * step(abs(pt.x), legAX);
    wood = mix(wood, c2, clamp(footTop + strTop, 0.0, 1.0) * 0.55);
    return vec4(inked(wood, d * 1.2), fillw(d, 0.22));
  }
  if (p_detail < 3.5) {
    // Strain glint: a thin warm arc that rides the bowed seat top under the travelling hump.
    float hy = max(0.02, p_plank * 0.5);
    float mid = -0.15 - hy;
    float yTop = mid + hy + benchBow(pt.x, A);
    float span = 0.46 * A;
    float dx = (pt.x - p_humpX) / span;
    float lens = max(0.0, 1.0 - dx * dx);
    lens *= 1.0 - smoothstep(0.86 * A, 0.94 * A, abs(pt.x));
    float st = clamp(p_strain, 0.0, 1.0);
    float th = (0.018 + 0.030 * st) * lens;
    float dy = abs(pt.y - yTop);
    float band = fillw(dy - th, 0.07);
    float glow = halo(max(dy - th, 0.0), 0.15) * 0.62 * lens * p_soft * (0.35 + 0.65 * st);
    vec3 rgb = mix(c0, c1, clamp(abs(dx), 0.0, 1.0) * 0.85);
    float a = max(band, glow) * step(0.0001, lens * (0.35 + 0.65 * st));
    return vec4(rgb, a);
  }
  if (p_detail < 4.5) {
    // Ground shadow: a soft ellipse in the layer's own flat quad (solid in the flat themes).
    float solid = 1.0 - clamp(p_soft, 0.0, 1.0);
    float ax = 0.92 * A;
    float rr = length(vec2(pt.x / max(0.05, ax), pt.y / 0.72));
    float d = (rr - 1.0) * 0.72;
    float softA = 1.0 - smoothstep(-0.32, 0.02, d);
    float bodyA = fillw(d, 0.35);
    float a = mix(softA, bodyA, solid) * mix(0.50, 1.0, solid);
    vec3 rgb = c0 * (0.62 + 0.34 * smoothstep(0.0, 1.0, rr));
    return vec4(rgb, clamp(a, 0.0, 1.0));
  }
  return vec4(c0, 0.0);
}`,
});
