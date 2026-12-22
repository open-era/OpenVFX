import { defineShape } from '../core/define.ts';

// Ground shapes for one square seen from above: four corners at uv (+-1/2.4) of a quad whose half-size is
// 2.4 x the square's half-side. The corners are lit in walk order: near-left, near-right, far-right, far-left.
// All three shapes take the same timeline (uStart, uStep, uFade, uClose) so the square, its ripples and its
// light pools open and fold away together. `solid` (0 soft .. 1 flat) picks geometry shrinking over alpha fade.

const HELPERS = `float msSeg(vec2 p, vec2 a, vec2 b) {
  vec2 pa = p - a, ba = b - a;
  return length(pa - ba * clamp(dot(pa, ba) / max(dot(ba, ba), 1e-6), 0.0, 1.0));
}
float msCornerX(int i) { return (i == 0 || i == 3) ? -1.0 : 1.0; }
float msCornerY(int i) { return i < 2 ? -1.0 : 1.0; }
`;

// Four corner brackets, each snapping alight as a footstep lands on its corner, then a thin frame sweeping
// around the four corners once the last corner is lit. Low bright corners and the sweeping head stay hotter.
export const cornerFrame = defineShape({
  name: 'corner-frame',
  about: 'Four corner brackets on the floor lighting in sequence with a square frame sweeping round to join them.',
  params: {
    uStart: 0.02, uStep: 0.14, uSweep: 0.0667, arm: 0.12, w: 0.016, uFade: 0.84, uClose: 0.0867, solid: 0,
  },
  glsl: `${HELPERS}vec4 shape(vec2 uv) {
  float S = clamp(p_solid, 0.0, 1.0);
  float fold = clamp((U - p_uFade) / max(p_uClose, 1e-4), 0.0, 1.0);
  float life = 1.0 - fold;
  if (life <= 0.001) return vec4(0.0);
  float scale = mix(1.0, pow(max(life, 0.0001), 0.72), S);
  float fade = mix(life, 1.0, S);
  vec2 q = uv / max(scale, 0.002);
  float C = 0.4166667;
  vec3 prem = vec3(0.0);
  float alpha = 0.0;

  // Four corner brackets: an L on the two inner square edges of each corner, lighting in footstep order.
  for (int i = 0; i < 4; i++) {
    float sx = msCornerX(i);
    float sy = msCornerY(i);
    vec2 c = vec2(sx * C, sy * C);
    vec2 loc = q - c;
    float fi = float(i);
    float dt = U - (p_uStart + p_uStep * fi);
    float on = smoothstep(0.0, 0.006, dt);
    float hot = exp(-max(dt, 0.0) / 0.07);
    float dL = min(msSeg(loc, vec2(0.0), vec2(-sx * p_arm, 0.0)),
                   msSeg(loc, vec2(0.0), vec2(0.0, -sy * p_arm)));
    float cov = stroke(dL, p_w) * on;
    vec3 col = mix(c0, c1, clamp(0.08 + 0.92 * hot, 0.0, 1.0));
    float k = cov * fade;
    prem += col * k;
    alpha += k;
    float gl = (1.0 - S) * EDGE * on * (0.32 + 0.68 * hot) * halo(max(dL - p_w, 0.0), 0.10);
    float kg = gl * fade;
    prem += mix(c2, c1, 0.35 * hot) * kg;
    alpha += kg;
  }

  // The square frame sweeping from the first corner round all four edges once the last corner is lit.
  float sw = clamp((U - (p_uStart + p_uStep * 3.0)) / max(p_uSweep, 1e-4), 0.0, 1.0);
  float dSq = max(abs(q.x), abs(q.y)) - C;
  float ax = abs(q.x), ay = abs(q.y);
  float s;
  if (ay >= ax) {
    if (q.y < 0.0) s = 0.25 * (q.x + C) / (2.0 * C);
    else s = 0.5 + 0.25 * (C - q.x) / (2.0 * C);
  } else {
    if (q.x > 0.0) s = 0.25 + 0.25 * (q.y + C) / (2.0 * C);
    else s = 0.75 + 0.25 * (C - q.y) / (2.0 * C);
  }
  float drawn = (1.0 - smoothstep(sw - 0.010, sw + 0.003, s)) * step(0.0005, sw);
  float headK = 1.0 - smoothstep(0.0, 0.055, sw - s);
  float covO = stroke(dSq, p_w * 0.85) * drawn;
  vec3 colO = mix(c0, c1, 0.9 * headK);
  float kO = covO * fade;
  prem += colO * kO;
  alpha += kO;
  float glO = (1.0 - S) * EDGE * drawn * (0.28 + 0.55 * headK) * halo(max(abs(dSq) - p_w * 0.85, 0.0), 0.085);
  float kgO = glO * fade;
  prem += mix(c2, c1, 0.3 * headK) * kgO;
  alpha += kgO;

  float A = clamp(alpha, 0.0, 1.0);
  if (A <= 0.001) return vec4(0.0);
  return vec4(prem / max(A, 1e-4), A);
}`,
});

// One expanding ripple ring at each corner, released by that corner's footstep and thinning to nothing.
export const cornerRipples = defineShape({
  name: 'corner-ripples',
  about: 'Four expanding ripple rings on the floor, one from each corner of the square, released in sequence.',
  params: {
    uStart: 0.02, uStep: 0.14, uRing: 0.18, r0: 0.055, r1: 0.30, w: 0.022, uFade: 0.84, uClose: 0.0867, solid: 0,
  },
  glsl: `${HELPERS}vec4 shape(vec2 uv) {
  float S = clamp(p_solid, 0.0, 1.0);
  float fold = clamp((U - p_uFade) / max(p_uClose, 1e-4), 0.0, 1.0);
  float life = 1.0 - fold;
  if (life <= 0.001) return vec4(0.0);
  float scale = mix(1.0, pow(max(life, 0.0001), 0.72), S);
  float fade = mix(life, 1.0, S);
  vec2 q = uv / max(scale, 0.002);
  float C = 0.4166667;
  vec3 prem = vec3(0.0);
  float alpha = 0.0;

  for (int i = 0; i < 4; i++) {
    float sx = msCornerX(i);
    float sy = msCornerY(i);
    vec2 c = vec2(sx * C, sy * C);
    float fi = float(i);
    float age = (U - (p_uStart + p_uStep * fi)) / max(p_uRing, 1e-4);
    float live = step(0.0, age) * step(age, 1.0);
    float a = clamp(age, 0.0, 1.0);
    float e = 1.0 - pow(1.0 - a, 3.0);
    float rad = mix(p_r0, p_r1, e);
    float w = p_w * (1.0 - a) * (1.0 - 0.25 * a);
    // Flat themes keep the ring at least about one art pixel thick, then cut it off cleanly near the end.
    live *= mix(1.0, step(a, 0.88), S);
    float wo = max(w, 0.72 * PIXEL * S);
    float rr = length(q - c);
    float ann = abs(rr - rad) - wo;
    float cov = fillw(ann, 0.05) * live;
    float afade = mix(pow(1.0 - a, 1.7), 1.0, S);
    vec3 col = mix(c0, c1, clamp(0.05 + 0.95 * exp(-a * 5.0), 0.0, 1.0));
    float k = cov * afade * fade;
    prem += col * k;
    alpha += k;
    float gl = (1.0 - S) * EDGE * live * afade * (0.30 + 0.45 * exp(-a * 4.0)) * halo(max(abs(rr - rad) - wo, 0.0), 0.07);
    float kg = gl * fade;
    prem += mix(c2, c1, 0.25) * kg;
    alpha += kg;
  }
  float A = clamp(alpha, 0.0, 1.0);
  if (A <= 0.001) return vec4(0.0);
  return vec4(prem / max(A, 1e-4), A);
}`,
});

// A soft pool of light on the floor at each corner, swelling to life with that corner's step and staying lit
// until the whole square folds away. Soft themes blend a radial glow; flat themes draw a crisp inked disc.
export const cornerPools = defineShape({
  name: 'corner-pools',
  about: 'Four pools of floor light at the corners of the square, each swelling alight with its footstep and holding.',
  params: { uStart: 0.02, uStep: 0.14, pool: 0.23, uFade: 0.84, uClose: 0.0867, solid: 0 },
  glsl: `${HELPERS}vec4 shape(vec2 uv) {
  float S = clamp(p_solid, 0.0, 1.0);
  float fold = clamp((U - p_uFade) / max(p_uClose, 1e-4), 0.0, 1.0);
  float life = 1.0 - fold;
  if (life <= 0.001) return vec4(0.0);
  float scale = mix(1.0, pow(max(life, 0.0001), 0.72), S);
  float fade = mix(life, 1.0, S);
  vec2 q = uv / max(scale, 0.002);
  float C = 0.4166667;
  vec3 prem = vec3(0.0);
  float alpha = 0.0;

  for (int i = 0; i < 4; i++) {
    float sx = msCornerX(i);
    float sy = msCornerY(i);
    vec2 c = vec2(sx * C, sy * C);
    float fi = float(i);
    float dt = U - (p_uStart + p_uStep * fi);
    float on = smoothstep(0.0, 0.012, dt);
    float grow = 1.0 - pow(1.0 - clamp(dt / 0.14, 0.0, 1.0), 3.0);
    float hot = exp(-max(dt, 0.0) / 0.08);
    float R = p_pool * (0.45 + 0.55 * grow) * (1.0 + 0.12 * hot);
    float rr = length(q - c);
    if (S > 0.5) {
      float cov = fillw(rr - R, 0.45) * on;
      float inner = fillw(rr - R * 0.66, 0.3);
      vec3 col = mix(c0, c1, inner);
      col = mix(col, c2, clamp(0.55 * hot * inner, 0.0, 1.0));
      col = inked(col, rr - R);
      float k = cov * fade;
      prem += col * k;
      alpha += k;
    } else {
      float x = clamp(1.0 - rr / max(R, 1e-4), 0.0, 1.0);
      float a = pow(x, 1.7) * on * clamp(0.62 + 0.3 * hot, 0.0, 1.0);
      vec3 col = mix(c0, c1, smoothstep(0.15, 0.88, x));
      col = mix(col, c2, clamp(0.75 * hot * smoothstep(0.3, 0.95, x), 0.0, 1.0));
      float k = a * fade;
      prem += col * k;
      alpha += k;
    }
  }
  float A = clamp(alpha, 0.0, 1.0);
  if (A <= 0.001) return vec4(0.0);
  return vec4(prem / max(A, 1e-4), A);
}`,
});
