// Liquid potion flask shapes: an expanding scalloped splash crown and a glossy floor puddle.
// Both are intended for space: 'ground'. All colours come from c0, c1, c2 (never hard-coded values).
import { defineShape } from '../core/define.ts';

/**
 * An expanding liquid splash ring on the floor: organic scalloped rim with liquid fingers,
 * shading from c0 (main liquid) to c1 (bright splash crest) and c2 (deeper inner shade).
 * Cuts cleanly to zero before turning into a thin hairline so flat and pixel themes stay crisp.
 */
export const splashCrown = defineShape({
  name: 'splash-crown',
  about: 'An organic wavy liquid splash ring on the floor: c0 body, c1 bright crest, c2 inner shade.',
  params: {
    /** Mean ring radius in quad UV units (keep <= 0.72 so lobes and halo stay inside the quad). */
    radius: 0.58,
    /** Ring band thickness in UV units. */
    width: 0.12,
    /** Scalloped liquid lobe amplitude in UV units. */
    lobe: 0.08,
    /** Soft-theme halo strength (0..1). */
    bloom: 0.85,
  },
  glsl: `vec4 shape(vec2 uv) {
  float px = max(PIXEL, 0.7071 * length(fwidth(uv)));
  float r = length(uv);
  float ang = atan(uv.y, uv.x);
  float ph = fract(SEED * 13.7) * 6.2831853;

  // Multi-harmonic liquid crown wave: distinct splash fingers around the expanding rim.
  float w1 = sin(6.0 * ang + ph);
  float w2 = sin(9.0 * ang - ph * 1.43);
  float w3 = cos(13.0 * ang + ph * 2.11);
  float wave = 0.46 * w1 + 0.34 * w2 + 0.20 * w3;
  float crest = 0.5 + 0.5 * wave;

  float targetR = p_radius + p_lobe * wave;
  float halfW = p_width * (0.40 + 0.38 * crest);
  float dr = r - targetR;
  float d = abs(dr) - halfW;

  // Cut cleanly before turning into a sub-pixel hairline in flat or pixel themes.
  float minW = max(1.1 * px, mix(0.015, 0.004, EDGE));
  float vis = step(minW, halfW);
  float bodyA = fill(d) * vis;
  float edgeFade = 1.0 - smoothstep(0.84, 0.97, r);
  float haloA = EDGE * 0.45 * p_bloom * halo(max(d, 0.0), halfW * 1.6 + 0.035) * vis * edgeFade;
  float a = max(bodyA, haloA);

  // Colour across the splash band: deeper inner shade (c2), main body (c0), crisp outer crest sheen (c1).
  float across = clamp(dr / max(halfW, 0.001) * 0.5 + 0.5, 0.0, 1.0);
  vec3 liquid = mix(c2, c0, smoothstep(0.10, 0.52, across));
  float crestHi = smoothstep(0.56, 0.92, across) * (0.55 + 0.45 * crest);
  float crispHi = mix(step(0.45, crestHi), crestHi, EDGE);
  liquid = mix(liquid, c1, crispHi * 0.9);

  // Scale ink distance on thin bands so toon outlines do not swallow the colour.
  float inkD = d * max(1.0, 0.11 / max(halfW, 0.001));
  return vec4(inked(liquid, inkD), a);
}`,
});

/**
 * A glossy floor puddle left behind by a shattered potion flask:
 * multi-lobed organic splash contour with 4 satellite spill droplets, concentric surface ripples,
 * deep inner pool (c1), vibrant liquid body (c0), and a crisp glossy specular crescent + meniscus rim (c2).
 */
export const splashPuddle = defineShape({
  name: 'splash-puddle',
  about: 'An organic glossy potion puddle on the floor: c0 liquid body, c1 deeper inner pool, c2 surface sheen.',
  params: {
    /** Mean puddle radius in quad UV units (keep <= 0.62 so organic lobes and satellite drops fit inside 1.0). */
    radius: 0.6,
    /** Lobe irregularity multiplier (0 is round, 1 is an organic spill). */
    wobble: 1.0,
    /** Surface ripple animation phase (animate over life for gentle concentric sloshing). */
    ripple: 0.5,
    /** Soft-theme outer liquid glow (0..1). */
    bloom: 0.55,
  },
  glsl: `vec4 shape(vec2 uv) {
  float px = max(PIXEL, 0.7071 * length(fwidth(uv)));
  float r = length(uv);
  float ang = atan(uv.y, uv.x);
  float ph = fract(SEED * 29.3) * 6.2831853;

  // Four-and-six lobe splash silhouette so it reads as a splattered puddle rather than a blunt triangle.
  float lobe = 0.085 * sin(4.0 * ang + ph)
             + 0.065 * sin(6.0 * ang - ph * 1.37)
             + 0.040 * cos(9.0 * ang + ph * 0.83);
  float edgeR = p_radius * (1.0 + p_wobble * lobe);
  float dMain = r - edgeR;

  // Four detached spill droplets around the puddle perimeter, scaling with p_radius so they vanish cleanly.
  float a1 = ph + 0.45;
  float a2 = ph + 2.15;
  float a3 = ph + 3.85;
  float a4 = ph + 5.25;
  float d1 = length(uv - vec2(cos(a1), sin(a1)) * (p_radius * 1.22)) - p_radius * 0.135;
  float d2 = length(uv - vec2(cos(a2), sin(a2)) * (p_radius * 1.18)) - p_radius * 0.11;
  float d3 = length(uv - vec2(cos(a3), sin(a3)) * (p_radius * 1.24)) - p_radius * 0.10;
  float d4 = length(uv - vec2(cos(a4), sin(a4)) * (p_radius * 1.15)) - p_radius * 0.085;
  float d = min(dMain, min(min(d1, d2), min(d3, d4)));

  // Cut cleanly to zero once shrunk below 1.6 art pixels so flat/pixel themes leave no stray dot.
  float vis = step(max(1.6 * px, 0.022), p_radius);
  float bodyA = fill(d) * vis;
  float edgeFade = 1.0 - smoothstep(0.86, 0.98, r);
  float haloA = EDGE * 0.32 * p_bloom * halo(max(dMain, 0.0), 0.10) * vis * edgeFade;
  float a = max(bodyA, haloA);

  // Radial depth & gentle concentric ripples inside the pool.
  float rn = clamp(r / max(edgeR, 0.001), 0.0, 1.2);
  float ripWave = 0.5 + 0.5 * sin(rn * 15.0 - p_ripple * 8.0);
  float deepMask = (1.0 - smoothstep(0.24, 0.80, rn)) * (0.72 + 0.28 * ripWave);

  // Main body (c0) deepening toward the centre (c1).
  vec3 col = mix(c0, c1, deepMask * 0.84);

  // Crisp glossy liquid highlight: cel-sharp crescent on flat themes, soft wet sheen on glowing themes.
  vec2 hiPos = uv - vec2(-0.30, 0.28) * p_radius;
  float hiArc = smoothstep(0.30 * p_radius, 0.06 * p_radius, length(hiPos * vec2(1.0, 1.65)));
  vec2 hiDot = uv - vec2(-0.44, 0.06) * p_radius;
  float hiSpot = smoothstep(0.11 * p_radius, 0.03 * p_radius, length(hiDot));
  float meniscus = smoothstep(0.78, 0.93, rn) * (1.0 - smoothstep(0.96, 1.02, rn)) * (0.50 + 0.50 * sin(ang - 1.1));
  float sheenRaw = clamp(hiArc * 0.95 + hiSpot * 0.85 + meniscus * 0.58, 0.0, 1.0);
  float sheen = mix(smoothstep(0.42, 0.52, sheenRaw), sheenRaw, EDGE);
  col = mix(col, c2, sheen * 0.92);

  return vec4(inked(col, d), a);
}`,
});
