// Shapes for water.smoothie-blend-swirl: a tapered glass blender carafe filled with swirling smoothie liquid and an
// opening conical vortex funnel, plus the spinning stainless blade assembly at the base.
import { defineShape } from '../core/define.ts';

/**
 * A tapered glass blender jar seen in front elevation: sturdy pedestal base collar, curved side handle on +x, clear
 * tapered glass walls, swirling puree fill with spiral current bands, and a deepening central V-cone vortex funnel.
 * c0 paints the main smoothie body, c1 the deeper swirl currents and collar base, and c2 the bright funnel wall sheen,
 * frothy lip and curved glass specular reflections.
 */
export const blenderJar = defineShape({
  name: 'blender-jar',
  about: 'A tapered glass blender jar with a deepening central smoothie vortex cone, spiral liquid bands and side handle.',
  params: { depth: 0.65, spin: 2, phase: 0, twist: 1, open: 1 },
  thin: '',
  glsl: `float jarSdfBox(vec2 q, vec2 b, float r) {
  vec2 d = abs(q) - max(b - r, vec2(0.001));
  return length(max(d, 0.0)) + min(max(d.x, d.y), 0.0) - r;
}

vec4 shape(vec2 uv) {
  float op = clamp(p_open, 0.0, 1.0);
  if (op < 0.05) return vec4(0.0);

  // Scale coordinates cleanly about the base seat so carafe, lip, handle and motor collar stay locked together on open/close.
  vec2 p = vec2(uv.x, (uv.y + 0.66) / op - 0.66);

  // Tapered carafe silhouette: wider at top lip (y = +0.62), narrower at collar seat (y = -0.50).
  float yNorm = clamp((p.y + 0.50) / 1.12, 0.0, 1.0);
  float wallW = mix(0.36, 0.53, yNorm);
  float jarH = 0.56;
  float jarCy = 0.06;
  float dxWall = abs(p.x) - wallW;
  float dyWall = abs(p.y - jarCy) - jarH;
  float dCarafe = (length(max(vec2(dxWall, dyWall), 0.0)) + min(max(dxWall, dyWall), 0.0)) * 0.92 - 0.03;

  // Flared top pouring lip and sturdy motor-seat pedestal at the base.
  float dLip = jarSdfBox(vec2(p.x, p.y - (jarCy + jarH)), vec2(0.56, 0.048), 0.02);
  float dBase = jarSdfBox(vec2(p.x, p.y - (-0.61)), vec2(0.42, 0.125), 0.034);

  // Curved glass handle on the right (+x) side of the jar, staying safely inside x <= 0.80.
  vec2 hq = vec2((p.x - 0.46) / 0.24, (p.y - 0.08) / 0.37);
  float dHandleRing = (abs(length(hq) - 1.0) * 0.22) - 0.038;
  float dHandle = max(dHandleRing, 0.44 - p.x);

  float dGlass = min(min(dCarafe, dLip), dHandle);
  float dWhole = min(dGlass, dBase) * op;

  // Liquid interior sits inside the carafe walls up to y = +0.50.
  float innerW = max(wallW - 0.055, 0.01);
  float liqTop = 0.49;
  float liqBot = -0.47;
  float spinAng = (U * p_spin + p_phase) * 6.2831853;
  float rimWave = 0.024 * sin(p.x * 7.2 - spinAng);
  float dLiqBox = max(abs(p.x) - innerW, max(p.y - (liqTop + rimWave), liqBot - p.y));

  // Deepening conical vortex funnel carved down the center of the smoothie from liqTop toward the blades.
  float depthUv = clamp(p_depth, 0.08, 0.94);
  float funnelBot = liqTop - depthUv * 0.93;
  float fT = clamp((p.y - funnelBot) / max(liqTop - funnelBot, 0.05), 0.0, 1.0);
  // Crisp curved cone profile: tight spinning eye at bottom, wide flaring mouth near the upper rim.
  float wobbleR = 0.94 + 0.06 * sin(spinAng * 2.0 + p.y * 9.0);
  float funnelR = innerW * (0.06 + 0.78 * pow(fT, 1.25)) * wobbleR;
  float dCavity = max(abs(p.x) - funnelR, funnelBot - p.y);

  float inLiquid = (1.0 - smoothstep(-0.02, 0.02, dLiqBox));
  float inFunnel = (1.0 - smoothstep(-0.025, 0.025, dCavity)) * inLiquid;
  float onBase = (1.0 - smoothstep(-0.02, 0.02, dBase));

  // Helical swirl bands marching around and up the inside of the puree wall.
  float xFrac = clamp(p.x / max(innerW, 0.05), -1.0, 1.0);
  float theta = asin(xFrac);
  float swirlPhase = theta * 2.5 + p.y * (7.4 * p_twist) - spinAng;
  float swirlVal = sin(swirlPhase) * 0.5 + 0.5;
  float band = EDGE < 0.2 ? step(0.45, swirlVal) : smoothstep(0.22, 0.78, swirlVal);

  // Crisp shaded lip edge where the smoothie curls over into the bright hollow vortex cone.
  float coneWallDist = abs(abs(p.x) - funnelR);
  float coneCrease = (1.0 - smoothstep(0.015, 0.085, coneWallDist)) * step(funnelBot - 0.02, p.y) * inLiquid * (1.0 - inFunnel);
  float topFroth = smoothstep(liqTop - 0.13, liqTop + 0.01, p.y) * inLiquid * (1.0 - inFunnel * 0.75);

  // Paint the outer puree: c0 main body, c1 deeper helical currents and cone shoulder shadow, c2 frothy crown rim.
  vec3 liqCol = mix(c1, c0, 0.36 + 0.64 * band);
  liqCol = mix(liqCol, c1, coneCrease * 0.55);
  liqCol = mix(liqCol, c2, topFroth * 0.82);

  // Inside the hollow vortex funnel: bright luminous c2 inner cone with counter-moving spiral striations in c0.
  float backRib = sin(-theta * 2.2 + p.y * (9.2 * p_twist) - spinAng + 1.4) * 0.5 + 0.5;
  float backBand = EDGE < 0.2 ? step(0.48, backRib) : smoothstep(0.2, 0.8, backRib);
  float coreBright = (1.0 - smoothstep(0.15, 1.0, abs(p.x) / max(funnelR, 0.04)));
  vec3 cavityCol = mix(c0, c2, clamp(0.46 + 0.36 * backBand + 0.22 * coreBright, 0.0, 1.0));
  vec3 fillCol = mix(liqCol, cavityCol, inFunnel);

  // Clear glass walls, side handle and upper rim air gap with glossy specular streak on the left curve.
  float glassSpec = (1.0 - smoothstep(0.012, 0.075, abs(p.x + wallW * 0.74))) * step(liqBot, p.y) * step(p.y, liqTop + 0.12);
  float glassRim = (1.0 - smoothstep(0.0, 0.055, abs(dxWall))) * step(dCarafe, 0.01);
  vec3 glassCol = mix(c1, c2, clamp(0.42 + 0.58 * max(glassSpec, glassRim), 0.0, 1.0));

  // Base motor collar: sturdy c1 base with c0 bevel and bright c2 center switch highlight.
  float baseBevel = smoothstep(-0.72, -0.52, p.y);
  vec3 baseCol = mix(c1, c0, baseBevel * 0.68);
  float badge = (1.0 - smoothstep(0.03, 0.11, length(vec2(p.x, p.y + 0.61))));
  baseCol = mix(baseCol, c2, badge * 0.68);

  vec3 col = mix(glassCol, fillCol, inLiquid);
  col = mix(col, c2, glassSpec * 0.52 * inLiquid);
  col = mix(col, baseCol, onBase);

  // Clean hard cutoff in pixel themes so shrinking to zero never dithers.
  float px = max(PIXEL, 0.7071 * length(fwidth(uv)));
  float keep = PIXEL > 1e-4 ? step(0.8 * px, 0.36 * op) : smoothstep(0.4 * px, 1.2 * px, 0.36 * op);
  float cov = fill(dWhole) * keep;
  float inkD = dWhole * max(1.0, 0.14 / max(0.36 * op, 1e-3));
  vec3 bodyRgb = inked(col, inkD);

  float glowA = EDGE * 0.36 * halo(max(dWhole, 0.0), 0.08) * keep;
  float a = max(cov, glowA);
  vec3 outRgb = mix(c2, bodyRgb, smoothstep(0.0, 0.35, cov));
  return vec4(outRgb, a);
}`,
});

/**
 * Spinning crossed stainless blender blades sitting at the base of the vortex funnel. c0 paints the bright swept blade
 * arc, c1 the central hub nut, and c2 the flashing leading steel edge.
 */
export const blenderBlades = defineShape({
  name: 'blender-blades',
  about: 'Spinning horizontal blender blades and central hub at the base of the vortex.',
  params: { spin: 4, phase: 0, open: 1 },
  thin: '',
  glsl: `vec4 shape(vec2 uv) {
  float op = clamp(p_open, 0.0, 1.0);
  if (op < 0.05) return vec4(0.0);

  // Perspective-squashed ellipse coordinates so the spinning blades sit flat in the jar base.
  vec2 q = vec2(uv.x, uv.y * 2.4) / max(op, 0.05);
  float r = length(q);
  float ang = atan(q.y, q.x) - (U * p_spin + p_phase) * 6.2831853;

  // Two opposing swept stainless blades + central hub cap.
  float bCos = abs(cos(ang));
  float bladeLen = 0.68;
  float bladeW = mix(0.20, 0.085, clamp(r / bladeLen, 0.0, 1.0));
  float dBlade = max(r - bladeLen, abs(sin(ang)) * r - bladeW);
  float dHub = r - 0.22;
  float d = min(dBlade, dHub) * 0.45 * op;

  float isHub = (1.0 - smoothstep(-0.04, 0.04, dHub));
  float edgeGlint = smoothstep(0.65, 0.98, bCos) * smoothstep(0.18, 0.58, r);
  vec3 col = mix(c0, c2, edgeGlint * 0.85);
  col = mix(col, c1, isHub * 0.78);

  float px = max(PIXEL, 0.7071 * length(fwidth(uv)));
  float keep = PIXEL > 1e-4 ? step(0.8 * px, 0.18 * op) : smoothstep(0.4 * px, 1.2 * px, 0.18 * op);
  float cov = fill(d) * keep;
  float inkD = d * clamp(SIZE.y, 0.42, 1.0);
  vec3 bodyRgb = inked(col, inkD);
  float glowA = EDGE * 0.40 * halo(max(d, 0.0), 0.09) * keep;
  float a = max(cov, glowA);
  return vec4(mix(c2, bodyRgb, smoothstep(0.0, 0.35, cov)), a);
}`,
});
