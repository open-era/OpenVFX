// Waypoint marker shapes: a turning downward-pointing faceted diamond with a nested chevron,
// a thin upward-fading vertical light column, and a floor compass ring (space: 'ground').
import { defineShape } from '../core/define.ts';

/**
 * A downward-pointing faceted diamond/arrow with a crisp nested chevron below its tip.
 * `spin` turns the diamond around its vertical axis (`spin` whole turns per period), sweeping
 * a 3D facet ridge across the crystal so left/right and upper/lower faces catch light in c0
 * (primary), c1 (secondary), and c2 (accent).
 */
export const waypointMarker = defineShape({
  name: 'waypoint-marker',
  about: 'A downward-pointing faceted diamond marker with a nested accent chevron, turning smoothly around its vertical axis.',
  params: { spin: 1, phase: 0, width: 0.56, facet: 1 },
  glsl: `float segDist(vec2 p, vec2 a, vec2 b) {
  vec2 pa = p - a;
  vec2 ba = b - a;
  float h = clamp(dot(pa, ba) / max(dot(ba, ba), 1e-5), 0.0, 1.0);
  return length(pa - ba * h);
}

// Exact signed distance to a symmetric downward-pointing kite/diamond in uv space.
float kiteSdf(vec2 p, float hw, float yTop, float yMid, float yBot) {
  vec2 q = vec2(abs(p.x), p.y);
  vec2 a = vec2(0.0, yTop);
  vec2 b = vec2(hw, yMid);
  vec2 c = vec2(0.0, yBot);
  // Outward normals for clockwise edges a->b (right-down) and b->c (left-down) in x >= 0.
  vec2 e1 = b - a;
  vec2 n1 = normalize(vec2(-e1.y, e1.x));
  vec2 e2 = c - b;
  vec2 n2 = normalize(vec2(-e2.y, e2.x));
  float s1 = dot(q - a, n1);
  float s2 = dot(q - b, n2);
  float inside = max(s1, s2);
  float outside = min(segDist(q, a, b), segDist(q, b, c));
  return inside < 0.0 ? inside : outside;
}

vec4 shape(vec2 uv) {
  // Subtle 4-fold breath in apparent width as the 4-sided faceted crystal turns around Y.
  float ang = (U * p_spin + p_phase) * 6.2831853;
  float hw = p_width * (0.86 + 0.14 * cos(ang * 4.0));
  float yTop = 0.68;
  float yMid = 0.24;
  float yBot = -0.54;

  // Outer downward-pointing diamond body (tiny bevel keeps tips crisp without blunting them).
  float dBody = kiteSdf(uv, hw, yTop, yMid, yBot) - 0.015;

  // Inner faceted accent gem nestled cleanly in the diamond's upper crown.
  float dInner = kiteSdf(uv - vec2(0.0, 0.14), hw * 0.44, 0.29, 0.07, -0.27) - 0.01;

  // Sleek nested downward V-chevron hugging the lower taper and pointing straight to the spot.
  vec2 q = vec2(abs(uv.x), uv.y);
  float chevW = p_width * 0.60;
  float dChev = segDist(q, vec2(0.0, -0.82), vec2(chevW, -0.48)) - 0.052;

  // Sweeping vertical 3D ridge across each quarter turn so rotation reads clearly in every theme.
  float qAng = mod(ang + 0.78539816, 1.5707963) - 0.78539816;
  float ridgeX = sin(qAng) * hw * 1.12 * p_facet;
  float aa = max(PIXEL * 0.5, 0.025);
  float side = smoothstep(-aa, aa, uv.x - ridgeX);
  float lower = smoothstep(aa, -aa, uv.y - yMid);

  // Alternate lit/shaded faces each quarter turn for authentic rotating-crystal shading.
  float qIdx = floor(mod((ang + 0.78539816) / 1.5707963, 2.0));
  float litSide = mix(side, 1.0 - side, qIdx);

  // Keep primary (c0) and secondary (c1) pure and harmonious (never muddy by mixing c0 with complementary c2).
  vec3 topLit = c0;
  vec3 topShade = mix(c0, c1, 0.42);
  vec3 botLit = mix(c0, c1, 0.58);
  vec3 botShade = c1;
  vec3 bodyRgb = mix(mix(topLit, topShade, litSide), mix(botLit, botShade, litSide), lower);

  // Inner crown gem painted in crisp pure accent (c2).
  float inMask = fillw(dInner, 0.3);
  vec3 mainRgb = mix(bodyRgb, c2, inMask);

  float aBody = fill(dBody);
  float aChev = fillw(dChev, 0.25);

  // Soft glow only in soft themes, zeroed cleanly before the quad edge (no quad clipping).
  float soft = smoothstep(0.15, 0.4, EDGE);
  float borderFade = 1.0 - smoothstep(0.84, 0.97, max(abs(uv.x), abs(uv.y)));
  float dAll = min(dBody, dChev);
  float bloom = soft * 0.46 * halo(max(dAll, 0.0), 0.17) * borderFade;

  float solid = max(aBody, aChev);
  float cover = max(solid, bloom);

  vec3 inkedBody = inked(mainRgb, dBody);
  // Keep chevron vivid in toon/pixel instead of turning all ink on a thin stroke.
  vec3 inkedChev = inked(c2, dChev * 2.2);
  vec3 solidRgb = aChev > aBody ? inkedChev : inkedBody;
  vec3 glowRgb = mix(c0, c2, step(uv.y, -0.44));
  vec3 finalRgb = mix(glowRgb, solidRgb, clamp(solid / max(cover, 1e-4), 0.0, 1.0));
  return vec4(finalRgb, cover);
}`,
});

/**
 * A thin vertical column of light rising from the floor ring toward the floating marker.
 * In soft themes it fades gently upward with a traveling shimmer; in flat themes (toon/pixel)
 * it tapers smoothly upward with a concave profile and zero semi-transparent ghosts or checker dither.
 */
export const waypointBeam = defineShape({
  name: 'waypoint-beam',
  about: 'A thin vertical column of light fading upward from the floor ring toward the floating marker.',
  params: { pulse: 1, taper: 0.65 },
  glsl: `vec4 shape(vec2 uv) {
  // Vertical progress h: 0 at the floor ring base (-0.90), 1 near the top (+0.90).
  float h = clamp((uv.y + 0.90) / 1.80, 0.0, 1.0);
  float ax = abs(uv.x);
  float soft = smoothstep(0.15, 0.4, EDGE);

  // Rising pulse wave synced to the 2 s period.
  float wavePos = fract(U);
  float wave = exp(-pow(abs((h - wavePos) * 4.5), 2.0)) * p_pulse;

  // Soft-theme beam: luminous spine + smooth upward fade, zeroed cleanly before all 4 quad edges.
  float baseEnv = smoothstep(-0.92, -0.74, uv.y) * (1.0 - smoothstep(0.66, 0.90, uv.y));
  float halfWSoft = mix(0.74, 0.22, pow(h, 0.78));
  float radial = clamp(1.0 - ax / max(halfWSoft, 0.05), 0.0, 1.0);
  float coreSoft = pow(radial, 2.4);
  float sheathSoft = pow(radial, 1.2) * 0.55;
  float upFade = pow(1.0 - h, 1.2) * (0.8 + 0.38 * wave);
  float aSoft = clamp((coreSoft + sheathSoft) * upFade * baseEnv, 0.0, 1.0);
  vec3 bodySoft = mix(c1, c0, radial * (1.0 - 0.35 * h));
  vec3 rgbSoft = mix(bodySoft, c2, clamp(wave * 0.8 + coreSoft * 0.25, 0.0, 1.0));

  // Flat-theme beam (toon/pixel): concave solid light column tapering cleanly upward (zero alpha ghosts).
  float ySpan = step(-0.90, uv.y) * step(uv.y, 0.86);
  float spireW = mix(0.62, 0.0, pow(h, p_taper));
  float px = max(PIXEL, 0.018);
  float dSpire = max(ax - spireW, max(-0.90 - uv.y, uv.y - 0.86));
  float validW = step(px * 0.75, spireW);
  float aFlat = fillw(dSpire, 0.28) * validW * ySpan;
  float flatPulseBand = step(abs(h - wavePos), 0.075) * p_pulse;
  vec3 flatBase = mix(c0, c1, smoothstep(0.18, 0.72, h));
  vec3 flatFill = mix(flatBase, c2, flatPulseBand);
  float inkD = dSpire * max(1.0, 0.16 / max(spireW, 0.02));
  vec3 rgbFlat = inked(flatFill, inkD);

  vec3 rgb = mix(rgbFlat, rgbSoft, soft);
  float a = mix(aFlat, aSoft, soft);
  return vec4(rgb, a);
}`,
});

/**
 * The steady waypoint ring on the floor (`space: 'ground'`): an outer primary ring, an inner
 * secondary ring, and four cardinal accent compass ticks pointing inward to the exact spot.
 */
export const waypointRing = defineShape({
  name: 'waypoint-ring',
  about: 'A waypoint floor target ring with an inner secondary band and four inward-pointing compass ticks.',
  params: { radius: 0.74, width: 0.09, breath: 0.04, tick: 0.16 },
  glsl: `vec4 shape(vec2 uv) {
  float r = length(uv);
  float soft = smoothstep(0.15, 0.4, EDGE);
  // Periodic breath synced to the 2 s pulse (peaks at U = 0 and U = 1).
  float b = 0.5 + 0.5 * cos(U * 6.2831853);
  float rad = p_radius + p_breath * b;

  // Outer primary ring.
  float dOuter = abs(r - rad) - p_width * 0.5;
  // Inner secondary ring for crisp layered reading and secondary-colour clarity.
  float innerR = rad * 0.54;
  float innerW = p_width * 0.76;
  float dInner = abs(r - innerR) - innerW * 0.5;

  // Four cardinal compass ticks on the outer ring pointing inward, painted in accent (c2).
  vec2 a = abs(uv);
  vec2 m = a.x > a.y ? vec2(a.x, a.y) : vec2(a.y, a.x);
  float tickMid = rad - p_tick * 0.52;
  vec2 qTick = abs(m - vec2(tickMid, 0.0)) - vec2(p_tick * 0.55, p_width * 0.48);
  float dTick = max(qTick.x, qTick.y);

  float aOuter = fillw(dOuter, 0.35);
  float aInner = fillw(dInner, 0.3);
  float aTick = fillw(dTick, 0.25);

  // Soft glow only in soft themes, smoothly zeroed before the quad edge.
  float edgeFade = 1.0 - smoothstep(0.86, 0.98, r);
  float bloom = soft * 0.5 * halo(max(min(dOuter, dInner), 0.0), p_width * 2.2 + 0.05) * edgeFade;

  float solid = max(aOuter, max(aInner, aTick));
  float cover = max(solid, bloom);

  vec3 outerRgb = inked(c0, dOuter * max(1.0, 0.14 / max(p_width, 0.02)));
  vec3 innerRgb = inked(c1, dInner * max(1.0, 0.14 / max(innerW, 0.02)));
  vec3 tickRgb = inked(c2, dTick * 2.0);

  vec3 solidRgb = outerRgb;
  if (aInner > aOuter) solidRgb = innerRgb;
  if (aTick >= max(aOuter, aInner)) solidRgb = tickRgb;

  vec3 glowRgb = mix(c1, c0, smoothstep(innerR, rad, r));
  vec3 rgb = mix(glowRgb, solidRgb, clamp(solid / max(cover, 1e-4), 0.0, 1.0));
  return vec4(rgb, cover);
}`,
});
