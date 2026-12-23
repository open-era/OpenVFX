// Shapes for pickup.ammo-crate: a hinged tactical ammunition crate and rising resupply chevrons.
import { defineShape } from '../core/define.ts';

/**
 * A beveled tactical ammo crate with reinforced straps, a three-bullet front emblem, a hinged lid that pops open,
 * and an interior light seam. c0 paints the crate panels, c1 the straps and trim, c2 the bullet emblem, latch and seam.
 */
export const ammoCrate = defineShape({
  name: 'ammo-crate',
  about: 'Tactical ammunition crate with hinged lid, straps, three-bullet emblem and opening light seam.',
  params: { open: 0, squash: 1, seamGlow: 0 },
  glsl: `float sdCrateBox(vec2 p, vec2 b, float r) {
  vec2 d = abs(p) - b + vec2(r);
  return length(max(d, 0.0)) + min(max(d.x, d.y), 0.0) - r;
}

float sdBullet(vec2 p, float minW) {
  float hw = max(0.046, minW);
  float body = sdCrateBox(p - vec2(0.0, -0.044), vec2(hw, 0.094), 0.012);
  float tip = length(vec2(p.x * (0.062 / hw), (p.y - 0.052) * 0.72)) - 0.062;
  return min(body, max(tip, 0.01 - p.y));
}

vec4 shape(vec2 uv) {
  float sy = max(0.58, p_squash);
  float sx = 1.0 / sqrt(sy);
  vec2 q = vec2(uv.x / sx, (uv.y + 0.66) / sy - 0.66);
  float minW = 0.85 * PIXEL;
  float flatMode = step(EDGE, 0.2);

  // Hinged lid swinging UPWARD around its left hinge as p_open rises from 0 to 1.
  float open = clamp(p_open, 0.0, 1.0);
  vec2 hinge = vec2(-0.54, -0.02);
  vec2 lp = rot2(0.76 * open) * (q - hinge - vec2(0.0, 0.03 * open)) + hinge;
  float dLidPanel = sdCrateBox(lp - vec2(0.0, 0.055), vec2(0.58, 0.088), 0.032);
  float dHandle = sdCrateBox(lp - vec2(0.0, 0.16), vec2(0.18, 0.028), 0.012);
  float dLid = min(dLidPanel, dHandle);
  float dLidStrap = sdCrateBox(vec2(abs(lp.x) - 0.39, lp.y - 0.055), vec2(max(0.072, minW), 0.088), 0.01);

  // Crate body centered lower in uv so the opened lid stays completely inside the quad.
  float dBody = sdCrateBox(q - vec2(0.0, -0.34), vec2(0.54, 0.30), 0.046);
  float dStrap = sdCrateBox(vec2(abs(q.x) - 0.39, q.y + 0.34), vec2(max(0.07, minW), 0.30), 0.01);
  float dPlate = sdCrateBox(q - vec2(0.0, -0.35), vec2(0.29, 0.185), 0.028);
  float dClasp = sdCrateBox(q - vec2(0.0, -0.09), vec2(max(0.105, minW * 1.4), max(0.046, minW)), 0.012);
  float b1 = sdBullet(q - vec2(-0.165, -0.35), minW);
  float b2 = sdBullet(q - vec2(0.0, -0.35), minW);
  float b3 = sdBullet(q - vec2(0.165, -0.35), minW);
  float dBullets = min(b1, min(b2, b3));

  // Interior opening light seam sitting between crate mouth and lifted lid (shrinks to zero in flat themes).
  float seamMask = clamp(p_seamGlow, 0.0, 1.0);
  float seamH = mix(0.02 + 0.10 * open, (0.02 + 0.10 * open) * seamMask, flatMode);
  vec2 gapMid = vec2(0.05, 0.02 + 0.16 * open);
  vec2 gp = rot2(0.36 * open) * (q - gapMid);
  float dSeam = sdCrateBox(gp, vec2(0.46 * mix(1.0, 0.35 + 0.65 * seamMask, flatMode), max(0.004, seamH)), 0.024);
  float seamSoftA = seamMask * max(fill(dSeam), EDGE * 0.65 * halo(max(dSeam, 0.0), 0.2));
  float seamFlatA = step(0.12, seamMask) * fill(dSeam);
  float seamA = mix(seamSoftA, seamFlatA, flatMode);
  vec3 seamCol = mix(c2, c0, 0.15);

  // Paint lid using only c0/c1 tonal scaling (no fixed colours).
  float lidShade = mix(0.86, 1.08, smoothstep(-0.03, 0.15, lp.y));
  vec3 lidCol = c0 * lidShade;
  lidCol = mix(lidCol, c1 * 0.96, fillw(dLidStrap, 0.15));
  lidCol = mix(lidCol, c1 * 1.04, fillw(dHandle, 0.12));
  lidCol = inked(lidCol, dLid);
  float lidA = fill(dLid);

  // Paint body: main panel c0, straps/rim/plate c1, crisp three-bullet emblem & latch c2.
  float bodyShade = mix(0.84, 1.06, smoothstep(-0.64, -0.04, q.y));
  vec3 bodyCol = c0 * bodyShade;
  float bottomRim = (1.0 - smoothstep(-0.56, -0.52, q.y));
  float topLip = smoothstep(-0.09, -0.05, q.y);
  bodyCol = mix(bodyCol, c1 * 0.88, bottomRim * 0.85);
  bodyCol = mix(bodyCol, c1 * 0.82, topLip * 0.65);
  bodyCol = mix(bodyCol, mix(c0, c1, 0.58), fillw(dPlate, 0.18) * 0.82);
  bodyCol = mix(bodyCol, c1 * 0.96, fillw(dStrap, 0.15));
  bodyCol = mix(bodyCol, c2 * 1.08, fillw(dBullets, 0.14));
  bodyCol = mix(bodyCol, c2 * 1.1, fillw(dClasp, 0.14));
  bodyCol = inked(bodyCol, dBody);
  float bodyA = fill(dBody);

  // Composite: seam glow behind lid, crate body in front.
  vec3 col = seamCol;
  float a = seamA;
  col = mix(col, lidCol, lidA);
  a = max(a, lidA);
  col = mix(col, bodyCol, bodyA);
  a = max(a, bodyA);

  // Subtle rim halo only in soft themes so neon reads crisply without blurring flat themes.
  float dAll = min(dBody, dLid);
  float rimGlow = (1.0 - flatMode) * EDGE * 0.3 * (0.4 + 0.6 * seamMask) * halo(max(dAll, 0.0), 0.14);
  vec3 outCol = mix(mix(c0, c2, 0.5), col, clamp(a / max(a + rimGlow, 1e-4), 0.0, 1.0));
  return vec4(outCol, clamp(max(a, rimGlow), 0.0, 1.0));
}`,
});

/**
 * One to three stacked upward tactical chevrons for resupply / ammo-up feedback.
 * c0 paints the lead chevron, c1 the middle chevron, c2 the trailing chevron.
 */
export const ammoChevron = defineShape({
  name: 'ammo-chevron',
  about: 'Stacked upward tactical resupply chevrons. Animate width to 0 for clean endings in flat themes.',
  params: { count: 2, width: 0.12, spacing: 0.36, scale: 1 },
  glsl: `float sdChevSeg(vec2 p, vec2 a, vec2 b) {
  vec2 pa = p - a;
  vec2 ba = b - a;
  float h = clamp(dot(pa, ba) / max(dot(ba, ba), 1e-5), 0.0, 1.0);
  return length(pa - ba * h);
}

vec4 shape(vec2 uv) {
  float flatMode = step(EDGE, 0.2);
  float minAlive = mix(0.01, 0.042, flatMode);
  float w = max(p_width, 0.8 * PIXEL);
  float alive = step(minAlive, p_width);
  float n = clamp(floor(p_count + 0.5), 1.0, 3.0);
  float s = max(0.35, p_scale);
  vec2 topPt = vec2(0.0, 0.20 * s);
  vec2 wingPt = vec2(0.62 * s, -0.15 * s);

  vec3 col = c0;
  float a = 0.0;
  float minD = 9.0;

  for (int i = 0; i < 3; i++) {
    float fi = float(i);
    if (fi < n) {
      float cy = (fi - 0.5 * (n - 1.0)) * p_spacing;
      vec2 p = vec2(abs(uv.x), uv.y - cy);
      float d = sdChevSeg(p, topPt, wingPt) - w;
      minD = min(minD, d);
      float cov = fill(d) * alive;
      // Top chevron gets c0, next gets c1, bottom gets c2; single chevron gradients c0 -> c1 along wings.
      float rank = (n - 1.0) - fi;
      vec3 cPick = rank < 0.5
        ? mix(c0, c1, step(n, 1.5) * smoothstep(0.0, 0.62 * s, p.x) * 0.6)
        : (rank < 1.5 ? c1 : c2);
      float inkD = d * max(1.0, 0.11 / max(w, 1e-4));
      vec3 shaded = inked(cPick, inkD);
      col = mix(col, shaded, cov);
      a = max(a, cov);
    }
  }

  float g = alive * (1.0 - flatMode) * EDGE * 0.52 * halo(max(minD, 0.0), w * 1.9 + 0.04);
  vec3 outCol = mix(c0, col, clamp(a / max(a + g, 1e-4), 0.0, 1.0));
  return vec4(outCol, clamp(max(a, g), 0.0, 1.0));
}`,
});
