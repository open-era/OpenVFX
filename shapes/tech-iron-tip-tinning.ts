// Chisel soldering iron tip with flat bevel working face and patchy matte oxide veil for tech.iron-tip-tinning.
import { defineShape } from '../core/define.ts';

/**
 * A bevelled soldering iron chisel tip pointing downward: cylindrical barrel collar at top, tapered cone shoulder,
 * and a distinct flat oval bevel working face wearing a patchy matte oxide veil (darkened c1) that thins along its
 * edges over each breath to expose dull speckled bare metal (c0) and crisp bench-lamp bevel shine (c2).
 */
export const ironTipVeil = defineShape({
  name: 'iron-tip-veil',
  about: 'A bevelled soldering iron tip with a flat working face wearing a patchy matte oxide veil.',
  params: { tipW: 1.0, veil: 0.65, matte: 0.65, breath: 0.0, open: 1.0 },
  glsl: `vec4 shape(vec2 uv) {
  if (p_open <= 0.01) return vec4(0.0);
  vec2 q = uv / p_open;
  // Soldering iron tip silhouette: machined barrel collar (y: +0.34..+0.78), conical taper down to flat chisel tip (y: -0.76).
  float ny = clamp((q.y + 0.76) / 1.54, 0.0, 1.0);
  float chiselHalf = clamp(0.13 * p_tipW, 0.065, 0.27);
  float shoulderHalf = clamp(0.34 + 0.09 * p_tipW, 0.36, 0.52);
  float barrelHalf = shoulderHalf * 0.88;
  float coneHalf = mix(chiselHalf, shoulderHalf, smoothstep(0.0, 0.7, ny));
  float halfWidth = mix(coneHalf, barrelHalf, smoothstep(0.7, 0.78, ny));
  float dx = abs(q.x) - halfWidth;
  float dy = abs(q.y - 0.01) - 0.77;
  float tipD = length(max(vec2(dx, dy), vec2(0.0))) + min(max(dx, dy), 0.0) - 0.025;

  // Distinct flat chisel bevel face carved into the lower front of the cone.
  vec2 fq = (q - vec2(0.0, -0.3)) / vec2(max(chiselHalf * 1.45, 0.14), 0.42);
  float faceD = length(fq) - 1.0;
  float inFace = (1.0 - smoothstep(-0.06, 0.06, faceD)) * step(ny, 0.56);
  float bevelRidge = exp(-pow(abs(faceD / 0.11), 2.0)) * step(ny, 0.58);
  // Machined barrel groove separating upper collar from conical iron tip.
  float collarGroove = exp(-pow(abs((q.y - 0.34) / 0.04), 2.0));

  // Patchy matte oxide veil driven by multi-scale noise + fine pitted metal speckles underneath.
  vec2 np = q * vec2(4.4, 5.0) + vec2(PLAY * 13.7, PLAY * 7.3);
  float n1 = vnoise(np);
  float n2 = vnoise(np * 2.45 + vec2(4.1, 8.9));
  float patchN = n1 * 0.62 + n2 * 0.38;
  float speckle = vnoise(q * 21.0 + vec2(PLAY * 29.0, 3.1));

  // Edge thinning: oxide film thins along the bevel perimeter and recedes over each breath cycle.
  float edgeFromBevel = clamp(-faceD, 0.0, 1.0);
  float thresh = mix(0.86, 0.14, p_veil) + 0.25 * p_breath + (1.0 - smoothstep(0.0, 0.48, edgeFromBevel)) * 0.32;
  float oxideMask = smoothstep(thresh - 0.1, thresh + 0.12, patchN) * inFace;

  // Bench lamp light grazing gently across the iron tip (seamless over U).
  float lampX = 0.22 * sin(U * 6.2831853);
  float cyl = clamp(1.0 - abs(q.x - lampX * halfWidth) / max(halfWidth * 1.1, 0.06), 0.0, 1.0);
  float sheen = pow(cyl, 2.0) * (1.0 - 0.72 * p_matte);

  // Bare speckled iron (c0), matte patchy oxide veil & upper barrel sleeve (c1), gleaming bevel ridge & bench sheen (c2).
  vec3 bareMetal = mix(c0 * (0.66 + 0.28 * speckle), c2, sheen * 0.65 + bevelRidge * 0.55);
  vec3 oxideCol = c1 * mix(0.66, 0.42, p_matte) * (0.84 + 0.26 * n2);
  vec3 coneCol = mix(c1 * 0.65, c0 * 0.9, 0.38 + 0.56 * cyl);
  vec3 collarCol = c1 * (0.62 + 0.38 * cyl);
  vec3 shankCol = mix(coneCol, collarCol, smoothstep(0.3, 0.38, q.y));

  if (EDGE < 0.2) {
    float cov = fill(tipD);
    vec3 col = mix(shankCol, bareMetal, step(faceD, 0.0) * step(ny, 0.56));
    float flatOxide = step(thresh, patchN) * step(faceD, 0.0) * step(ny, 0.56);
    col = mix(col, oxideCol, flatOxide);
    // Crisp exposed bevel ridge & collar ring in c2 so the flat working face silhouette pops in toon & pixel.
    float flatRidge = step(abs(faceD), 0.14) * step(ny, 0.58) * (1.0 - flatOxide * 0.5);
    col = mix(col, c2, clamp(flatRidge + step(0.6, collarGroove), 0.0, 1.0));
    return vec4(inked(col, tipD), cov);
  }

  float body = fill(tipD);
  vec3 col = mix(shankCol, bareMetal, inFace);
  col = mix(col, oxideCol, oxideMask * (0.65 + 0.32 * p_matte));
  col = mix(col, c2, clamp(bevelRidge * (0.55 - 0.28 * p_matte) + collarGroove * 0.68, 0.0, 1.0));
  float edgeGlow = EDGE * (0.28 - 0.13 * p_matte) * halo(max(tipD, 0.0), 0.11);
  float a = clamp(max(body, edgeGlow), 0.0, 1.0);
  return vec4(inked(col, tipD), a);
}`,
});
