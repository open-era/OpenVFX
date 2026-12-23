import { defineShape } from '../core/define.ts';

// A wind-bent bank of tall grass blades: two blades share every root, leaning together in a gust wave that
// travels from left to right. Bodies grade from the shaded base (c1) through the lit leaf (c0) to golden
// tips and downwind edges (c2).
export const windsweptGrass = defineShape({
  name: 'windswept-grass',
  about: 'A dense bank of tall grass blades bending before a travelling gust, with pale downwind tips.',
  params: { blades: 8, lean: 1, wave: 1, phase: 0, seed: 0, shade: 1, thick: 1, roots: 1.8 },
  glsl: `vec4 shape(vec2 uv) {
  // Content fills 94% of the quad's width and 92% of its height, roots standing on the bottom edge.
  float span = 0.94 * SIZE.x;
  float hgt = 1.84 * SIZE.y;
  float qx = uv.x * SIZE.x;
  float qy = (uv.y + 0.92) * SIZE.y;
  float fx = uv.x / 0.94;
  float slot = (fx + 1.0) * 0.5 * p_blades;
  float cell = 2.0 * span / max(p_blades, 1.0);
  float jitter = min(cell * 0.30, p_roots * 0.10);
  float dist = 4.0;
  vec3 leaf = c0;
  for (int j = -2; j <= 2; j++) {
    float kf = floor(slot) + float(j);
    float valid = step(0.0, kf) * (1.0 - step(p_blades - 0.001, kf));
    float kid = mod(kf + 32.0, 32.0);
    float f = (kf + 0.5) / max(p_blades, 1.0) * 2.0 - 1.0;
    float s1 = hash21(vec2(kid, p_seed * 17.0 + 1.7));
    float s2 = hash21(vec2(kid + 5.0, p_seed * 11.0 + 4.3));
    float s3 = hash21(vec2(kid + 9.0, p_seed * 23.0 + 8.1));
    float rootX = f * p_roots + (s1 - 0.5) * jitter;
    float rootY = hgt * (0.010 + 0.030 * s2);
    float gustW = 0.5 + 0.5 * sin(6.2831853 * (p_wave * U - f * 0.55 - p_phase) + s2 * 1.1);
    float sway = 0.30 + 0.70 * gustW * gustW;
    float lean = p_lean * sway;
    for (int i = 0; i < 2; i++) {
      float r = float(i);
      float hs = hash21(vec2(kid * 2.3 + r * 7.9, p_seed * 5.0 + 2.5));
      float hk = hgt * (i == 0 ? 0.56 + 0.38 * s1 : 0.32 + 0.30 * hs);
      float bend = hgt * 0.34 * lean * (0.80 + 0.45 * s3) * (0.75 + 0.50 * hs);
      float wbase = 0.058 * hgt * p_thick * (0.85 + 0.40 * hs);
      float t = (qy - rootY) / hk;
      float tc = clamp(t, 0.0, 1.0);
      float axisX = rootX + bend * pow(tc, 1.7);
      axisX = clamp(axisX, -span + wbase, span - wbase);
      float w = wbase * (1.0 - 0.78 * tc) * (0.75 + 0.34 * sin(3.14159 * tc));
      w = max(w, wbase * 0.32);
      float dx = abs(qx - axisX) - w;
      float dy = max(rootY - qy, qy - rootY - hk);
      // Soft rounded tip so the ink outline closes cleanly around it.
      float tip = length(vec2(qx - axisX, qy - rootY - hk)) - wbase * 0.32;
      float dd = min(max(dx, dy), tip) / span * 6.0;
      vec3 col = mix(c1 * 0.80, c0, smoothstep(0.0, 0.52, tc));
      col = mix(col, c2, smoothstep(0.44, 0.82, tc) * (0.55 + 0.35 * hs));
      col = mix(col, c2, 0.42 * smoothstep(0.10, 0.62, tc) * step(0.0, qx - axisX));
      col *= p_shade;
      col = mix(col * 0.68, col, smoothstep(0.0, 0.28, tc));
      if (i == 1) col *= 0.88;
      dd = mix(4.0, dd, valid);
      if (dd < dist) {
        dist = dd;
        leaf = col;
      }
    }
  }
  return vec4(inked(leaf, dist), fillw(dist, 0.13));
}`,
});

// A praying mantis in three-quarter profile facing into the wind: triangular head with two bulging eyes,
// swept antennae, a long prothorax, folded wings over the tapering abdomen and dark walking legs tucked
// around the stem it clings to. The rocking and leaning are applied by the effect.
export const mantisBody = defineShape({
  name: 'mantis-body',
  about: 'A praying mantis body in profile with bulging eyes, swept antennae, folded wings and gripping legs.',
  params: { flex: 0 },
  glsl: `float cap(vec2 p, vec2 a, vec2 b, float ra, float rb) {
  vec2 pa = p - a, ba = b - a;
  float h = clamp(dot(pa, ba) / max(dot(ba, ba), 1e-4), 0.0, 1.0);
  return length(pa - ba * h) - mix(ra, rb, h);
}
float ell(vec2 p, vec2 c, vec2 r) {
  vec2 q = (p - c) / r;
  return (length(q) - 1.0) * min(r.x, r.y);
}
float ellR(vec2 p, vec2 c, vec2 r, float a) {
  float cs = cos(a), sn = sin(a);
  vec2 d = p - c;
  vec2 q = vec2(cs * d.x + sn * d.y, -sn * d.x + cs * d.y);
  return (length(q / r) - 1.0) * min(r.x, r.y);
}
vec4 shape(vec2 uv) {
  vec2 p = uv - vec2(0.14, -0.10);
  float flex = p_flex;
  // Tapering abdomen with a folded wing case over it.
  float bodyD = cap(p, vec2(0.075, -0.03), vec2(0.195, -0.620), 0.130, 0.022);
  float thoraxD = ell(p, vec2(0.060, 0.080), vec2(0.140, 0.170));
  float neckD = cap(p, vec2(-0.055, 0.50), vec2(0.030, 0.13), 0.058, 0.095);
  float headD = ellR(p, vec2(-0.110, 0.645), vec2(0.205, 0.140), -0.14);
  headD = min(headD, cap(p, vec2(-0.170, 0.580), vec2(-0.245, 0.450), 0.085, 0.030));
  float eyeL = ellR(p, vec2(-0.265, 0.665), vec2(0.084, 0.110), -0.35);
  float eyeR = ellR(p, vec2(0.045, 0.685), vec2(0.074, 0.100), 0.25);
  // Antennae sweep up and back, bending with the mantis's rocking.
  vec2 a0 = vec2(-0.100, 0.760);
  vec2 a1 = vec2(-0.040 - 0.030 * flex, 0.830);
  vec2 a2 = vec2(0.060 - 0.090 * flex, 0.870);
  float antA = min(cap(p, a0, a1, 0.020, 0.015), cap(p, a1, a2, 0.015, 0.008));
  vec2 b0 = vec2(0.010, 0.765);
  vec2 b1 = vec2(0.095 - 0.025 * flex, 0.828);
  vec2 b2 = vec2(0.200 - 0.080 * flex, 0.858);
  float antB = min(cap(p, b0, b1, 0.018, 0.013), cap(p, b1, b2, 0.013, 0.007));
  // Dark walking legs gripping the stalk around the pivot.
  vec2 g0 = vec2(0.0, -0.50);
  float leg1 = min(cap(p, vec2(-0.045, 0.16), vec2(-0.300, -0.075), 0.040, 0.034),
                   cap(p, vec2(-0.300, -0.075), g0 + vec2(-0.02, 0.04), 0.034, 0.026));
  float leg2 = min(cap(p, vec2(0.020, -0.01), vec2(-0.185, -0.285), 0.038, 0.032),
                   cap(p, vec2(-0.185, -0.285), g0 + vec2(0.0, 0.01), 0.032, 0.024));
  float leg3 = min(cap(p, vec2(0.140, -0.08), vec2(0.325, -0.270), 0.036, 0.030),
                   cap(p, vec2(0.325, -0.270), g0 + vec2(0.025, 0.0), 0.030, 0.023));
  float limbs = min(min(antA, antB), min(leg1, min(leg2, leg3)));
  float silD = min(min(bodyD, min(thoraxD, neckD)), min(headD, min(min(eyeL, eyeR), limbs)));
  // Base coat lit from the upper left.
  vec3 col = mix(c1, c0, clamp(0.62 + 0.55 * (-p.x) + 0.30 * p.y, 0.0, 1.0));
  // Folded wing case over the abdomen: darker, with a seam and a pale edge.
  float wingD = cap(p, vec2(0.060, 0.020), vec2(0.185, -0.580), 0.108, 0.020);
  vec3 wingCol = mix(c1, c0, 0.22 + 0.16 * clamp(0.35 - p.x, 0.0, 1.0));
  float seam = cap(p, vec2(0.040, 0.000), vec2(0.180, -0.575), 0.012, 0.008);
  wingCol = mix(wingCol, c1 * 0.66, fillw(seam, 0.06) * 0.90);
  float rim = cap(p, vec2(0.115, -0.010), vec2(0.205, -0.565), 0.020, 0.011);
  wingCol = mix(wingCol, c2, fillw(rim, 0.07) * 0.62);
  col = mix(col, wingCol, fillw(wingD, 0.25));
  // Prothorax and head: pale lit green with a shaded jaw.
  float headM = fillw(min(headD, neckD), 0.20);
  vec3 faceCol = mix(c0, c2, 0.12 + 0.24 * clamp(0.55 - p.x, 0.0, 1.0));
  faceCol = mix(faceCol, c1, (1.0 - smoothstep(0.36, 0.49, p.y)) * 0.55);
  col = mix(col, faceCol, headM);
  float thorM = fillw(thoraxD, 0.20);
  vec3 thorCol = mix(c1, c0, 0.50 + 0.30 * clamp(0.20 - p.x, 0.0, 1.0));
  col = mix(col, thorCol, thorM);
  // Bulging eyes with dark pupils and a bright glint.
  float eyeM = fillw(min(eyeL, eyeR), 0.20);
  float pup = min(ell(p, vec2(-0.240, 0.655), vec2(0.036, 0.054)), ell(p, vec2(0.062, 0.682), vec2(0.031, 0.047)));
  vec3 eyeP = mix(c2, c1 * 0.40, fillw(pup, 0.10));
  eyeP = mix(eyeP, c0, 0.85 * fillw(min(cap(p, vec2(-0.290, 0.694), vec2(-0.266, 0.714), 0.016, 0.010),
                                      cap(p, vec2(0.030, 0.716), vec2(0.052, 0.732), 0.013, 0.009)), 0.05));
  col = mix(col, eyeP, eyeM);
  // Dark long legs with pale knee bands.
  float legM = fillw(min(leg1, min(leg2, leg3)), 0.14);
  vec3 legCol = mix(c1 * 0.52, c0, 0.06);
  float joints = min(ell(p, vec2(-0.300, -0.075), vec2(0.050, 0.050)),
                 min(ell(p, vec2(-0.185, -0.285), vec2(0.046, 0.046)), ell(p, vec2(0.325, -0.270), vec2(0.044, 0.044))));
  legCol = mix(legCol, c2, 0.38 * fillw(joints, 0.06));
  col = mix(col, legCol, legM);
  col = mix(col, mix(c1 * 0.60, c0, 0.18), fillw(min(antA, antB), 0.07));
  return vec4(inked(col, silD * 1.15), fillw(silD, 0.60));
}`,
});

// The raptorial forelegs of the mantis, folded in the praying pose in front of the chest: two arms with
// hooked tibiae and bright serrated spines. Drawn as a separate card in front of the body.
export const mantisArms = defineShape({
  name: 'mantis-arms',
  about: 'Two folded praying forelegs with hooked tibiae and bright serrated spines.',
  params: { flex: 0 },
  glsl: `float cap(vec2 p, vec2 a, vec2 b, float ra, float rb) {
  vec2 pa = p - a, ba = b - a;
  float h = clamp(dot(pa, ba) / max(dot(ba, ba), 1e-4), 0.0, 1.0);
  return length(pa - ba * h) - mix(ra, rb, h);
}
vec4 shape(vec2 uv) {
  vec2 p = uv - vec2(0.14, -0.10);
  float flex = p_flex;
  // Far arm, tucked behind.
  vec2 f0 = vec2(-0.020, 0.320), f1 = vec2(-0.300, 0.380), f2 = vec2(-0.100, 0.060);
  vec2 f3 = vec2(-0.150 - 0.030 * flex, -0.070);
  float farD = min(cap(p, f0, f1, 0.052, 0.044), min(cap(p, f1, f2, 0.044, 0.030), cap(p, f2, f3, 0.026, 0.012)));
  // Near arm: femur raised to the elbow, tibia folded down, tarsus curled under.
  vec2 e0 = vec2(-0.090, 0.330), e1 = vec2(-0.470, 0.440), e2 = vec2(-0.240, 0.050);
  vec2 e3 = vec2(-0.300 - 0.035 * flex, -0.070);
  float nearD = min(cap(p, e0, e1, 0.065, 0.052), min(cap(p, e1, e2, 0.052, 0.034), cap(p, e2, e3, 0.032, 0.013)));
  // Serrated spines along the inner edge of the near tibia.
  vec2 dir = normalize(e2 - e1);
  vec2 perp = vec2(-dir.y, dir.x);
  float spines = 4.0;
  for (int i = 0; i < 5; i++) {
    float h = 0.20 + 0.15 * float(i);
    vec2 base = mix(e1, e2, h) + perp * 0.030;
    vec2 tip = base + perp * (0.100 + 0.015 * float(i)) - dir * 0.022;
    spines = min(spines, cap(p, base, tip, 0.024, 0.005));
  }
  float silD = min(farD, min(nearD, spines));
  vec3 col = mix(c1, c0, 0.20);
  // Near arm in the accent colour with a pale leading edge.
  vec3 nearCol = mix(c0, c1, 0.16 + 0.26 * (1.0 - smoothstep(-0.05, 0.24, p.y)));
  nearCol = mix(nearCol, c1 * 0.72, 0.35 * (1.0 - smoothstep(-0.12, 0.02, p.y)));
  float highlight = min(cap(p, vec2(-0.120, 0.355), vec2(-0.440, 0.405), 0.017, 0.010),
                        cap(p, vec2(-0.440, 0.200), vec2(-0.272, 0.070), 0.014, 0.009));
  nearCol = mix(nearCol, c2, 0.70 * fillw(highlight, 0.06));
  col = mix(col, nearCol, fillw(nearD, 0.14));
  col = mix(col, c2, fillw(spines, 0.07));
  return vec4(inked(col, silD * 1.15), fillw(silD, 0.55));
}`,
});

// A soft oval ground shadow with a darker contact patch under the stem.
export const meadowShade = defineShape({
  name: 'meadow-shade',
  about: 'A soft oval ground shadow with a darker contact patch under the stem.',
  params: { core: 0.34, soft: 0.88 },
  glsl: `vec4 shape(vec2 uv) {
  float d = length(uv) - p_soft;
  float cont = length(uv - vec2(0.02, 0.04)) - p_core;
  vec3 col = mix(c0, c0 * 0.55, fillw(cont, 0.30));
  return vec4(col, fillw(d, 0.50));
}`,
});
