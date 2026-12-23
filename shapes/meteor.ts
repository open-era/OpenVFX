// Shapes for cosmic.meteor: ground target telegraph, tumbling burning meteor boulder, and glowing impact crater.
// Every colour comes from c0, c1 and c2 so theme styles, elements and game recolours reach all of them.
import { defineShape } from '../core/define.ts';

/** Ground warning telegraph: an outer target ring with four inward ticks and an inner ring growing to meet it. */
export const meteorTarget = defineShape({
  name: 'meteor-target',
  about: 'A ground warning target: an outer ring with four cardinal ticks and a filling inner ring that grows to impact.',
  params: {
    /** Outer target ring radius in uv units. */
    outer: 0.74,
    /** Inner growing progress 0..1 as a fraction of outer. */
    fill: 0.25,
    /** Ring stroke width in uv units. */
    width: 0.06,
    /** Soft inner fill strength (0 in pixel themes to avoid dithering). */
    pool: 0.2,
  },
  glsl: `vec4 shape(vec2 uv) {
  float r = length(uv);
  float edgeFade = (1.0 - smoothstep(0.85, 0.98, r));
  float w = max(p_width, PIXEL * 1.15);

  // Outer warning ring (not inked by inked() so thin lines stay coloured, with c2 rim accent for light-bg contrast).
  float dOut = abs(r - p_outer) - w * 0.5;
  float outBody = fillw(dOut, 0.25);
  float outA = max(outBody, EDGE * 0.55 * halo(max(dOut, 0.0), w * 2.2 + 0.03));

  // Four inward cardinal ticks along the axes, pointing at the strike centre.
  vec2 auv = abs(uv);
  float axisD = min(auv.x, auv.y) - w * 0.48;
  float tickSpan = max(r - (p_outer + w * 0.9), (p_outer - 0.22) - r);
  float dTick = max(axisD, tickSpan);
  float tickA = fillw(dTick, 0.22);

  // Inner growing ring and subtle ground pool.
  float innerR = max(0.03, p_outer * clamp(p_fill, 0.0, 1.0));
  float dIn = abs(r - innerR) - w * 0.46;
  float inBody = fillw(dIn, 0.22);
  float inA = max(inBody, EDGE * 0.45 * halo(max(dIn, 0.0), w * 1.8 + 0.025));
  float poolA = p_pool * fillw(r - innerR, 0.5) * (0.35 + 0.65 * clamp(p_fill, 0.0, 1.0));

  float a = clamp(max(max(outA, tickA), max(inA, poolA)), 0.0, 1.0) * edgeFade;
  // Blend secondary on outer border for strong contrast over light backgrounds, bright core on the growing fill ring.
  float ringHot = max(inBody * 0.8, tickA * 0.45);
  vec3 base = mix(c2, c0, 0.55 + 0.45 * p_fill);
  vec3 col = mix(base, c1, clamp(ringHot * 0.65, 0.0, 1.0));
  return vec4(col, a);
}`,
});

/** Tumbling burning rock: craggy boulder with molten cracks and a white-hot leading bow shock (facing -y in local uv). */
export const meteorRock = defineShape({
  name: 'meteor-rock',
  about: 'A jagged burning boulder facing -y with molten cracks, a blazing front edge and an atmospheric bow shock.',
  params: {
    /** Mean rock radius in uv units; keep well under 0.6 so the bow shock never clips the quad. */
    radius: 0.5,
    /** Rock tumble angle in radians. */
    spin: 0,
    /** Surface roughness 0..0.35. */
    rough: 0.24,
    /** Molten fissure intensity 0..1.5. */
    cracks: 1.05,
    /** Leading-edge heat and bow shock strength 0..1.5. */
    heat: 1.1,
  },
  glsl: `vec4 shape(vec2 uv) {
  float r = length(uv);
  float edgeFade = (1.0 - smoothstep(0.80, 0.98, r));
  float s = fract(PLAY * 13.37) * 19.0;

  // Tumble the rock geometry while keeping the bow shock oriented along -y (direction of travel).
  vec2 ruv = rot2(p_spin) * uv;
  float ra = atan(ruv.y, ruv.x);
  vec2 dir = vec2(cos(ra), sin(ra));
  float n1 = vnoise(dir * 2.3 + vec2(s, s * 0.7));
  float n2 = vnoise(dir * 5.0 + vec2(s * 1.3 + 5.1, s * 0.4));
  float rockR = p_radius * (1.0 + p_rough * (n1 - 0.48) + 0.08 * (n2 - 0.5));
  float d = r - rockR;
  float bodyA = fill(d);

  // Charred rocky crust derived from c2, textured with cratered fbm and glowing molten fissures.
  float tex = fbm(ruv * 4.5 + vec2(s + 1.7, s * 0.6));
  float fissureField = fbm(ruv * 5.6 + vec2(s * 0.8 + 4.3, s * 1.1));
  float crack = (1.0 - smoothstep(0.02, 0.14, abs(fissureField - 0.5))) * clamp(p_cracks, 0.0, 1.5);
  vec3 crust = c2 * (0.28 + 0.36 * tex);

  // Front-facing heat along -y: hottest on the nose and lower flanks.
  float nose = clamp(-uv.y / max(r, 0.001), 0.0, 1.0);
  float rimHeat = smoothstep(0.12, 0.90, nose) * smoothstep(-p_radius * 0.72, 0.02, d) * p_heat;
  vec3 rockCol = mix(crust, c0, clamp(crack * 0.9 + rimHeat * 0.95, 0.0, 1.0));
  rockCol = mix(rockCol, c1, clamp(crack * 0.45 + pow(rimHeat, 1.45) * 0.9, 0.0, 1.0));
  rockCol = inked(rockCol, d);

  // Compressed bow shock crescent wrapping the leading nose outside the rock.
  float shockArc = smoothstep(0.05, 0.86, nose);
  float shockBand = fillw(abs(d - 0.055) - 0.058, 0.32) * shockArc * p_heat;
  float shockHalo = EDGE * 0.9 * halo(max(d, 0.0), 0.28) * (0.35 + 0.65 * shockArc) * p_heat;
  float shockA = clamp(max(shockBand * 0.92, shockHalo), 0.0, 1.0);
  vec3 shockCol = mix(c0, c1, clamp(shockArc * 0.8 * (1.0 - smoothstep(0.0, 0.24, max(d, 0.0))), 0.0, 1.0));

  // Composite rock over shock halo so the crisp inked boulder silhouette reads clearly in every theme.
  float a = clamp(bodyA + shockA * (1.0 - bodyA), 0.0, 1.0) * edgeFade;
  vec3 col = (rockCol * bodyA + shockCol * shockA * (1.0 - bodyA)) / max(a / max(edgeFade, 1e-4), 1e-4);
  return vec4(col, a);
}`,
});

/** Glowing scorched impact crater on the floor: jagged rocky rim, dark basin, radial molten fissures and cooling core. */
export const meteorCrater = defineShape({
  name: 'meteor-crater',
  about: 'A scorched impact crater with a craggy rim, sunken basin and radial molten cracks that cool and shrink shut.',
  params: {
    /** Outer crater radius in uv units. */
    radius: 0.78,
    /** Molten glow intensity 0..1.6, cooling down over time. */
    heat: 1.1,
    /** Overall shrink factor 0..1 so flat themes close solid without ghosting. */
    shrink: 1,
    /** Number of radial magma fissures branching from the core. */
    cracks: 7,
  },
  glsl: `vec4 shape(vec2 uv) {
  float R = p_radius * clamp(p_shrink, 0.0, 1.0);
  if (R <= 0.004) return vec4(0.0);
  float r = length(uv);
  float edgeFade = (1.0 - smoothstep(0.84, 0.98, r));
  float s = fract(PLAY * 17.13) * 23.0;

  float a = atan(uv.y, uv.x);
  vec2 dir = vec2(cos(a), sin(a));
  float rimN = vnoise(dir * 3.1 + vec2(s, s * 0.5));
  float rimFine = vnoise(dir * 7.0 + vec2(s * 1.4 + 2.3, s * 0.9));
  float outerR = R * (0.86 + 0.18 * rimN + 0.07 * rimFine);
  float d = r - outerR;
  float bodyA = fill(d);

  // Radial crater profile: sunken scorched pit inside 0.6*R, raised rocky lip near 0.76..0.96*R.
  float rn = r / max(outerR, 0.001);
  float pit = smoothstep(0.54, 0.85, rn);
  float tex = fbm(uv * 5.0 + vec2(s + 3.1, s * 0.7));
  vec3 basin = c2 * (0.20 + 0.22 * tex);
  vec3 lip = c2 * (0.44 + 0.32 * tex);
  vec3 col = mix(basin, lip, pit);

  // Bold jagged radial magma cracks branching outward from the molten pit toward the crater rim.
  float warp = (vnoise(uv * 5.8 + vec2(s + 5.7, s)) - 0.5) * 0.65;
  float spoke = abs(sin((a + warp + s * 0.2) * max(3.0, p_cracks) * 0.5));
  float crackReach = (1.0 - smoothstep(0.22, 0.96, rn));
  float crackMask = (1.0 - smoothstep(0.04, 0.28, spoke)) * crackReach;

  // Inner molten ring + centre pool + radiating cracks, staying vivid while cooling with p_heat.
  float corePool = (1.0 - smoothstep(0.08, 0.62, rn));
  float rimGlow = (1.0 - smoothstep(0.0, 0.24, abs(rn - 0.72))) * 0.45;
  float glowAmt = clamp((corePool * 1.05 + crackMask * 1.05 + rimGlow) * p_heat, 0.0, 1.6);
  col = mix(col, c0, clamp(glowAmt * 0.95, 0.0, 1.0));
  col = mix(col, c1, clamp(pow(max(glowAmt - 0.38, 0.0), 1.3) * 0.95, 0.0, 1.0));
  col = inked(col, d);

  // Soft fiery heat glow hovering over the hot crater on soft-light themes.
  float heatHalo = EDGE * 0.72 * clamp(p_heat, 0.0, 1.3) * halo(max(d, 0.0), 0.2) * smoothstep(0.1, 0.5, p_shrink);
  float alpha = clamp(max(bodyA, heatHalo), 0.0, 1.0) * edgeFade;
  vec3 outCol = mix(c0, col, bodyA);
  return vec4(outCol, alpha);
}`,
});
