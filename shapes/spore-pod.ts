// Organic mushroom cap / spore pod shape for nature.spores.
// Draws a stylized domed fungus cap with a stubby base, glowing bioluminescent spots and an apical burst pore.
// All geometry stays well inside the -1..1 quad so neither ink outlines nor neon halos clip at the quad border.
import { defineShape } from '../core/define.ts';

/**
 * A domed spore pod or mushroom cap: `c0` is the upper cap body, `c1` the shaded underside and stalk, and `c2` the
 * glowing cap spots and top burst vent. Animate `rx`/`ry` to contract and spring open, `charge` to brighten the spots
 * and `vent` to open the apical pore as spores erupt.
 */
export const sporePod = defineShape({
  name: 'spore-pod',
  about: 'A plump domed fungus cap or spore pod with shaded gills/stalk, glowing spots and a top burst vent.',
  params: {
    /** Horizontal half-width of the dome in uv units. */
    rx: 0.56,
    /** Vertical half-height of the dome in uv units. */
    ry: 0.42,
    /** How wide and bright the apical burst pore at the crown opens, 0..1. */
    vent: 0,
    /** Bioluminescent charge brightening the cap spots and rim, 0..1. */
    charge: 0.4,
  },
  glsl: `float podSmin(float a, float b, float k) {
  float h = clamp(0.5 + 0.5 * (b - a) / max(k, 0.001), 0.0, 1.0);
  return mix(b, a, h) - k * h * (1.0 - h);
}

vec4 shape(vec2 uv) {
  float rx = max(p_rx, 0.06);
  float ry = max(p_ry, 0.06);
  float sc = min(rx, ry);

  // Plump dome cap centred slightly above middle of the quad, leaving margin on every side.
  vec2 capUv = uv - vec2(0.0, 0.02);
  vec2 q = vec2(capUv.x / rx, capUv.y / ry);
  // Gently flatten the underside of the cap so it reads as a fungus dome rather than a plain circle.
  float domeQ = length(vec2(q.x, q.y < 0.0 ? q.y * 1.45 : q.y)) - 1.0;
  float dCap = domeQ * sc;

  // Short organic stalk tucked beneath the cap.
  vec2 stemUv = uv - vec2(0.0, -ry * 0.62);
  vec2 sBox = abs(stemUv) - vec2(rx * 0.26, ry * 0.34);
  float dStem = (length(max(sBox, vec2(0.0))) + min(max(sBox.x, sBox.y), 0.0)) - 0.06 * sc;

  float dBody = podSmin(dCap, dStem, 0.14 * sc);
  float bodyA = fill(dBody);

  // Soft outer bioluminescent halo in soft themes, fading smoothly to zero well before the quad edge.
  float edgeFade = 1.0 - smoothstep(0.76, 0.94, max(abs(uv.x), abs(uv.y)));
  float glowA = EDGE * (0.34 + 0.26 * p_charge) * halo(max(dBody, 0.0), 0.16) * edgeFade;

  // Base shading: c0 on the upper cap dome, c1 on the lower rim, underside and stalk.
  float under = (1.0 - smoothstep(-0.34, 0.18, q.y));
  float stalkZone = (1.0 - smoothstep(-0.06, 0.06, dStem - dCap));
  float shade = clamp(max(under, stalkZone * 0.92), 0.0, 1.0);
  vec3 col = mix(c0, c1, shade);

  // Delicate underside rim band to separate dome from stalk cleanly in flat themes.
  float rimBand = (1.0 - smoothstep(0.0, 0.08, abs(q.y + 0.22))) * smoothstep(0.25, 0.85, abs(q.x));
  col = mix(col, c1, rimBand * 0.65);

  // Four organic bioluminescent spots nestled on the upper dome, painted in c2 (accent).
  vec2 p1 = vec2(-0.46, 0.24);
  vec2 p2 = vec2(0.42, 0.28);
  vec2 p3 = vec2(-0.14, 0.54);
  vec2 p4 = vec2(0.22, 0.04);
  float s1 = length(q - p1) - 0.19;
  float s2 = length(q - p2) - 0.17;
  float s3 = length(q - p3) - 0.15;
  float s4 = length(q - p4) - 0.15;
  float dSpots = min(min(s1, s2), min(s3, s4)) * sc;
  float spotMask = fillw(dSpots, 0.18) * bodyA;
  col = mix(col, c2, spotMask * (0.82 + 0.18 * p_charge));

  // Apical burst vent at the top crown: opens and glows brightly in c2 when the pod pops.
  vec2 ventUv = vec2(capUv.x / max(rx * (0.24 + 0.32 * p_vent), 0.03), (capUv.y - ry * 0.80) / max(ry * (0.16 + 0.22 * p_vent), 0.03));
  float dVent = (length(ventUv) - 1.0) * sc * 0.36;
  float ventMask = fillw(dVent, 0.20) * smoothstep(0.05, 0.35, p_vent + p_charge * 0.45);
  col = mix(col, c2, clamp(ventMask * (0.60 + 0.40 * p_vent), 0.0, 1.0));

  // Subtle vent bloom inside the cap crown in soft themes.
  float ventGlow = EDGE * p_vent * 0.65 * halo(max(dVent, 0.0), 0.18) * edgeFade;

  float cov = clamp(max(bodyA, max(glowA, ventGlow)), 0.0, 1.0);
  vec3 bodyRgb = inked(col, dBody);
  vec3 auraRgb = mix(c0, c2, clamp(p_vent * 0.65 + p_charge * 0.35, 0.0, 1.0));
  vec3 finalRgb = mix(auraRgb, bodyRgb, clamp(bodyA / max(cov, 0.0001), 0.0, 1.0));
  return vec4(finalRgb, cov);
}`,
});
