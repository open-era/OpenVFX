// Shapes for nature.moss-drizzle-catchers: a plump scalloped sphagnum moss hummock whose velvety tufts swell
// organically as they drink in fine drizzle and crown every leaf edge with glistening water beads, plus its wet bog pool.
// Both stay strictly inside their quads, scale ink outlines cleanly for flat themes, and convert to valid WGSL.
import { defineShape } from '../core/define.ts';

/**
 * Rounded sphagnum moss hummock cushion composed of plump overlapping botanical moss tufts over a dome.
 * Each tuft breathes and swells organically over U (p_cycles whole drink pulses per loop) while luminous
 * round water beads (p_bead) grow and crown the scalloped outer edges of every tuft.
 * c0 = primary lush moss tuft tops, c1 = secondary deep bog moss base & crevices, c2 = accent water-bead crown & wet rim.
 */
export const sphagnumHummock = defineShape({
  name: 'sphagnum-hummock',
  about: 'A scalloped sphagnum moss cushion whose tufts swell as they drink drizzle, crowned with round water beads.',
  thin: '',
  params: {
    swell: 1,
    bead: 1,
    cycles: 1,
    tufts: 7,
    solid: 0,
  },
  glsl: `float smin(float a, float b, float k) {
  float h = clamp(0.5 + 0.5 * (b - a) / max(k, 0.001), 0.0, 1.0);
  return mix(b, a, h) - k * h * (1.0 - h);
}

vec4 shape(vec2 uv) {
  float u = clamp(U, 0.0, 1.0);
  float cyc = max(1.0, floor(p_cycles + 0.5));
  // Seamless periodic drinking swell: 0 at u=0 and u=1, plumping smoothly at mid-cycle.
  float drink = 0.5 - 0.5 * cos(u * 6.2831853 * cyc);
  float sw = clamp(p_swell, 0.2, 1.9);
  float pulseScale = 1.0 + 0.14 * sw * drink;

  // Cushion sits slightly lower in its quad so the swelling upper tufts and crowning water beads never clip.
  vec2 p = vec2(uv.x, uv.y + 0.14) / pulseScale;
  vec2 dp = vec2(p.x * 0.88, p.y * 1.12);

  // Base pillow dome: gently curved mound base nestling naturally in 3D perspective into the bog water hollow.
  float dome = length(vec2(dp.x, max(dp.y, dp.y * 1.32))) - 0.5;
  float moundBase = -0.28 - 0.095 * clamp(1.0 - dp.x * dp.x * 2.6, 0.0, 1.0) - dp.y;
  float dMoss = max(dome, moundBase - 0.06);

  // Scalloped outer moss tufts arching over the cushion crown (tufts in 4..8), swelling with staggered ripples.
  float tCnt = clamp(floor(p_tufts + 0.5), 4.0, 8.0);
  float dTufts = 1e4;
  float tuftPuff = 0.0;
  float beadD = 1e4;
  float beadSpec = 0.0;
  float beadR = (p_solid > 0.5 ? 0.05 : 0.044) + 0.038 * clamp(p_bead, 0.4, 1.9);

  for (int i = 0; i < 8; i++) {
    float fi = float(i);
    float used = step(fi + 0.5, tCnt);
    float frac = fi / max(tCnt - 1.0, 1.0);
    float ang = mix(3.22, -0.08, frac);
    float localWave = 0.5 - 0.5 * cos(u * 6.2831853 * cyc - frac * 6.2831853);
    float tuftBoost = 1.0 + 0.075 * sw * localWave;
    float baseR = 0.41 * tuftBoost;
    vec2 tc = vec2(cos(ang) * baseR, sin(ang) * baseR * 0.86 - 0.02);
    float tr = (0.158 + 0.024 * sin(frac * 3.14159265)) * tuftBoost;
    float dt = length(dp - tc) - tr;
    if (used > 0.5) {
      dTufts = smin(dTufts, dt, 0.075);
      // Soft pillowy 3D highlight on the upper crown of each tuft (never harsh overlapping rings!).
      float puffH = smoothstep(tr * 1.05, 0.0, length(dp - (tc + vec2(0.0, tr * 0.28))));
      tuftPuff = max(tuftPuff, puffH);

      // Luminous water bead crowning the outer leaf tip of every tuft, swelling as it drinks.
      float bGrow = 0.58 + 0.42 * localWave;
      vec2 bc = tc + vec2(cos(ang), sin(ang) * 0.92) * (tr + beadR * 0.2);
      float db = length(dp - bc) - beadR * bGrow;
      beadD = min(beadD, db);
      float sp = smoothstep(beadR * 0.55, 0.0, length(dp - (bc + vec2(-0.28, 0.3) * beadR * bGrow)));
      beadSpec = max(beadSpec, sp * (1.0 - smoothstep(-0.01, 0.02, db)));
    }
  }

  // Soft pillowy inner moss tufts across the front face of the hummock for organic depth.
  float innerPuff = 0.0;
  for (int j = 0; j < 4; j++) {
    float fj = float(j);
    float f2 = (fj + 0.5) / 4.0;
    float ang2 = mix(2.55, 0.58, f2);
    vec2 ic = vec2(cos(ang2) * 0.23, sin(ang2) * 0.2 - 0.06);
    float ip = (1.0 - smoothstep(0.0, 0.16, length(dp - (ic + vec2(0.0, 0.04)))));
    innerPuff = max(innerPuff, ip);
    // Delicate scattered inner dew beads nestled organically among the front moss tufts.
    vec2 ibc = ic + vec2(0.03 * cos(fj * 2.1), 0.06 + 0.055 * sin(fj * 2.5));
    float dib = length(dp - ibc) - beadR * 0.56 * (0.64 + 0.36 * drink);
    beadD = min(beadD, dib);
  }

  float dBody = smin(dMoss, dTufts, 0.06);
  // Crisp outer wet-leaf sheen strictly along the scalloped outer contour of the dome.
  float outerRim = (1.0 - smoothstep(-0.01, 0.08, abs(dBody + 0.015))) * smoothstep(-0.22, 0.12, dp.y);
  // Velvety organic moss stipple (strictly derived from theme roles, zero hardcoded colours).
  float grain = vnoise(dp * 18.0);
  float topLight = smoothstep(-0.3, 0.38, dp.y);
  float drinkRich = 0.16 * drink;

  float mossShade = clamp(topLight * 0.55 + tuftPuff * 0.32 + innerPuff * 0.18 + 0.12 * grain - drinkRich * (1.0 - topLight), 0.0, 1.0);
  vec3 mossCol = mix(c1, c0, mossShade);
  mossCol = mix(mossCol, c2, clamp(outerRim * (0.4 + 0.34 * drink), 0.0, 1.0));

  float dAll = min(dBody, beadD);

  if (p_solid > 0.5) {
    float mBody = fill(dBody);
    float mBead = fill(beadD);
    float mAll = clamp(max(mBody, mBead), 0.0, 1.0);
    // Clean cel-shaded moss pillow: c1 shadowed base, c0 plump upper moss tufts, c2 sparkling water beads & wet rim.
    vec3 col = mix(c1, c0, step(0.42, mossShade));
    col = mix(col, c2, clamp(max(mBead, step(0.52, outerRim) * mBody * 0.65), 0.0, 1.0));
    col = mix(col, c2 * 1.25, step(0.45, beadSpec) * mBead);
    float inkD = dAll * 1.25;
    return vec4(inked(col, inkD), mAll);
  }

  float quadSafe = (1.0 - smoothstep(0.76, 0.98, abs(uv.x))) * (1.0 - smoothstep(0.76, 0.98, abs(uv.y)));
  float aBody = (1.0 - smoothstep(-0.025, 0.055, dBody));
  float aBead = (1.0 - smoothstep(-0.015, 0.035, beadD));
  float beadHalo = exp(-max(beadD, 0.0) * 18.0) * 0.52 * (0.62 + 0.38 * drink);
  vec3 col = mix(mossCol, c2, clamp(aBead * 0.94 + beadHalo * 0.72, 0.0, 1.0));
  col = mix(col, c2 * 1.28, clamp(beadSpec * 0.85, 0.0, 1.0));
  float a = clamp((max(aBody * 0.96, aBead) + beadHalo * 0.55) * quadSafe, 0.0, 0.98);
  return vec4(col, a);
}`,
});

/**
 * Wet bog hollow water rim resting beneath the sphagnum cushion: soft dark water pool with concentric rainwater
 * ripples expanding cleanly every drink cycle.
 * c0 = secondary deep bog water, c1 = accent bright rainwater ripple rings, c2 = primary mossy shore reflection.
 */
export const bogWaterPool = defineShape({
  name: 'bog-water-pool',
  about: 'A wet bog water hollow beneath a moss cushion with gentle concentric drizzle ripples.',
  thin: '',
  params: {
    cycles: 1,
    swell: 1,
    solid: 0,
  },
  glsl: `vec4 shape(vec2 uv) {
  float u = clamp(U, 0.0, 1.0);
  float cyc = max(1.0, floor(p_cycles + 0.5));
  float phase = fract(u * cyc);

  float r = length(uv);
  float dPool = r - 0.8;

  // Two staggered seamless expanding rainwater ripples across the bog water surface.
  float rip1 = 0.28 + 0.48 * phase;
  float rip2 = 0.28 + 0.48 * fract(phase + 0.5);
  float fade1 = sin(phase * 3.14159265);
  float fade2 = sin(fract(phase + 0.5) * 3.14159265);
  float dR1 = abs(r - rip1) - 0.044;
  float dR2 = abs(r - rip2) - 0.038;

  if (p_solid > 0.5) {
    float mPool = fill(dPool);
    float mInner = fill(r - 0.56);
    float mRip1 = fill(dR1) * step(0.18, fade1) * mPool;
    float mRip2 = fill(dR2) * step(0.18, fade2) * mPool;
    vec3 col = mix(c0, c2, mInner * 0.55);
    col = mix(col, c1, clamp(max(mRip1, mRip2), 0.0, 1.0));
    float inkD = dPool * 1.3;
    return vec4(inked(col, inkD), mPool);
  }

  float quadSafe = (1.0 - smoothstep(0.72, 0.98, abs(uv.x))) * (1.0 - smoothstep(0.72, 0.98, abs(uv.y)));
  float poolA = (1.0 - smoothstep(-0.04, 0.08, dPool)) * 0.68;
  float rA1 = (1.0 - smoothstep(-0.01, 0.06, dR1)) * fade1 * 0.78;
  float rA2 = (1.0 - smoothstep(-0.01, 0.055, dR2)) * fade2 * 0.68;
  float ripMax = clamp(max(rA1, rA2), 0.0, 1.0);
  float innerGlow = exp(-r * r * 3.2) * 0.42;

  vec3 col = mix(c0, c2, clamp(innerGlow * 1.3, 0.0, 1.0));
  col = mix(col, c1, ripMax);
  float a = clamp((poolA + ripMax * 0.48) * quadSafe, 0.0, 0.9);
  return vec4(col, a);
}`,
});
