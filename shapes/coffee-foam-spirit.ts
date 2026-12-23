import { defineShape } from '../core/define.ts';

// Shared distance helpers: an ellipse and a rounded box, both in the shape's own uv space.
const sdf = `float ellSdf(vec2 p, vec2 r) {
  float l = length(p / r);
  return (l - 1.0) * min(r.x, r.y);
}
float boxSdf(vec2 p, vec2 h) {
  vec2 q = abs(p) - h;
  return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0);
}`;

export const coffeeCup = defineShape({
  name: 'coffee-cup',
  about: 'A glazed ceramic cup on a saucer with a side handle, rolled rim and a painted band.',
  params: {},
  glsl: `${sdf}
float cupWidth(float y) {
  float t = clamp((0.01 - y) / 0.50, 0.0, 1.0);
  return 0.60 - 0.17 * t * t * (3.0 - 2.0 * t);
}
vec4 shape(vec2 uv) {
  float dSaucer = ellSdf(uv - vec2(0.0, -0.69), vec2(0.94, 0.185));
  float dSaucerIn = ellSdf(uv - vec2(0.0, -0.66), vec2(0.72, 0.13));
  float dWall = max(abs(uv.x) - cupWidth(uv.y), max(uv.y - 0.01, -0.50 - uv.y));
  float dBottom = ellSdf(vec2(uv.x, uv.y + 0.50), vec2(0.44, 0.135));
  float dCup = min(dWall, dBottom);
  float dFoot = boxSdf(vec2(uv.x, uv.y + 0.605), vec2(0.34, 0.035));
  float hx = (uv.x - 0.63) / 0.20;
  float hy = (uv.y + 0.22) / 0.24;
  float dHandle = abs(length(vec2(hx, hy)) - 1.0) * 0.20 - 0.055;
  dHandle = max(dHandle, 0.56 - uv.x);
  float rimO = ellSdf(uv - vec2(0.0, 0.015), vec2(0.615, 0.165));
  float rimI = ellSdf(uv - vec2(0.0, 0.015), vec2(0.545, 0.120));
  float dRim = max(rimO, -rimI);
  float d = min(min(dSaucer, min(dCup, dFoot)), min(dHandle, dRim));
  vec3 paint = mix(c1, c0, 0.10 + 0.78 * smoothstep(-0.62, 0.02, uv.y));
  paint = mix(paint, c2, 0.24 * smoothstep(-0.30, 0.32, uv.x) * (1.0 - smoothstep(-0.45, 0.02, uv.y)));
  paint = mix(paint, c1, 0.62 * fillw(dSaucerIn, 0.4));
  paint = mix(paint, c2, 0.55 * fillw(abs(dSaucer + 0.012), 0.05));
  float dBand = max(abs(uv.y + 0.24) - 0.042, abs(uv.x) - cupWidth(uv.y) - 0.01);
  paint = mix(paint, c2, 0.85 * fillw(dBand, 0.12));
  paint = mix(paint, c1, 0.80 * fillw(dFoot, 0.10));
  paint = mix(paint, c2, 0.34 * fillw(dHandle + 0.020, 0.08));
  vec3 rimCol = mix(c0, c2, 0.45 + 0.40 * smoothstep(-0.04, 0.14, uv.y - 0.015));
  paint = mix(paint, rimCol, fillw(dRim, 0.18));
  return vec4(inked(paint, d), fillw(d, 0.52));
}`,
});

export const coffeeBrew = defineShape({
  name: 'coffee-brew',
  about: 'Dark coffee surface in the cup with a crema ring, slow swirling ripples and crema flecks.',
  params: { swirl: 0, crema: 1 },
  glsl: `${sdf}
vec4 shape(vec2 uv) {
  float dCup = ellSdf(uv - vec2(0.0, 0.015), vec2(0.552, 0.122));
  vec3 paint = mix(c0 * 0.45, c0, 0.35 + 0.55 * smoothstep(-0.09, 0.08, uv.y - 0.015));
  float r = length(vec2(uv.x / 0.552, (uv.y - 0.015) / 0.122));
  float rings = 0.5 + 0.5 * sin(r * 15.0 - p_swirl);
  float ripple = fillw(rings * 0.07 - 0.035, 0.1) * (1.0 - smoothstep(0.25, 1.02, r));
  paint = mix(paint, c2, 0.30 * ripple * p_crema);
  float crema = abs(dCup + 0.016) - 0.012;
  paint = mix(paint, c1, 0.78 * fillw(crema, 0.08) * p_crema);
  vec2 g = vec2(uv.x * 7.0, uv.y * 16.0);
  vec2 cell = floor(g);
  vec2 f = fract(g) - 0.5;
  float rnd = hash21(cell + 1.7);
  float fleck = length(f) - (0.08 + 0.12 * rnd);
  paint = mix(paint, c1, 0.45 * fillw(fleck, 0.07) * step(0.62, rnd) * (1.0 - smoothstep(0.45, 0.95, r)));
  return vec4(inked(paint, dCup), fillw(dCup, 0.45));
}`,
});

export const frothBed = defineShape({
  name: 'froth-bed',
  about: 'A bubbling cap of pale froth on the coffee, with round bubble cells and highlight dots.',
  params: { swell: 0.5, churn: 0, bub: 1 },
  glsl: `${sdf}
vec4 shape(vec2 uv) {
  float s = clamp(p_swell, 0.0, 1.3);
  float dBase = ellSdf(uv - vec2(0.0, 0.025), vec2(0.34 + 0.10 * s, 0.075 + 0.035 * s));
  float dDome = ellSdf(uv - vec2(0.0, 0.05 + 0.16 * s), vec2(0.22 + 0.12 * s, 0.075 + 0.19 * s));
  float b1 = ellSdf(uv - vec2(-0.26, 0.035 + 0.07 * s), vec2(0.11 + 0.03 * s, 0.08));
  float b2 = ellSdf(uv - vec2(0.25, 0.03 + 0.06 * s), vec2(0.12 + 0.03 * s, 0.075));
  float b3 = ellSdf(uv - vec2(-0.10, 0.10 + 0.22 * s), vec2(0.13, 0.11 + 0.03 * s));
  float b4 = ellSdf(uv - vec2(0.11, 0.07 + 0.18 * s), vec2(0.12, 0.10 + 0.03 * s));
  float d = min(min(dBase, dDome), min(min(b1, b2), min(b3, b4)));
  d += 0.012 * (vnoise(uv * 11.0 + vec2(p_churn, p_churn * 0.37)) - 0.5);
  vec3 paint = mix(c2, c0, 0.35 + 0.65 * smoothstep(-0.08, 0.22 + 0.18 * s, uv.y));
  paint = mix(paint, c1, 0.45 * smoothstep(0.06 + 0.22 * s, -0.06, uv.y));
  vec2 g = vec2(uv.x * 8.0 + 0.3 * sin(p_churn), uv.y * 6.0 - 0.2 * p_churn);
  vec2 cell = floor(g);
  vec2 f = fract(g) - 0.5;
  float rnd = hash21(cell + 3.1);
  float rnd2 = hash21(cell + 7.4);
  float cr = 0.16 + 0.15 * rnd;
  vec2 bc = vec2((rnd - 0.5) * 0.26, (rnd2 - 0.5) * 0.26);
  float cellD = length(f - bc) - cr;
  float crease = fillw(abs(cellD) - 0.050, 0.08) * step(0.25, rnd);
  paint = mix(paint, c1, 0.64 * crease * p_bub);
  float glint = length(f - bc - vec2(-0.10, 0.10)) - cr * 0.34;
  paint = mix(paint, c0, 0.85 * fillw(glint, 0.06) * step(0.35, rnd2) * p_bub);
  return vec4(inked(paint, d), fillw(d, 0.55));
}`,
});

export const foamSpirit = defineShape({
  name: 'foam-spirit',
  about: 'A small round ghost of foam with two dark eyes, a wispy swaying tail and bubble cells.',
  params: { phase: 0, sway: 0.6, flicker: 1, bub: 1 },
  glsl: `${sdf}
vec4 shape(vec2 uv) {
  float t = clamp((-uv.y - 0.02) / 0.92, 0.0, 1.0);
  float wave = p_sway * 0.36 * t * sin(p_phase + t * 4.8);
  vec2 p = vec2(uv.x - wave, uv.y);
  float wob = p_flicker * 0.026 * sin(9.0 * uv.y + p_phase * 2.1 + 6.0 * uv.x);
  float head = length(vec2(p.x, (p.y - 0.30) * 0.94)) - 0.40;
  float torso = ellSdf(p - vec2(0.0, -0.03), vec2(0.35, 0.30));
  vec2 a = vec2(abs(p.x), p.y);
  float arm = length(vec2(a.x - 0.43, (a.y - 0.01) * 1.05)) - 0.135;
  float tt = clamp((-p.y - 0.14) / 0.80, 0.0, 1.0);
  float tw = 0.31 * max(1.0 - tt, 0.0) * (0.72 + 0.28 * cos(tt * 5.0 + p_phase)) + 0.018 * (1.0 - tt);
  float dTail = max(abs(p.x) - tw, max(p.y + 0.14, -0.95 - p.y));
  float t2 = clamp((-p.y - 0.10) / 0.56, 0.0, 1.0);
  float sideW = 0.13 * pow(max(1.0 - t2, 0.0), 1.4) + 0.012;
  float dSide = max(abs(a.x - (0.31 + 0.14 * t2)) - sideW, max(p.y + 0.12, -0.64 - p.y));
  float d = min(min(head, torso), min(arm, min(dTail, dSide))) + wob;
  float rim = smoothstep(-0.10, 0.0, d);
  float inner = 1.0 - smoothstep(0.0, 0.46, length(vec2(uv.x * 0.9, uv.y - 0.08)));
  vec3 paint = mix(c0, c1, 0.16 + 0.46 * inner + 0.10 * smoothstep(-0.9, 0.25, uv.y));
  paint = mix(paint, c2, 0.40 * rim + 0.26 * (1.0 - smoothstep(-0.90, -0.28, uv.y)));
  vec2 g = vec2(uv.x * 6.0 + 0.5, uv.y * 6.0 + 0.25);
  vec2 cell = floor(g);
  vec2 f = fract(g) - 0.5;
  float rnd = hash21(cell + 5.7);
  float rnd2 = hash21(cell + 8.9);
  float cr = 0.14 + 0.13 * rnd;
  vec2 bc = vec2((rnd - 0.5) * 0.28, (rnd2 - 0.5) * 0.28);
  float cellD = length(f - bc) - cr;
  float ring = fillw(abs(cellD) - 0.038, 0.07) * step(0.40, rnd) * p_bub;
  paint = mix(paint, c2 * 0.72, 0.55 * ring);
  float glint = length(f - bc - vec2(-0.09, 0.09)) - cr * 0.32;
  paint = mix(paint, c1, 0.65 * fillw(glint, 0.055) * step(0.40, rnd) * p_bub);
  float eye = length(vec2(a.x - 0.150, (a.y - 0.330) * 1.30)) - 0.072;
  float mouth = length(vec2(p.x, (p.y - 0.195) * 1.45)) - 0.034;
  paint = mix(paint, c2 * 0.20, fillw(min(eye, mouth), 0.09));
  return vec4(inked(paint, d), fillw(d, 0.42));
}`,
});
