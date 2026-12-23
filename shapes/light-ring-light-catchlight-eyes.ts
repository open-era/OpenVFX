// Glossy eye iris and wet-cornea ring-light catchlight shapes for light.ring-light-catchlight-eyes.
import { defineShape } from '../core/define.ts';

/**
 * A glossy eye iris with radial fibres (c0), a deep outer limbal ring and dark dilating pupil (darkened c1),
 * and an inner collarette highlight (c2). All colours come from c0/c1/c2 so every recolour reaches the entire eye.
 */
export const eyeIris = defineShape({
  name: 'eye-iris',
  about: 'A glossy circular eye iris with radial fibres, an outer limbal rim, an inner collarette and a dilating pupil.',
  params: { radius: 0.84, pupil: 0.44, fibres: 0.6 },
  glsl: `vec4 shape(vec2 uv) {
  float r = length(uv);
  float ang = atan(uv.y, uv.x) + PLAY * 6.2831853;
  float nr = r / max(p_radius, 0.001);
  float d = r - p_radius;
  float pupilR = clamp(p_pupil, 0.16, 0.78);
  // Smooth periodic radial iris fibres (zero seam).
  float f1 = 0.5 + 0.5 * sin(ang * 20.0 + sin(ang * 5.0) * 0.5);
  float f2 = 0.5 + 0.5 * cos(ang * 34.0 - 0.7);
  float fibre = (f1 * 0.65 + f2 * 0.35) * p_fibres;

  // Deep pupil and outer limbal ring derived from c1 so recolouring reaches the entire eye consistently.
  vec3 pupilCol = c1 * 0.1;
  vec3 limbalCol = c1 * 0.52;
  // Slightly deeper jewel iris so the studio ring-light catchlight inside the pupil pops unmistakably.
  vec3 irisBody = mix(c1 * 0.68, c0 * 0.86, 0.35 + 0.65 * fibre);
  // Inner collarette ring hugging the outside of the pupil + soft lower corneal bounce light.
  float collBand = exp(-pow(abs((nr - (pupilR + 0.13)) / 0.11), 2.0));
  float bounce = (1.0 - smoothstep(-0.78, 0.1, uv.y / max(p_radius, 0.001))) * 0.28;
  vec3 irisCol = mix(irisBody, c2 * 0.9, clamp(collBand * 0.65 + bounce * 0.42, 0.0, 1.0));
  irisCol = mix(irisCol, limbalCol, smoothstep(0.72, 0.96, nr));

  if (EDGE < 0.2) {
    float cov = fill(d);
    // Subtle cel-shaded radial iris stripes so toon and pixel eyes read as real textured irises, not plain circles.
    float spoke = step(0.55, 0.5 + 0.5 * sin(ang * 14.0));
    vec3 flatCol = mix(c0, c1, spoke * 0.35);
    flatCol = mix(flatCol, c2, step(pupilR, nr) * step(nr, pupilR + 0.15));
    flatCol = mix(flatCol, c1, step(0.75, nr));
    flatCol = mix(flatCol, pupilCol, step(nr, pupilR));
    return vec4(inked(flatCol, d), cov);
  }

  float inPupil = smoothstep(pupilR + 0.032, pupilR - 0.018, nr);
  vec3 col = mix(irisCol, pupilCol, inPupil);
  float body = fill(d);
  float rimGlow = EDGE * 0.18 * halo(max(d, 0.0), 0.1);
  float a = clamp(max(body, rimGlow), 0.0, 1.0);
  return vec4(inked(col, d), a);
}`,
});

/**
 * The studio ring-light reflection sitting inside the dark pupil: razor-crisp and bright along its top edge (c0/c1),
 * softened along its lower edge by the wet corneal film (c2), thinning and sliding toward the iris rim as the pupil
 * widens.
 */
export const catchlightRing = defineShape({
  name: 'catchlight-ring',
  about: 'A studio ring-light eye catchlight: crisp at its top rim and softened by the wet surface below.',
  params: { radius: 0.38, width: 0.1, slideX: 0.04, slideY: 0.05, wet: 0.7, bright: 0.92 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 q = uv - vec2(p_slideX, p_slideY);
  float r = length(q);
  // Top of the ring (+y) is crisp and bright; lower edge (-y) softens into the wet corneal surface.
  float ny = q.y / max(r, 0.001);
  float lower = (1.0 - smoothstep(-0.82, 0.18, ny));
  float halfW = p_width * 0.5 * (1.0 - 0.3 * lower * p_wet);
  float dr = r - p_radius;
  float d = abs(dr) - halfW;
  float inkD = d * max(1.0, 0.14 / max(halfW, 0.0001));

  if (EDGE < 0.2) {
    float stepUv = min(length(dFdx(uv)), length(dFdy(uv)));
    float minHalf = 0.72 * max(stepUv, PIXEL);
    float vis = step(minHalf, halfW);
    // Crisp bright top arc (c0), side arcs (c1), softened wet lower rim (c2).
    vec3 flatCol = mix(c1, c0, step(0.05, ny));
    flatCol = mix(flatCol, c2, step(0.45, lower));
    float cov = stroke(dr, max(halfW, 0.75 * PIXEL)) * vis;
    return vec4(inked(flatCol, inkD), cov);
  }

  // Razor-crisp upper rim (via fillw so the fine ring isn't over-blurred by quad scale) + wet-softened lower blur.
  float crisp = fillw(d, max(p_width * 0.85, 0.03));
  float softLower = smoothstep(p_width * (0.45 + 0.95 * p_wet), -p_width * 0.1, d);
  float band = mix(crisp, softLower * (0.58 + 0.3 * (1.0 - lower)), lower * p_wet * 0.72);
  float haloR = p_width * (0.75 + 0.9 * lower * p_wet) + 0.02;
  float ringGlow = EDGE * 0.58 * p_bright * halo(max(d, 0.0), haloR);
  float a = clamp(max(band * (0.55 + 0.45 * p_bright), ringGlow), 0.0, 1.0);
  vec3 col = mix(c1, c0, smoothstep(-0.25, 0.45, ny));
  col = mix(col, c2, lower * p_wet * 0.42);
  return vec4(inked(col, inkD), a);
}`,
});
