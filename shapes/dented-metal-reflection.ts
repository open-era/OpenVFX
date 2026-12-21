// Shapes for light.dented-metal-reflection: a polished metal plate with local dents, the candle reflection
// pinched and buckled by those dents, and the bright caustic glints along each dent rim.
// All three share one dent layout (DENT_LIB) so plate, reflection and caustics line up in every frame.
import { defineShape } from '../core/define.ts';

const DENT_LIB = `
float gauss(float x) { return exp(-x * x); }
vec2 dentCenter(int i, float seed, float cx, float cy) {
  float fi = float(i);
  vec2 jit = vec2(hash21(vec2(fi * 3.7 + seed * 3.1, 1.7)), hash21(vec2(fi * 5.3 + seed * 2.3, 8.2))) * 2.0 - 1.0;
  if (i == 0) return vec2(cx + 0.16, cy - 0.34) + jit * 0.05;
  if (i == 1) return vec2(cx - 0.14, cy - 0.72) + jit * 0.05;
  if (i == 2) return vec2(-0.70 + 0.18 * cx, 0.36) + jit * 0.06;
  if (i == 3) return vec2(-0.36 + 0.10 * cx, -0.46) + jit * 0.06;
  if (i == 4) return vec2(1.02, 0.44) + jit * 0.06;
  return vec2(-1.04, -0.28) + jit * 0.06;
}
float dentRadius(int i, float seed) {
  float fi = float(i);
  float r = 0.36;
  if (i == 1) r = 0.30;
  if (i == 2) r = 0.34;
  if (i == 3) r = 0.28;
  if (i == 4) r = 0.25;
  if (i == 5) r = 0.27;
  return r * (0.88 + 0.24 * hash21(vec2(fi * 6.3 + 0.7, seed * 2.1)));
}
float dentDepthOf(int i, float seed) {
  float fi = float(i);
  return 0.72 + 0.42 * hash21(vec2(fi * 2.9 + 1.1, seed * 1.7));
}
float plateSdf(vec2 uv) {
  vec2 p = vec2(uv.x * ASPECT, uv.y);
  float cornerR = 0.17;
  vec2 hb = vec2(ASPECT - 0.07 - cornerR, 1.0 - 0.055 - cornerR);
  vec2 d = abs(p) - hb;
  return length(max(d, vec2(0.0))) + min(max(d.x, d.y), 0.0) - cornerR;
}
`;

/**
 * Polished metal plate with brushed grain, a beveled rim and local dents.
 * Colours: c0 = deep metallic body (secondary), c1 = lit metallic wash (primary), c2 = brushed speculars and dent rims (accent).
 */
export const dentedMetalPlate = defineShape({
  name: 'dented-metal-plate',
  about: 'A polished metal plate with local dents, brushed grain, beveled rim and lit dent bowls.',
  params: { seed: 0.25, candleX: 0.46, candleY: 0.13, dents: 4, dentSize: 1, dentDepth: 1 },
  glsl: `${DENT_LIB}
vec4 shape(vec2 uv) {
  float soft = smoothstep(0.15, 0.4, EDGE);
  vec2 wp = vec2(uv.x * ASPECT, uv.y);
  float dBody = plateSdf(uv);
  float bodyA = fillw(dBody, 0.05);
  if (bodyA < 0.004) return vec4(0.0);
  float seed = fract(p_seed) * 12.0 + 1.0;
  vec2 cpos = vec2(p_candleX, p_candleY);

  // Brushed grain, two scales stretched along the plate.
  float g1 = vnoise(vec2(wp.x * 3.6 + seed, wp.y * 68.0));
  float g2 = vnoise(vec2(wp.x * 10.0 - seed * 0.7, wp.y * 150.0 + 5.0));
  float grain = 0.6 * g1 + 0.4 * g2;

  // Deep metal body with a broad diagonal sheen and a light pool near the candle.
  float s1 = (wp.x - 0.18 - wp.y * 0.35) / 0.72;
  float s2 = (wp.x + 0.98 + wp.y * 0.22) / 0.42;
  float sheen = clamp(gauss(s1) + 0.5 * gauss(s2), 0.0, 1.0);
  vec2 rel = wp - cpos;
  float pool = exp(-dot(rel, rel) * 1.1);
  vec3 col = mix(c0, c1, clamp(0.02 + 0.26 * sheen + 0.08 * pool, 0.0, 0.55));
  col *= 0.42 + 0.22 * sheen + 0.08 * pool;
  float streaks = smoothstep(0.58, 0.93, grain) * (0.30 + 0.70 * sheen);
  col = mix(col, c2, clamp(streaks * 0.9, 0.0, 0.95));

  // Local dents: shadowed near wall, shallow lit far wall and a thin bright crescent on the rim.
  float darkSum = 0.0;
  float litSum = 0.0;
  float softLitSum = 0.0;
  float bowlSum = 0.0;
  float lipSum = 0.0;
  for (int i = 0; i < 6; i++) {
    float act = step(float(i) + 0.5, p_dents);
    vec2 dc = dentCenter(i, seed, p_candleX, p_candleY);
    float dr = max(dentRadius(i, seed) * p_dentSize, 0.09);
    float ddep = dentDepthOf(i, seed) * p_dentDepth * act;
    vec2 q = (wp - dc) / dr;
    float r2 = dot(q, q);
    float r = sqrt(r2);
    float w = exp(-1.65 * r2);
    vec2 dir = cpos + vec2(0.0, 0.55) - dc;
    vec2 toL = dir / max(length(dir), 0.001);
    float side = dot(q, toL);
    float invR = 1.0 / max(r, 0.001);
    float litS = clamp(-side * invR, 0.0, 1.0);
    float darkS = clamp(side * invR, 0.0, 1.0);
    float lit = pow(litS, 2.2) * gauss((r - 0.86) / 0.24);
    float softLit = pow(litS, 1.4) * gauss((r - 0.50) / 0.42);
    float dark = pow(darkS, 1.6) * gauss((r - 0.72) / 0.42);
    float lip = gauss((r - 1.16) / 0.12) * pow(litS, 1.6);
    bowlSum += w * ddep;
    darkSum += dark * w * ddep;
    litSum += lit * ddep;
    softLitSum += softLit * ddep;
    lipSum += lip * ddep;
  }
  col = mix(col, c1, clamp(bowlSum * 0.24, 0.0, 0.6));
  col *= 1.0 - clamp(darkSum * 0.78, 0.0, 0.8);
  col *= 1.0 - clamp(bowlSum * 0.26, 0.0, 0.5);
  col = mix(col, c1, clamp(softLitSum * 0.32, 0.0, 0.55));
  col = mix(col, c2, clamp(litSum * 0.85, 0.0, 0.95));
  col = mix(col, c1, clamp(lipSum * 0.45, 0.0, 0.7));

  // Beveled rim band: bright on the candle-facing side, shaded on the far side.
  float bevel = smoothstep(-0.15, -0.105, dBody) * (1.0 - smoothstep(-0.055, -0.015, dBody));
  vec2 edir = wp / max(length(wp), 0.001);
  float bevelLight = clamp(0.42 + 0.58 * dot(edir, normalize(vec2(0.55, 0.84))), 0.0, 1.0);
  col = mix(col, c2, clamp(bevel * bevelLight * 0.68, 0.0, 0.9));
  col = mix(col, c0 * 0.55, clamp(bevel * (1.0 - bevelLight) * 0.5, 0.0, 0.6));
  col *= 1.0 - soft * 0.08 * smoothstep(0.5, 1.0, abs(uv.y));

  vec3 outCol = inked(col, dBody * 0.95);
  return vec4(outCol, bodyA);
}`,
});

/**
 * The candle's reflection on the plate: its wax column and upside-down flame stretched toward the viewer,
 * sampled through each dent's displaced surface so the image pinches, bulges and folds across the dents.
 * Colours: c0 = reflected mantle and wax (primary), c1 = bright inner flame tongue (accent), c2 = hot filament (core).
 */
export const dentedReflection = defineShape({
  name: 'dented-reflection',
  about: 'A candle reflection pinched and buckled locally inside dents on polished metal.',
  params: {
    seed: 0.25, candleX: 0.46, candleY: 0.13, dents: 4, dentSize: 1, dentDepth: 1,
    warp: 1, reflection: 1, candleHeight: 1, flameWidth: 1, flickerVal: 0.55, sway: 0,
  },
  glsl: `${DENT_LIB}
vec4 shape(vec2 uv) {
  float soft = smoothstep(0.15, 0.4, EDGE);
  vec2 wp = vec2(uv.x * ASPECT, uv.y);
  float dBody = plateSdf(uv);
  float bodyA = fillw(dBody, 0.05);
  if (bodyA < 0.004) return vec4(0.0);
  float seed = fract(p_seed) * 12.0 + 1.0;
  vec2 cpos = vec2(p_candleX, p_candleY);

  // Dent displacements: each concave bowl bends the sampling point toward its centre and changes local focus.
  vec2 svec = vec2(0.0);
  float lap = 0.0;
  float wsum = 0.0;
  for (int i = 0; i < 6; i++) {
    float act = step(float(i) + 0.5, p_dents);
    vec2 dc = dentCenter(i, seed, p_candleX, p_candleY);
    float dr = max(dentRadius(i, seed) * p_dentSize, 0.09);
    float ddep = dentDepthOf(i, seed) * p_dentDepth * act;
    vec2 q = (wp - dc) / dr;
    float r2 = dot(q, q);
    float w = exp(-1.65 * r2);
    svec += q * (w * ddep / dr);
    lap += ddep * w * (6.6 - 10.89 * r2) / (dr * dr);
    wsum += act * w;
  }
  float kb = 0.042 * p_warp;
  vec2 sp = wp - svec * (kb * 3.3);
  float det = 1.0 - kb * lap;
  float caust = clamp(1.0 / (abs(det) + 0.5), 0.6, 1.75);
  float caustMix = 1.0 + (caust - 1.0) * clamp(wsum, 0.0, 1.0) * 0.7;

  // Reflected image in candle-relative coordinates: the axis runs from the wick toward the viewer.
  vec2 r = sp - cpos;
  float HS = p_candleHeight;
  float L = min(0.85 * p_reflection * (0.70 + 0.30 * HS), p_candleY + 0.94);
  L = max(L, 0.2);
  float along = -r.y / L;
  float sxx = r.x - p_sway * 0.085 * HS * sin(clamp(along, 0.0, 1.1) * 2.6 + 0.5);
  float bright = 0.80 + 0.32 * p_flickerVal;

  // Reflected flame teardrop: belly near the candle, pointed tip toward the viewer.
  float fcl = clamp((along - 0.38) / 0.64, 0.0, 1.0);
  float wShape = 2.55 * pow(fcl, 0.55) * pow(max(1.0 - fcl, 0.0), 0.85);
  float fW = max(0.20 * p_flameWidth * HS * (0.9 + 0.1 * p_flickerVal) * wShape, 0.0);
  float axF = max(0.38 - along, along - 1.02) * L;
  float dFlame = max(abs(sxx) - fW, axF);
  float flameA = fillw(dFlame, 0.16);
  float rel = abs(sxx) / max(fW, 0.004);
  float mid = flameA * (1.0 - smoothstep(0.44, 0.68, rel)) * smoothstep(0.04, 0.18, fcl) * (1.0 - smoothstep(0.86, 0.98, fcl));
  float core = flameA * (1.0 - smoothstep(0.14, 0.32, rel)) * smoothstep(0.12, 0.30, fcl) * (1.0 - smoothstep(0.62, 0.84, fcl));
  vec3 fcol = mix(c0, c1, clamp(mid * 0.92, 0.0, 1.0));
  fcol = mix(fcol, c2, clamp(core * 0.95, 0.0, 1.0));

  // Reflected wax column between the candle and its flame, with a bright melted top rim.
  float colW = 0.115 * HS;
  float dCol = max(abs(sxx) - colW, max(-0.02 - along, along - 0.42) * L);
  float colA = fillw(dCol, 0.14);
  float crel = abs(sxx) / max(colW, 0.004);
  vec3 ccol = mix(c0 * 0.38, c0 * 0.72, smoothstep(0.0, 0.4, along));
  ccol = mix(ccol, c1, clamp((1.0 - smoothstep(0.72, 0.95, crel)) * 0.42, 0.0, 0.75));
  ccol = mix(ccol, c1, smoothstep(0.32, 0.42, along) * 0.75);

  float imgA = max(flameA, colA);
  vec3 imgCol = mix(ccol, fcol, flameA);
  imgCol *= bright * caustMix;

  // Soft halo around the reflected image on soft themes; crisp shapes only in flat themes.
  float dImg = min(dFlame, dCol);
  float haloA = soft * (0.15 + 0.20 * p_flickerVal) * halo(max(dImg, 0.0), 0.36) * 0.75 * caustMix * bright;
  haloA *= bodyA;
  vec3 haloCol = mix(c0, c1, 0.35 + 0.25 * p_flickerVal);
  float a = max(imgA, haloA) * bodyA;
  if (a < 0.004) return vec4(0.0);
  vec3 col = mix(haloCol, imgCol, clamp(imgA / max(max(imgA, haloA), 1e-4), 0.0, 1.0));
  return vec4(col, a);
}`,
});

/**
 * Bright rim glints, inner caustic arcs and fold lines along the lit side of each dent, flickering with the candle.
 * Colours: c0 = glint crescents and fold lines (accent), c1 = soft warm bowl glow (primary), c2 = hot centre points (core).
 */
export const dentCaustics = defineShape({
  name: 'dent-caustics',
  about: 'Bright crescent glints and caustic arcs along the rims of dents in polished metal.',
  params: {
    seed: 0.25, candleX: 0.46, candleY: 0.13, dents: 4, dentSize: 1, dentDepth: 1,
    glint: 1, flickerVal: 0.55, sway: 0,
  },
  glsl: `${DENT_LIB}
vec4 shape(vec2 uv) {
  float soft = smoothstep(0.15, 0.4, EDGE);
  vec2 wp = vec2(uv.x * ASPECT, uv.y);
  float dBody = plateSdf(uv);
  float bodyA = fillw(dBody, 0.05);
  if (bodyA < 0.004) return vec4(0.0);
  float seed = fract(p_seed) * 12.0 + 1.0;
  vec2 cpos = vec2(p_candleX, p_candleY);
  float fl = 0.72 + 0.28 * p_flickerVal;

  float glintSum = 0.0;
  float hotSum = 0.0;
  float foldSum = 0.0;
  float haloSum = 0.0;
  for (int i = 0; i < 6; i++) {
    float act = step(float(i) + 0.5, p_dents);
    vec2 dc = dentCenter(i, seed, p_candleX, p_candleY);
    float dr = max(dentRadius(i, seed) * p_dentSize, 0.09);
    float ddep = dentDepthOf(i, seed) * p_dentDepth * act;
    vec2 q = (wp - dc) / dr;
    float r2 = dot(q, q);
    float r = sqrt(r2);
    vec2 dir = cpos + vec2(0.0, 0.55) - dc;
    vec2 toL = dir / max(length(dir), 0.001);
    float lit = clamp(-dot(q, toL) / max(r, 0.001), 0.0, 1.0);
    float rim = gauss((r - 1.02) / 0.085) * pow(lit, 2.5);
    float inner = gauss((r - 0.62) / 0.085) * pow(lit, 3.0);
    float centre = gauss((r - 0.20) / 0.09) * pow(lit, 4.0);
    float fold = gauss((r - 0.76) / 0.07) * exp(-2.0 * r2) * pow(lit, 1.8);
    float wgt = ddep * fl;
    glintSum += wgt * (rim + 0.62 * inner);
    hotSum += wgt * centre;
    foldSum += wgt * fold * 0.6;
    haloSum += act * exp(-1.6 * r2) * (0.18 + 0.40 * lit);
  }
  float g = clamp(glintSum * p_glint * 0.95, 0.0, 1.0);
  float hot = clamp(hotSum * p_glint, 0.0, 1.0);
  float fold = clamp(foldSum * p_glint, 0.0, 1.0);
  float hal = soft * clamp(haloSum * p_glint * 0.32, 0.0, 1.0);
  if (EDGE < 0.2) {
    g = step(0.16, g);
    hot = step(0.18, hot);
    fold = step(0.14, fold);
  }
  vec3 col = mix(c1, c0, clamp(g + fold * 0.7, 0.0, 1.0));
  col = mix(col, c2, clamp(hot * 0.92, 0.0, 0.92));
  float a = max(max(g, hot), max(fold * 0.85, hal * 0.8)) * bodyA;
  if (a < 0.004) return vec4(0.0);
  return vec4(col, a);
}`,
});
