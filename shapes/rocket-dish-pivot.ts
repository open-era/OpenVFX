// Shapes for vehicle.rocket-dish-pivot-wobble: an upright rocket hull, a hinged dish plate that pivots
// about its round hinge boss, and a sparkle glint that flashes on the dish feed.
// Colours come only from c0, c1 and c2 (the layer's color, color2 and color3 roles).
import { defineShape } from '../core/define.ts';

const SDF = `
float rdBox(vec2 p, vec2 b, float r) {
  vec2 q = abs(p) - b + vec2(r);
  return length(max(q, vec2(0.0))) + min(max(q.x, q.y), 0.0) - r;
}
float segDist(vec2 p, vec2 a, vec2 b) {
  vec2 pa = p - a;
  vec2 ba = b - a;
  float h = clamp(dot(pa, ba) / max(dot(ba, ba), 1e-6), 0.0, 1.0);
  return length(pa - ba * h);
}
// Signed half-plane distance, positive on the same side as the reference point g (inside a convex polygon).
float edgeIn(vec2 p, vec2 a, vec2 b, vec2 g) {
  vec2 e = b - a;
  vec2 n = normalize(vec2(e.y, -e.x));
  float side = sign(dot(g - (a + b) * 0.5, n));
  return dot(p - a, n) * side;
}
`;

/**
 * An upright cartoon rocket: bullet fuselage with a shaded hull, accent nose cap and bands, round porthole,
 * mirrored swept fins and a stepped engine bell. Fits a quad of half-size 1.
 */
export const rocketHull = defineShape({
  name: 'rocket-hull',
  about: 'An upright rocket fuselage with a shaded hull, accent nose cap and bands, round porthole, swept fins and an engine bell.',
  params: {},
  glsl: `${SDF}
vec4 shape(vec2 uv) {
  // Fuselage: lower cylinder blended with a rounded nose ellipse.
  float dCyl = rdBox(vec2(uv.x, uv.y + 0.16), vec2(0.235, 0.58), 0.085);
  float dNose = (length(vec2(uv.x / 0.235, (uv.y - 0.24) / 0.69)) - 1.0) * 0.235;
  float dHull = min(dCyl, dNose);

  // Swept fins, mirrored across x.
  vec2 f = vec2(abs(uv.x), uv.y);
  vec2 gFin = vec2(0.30, -0.575);
  float f1 = edgeIn(f, vec2(0.18, -0.26), vec2(0.54, -0.68), gFin);
  float f2 = edgeIn(f, vec2(0.54, -0.68), vec2(0.18, -0.74), gFin);
  float f3 = edgeIn(f, vec2(0.18, -0.74), vec2(0.18, -0.26), gFin);
  float dFin = -min(min(f1, f2), f3);

  // Engine bell under the hull.
  float dNeck = rdBox(vec2(uv.x, uv.y + 0.76), vec2(0.135, 0.06), 0.03);
  float dLip = rdBox(vec2(uv.x, uv.y + 0.86), vec2(0.215, 0.055), 0.035);
  float dNoz = min(dNeck, dLip);

  // Hull paint: primary to secondary across the cylinder, accent nose cap and bands.
  float shade = smoothstep(-0.22, 0.22, uv.x);
  vec3 hullCol = mix(c1, c0, 0.12 + 0.88 * shade);
  float capCov = fillw((0.56 - 0.05 * uv.x) - uv.y, 0.4);
  hullCol = mix(hullCol, mix(c0, c2, 0.85), capCov);
  float bandA = fillw(abs(uv.y - 0.07) - 0.026, 0.3);
  float bandB = fillw(abs(uv.y + 0.34) - 0.022, 0.3);
  hullCol = mix(hullCol, c2, max(bandA, bandB));
  float collar = fillw(abs(uv.y - 0.49) - 0.020, 0.3);
  hullCol = mix(hullCol, c1, collar * 0.9);

  // Round porthole with an accent ring and a shaded glass.
  vec2 pc = uv - vec2(0.0, 0.31);
  float dpr = length(pc);
  float ringCov = fillw(max(dpr - 0.098, 0.066 - dpr), 0.35);
  float glassCov = fillw(dpr - 0.066, 0.35);
  vec3 glass = mix(c1, c0, 0.25 + 0.55 * smoothstep(-0.045, 0.045, pc.x));
  hullCol = mix(hullCol, c2, ringCov);
  hullCol = mix(hullCol, glass, glassCov);

  // Fins: accent blade with a secondary root.
  vec3 finCol = mix(c2, c1, 0.16 + 0.5 * smoothstep(0.2, 0.54, f.x));
  finCol = mix(finCol, c1, fillw(f.x - 0.25, 0.35) * 0.5);

  // Engine bell: secondary body with an accent lip band.
  vec3 nozCol = mix(c1, c0, 0.22 + 0.3 * smoothstep(-0.2, 0.2, uv.x));
  nozCol = mix(nozCol, c2, fillw(abs(uv.y + 0.885) - 0.016, 0.25));

  vec3 col = hullCol;
  col = mix(col, finCol, fillw(dFin, 0.4));
  col = mix(col, nozCol, fillw(dNoz, 0.4));

  float dAll = min(min(dHull, dFin), dNoz);
  return vec4(inked(col, dAll), fillw(dAll, 0.5));
}`,
});

/**
 * A hinged dish plate: round hinge boss at the quad centre, a pivot arm, a concave bowl with an accent rim,
 * inner ring and hub, and a feed boom with two struts and a receiver knob. angle rotates the arm counter-clockwise
 * for side 1 (and outward to the left for side -1); the rest frame points the arm along +x.
 */
export const dishPlate = defineShape({
  name: 'dish-plate',
  about: 'A dish plate on a pivot arm with a concave bowl, bright rim, feed boom, struts and a round hinge boss.',
  params: { angle: 0.38, side: 1 },
  glsl: `${SDF}
vec4 shape(vec2 uv) {
  float s = p_side >= 0.0 ? 1.0 : -1.0;
  vec2 q = vec2(uv.x * s, uv.y);
  vec2 r = rot2(p_angle) * q;

  // Hinge boss at the pivot point.
  float dPivot = length(r);
  float dBoss = dPivot - 0.095;
  float dBossRing = abs(dPivot - 0.056) - 0.014;
  float dBolt = dPivot - 0.030;

  // Pivot arm.
  float dArm = rdBox(r - vec2(0.145, 0.0), vec2(0.085, 0.045), 0.030);
  float dArmTrim = rdBox(r - vec2(0.145, 0.0), vec2(0.055, 0.011), 0.007);

  // Dish bowl on the end of the arm.
  vec2 hp = r - vec2(0.46, 0.0);
  float hr = length(hp);
  float dOuter = hr - 0.250;
  float dBowl = hr - 0.198;
  float dInnerRing = abs(hr - 0.118) - 0.014;
  float dHub = hr - 0.043;

  // Feed boom, receiver knob and two struts standing out in front of the bowl.
  float dBoom = segDist(r, vec2(0.46, 0.0), vec2(0.86, 0.0)) - 0.021;
  float dFeed = length(r - vec2(0.875, 0.0)) - 0.058;
  float dFeedCore = length(r - vec2(0.875, 0.0)) - 0.028;
  float dStrutA = segDist(r, vec2(0.621, 0.191), vec2(0.85, 0.025)) - 0.016;
  float dStrutB = segDist(r, vec2(0.621, -0.191), vec2(0.85, -0.025)) - 0.016;

  // Concave bowl: a lit wall, a shadowed far wall, an inner accent ring and centre hub.
  vec2 lightDir = vec2(-0.55, 0.83);
  vec2 nrm = hp / max(hr, 1e-4);
  float lam = 0.5 + 0.5 * dot(nrm, lightDir);
  vec3 bowl = mix(c1, c0, 0.18 + 0.82 * lam);
  float shadowWall = smoothstep(-0.20, 0.25, dot(nrm, vec2(0.42, -0.91))) * fillw(hr - 0.198, 0.4);
  bowl = mix(bowl, c1, 0.72 * shadowWall);
  bowl = mix(bowl, c2, 0.75 * fillw(dInnerRing, 0.25));
  bowl = mix(bowl, c2, fillw(dHub, 0.25));
  vec3 rimCol = mix(c2, c0, 0.10 + 0.40 * lam);
  vec3 plateCol = mix(rimCol, bowl, fillw(dBowl, 0.35));

  // Paint from the hinge out.
  vec3 col = mix(c1, c0, 0.20);
  col = mix(col, c2, fillw(dBossRing, 0.2));
  col = mix(col, mix(c0, c2, 0.5), fillw(dBolt, 0.2));
  col = mix(col, mix(c1, c0, 0.30), fillw(dArm, 0.35));
  col = mix(col, c2, fillw(dArmTrim, 0.25));
  col = mix(col, plateCol, fillw(dOuter, 0.4));
  col = mix(col, mix(c2, c1, 0.30), fillw(dBoom, 0.3));
  col = mix(col, mix(c2, c0, 0.20), max(fillw(dStrutA, 0.25), fillw(dStrutB, 0.25)));
  col = mix(col, c2, fillw(dFeed, 0.3));
  col = mix(col, c0, fillw(dFeedCore, 0.25));

  float dAll = min(min(dBoss, dArm), min(dOuter, min(dFeed, min(dBoom, min(dStrutA, dStrutB)))));
  return vec4(inked(col, dAll), fillw(dAll, 0.45));
}`,
});

/**
 * A four-point sparkle: two crossed tapered rays and a round core, with a soft halo in soft themes.
 * rays sets how far the points reach, core sets the bright centre radius.
 */
export const dishGlint = defineShape({
  name: 'dish-glint',
  about: 'A four-point sparkle with a bright core and short tapered rays.',
  params: { rays: 0.92, core: 0.22 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 v = abs(uv);
  float r = length(uv);
  float star = pow(sqrt(v.x) + sqrt(v.y), 2.0);
  float dStar = (star - max(p_rays, 0.35)) * 0.28;
  float dCore = r - max(p_core, 0.08);
  float d = min(dStar, dCore);
  float a = max(fillw(d, 0.45), EDGE * 0.55 * halo(r, 0.78));
  vec3 col = mix(c1, c0, (1.0 - smoothstep(0.0, 0.62, r)));
  return vec4(inked(col, d * 2.0), a);
}`,
});
