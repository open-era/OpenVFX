// Custom shapes for light.backlit-fountain-water-glow: backlit halo with sunbeams, rim-lit stone fountain and backlit water veil.
import { defineShape } from '../core/define.ts';

/** Radiant backlit halo with fanning volumetric sunbeams breaking behind the fountain plume. */
export const fountainBacklight = defineShape({
  name: 'fountain-backlight',
  about: 'A luminous backlit halo and fanning light beams radiating from behind a fountain plume.',
  params: { power: 0.9, spread: 0.85, rays: 8, pulse: 0.5 },
  glsl: `vec4 shape(vec2 uv) {
  float r = length(uv);
  float n = max(4.0, floor(p_rays + 0.5));
  float sway = 0.04 * sin(U * 6.2831853) * (0.35 + 0.65 * p_pulse);
  float ang = atan(uv.y, uv.x) + PLAY * 6.2831853 + sway;
  float sector = 6.2831853 / n;
  float idx = floor((ang + 3.14159265) / sector);
  float local = mod(ang + 3.14159265, sector) - sector * 0.5;
  float h1 = hash21(vec2(idx + 2.3, floor(PLAY * 43.0) + 1.9));
  float h2 = hash21(vec2(idx + 9.7, floor(PLAY * 43.0) + 4.1));

  // Broad upper & side backlight fan that softens slightly below the stone base.
  float upBias = 0.84 + 0.18 * smoothstep(-0.60, 0.35, uv.y);
  float lim = clamp(p_spread * (0.82 + 0.14 * p_power), 0.44, 0.96);
  float rayLen = clamp(lim * (0.84 + 0.20 * h1) * upBias * (0.92 + 0.12 * p_pulse), 0.42, 0.97);
  float tRad = clamp((r - 0.14) / max(rayLen - 0.14, 0.08), 0.0, 1.0);
  float halfW = sector * (0.21 + 0.09 * h2) * mix(1.08, 0.28, tRad);

  // Soft themes: rich atmospheric radial backlight bloom fused with clear volumetric sunbeams.
  float haloFall = 1.0 - smoothstep(0.05, lim * 0.95 + 0.04, r);
  float haloA = pow(clamp(haloFall, 0.0, 1.0), 1.30) * (0.72 + 0.24 * p_power);
  float rayMask = smoothstep(0.08, 0.24, r) * (1.0 - smoothstep(rayLen * 0.46, rayLen, r));
  float rayBeam = exp(-pow(abs(local) / max(halfW * 1.10, 0.02), 2.0)) * rayMask;
  rayBeam *= (0.58 + 0.36 * p_pulse);
  float softA = clamp(max(haloA, rayBeam * 0.92) + rayBeam * 0.36, 0.0, 1.0);
  softA *= 1.0 - smoothstep(0.90, 0.99, r);

  vec3 softCol = mix(c2, c1, smoothstep(0.08, lim * 0.40, r));
  softCol = mix(softCol, c0, smoothstep(lim * 0.34, lim * 0.86, r));
  softCol = mix(softCol, c2, clamp(rayBeam * 0.50 * (1.0 - tRad * 0.52), 0.0, 1.0));

  // Flat themes: compact sunlit core behind the plume with broad, graceful stylized light beams.
  float discR = lim * 0.46;
  float dDisc = r - discR;
  float flatHalfW = sector * (0.22 + 0.08 * h2) * mix(0.88, 0.42, tRad);
  float angDist = abs(local) * max(r, 0.22) - flatHalfW * max(r, 0.22);
  float radDist = max(r - rayLen * 0.90, discR * 0.62 - r);
  float dRay = max(angDist, radDist);
  float flatDisc = fillw(dDisc, 0.18);
  float flatRay = fillw(dRay, 0.12);
  float flatA = max(flatDisc, flatRay);

  vec3 flatCol = mix(c0, c1, fillw(r - discR * 0.85, 0.16));
  flatCol = mix(flatCol, c2, fillw(r - discR * 0.54, 0.16));
  if (flatRay > flatDisc) {
    flatCol = mix(c1, c0, smoothstep(0.28, 0.86, tRad));
  }

  vec3 col = EDGE > 0.2 ? softCol : flatCol;
  float a = EDGE > 0.2 ? softA : flatA;
  return vec4(col, a);
}`,
});

/** Sculpted two-tier stone fountain silhouette strongly rim-lit from behind. */
export const fountainPedestal = defineShape({
  name: 'fountain-pedestal',
  about: 'A sculpted two-tier courtyard stone fountain silhouette with luminous backlit rim lighting along its bowls and spout.',
  params: { rim: 0.95, shimmer: 0.6 },
  glsl: `float sminPoly(float a, float b, float k) {
  float h = clamp(0.5 + 0.5 * (b - a) / k, 0.0, 1.0);
  return mix(b, a, h) - k * h * (1.0 - h);
}

float sdBox2(vec2 p, vec2 b) {
  vec2 d = abs(p) - b;
  return length(max(d, vec2(0.0))) + min(max(d.x, d.y), 0.0);
}

vec4 shape(vec2 uv) {
  vec2 q = uv;

  // Pedestal base plinth at the bottom.
  float dPlinth = sdBox2(q - vec2(0.0, -0.78), vec2(0.38, 0.065)) - 0.024;
  float dFoot = sdBox2(q - vec2(0.0, -0.68), vec2(0.22, 0.08)) - 0.03;

  // Wide lower stone basin with graceful curved underside and thick rim.
  float lowY = clamp((q.y + 0.61) / 0.21, 0.0, 1.0);
  float lowHalfW = mix(0.42, 0.82, pow(lowY, 0.65));
  float dLower = sdBox2(q - vec2(0.0, -0.51), vec2(lowHalfW, 0.10)) - 0.028;
  float dLowerLip = sdBox2(q - vec2(0.0, -0.40), vec2(0.86, 0.032)) - 0.018;

  // Fluted central stone column rising from lower basin to upper bowl.
  float colT = clamp((q.y + 0.40) / 0.54, 0.0, 1.0);
  float colW = 0.132 - 0.036 * sin(colT * 3.14159265);
  float dCol = sdBox2(q - vec2(0.0, -0.13), vec2(colW, 0.27)) - 0.015;

  // Upper tiered bowl with curved chalice belly and flared rim.
  float upY = clamp((q.y - 0.05) / 0.19, 0.0, 1.0);
  float upHalfW = mix(0.14, 0.46, pow(upY, 0.62));
  float dUpper = sdBox2(q - vec2(0.0, 0.15), vec2(upHalfW, 0.09)) - 0.022;
  float dUpperLip = sdBox2(q - vec2(0.0, 0.235), vec2(0.50, 0.026)) - 0.015;

  // Top finial urn and water spout nozzle.
  float dUrn = length((q - vec2(0.0, 0.34)) * vec2(1.18, 0.95)) - 0.108;
  float dSpout = sdBox2(q - vec2(0.0, 0.46), vec2(0.048, 0.068)) - 0.012;

  float dBase = sminPoly(dPlinth, dFoot, 0.04);
  float dLow = sminPoly(dLower, dLowerLip, 0.03);
  float dLowAll = sminPoly(dBase, dLow, 0.05);
  float dMid = sminPoly(dLowAll, dCol, 0.045);
  float dUp = sminPoly(dUpper, dUpperLip, 0.03);
  float dTop = sminPoly(dUrn, dSpout, 0.03);
  float d = sminPoly(dMid, sminPoly(dUp, dTop, 0.035), 0.045);

  // Subtle carved stone fluting and tier depth shading strictly in c0 (secondary) hue.
  float flute = 0.5 + 0.5 * cos(q.x * 46.0);
  float colZone = smoothstep(-0.38, -0.26, q.y) * (1.0 - smoothstep(0.04, 0.14, q.y));
  float shade = mix(0.54, 0.80, flute * 0.45 * colZone + 0.35 * smoothstep(-0.75, 0.45, q.y));
  vec3 col = c0 * shade;

  // Strong backlit rim lighting wrapping around the outer silhouette and wet bowl rims.
  float pulseWave = 0.88 + 0.12 * sin(U * 6.2831853 + q.x * 4.0) * p_shimmer;
  float outerRim = smoothstep(-0.08, -0.008, d) * p_rim * pulseWave;
  float hotEdge = smoothstep(-0.038, -0.004, d) * p_rim * pulseWave;

  // Extra bright backlit highlights skimming across the top lip of both bowls and finial.
  float topLipMask = (1.0 - smoothstep(0.01, 0.075, abs(q.y - 0.25))) * (1.0 - smoothstep(0.44, 0.56, abs(q.x)));
  float lowLipMask = (1.0 - smoothstep(0.01, 0.065, abs(q.y + 0.385))) * (1.0 - smoothstep(0.78, 0.90, abs(q.x)));
  float spoutMask = 1.0 - smoothstep(0.03, 0.14, length(q - vec2(0.0, 0.49)));
  float wetRim = clamp(max(topLipMask, max(lowLipMask * 0.88, spoutMask)), 0.0, 1.0) * p_rim;

  col = mix(col, c1, clamp(outerRim * 0.80 + wetRim * 0.58, 0.0, 1.0));
  col = mix(col, c2, clamp(hotEdge * 0.82 + wetRim * 0.82, 0.0, 1.0));

  float bodyA = fillw(d, 0.12);
  return vec4(inked(col, d), bodyA);
}`,
});

/** Glowing backlit water veil spilling from the upper bowl into the shimmering lower basin pool. */
export const fountainWaterVeil = defineShape({
  name: 'fountain-water-veil',
  about: 'Backlit translucent water curtains cascading from the upper fountain bowl into a luminous rippling basin pool.',
  params: { spread: 0.8, shimmer: 0.85, glow: 0.8, calm: 0 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 q = uv * 1.14;
  float ax = abs(q.x);
  float flow = p_calm > 0.5 ? 0.0 : U * 6.2831853;

  // 1. Graceful arching left/right water curtains spilling cleanly off the outer upper bowl rim (y=0.22)
  // down into the lower basin (y=-0.37), leaving the sculpted central column clearly visible between them.
  float fallT = clamp((0.23 - q.y) / 0.61, 0.0, 1.0);
  float sway = p_calm > 0.5 ? 0.0 : 0.014 * sin(fallT * 10.0 - flow * 2.0) * fallT;
  float curveOut = pow(fallT, 0.62);
  float outerX = mix(0.46, 0.58 + 0.13 * p_spread, curveOut) + sway;
  float innerX = mix(0.37, 0.34 + 0.05 * p_spread, pow(fallT, 0.85)) + sway * 0.5;
  float veilMid = 0.5 * (outerX + innerX);
  float veilHalf = 0.5 * (outerX - innerX);

  float dxVeil = abs(ax - veilMid) - veilHalf;
  float dyVeil = max(q.y - 0.235, -0.385 - q.y);
  float dVeil = max(dxVeil, dyVeil) - 0.014;

  // Vertical shimmering water filaments inside the cascading backlit curtains.
  float streakPhase = ax * 34.0 + sin(q.y * 7.0 - flow) * 0.55;
  float streaks = 0.5 + 0.5 * sin(streakPhase) * cos(q.y * 18.0 + flow * 2.0);
  float veilRim = 1.0 - smoothstep(0.0, 0.068, abs(ax - outerX));
  float veilLip = 1.0 - smoothstep(0.0, 0.075, abs(q.y - 0.22));

  // 2. Luminous backlit water pool shimmering inside the lower basin (y = -0.365).
  vec2 poolP = (q - vec2(0.0, -0.365)) / vec2(0.78, 0.095);
  float dPool = (length(poolP) - 1.0) * 0.12;
  float rippleRing = 0.5 + 0.5 * sin(length(poolP * vec2(1.0, 1.6)) * 14.0 - flow * 2.0);
  float centerRefl = exp(-pow(abs(q.x * 2.4), 2.0)) * (0.68 + 0.32 * sin(q.y * 32.0 - flow * 2.0));

  // 3. Glowing backlit water meniscus along the top edge of the upper bowl (y = 0.245).
  vec2 brimP = (q - vec2(0.0, 0.245)) / vec2(0.45, 0.052);
  float dBrim = (length(brimP) - 1.0) * 0.08;

  // 4. Luminous backlit splash foam collars where the falling curtains hit the lower basin water.
  float splashL = length((q - vec2(-(0.50 + 0.08 * p_spread), -0.355)) * vec2(1.0, 2.4)) - 0.14;
  float splashR = length((q - vec2((0.50 + 0.08 * p_spread), -0.355)) * vec2(1.0, 2.4)) - 0.14;
  float dSplash = min(splashL, splashR);

  float dWater = min(min(dVeil, dPool), min(dBrim, dSplash));

  float isPool = fillw(dPool, 0.08);
  float isBrim = fillw(dBrim, 0.07);
  float isVeil = fillw(dVeil, 0.09);
  float isSplash = fillw(dSplash, 0.08);

  vec3 veilCol = mix(c0, c1, clamp(0.30 + 0.42 * streaks * p_shimmer + 0.55 * veilRim, 0.0, 1.0));
  veilCol = mix(veilCol, c2, clamp(veilRim * 0.78 + veilLip * 0.58 + streaks * 0.24, 0.0, 1.0));

  vec3 poolCol = mix(c0, c1, clamp(0.34 + 0.38 * rippleRing + 0.48 * centerRefl, 0.0, 1.0));
  poolCol = mix(poolCol, c2, clamp(centerRefl * 0.72 + rippleRing * 0.28 * p_shimmer, 0.0, 1.0));

  vec3 brimCol = mix(c1, c2, clamp(0.48 + 0.44 * (1.0 - abs(q.x) * 1.8), 0.0, 1.0));
  vec3 splashCol = mix(c1, c2, clamp(0.55 + 0.35 * sin(flow * 2.0 + ax * 12.0), 0.0, 1.0));

  vec3 col = veilCol;
  col = mix(col, poolCol, clamp(isPool, 0.0, 1.0));
  col = mix(col, splashCol, clamp(isSplash * 0.85, 0.0, 1.0));
  col = mix(col, brimCol, clamp(isBrim, 0.0, 1.0));

  // Soft themes: silky glowing backlit water + radiant edge halo; flat themes: crisp cel-shaded water sheets.
  float veilSoftA = isVeil * mix(0.66, 0.96, clamp(veilRim * 0.72 + streaks * 0.36, 0.0, 1.0));
  float poolSoftA = max(max(isPool * 0.92, isBrim * 0.95), isSplash * 0.88);
  float softBody = max(veilSoftA, poolSoftA);
  float softGlow = EDGE * 0.36 * p_glow * halo(max(dWater, 0.0), 0.11);
  float edgeFade = 1.0 - smoothstep(0.84, 0.96, max(abs(uv.x), abs(uv.y)));
  softGlow *= edgeFade;
  float softA = max(softBody, softGlow);

  float flatA = fillw(dWater, 0.10);
  vec3 flatCol = mix(c0, c1, step(0.38, clamp(veilRim * 0.8 + streaks * 0.45 + isPool * rippleRing * 0.7 + isSplash * 0.8, 0.0, 1.0)));
  flatCol = mix(flatCol, c2, step(0.66, clamp(veilRim * 0.95 + isBrim * 0.88 + isPool * centerRefl * 0.95 + isSplash * 0.85, 0.0, 1.0)));

  vec3 outCol = EDGE > 0.2 ? col : inked(flatCol, dWater);
  float outA = EDGE > 0.2 ? softA : flatA;
  return vec4(outCol, outA);
}`,
});
