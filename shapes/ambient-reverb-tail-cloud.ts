// Custom shapes for ambient.reverb-tail-cloud: nested pointed stone nave vault ribs that catch a climbing
// acoustic afterglow, and a multi-lobed pale reverb light cloud spreading upward along the arches.
import { defineShape } from '../core/define.ts';

/**
 * Nested pointed gothic stone vault ribs framing a soaring nave, with an apex keystone boss.
 * As p_climb rises 0 -> 1, a luminous afterglow washes upward from the lower springings to the crown ribs.
 * c0 is the carved stone vault rib body, c1 the pale climbing reverb afterglow, c2 the keystone & upper rib shimmer.
 */
export const vaultArches = defineShape({
  name: 'vault-arches',
  about: 'Nested pointed stone vault arches and keystone ribs lit from below by a climbing reverb afterglow.',
  params: { arches: 3, climb: 0.5, glow: 1, thin: 1, scale: 1 },
  glsl: `float sdSegV(vec2 p, vec2 a, vec2 b) {
  vec2 pa = p - a;
  vec2 ba = b - a;
  float h = clamp(dot(pa, ba) / max(dot(ba, ba), 1e-4), 0.0, 1.0);
  return length(pa - ba * h);
}

// Pointed gothic ogive arch distance in mirrored x >= 0 half-space: true pointed lancet crown at (0, apexY).
float sdPointedArch(vec2 m, float spanX, float springY, float apexY, float ribW, float floorY) {
  float h = max(apexY - springY, 0.25);
  // Two symmetric circular arcs centered at (-off, springY) with off >= 0.45 * spanX for a crisp pointed gothic apex.
  float off = max(spanX * 0.55, (h * h - spanX * spanX) / max(2.0 * spanX, 0.1));
  float rad = spanX + off;
  vec2 c = vec2(-off, springY);
  // True apex height of this pointed ogive arc:
  float trueApex = springY + sqrt(max(rad * rad - off * off, 0.04));
  float dArc = abs(length(m - c) - rad) - ribW;
  // Clip slightly above trueApex so the lancet point stays razor-clean.
  float dUpper = max(dArc, m.y - (trueApex + ribW * 0.4));
  float dPillar = sdSegV(m, vec2(spanX, springY), vec2(spanX, floorY)) - ribW;
  return m.y >= springY ? dUpper : dPillar;
}

vec4 shape(vec2 uv) {
  float px = max(PIXEL, 0.7071 * length(fwidth(uv)));
  float sc = clamp(p_scale, 0.0, 1.5);
  float th = clamp(p_thin, 0.0, 1.0);
  if (sc <= 0.001 || th <= 0.001) return vec4(0.0);

  vec2 p = uv / sc;
  vec2 m = vec2(abs(p.x), p.y);
  float count = clamp(floor(p_arches + 0.5), 2.0, 4.0);
  float cl = clamp(p_climb, 0.0, 1.0);
  float gl = clamp(p_glow, 0.3, 1.9);

  // On flat exit (th: 1 -> 0), the stone ribs dissolve smoothly upward from floor to crown instead of stippling.
  float floorY = mix(0.76, -0.66, smoothstep(0.0, 0.85, th));
  float ribThin = smoothstep(0.0, 0.35, th);
  float pixFloor = PIXEL > 0.0 ? PIXEL * 0.85 * ribThin : 0.0;
  float dRibs = 9.0;
  float dKeys = 9.0;
  float innerGlow = 0.0;

  for (int i = 0; i < 4; i++) {
    float fi = float(i);
    if (fi < count) {
      float frac = count > 1.5 ? fi / (count - 1.0) : 0.5;
      // Outer bay to inner perspective bay: nested tall pointed gothic arches.
      float spanX = mix(0.72, 0.32, frac);
      float springY = mix(-0.18, -0.06, frac);
      float apexY = mix(0.74, 0.38, frac);
      float rw = max(mix(0.048, 0.032, frac) * (0.45 + 0.55 * ribThin), pixFloor);
      float dA = sdPointedArch(m, spanX, springY, apexY, rw, min(springY, floorY));
      // Smooth upward wipe clip when dissolving toward crown on flat exit.
      float dClipped = max(dA, floorY - m.y);
      if (dClipped < dRibs) {
        dRibs = dClipped;
        // Climbing acoustic afterglow wave sweeps up from y = -0.5 to apexY along each rib.
        float climbFront = mix(-0.48, apexY + 0.16, cl);
        float trail = smoothstep(climbFront + 0.18, climbFront - 0.42, m.y) * smoothstep(-0.74, -0.22, m.y);
        innerGlow = clamp(trail * (0.68 + 0.32 * (1.0 - frac)), 0.0, 1.0);
      }
      // Diamond-cut carved keystone boss at the pointed apex of each vault arch.
      float h = max(apexY - springY, 0.25);
      float off = max(spanX * 0.55, (h * h - spanX * spanX) / max(2.0 * spanX, 0.1));
      float rad = spanX + off;
      float trueApex = springY + sqrt(max(rad * rad - off * off, 0.04));
      float keyR = max(rw * 1.45, pixFloor * 1.0);
      vec2 kp = m - vec2(0.0, trueApex);
      float dKey = max((abs(kp.x) + abs(kp.y) * 0.78) - keyR, floorY - m.y);
      dKeys = min(dKeys, dKey);
    }
  }

  // Subtle horizontal vault springing corbel caps anchoring the outer arch ribs.
  float corbelW = max(0.032 * ribThin, pixFloor * 0.8);
  float dCorbel = max(sdSegV(m, vec2(0.62, -0.18), vec2(0.78, -0.18)) - corbelW, floorY - m.y);
  dKeys = min(dKeys, dCorbel);

  float edgeSafe = 1.0 - smoothstep(0.86, 0.96, max(abs(uv.x), abs(uv.y)));
  float dAll = min(dRibs, dKeys);
  float soft = step(0.2, EDGE);
  float bodyA = fill(dAll);
  float glowA = soft * EDGE * (0.38 + 0.26 * innerGlow * gl) * halo(max(dAll, 0.0), 0.11);
  float minVis = soft > 0.5 ? 1.0 : step(0.75 * px, 0.25 * sc);
  float a = clamp(max(bodyA, glowA), 0.0, 1.0) * minVis * edgeSafe * smoothstep(0.0, 0.08, th);

  vec3 col = mix(c0, c1, clamp(innerGlow * 0.88, 0.0, 1.0));
  float keySel = (1.0 - smoothstep(-0.015, 0.015, dKeys));
  col = mix(col, c2, clamp(keySel * 0.92 + innerGlow * smoothstep(0.15, 0.68, m.y) * 0.35, 0.0, 1.0));

  float inkD = dAll * max(1.0, 0.12 / max(0.04 * (0.45 + 0.55 * ribThin), 1e-4));
  return vec4(inked(col, inkD), a);
}`,
});

/**
 * Multi-lobed pale cloud of acoustic reverb light blooming inside a vaulted nave and thinning gently upward.
 * Sculpted from overlapping soft cloud billows tucked inside a gothic arch envelope with subtle internal harmonic
 * bands so it reads cleanly as an atmospheric sound cloud in soft neon, inked toon, and chunky pixel art alike.
 * c0 is the luminous pale haze body, c1 the outer harmonic shimmer rim, c2 the warm resonant bell-strike heart.
 */
export const reverbCloud = defineShape({
  name: 'reverb-cloud',
  about: 'A multi-lobed luminous cloud of acoustic reverb light expanding and thinning upward inside a stone vault.',
  params: { spread: 0.6, density: 1, thin: 1, scale: 1 },
  glsl: `float sminR(float a, float b, float k) {
  float h = clamp(0.5 + 0.5 * (b - a) / max(k, 1e-4), 0.0, 1.0);
  return mix(b, a, h) - k * h * (1.0 - h);
}

vec4 shape(vec2 uv) {
  float px = max(PIXEL, 0.7071 * length(fwidth(uv)));
  float sc = clamp(p_scale, 0.0, 1.5);
  float th = clamp(p_thin, 0.0, 1.0);
  if (sc <= 0.001 || th <= 0.001) return vec4(0.0);

  vec2 p = uv / sc;
  float sp = clamp(p_spread, 0.0, 1.0);
  float dn = clamp(p_density, 0.35, 1.9);

  // Symmetric vaulted acoustic cloud: as th thins 1 -> 0 on flat exit, lobes gather cleanly into the upper crown.
  float gather = 1.0 - th;
  vec2 m = vec2(abs(p.x), p.y);
  float rScale = mix(0.42, 1.0, sp) * (0.76 + 0.22 * min(dn, 1.4)) * th;
  vec2 crownPos = vec2(0.0, mix(0.06, 0.36, sp));
  vec2 shPos = mix(vec2(mix(0.14, 0.36, sp), mix(-0.02, 0.14, sp)), crownPos, gather * 0.75);
  vec2 lowPos = mix(vec2(mix(0.11, 0.26, sp), mix(-0.18, -0.10, sp)), crownPos, gather * 0.85);
  vec2 corePos = mix(vec2(0.0, mix(-0.06, 0.08, sp)), crownPos, gather * 0.8);

  float dCrown = length(p - crownPos) - 0.31 * rScale;
  float dShoulder = length(m - shPos) - 0.24 * rScale;
  float dLower = length(m - lowPos) - 0.17 * rScale;
  float dCore = length(p - corePos) - 0.21 * rScale;

  float kBlend = 0.17 * rScale;
  float dCloud = sminR(sminR(dCrown, dShoulder, kBlend), sminR(dLower, dCore, kBlend), kBlend);

  float edgeSafe = 1.0 - smoothstep(0.84, 0.96, max(abs(uv.x), abs(uv.y)));
  float soft = step(0.2, EDGE);
  float bodyA = fill(dCloud);
  // Soft atmospheric veil halo on soft themes, crisp layered cloud silhouette on flat themes.
  float hazeA = soft * EDGE * (0.50 + 0.24 * min(dn, 1.5)) * halo(max(dCloud, 0.0), 0.22);
  float minVis = soft > 0.5 ? 1.0 : step(0.75 * px, 0.24 * sc);
  float a = clamp(max(bodyA * (soft > 0.5 ? 0.78 : 1.0), hazeA), 0.0, 1.0) * minVis * edgeSafe * smoothstep(0.0, 0.12, th);

  // Subtle concentric acoustic ripple bands inside the cloud + warm bell heart (c2) + harmonic rim (c1).
  float distHeart = length(p - corePos);
  float waveBand = (0.5 + 0.5 * sin(distHeart * 18.0 - sp * 5.0)) * (1.0 - smoothstep(0.05, 0.45, distHeart));
  float rimT = smoothstep(-0.16 * max(rScale, 0.05), 0.04, dCloud);
  float heartT = 1.0 - smoothstep(0.0, 0.28 * max(rScale, 0.05), distHeart);
  vec3 col = mix(c0, c1, clamp(rimT * 0.82 + waveBand * 0.28, 0.0, 1.0));
  col = mix(col, c2, clamp(heartT * 0.85, 0.0, 1.0));

  float inkD = dCloud * max(1.0, 0.11 / max(0.22 * rScale, 1e-4));
  return vec4(soft > 0.5 ? col : inked(col, inkD), a);
}`,
});
