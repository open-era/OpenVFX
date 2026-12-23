// Custom shape for energy.hummed-plank-bridge: a carved pair of gorge-edge anchor stones that warm from within
// under a held musical hum, illuminating their inlaid tuning runes and an emerging plank of light between them.
import { defineShape } from '../core/define.ts';

/**
 * A faceted standing anchor stone on a gorge ledge with a recessed harmonic tuning rune, glowing collar band,
 * and rock footing. Used in pairs to frame the bridge span; `p_warm` (0..1) heats the stone from cool rock (c1)
 * to a warm glowing interior heart (c0) with ignited accent runes & collar trim (c2).
 */
export const anchorStone = defineShape({
  name: 'energy-hum-anchor-stone',
  about: 'A carved gorge-edge anchor stone with a resonant tuning rune that warms from within under a held hum.',
  thin: '',
  params: {
    warm: 0.5,
    glowAmt: 1,
    pitch: 1,
    flip: 1,
    bloom: 0.5,
  },
  glsl: `vec4 shape(vec2 uv) {
  // Pad geometry cleanly inside [-0.74, 0.74] so outer halo never clips the quad border.
  vec2 p = vec2(uv.x * p_flip, uv.y);

  // Tapered standing anchor monolith: wider grounded rock base, gently angled faceted crown.
  float hT = clamp((p.y + 0.56) / 1.12, 0.0, 1.0);
  float leanX = (hT - 0.5) * 0.06;
  float halfW = mix(0.40, 0.24, pow(hT, 0.85)) - 0.04 * smoothstep(0.84, 1.0, hT);
  float dX = abs(p.x - leanX) - halfW;
  float dY = max(-0.56 - p.y, p.y - 0.56);
  float dStone = length(max(vec2(dX, dY), 0.0)) + min(max(dX, dY), 0.0) - 0.025;

  // Low stepped gorge-edge stone plinth footing beneath the monolith.
  vec2 qBase = abs(p - vec2(0.0, -0.52)) - vec2(0.48, 0.10);
  float dBase = length(max(qBase, 0.0)) + min(max(qBase.x, qBase.y), 0.0) - 0.02;

  float d = min(dStone, dBase);

  // Faceted rock bevel shading: left sunlit edge vs right chasm shadow face.
  float bevel = smoothstep(-0.28, 0.28, p.x - leanX);
  float topLight = smoothstep(-0.52, 0.52, p.y);
  vec3 rockCol = mix(c1 * 0.68, c1 * 1.08, 0.45 * bevel + 0.55 * topLight);

  // Carved harmonic tuning rune inlaid down the stone face: diamond heart + vertical stem + bold collar & plinth trim.
  vec2 rq = p - vec2(leanX, 0.04);
  float dDiamond = (abs(rq.x) * 1.18 + abs(rq.y) * 0.80) - 0.175;
  float dDiamondLine = abs(dDiamond) - 0.032;
  float dStem = max(abs(rq.x) - 0.030, abs(rq.y) - 0.36);
  float dCollar = max(abs(p.y - 0.34) - 0.048, abs(p.x - leanX) - (halfW - 0.015));
  float dBaseTrim = max(abs(p.y + 0.45) - 0.042, abs(p.x) - 0.44);
  float dRune = min(min(dDiamondLine, dStem), min(dCollar, dBaseTrim));
  float inRune = (1.0 - smoothstep(-0.014, 0.018, dRune));

  // Internal warming glow radiating from the stone core outward as the hum builds (p_warm).
  float warm = clamp(p_warm, 0.0, 1.0);
  float gAmt = clamp(p_glowAmt, 0.3, 1.8);
  float humRipple = 0.90 + 0.10 * sin(U * 6.2831853 * (1.0 + p_pitch) + p.y * 5.0);
  float coreDist = length(vec2(rq.x * 1.25, rq.y * 0.85));
  float innerHeat = exp(-coreDist * coreDist * 5.5) * warm * (0.65 + 0.35 * gAmt) * humRipple;

  // Blend cool stone -> warm inner heart (c0) -> vivid accent tuning runes & collars (c2).
  vec3 col = mix(rockCol, c0 * 1.18, clamp(innerHeat * 1.15, 0.0, 0.95));
  vec3 runeCol = mix(c2 * 0.78, mix(c2, c0, 0.25) * 1.25, warm * humRipple);
  col = mix(col, runeCol, inRune * (0.72 + 0.28 * warm));

  float quadSafe = (1.0 - smoothstep(0.80, 0.96, abs(uv.x))) * (1.0 - smoothstep(0.80, 0.96, abs(uv.y)));
  float bodyA = fillw(d, 0.38) * step(0.01, quadSafe);
  float rimGlow = EDGE * p_bloom * 0.46 * (0.25 + 0.85 * warm * gAmt) * halo(max(d, 0.0), 0.14) * quadSafe;
  float a = max(bodyA, rimGlow);
  vec3 rgb = mix(mix(c0, c2, 0.35), inked(col, d * 1.15), clamp(bodyA / max(a, 1e-4), 0.0, 1.0));
  return vec4(rgb, a);
}`,
});

/**
 * A luminous emerging plank of bridge light solidifying between the twin anchor stones as the hum reaches resonance.
 * c0 is the warm glowing timber-light body, c1 is the subtle grain contour, and c2 is the bright bevelled edge trim.
 */
export const humLightPlank = defineShape({
  name: 'energy-hum-light-plank',
  about: 'A luminous plank of bridge light solidifying between twin gorge-edge anchor stones under a held hum.',
  thin: '',
  params: {
    solidify: 1,
    pitch: 1,
    bloom: 0.5,
    flatMode: 0,
  },
  glsl: `vec4 shape(vec2 uv) {
  float s = clamp(p_solidify, 0.0, 1.0);
  // Perspective bridge plank spanning horizontally between the anchor stones, padded safely inside [-0.74, 0.74].
  float halfW = mix(0.18, 0.72, s);
  float halfH = mix(0.06, 0.22, s);
  float taper = 1.0 - 0.14 * clamp((uv.y + halfH) / max(2.0 * halfH, 0.05), 0.0, 1.0);
  float dX = abs(uv.x) - halfW * taper;
  float dY = abs(uv.y) - halfH;
  float d = length(max(vec2(dX, dY), 0.0)) + min(max(dX, dY), 0.0) - 0.018;

  // Singing wood-grain harmonic light ripples running along the plank's length.
  float grain = 0.5 + 0.5 * sin(uv.y * 28.0 + sin(uv.x * (4.0 + p_pitch * 3.0) - U * 6.2831853) * 1.6);
  float edgeTrim = (1.0 - smoothstep(0.0, 0.055, abs(d + 0.02)));
  float centerGlow = exp(-uv.y * uv.y * 22.0);

  vec3 col = mix(c0 * 0.82, c1, grain * 0.35);
  col = mix(col, c0 * 1.22, centerGlow * 0.55);
  col = mix(col, c2 * 1.18, edgeTrim * 0.85);

  float quadSafe = (1.0 - smoothstep(0.80, 0.96, abs(uv.x))) * (1.0 - smoothstep(0.80, 0.96, abs(uv.y)));
  float softA = fillw(d, 0.34) * (0.25 + 0.75 * s) * quadSafe;
  float flatA = (s < 0.24) ? 0.0 : fillw(d, 0.30) * step(0.01, quadSafe);
  float bodyA = mix(softA, flatA, step(0.5, p_flatMode));
  float rimGlow = EDGE * p_bloom * 0.44 * s * halo(max(d, 0.0), 0.14) * quadSafe;
  float a = max(bodyA, rimGlow);
  vec3 rgb = mix(c0, inked(col, d * 1.2), clamp(bodyA / max(a, 1e-4), 0.0, 1.0));
  return vec4(rgb, a);
}`,
});
