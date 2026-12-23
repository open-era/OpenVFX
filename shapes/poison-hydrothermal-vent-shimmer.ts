// Custom shapes for poison.hydrothermal-vent-shimmer: a terraced metal-sulfide vent spire cluster and wavering heat-shimmer fluid waves.
import { defineShape } from '../core/define.ts';

/**
 * A rugged, tiered hydrothermal sulfide chimney spire rising from a rocky seafloor mound, with true interior signed
 * distances so flat/toon ink outlines stay razor-thin on the outer edge while terraced mineral rims glow cleanly.
 * Geometry and halos stay comfortably inside [-0.76..0.76] so quad borders never clip.
 */
export const sulfideChimney = defineShape({
  name: 'sulfide-chimney',
  about: 'A terraced hydrothermal sulfide chimney spire with stacked accretion rims, flanking mineral turrets and a glowing hot throat. c0 mineral crust, c1 glowing throat & hardened rim crests, c2 deep basalt base.',
  params: { height: 0.75, wall: 0.3, tiers: 5, pulse: 0, fluid: 1, bloom: 0.75 },
  glsl: `float sdTapered(vec2 p, float y0, float y1, float w0, float w1, float r) {
  float midY = 0.5 * (y0 + y1);
  float halfH = max(0.5 * (y1 - y0) - r, 0.005);
  float t = clamp((p.y - y0) / max(y1 - y0, 1e-4), 0.0, 1.0);
  float halfW = max(mix(w0, w1, t) - r, 0.005);
  vec2 q = vec2(abs(p.x) - halfW, abs(p.y - midY) - halfH);
  return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - r;
}

float smin(float a, float b, float k) {
  float h = clamp(0.5 + 0.5 * (b - a) / max(k, 1e-4), 0.0, 1.0);
  return mix(b, a, h) - k * h * (1.0 - h);
}

vec4 shape(vec2 uv) {
  float baseY = -0.64;
  float hSpan = clamp(p_height, 0.08, 1.0);
  float topY = mix(-0.36, 0.58, hSpan);
  float wallW = clamp(p_wall, 0.14, 0.46);
  float tiers = max(2.0, floor(p_tiers + 0.5));

  // Gentle rocky curve along height so the mineral chimney reads as organic hydrothermal rock.
  float ny = clamp((uv.y - baseY) / max(topY - baseY, 0.06), 0.0, 1.0);
  float sway = 0.03 * sin(ny * 4.8 + SEED * 6.2831853) * smoothstep(0.0, 0.35, ny);
  // Slight convex grounding curve at the seafloor base so the mound sits organically on the seabed ring.
  float baseLift = 0.08 * uv.x * uv.x;
  vec2 q = vec2(uv.x - sway, uv.y - baseLift);

  // Sloped volcanic seafloor mound tapering smoothly into the chimney foot.
  float moundTop = mix(baseY + 0.14, baseY + 0.34, hSpan);
  float moundW0 = min(0.68, wallW * 1.45 + 0.22);
  float moundW1 = wallW * 0.85 + 0.09;
  float dMound = sdTapered(q, baseY, moundTop, moundW0, moundW1, 0.055);

  // Main tiered sulfide spire with prominent hardened horizontal accretion rims.
  float tierPhase = ny * tiers * 6.2831853;
  float tierStep = 0.5 + 0.5 * cos(tierPhase - 0.5);
  float rimShelf = 0.048 * pow(tierStep, 2.2) * smoothstep(0.08, 0.24, ny);
  float craterLip = 0.052 * smoothstep(0.82, 1.0, ny);
  float midY = 0.5 * (baseY + topY);
  float halfH = max(0.5 * (topY - baseY) - 0.04, 0.01);
  float spireW = mix(wallW * 0.92 + 0.07, wallW * 0.54 + 0.06, ny) + rimShelf + craterLip;
  vec2 sp = vec2(abs(q.x) - max(spireW - 0.04, 0.01), abs(q.y - midY) - halfH);
  float dMain = length(max(sp, 0.0)) + min(max(sp.x, sp.y), 0.0) - 0.04;

  // Two staggered flanking mineral turrets leaning gently out from the mound.
  float sgn = step(0.5, fract(SEED * 13.7)) * 2.0 - 1.0;
  float leftX = -sgn * (wallW * 0.82 + 0.14);
  float rightX = sgn * (wallW * 0.74 + 0.12);
  float leftTop = mix(baseY + 0.16, topY - 0.22, 0.56);
  float rightTop = mix(baseY + 0.12, topY - 0.34, 0.40);
  float dLeft = sdTapered(vec2(q.x - leftX, q.y), baseY + 0.02, max(baseY + 0.14, leftTop), wallW * 0.44 + 0.06, wallW * 0.20 + 0.045, 0.035);
  float dRight = sdTapered(vec2(q.x - rightX, q.y), baseY + 0.02, max(baseY + 0.12, rightTop), wallW * 0.40 + 0.05, wallW * 0.18 + 0.04, 0.03);

  float d = smin(dMound, dMain, 0.065);
  d = smin(d, dLeft, 0.05);
  d = smin(d, dRight, 0.05);

  // Hot glowing vent mouth cauldron tucked cleanly inside the flared top rim.
  vec2 mouthP = vec2(q.x / max(spireW * 0.65, 0.07), (q.y - topY + 0.02) / 0.08);
  float dMouth = (length(mouthP) - 1.0) * 0.075;
  vec2 sideMouth = vec2((q.x - leftX) / max(wallW * 0.22, 0.05), (q.y - leftTop + 0.01) / 0.05);
  float dSideMouth = (length(sideMouth) - 1.0) * 0.045;

  float bodyA = fillw(d, 0.2);
  float mouthGlow = EDGE * 0.44 * p_bloom * clamp(p_fluid, 0.25, 1.8) * halo(max(min(dMouth, dSideMouth), 0.0), 0.10);
  float outerHalo = EDGE * 0.22 * p_bloom * halo(max(d, 0.0), 0.09);
  float a = max(bodyA, max(mouthGlow, outerHalo));

  // Crisp mineral layering: c2 deep base rock & tier undercuts, c0 mineral crust, c1 hot rim ridges & glowing throat.
  float ridgeCrest = smoothstep(0.48, 0.94, tierStep) * smoothstep(0.14, 0.85, ny);
  float surgeWave = 0.5 + 0.5 * sin((ny * 2.0 - p_pulse) * 6.2831853);
  float rimSheen = ridgeCrest * (0.40 + 0.34 * surgeWave) * clamp(p_fluid, 0.35, 1.6);
  float throatMask = (1.0 - smoothstep(-0.02, 0.06, dMouth)) + 0.55 * (1.0 - smoothstep(-0.015, 0.045, dSideMouth));
  float upperGlow = smoothstep(0.74, 1.0, ny) * smoothstep(spireW, 0.0, abs(q.x)) * 0.38;
  float baseShade = (1.0 - smoothstep(0.0, 0.36, ny)) * 0.68 + (1.0 - tierStep) * 0.24;

  vec3 col = mix(c0, c2, clamp(baseShade, 0.0, 0.78));
  col = mix(col, c1, clamp(rimSheen + (throatMask + upperGlow) * (0.52 + 0.24 * p_pulse), 0.0, 1.0));
  return vec4(inked(col, d), a);
}`,
});

/**
 * Rising hydrothermal heat-shimmer fluid ribbons waving upward above the chimney throat.
 * Phase is driven in 0..1 so loops join seamlessly without jumps.
 */
export const shimmerWave = defineShape({
  name: 'shimmer-wave',
  about: 'Wavering vertical bands of heated hydrothermal fluid rising above a vent mouth. c0 accent fluid, c1 hot core shimmer, c2 main tint.',
  params: { width: 0.38, sway: 0.16, phase: 0, bands: 3, bloom: 0.8 },
  glsl: `vec4 shape(vec2 uv) {
  float yNorm = clamp((uv.y + 0.72) / 1.44, 0.0, 1.0);
  float envY = smoothstep(0.0, 0.18, yNorm) * (1.0 - smoothstep(0.52, 1.0, yNorm));
  float w = clamp(p_width, 0.12, 0.68) * (0.68 + 0.56 * yNorm);
  float ph = p_phase * 6.2831853;

  float wave1 = p_sway * sin(yNorm * 6.2831853 * 1.5 - ph) * (0.35 + 0.65 * yNorm);
  float wave2 = -p_sway * 0.85 * sin(yNorm * 6.2831853 * 2.0 - ph + 1.4) * (0.35 + 0.65 * yNorm);

  float d1 = abs(uv.x - wave1) - w * 0.24 * envY;
  float d2 = abs(uv.x - wave2 - 0.18 * w) - w * 0.17 * envY;
  float d3 = abs(uv.x + wave1 * 0.7 + 0.18 * w) - w * 0.15 * envY;
  float d = min(d1, min(d2, d3));

  float cap = max(-0.72 - uv.y, uv.y - 0.72);
  d = max(d, cap);

  float fillA = fillw(d, 0.18) * envY;
  float haloA = EDGE * 0.45 * p_bloom * halo(max(d, 0.0), 0.11) * envY;
  float a = max(fillA, haloA);
  float flatCut = step(0.18, envY);
  a = mix(fillA * flatCut, a, step(0.2, EDGE));

  float coreBand = smoothstep(w * 0.28, 0.0, abs(uv.x - wave1));
  vec3 col = mix(c2, c0, smoothstep(0.04, 0.36, yNorm));
  col = mix(col, c1, coreBand * 0.58 * (1.0 - 0.45 * yNorm));
  return vec4(col, a);
}`,
});
