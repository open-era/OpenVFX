import { defineShape } from '../core/index.ts';

/**
 * Shallow foreshortened pond water basin with shifting sunlit caustic lattice
 * and gentle concentric surface swells beneath the floating foam mat stack.
 * Colors: c0=secondary pond water depth, c1=primary sunlit caustics, c2=accent bright surface glints.
 */
export const pondBasin = defineShape({
  name: 'pond-basin',
  about: 'Shallow oval pond basin with shifting sunlit water caustics and concentric surface swell bands.',
  params: {
    phase: 0,
    swell: 1,
    solid: 0,
  },
  glsl: `vec4 shape(vec2 uv) {
  float S = step(0.5, p_solid);
  float sw = clamp(p_swell, 0.15, 2.1);
  vec2 q = uv * 1.32;

  // Organic scalloped shallow pond perimeter bounded safely inside [-0.82, 0.82]
  float ang = atan(q.y, q.x);
  float wobble = 0.045 * sin(ang * 3.0 + 0.8) + 0.028 * cos(ang * 5.0 - p_phase * 6.2831853);
  float r = length(q);
  float basinD = r - (0.74 + wobble);

  // Shifting sunlit water caustics (interference lattice moving seamlessly over 2*PI*phase)
  float ph = p_phase * 6.2831853;
  float w1 = sin(q.x * 9.5 + q.y * 7.0 + ph);
  float w2 = sin(q.x * 7.5 - q.y * 10.5 - ph);
  float w3 = sin((q.x * 6.0 + q.y * 6.0) * 1.15 + ph);
  float caustic = smoothstep(0.35, 0.92, abs(w1 + w2) * 0.5) * (0.45 + 0.35 * sw);
  float ripple = smoothstep(0.62, 0.94, 0.5 + 0.5 * sin(r * 20.0 - ph + w3 * 0.6));

  // Depth gradient: deeper shaded c0 in the middle, brighter sunlit water edge
  float depthFade = (1.0 - smoothstep(0.12, 0.76, r));
  float aa = mix(max(0.016, PIXEL * 1.6), 0.004, S);
  float edgeFade = (1.0 - smoothstep(0.68, 0.96, length(uv)));

  vec3 waterCol = c0 * mix(0.96, 0.58, depthFade);
  waterCol = mix(waterCol, c1, clamp(caustic * 0.68 + smoothstep(0.56, 0.74, r) * 0.35, 0.0, 0.9));
  waterCol = mix(waterCol, c2, clamp(ripple * 0.58 * (0.45 + 0.35 * sw), 0.0, 0.82));

  if (S > 0.5) {
    vec3 celCol = mix(c0 * 0.72, c0, step(0.45, r));
    celCol = mix(celCol, c1, step(0.48, caustic));
    celCol = mix(celCol, c2, step(0.65, ripple));
    vec3 celOut = inked(celCol, basinD);
    return vec4(celOut, fill(basinD) * edgeFade);
  }

  float fillA = smoothstep(aa, -aa, basinD);
  float rimGlow = exp(-max(basinD, 0.0) * 8.5) * 0.28 * edgeFade;
  vec3 outCol = waterCol * fillA + mix(c1, c2, 0.48) * rimGlow * (1.0 - fillA * 0.68);
  float outA = clamp(fillA * 0.92 + rimGlow * 0.75, 0.0, 1.0) * edgeFade;
  return vec4(outCol, outA);
}`,
});

/**
 * One translucent cellular bubble-foam skin floating on the pond, sculpted with
 * scalloped bubble-cluster edges, honeycomb oxygen pockets and a gliding sunlit glint band.
 * Colors: c0=primary foam skin body, c1=secondary shaded bubble hollows, c2=accent sunlit foam glint & rim.
 */
export const foamSkin = defineShape({
  name: 'foam-skin',
  about: 'Scalloped cellular pond bubble-foam skin with internal bubble clusters and a gliding sunlight glint band.',
  params: {
    layer: 0,
    thick: 1,
    glint: 0,
    shine: 1,
    solid: 0,
  },
  glsl: `vec4 shape(vec2 uv) {
  float S = step(0.5, p_solid);
  float th = clamp(p_thick, 0.35, 1.85);
  float sh = clamp(p_shine, 0.3, 2.0);
  float lay = p_layer;
  vec2 q = uv * 1.34;

  // Scalloped organic bubble-raft contour unique to each layer depth
  float ang = atan(q.y, q.x);
  float lobes = 0.068 * sin(ang * 5.0 + lay * 1.9) + 0.042 * cos(ang * 8.0 - lay * 2.3) + 0.024 * sin(ang * 13.0 + lay);
  float r = length(q);
  float skinRad = 0.68 + lobes * (0.75 + 0.25 * th);
  float skinD = r - skinRad;

  // Cellular oxygen bubble-cluster lattice inside the foam skin (chunky readable bubbles across neon, toon & pixel)
  vec2 cellUv = q * (3.4 + 0.4 * lay) + vec2(lay * 1.37, -lay * 0.91);
  vec2 cellF = fract(cellUv) - 0.5;
  float cellR = length(cellF);
  float bubbleRim = (1.0 - smoothstep(0.27, 0.46, cellR)) * smoothstep(0.13, 0.27, cellR);
  float bubbleCore = (1.0 - smoothstep(0.06, 0.24, cellR));
  float outerLip = smoothstep(0.11 + 0.06 * th, 0.0, abs(skinD));

  // Gliding sunlight glint band catching this skin at its own depth phase
  float glPhase = p_glint * 6.2831853;
  float sweepX = sin(glPhase) * 0.62;
  float glintBand = exp(-pow(abs((q.x * 0.82 + q.y * 0.55 - sweepX) / (0.18 + 0.07 * th)), 2.0)) * (0.62 + 0.45 * sh);
  float topCrescent = smoothstep(-0.35, 0.48, q.y) * 0.42;

  float aa = mix(max(0.014, PIXEL * 1.6), 0.004, S);
  float edgeFade = (1.0 - smoothstep(0.68, 0.96, length(uv)));

  // Rich foam skin shading: c0 pale foam, c1 bubble-hollow depth, c2 sunlit iridescent crest & glint band
  vec3 skinCol = mix(c1, c0, 0.44 + 0.44 * bubbleRim + 0.22 * topCrescent);
  skinCol = mix(skinCol, c1 * 0.72, bubbleCore * 0.48);
  skinCol = mix(skinCol, c2, clamp(outerLip * (0.50 + 0.22 * th) + glintBand * (0.68 + 0.26 * bubbleRim), 0.0, 0.96));

  if (S > 0.5) {
    vec3 celCol = mix(c1, c0, step(0.32, bubbleRim + topCrescent * 0.65));
    celCol = mix(celCol, c2, step(0.50, outerLip * 0.72 + glintBand * 0.78));
    vec3 celOut = inked(celCol, skinD);
    return vec4(celOut, fill(skinD) * edgeFade);
  }

  float fillA = smoothstep(aa, -aa, skinD);
  // Translucent layered skin feel: slightly see-through in bubble hollows, bright opaque on bubble walls & glint
  float skinOp = clamp(0.48 + 0.26 * th + 0.22 * outerLip + 0.20 * glintBand, 0.35, 0.96);
  float rimGlow = exp(-max(skinD, 0.0) * 9.0) * (0.26 + 0.16 * sh) * edgeFade;
  vec3 outCol = skinCol * fillA * skinOp + mix(c0, c2, 0.55) * rimGlow * (1.0 - fillA * 0.62);
  float outA = clamp(fillA * skinOp + rimGlow * 0.76, 0.0, 1.0) * edgeFade;
  return vec4(outCol, outA);
}`,
});
