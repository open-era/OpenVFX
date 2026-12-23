// Shapes for screen.shutter-blink-lid-frames: curved overlapping mechanical aperture shutter leaves,
// a machined lens barrel rim catching warm light, and a glowing polygonal aperture edge.
// Every shape colours strictly from c0, c1, c2 (and inked() on flat themes), avoids breaks/while loops,
// and converts cleanly to WGSL.
import { defineShape } from '../core/define.ts';

// Shared helper: evaluates an N-blade curved iris diaphragm (4..8 blades) inside uv (-1..1).
// Returns vec4(dHole, dSeam, bladeIndexNorm, overlapDepth):
// - dHole > 0 means covered by shutter blades; dHole < 0 means inside the open central polygon.
// - dSeam is unsigned distance to the nearest overlapping blade leading edge.
const IRIS_BLADES_GLSL = `
vec4 evalShutter(vec2 uv, float count, float aperture, float curve, float spin) {
  float n = clamp(floor(count + 0.5), 4.0, 8.0);
  int nInt = int(n);
  float stepA = 6.2831853 / n;
  float halfTan = tan(3.14159265 / n);
  float dHole = -10.0;
  float dSeam = 10.0;
  float bestIdx = 0.0;
  float secondVal = -10.0;

  for (int i = 0; i < 8; i++) {
    if (i < nInt) {
      float fi = float(i);
      float ang = fi * stepA + spin;
      float ca = cos(ang);
      float sa = sin(ang);
      // Normal points outward from the aperture edge into the blade; tangent runs along the leading edge.
      float alongN = uv.x * ca + uv.y * sa;
      float alongT = -uv.x * sa + uv.y * ca;
      // Curved scimitar blade profile: bends gracefully outward along the positive tangent.
      float bend = curve * alongT * alongT * 0.55;
      float edgeVal = alongN - (aperture + bend);

      float isMax = step(dHole, edgeVal);
      secondVal = mix(max(secondVal, edgeVal), dHole, isMax);
      bestIdx = mix(bestIdx, fi / n, isMax);
      dHole = max(dHole, edgeVal);

      // Leading edge seam ray starts at the polygon vertex and extends outward along +tangent to the barrel rim.
      float vertexT = -aperture * halfTan * 0.92;
      float rayDist = abs(edgeVal) + max(0.0, vertexT - alongT) * 1.4;
      dSeam = min(dSeam, rayDist);
    }
  }
  return vec4(dHole, dSeam, bestIdx, dHole - secondVal);
}`;

/**
 * Curved overlapping brass shutter leaves swinging inward and outward inside the lens barrel.
 * c0 is secondary deep leaf body, c1 is primary brushed metallic sheen, c2 is accent warm seam highlight.
 */
export const shutterBlades = defineShape({
  name: 'shutter-blades',
  about: 'Overlapping curved mechanical shutter leaves that swing inward to form a polygonal aperture.',
  params: {
    blades: 6,
    aperture: 0.25,
    outer: 0.82,
    curve: 0.22,
    spin: 0,
    glow: 1,
  },
  glsl: `${IRIS_BLADES_GLSL}
vec4 shape(vec2 uv) {
  float r = length(uv);
  float dOuter = r - p_outer;
  vec4 sh = evalShutter(uv, p_blades, p_aperture, p_curve, p_spin);
  // Blade region is inside the outer lens mouth (dOuter < 0) and outside the central polygon (sh.x > 0).
  float dBlade = max(dOuter, -sh.x);
  float body = fill(dBlade);
  if (body <= 0.001) return vec4(c0, 0.0);

  // Clean per-leaf metallic shading: each overlapping leaf steps smoothly from bright leading edge to tucked bevel.
  float leafAngle = sh.z * 6.2831853 + p_spin;
  float dirLight = 0.5 + 0.5 * cos(leafAngle - 0.8);
  float radialGrad = smoothstep(p_outer, max(p_aperture, 0.05), r);
  float overlapBevel = smoothstep(0.0, 0.14, sh.w);
  float softTone = clamp(0.18 + 0.46 * dirLight + 0.24 * radialGrad + 0.14 * overlapBevel, 0.0, 1.0);
  // In flat themes, keep crisp architectural leaf-to-leaf value contrast without distracting concentric stripes.
  float flatTone = clamp(0.2 + 0.55 * step(0.46, dirLight) + 0.25 * step(0.06, sh.w), 0.0, 1.0);
  vec3 col = mix(c0, c1, mix(flatTone, softTone, smoothstep(0.08, 0.3, EDGE)));

  // Crisp bevel highlight along each curved overlapping leaf seam.
  float seamW = max(0.02, PIXEL * 0.9);
  float seamLine = fillw(sh.y - seamW, max(seamW * 2.2, 0.025));
  float seamGlow = EDGE * clamp(p_glow, 0.2, 2.0) * 0.5 * halo(sh.y, 0.075);
  col = mix(col, c2, clamp((seamLine * 0.82 + seamGlow) * clamp(0.48 + 0.45 * p_glow, 0.0, 1.0), 0.0, 0.94));

  return vec4(inked(col, dBlade), body);
}`,
});

/**
 * The machined circular lens barrel rim surrounding the shutter leaves, catching a thin warm highlight
 * as each leaf swings past. Flat themes drop it cleanly once thinner than ~1.5 pixels to avoid dotted hairlines.
 * c0 is primary barrel ring, c1 is core specular catchlight, c2 is accent inner bevel glow.
 */
export const barrelRim = defineShape({
  name: 'screen-shutter-blink-lid-frames-barrel-rim',
  about: 'A machined circular lens barrel ring with moving specular catchlights around its bevel.',
  params: {
    radius: 0.84,
    width: 0.068,
    glow: 1,
    sweep: 0,
    notches: 6,
  },
  glsl: `vec4 shape(vec2 uv) {
  float px = max(PIXEL, 0.7071 * length(fwidth(uv)));
  float isSoft = smoothstep(0.08, 0.3, EDGE);
  float wHalf = p_width * 0.5;
  // On flat themes, cut off cleanly once thinner than ~1.5 pixels so no broken dotted ring or dark hairline lingers.
  float flatOk = step(0.95 * px, wHalf);
  float ok = mix(flatOk, step(0.002, wHalf), isSoft);
  if (ok <= 0.001) return vec4(c0, 0.0);

  float r = length(uv);
  float ang = atan(uv.y, uv.x);
  float dRim = abs(r - p_radius) - wHalf;
  float body = fill(dRim);
  float quadFade = 1.0 - smoothstep(0.88, 0.96, r);
  float glowA = EDGE * clamp(p_glow, 0.2, 2.0) * 0.42 * halo(max(dRim, 0.0), p_width * 2.0 + 0.05) * quadFade;
  float a = max(body, glowA) * ok;
  if (a <= 0.001) return vec4(c0, 0.0);

  // Moving warm catchlights sliding around the rim in step with the shutter leaves.
  float n = clamp(floor(p_notches + 0.5), 4.0, 8.0);
  float catch1 = pow(0.5 + 0.5 * cos(ang * 2.0 - p_sweep * 6.2831853 + 0.6), 4.0);
  float leafTick = pow(0.5 + 0.5 * cos(ang * n - p_sweep * 6.2831853), 5.0);
  float innerLip = smoothstep(p_radius + wHalf * 0.5, p_radius - wHalf * 0.9, r);

  vec3 rimCol = mix(c0, c2, innerLip * 0.62 + leafTick * 0.35 * clamp(p_glow, 0.2, 1.8));
  rimCol = mix(rimCol, c1, clamp((catch1 * 0.74 + leafTick * 0.45 * innerLip) * clamp(0.5 + 0.45 * p_glow, 0.0, 1.0), 0.0, 0.95));

  float inkD = dRim * max(1.0, 0.12 / max(p_width, 1e-4));
  vec3 col = mix(c2, inked(rimCol, inkD), clamp(body / max(a, 1e-4), 0.0, 1.0));
  return vec4(col, a);
}`,
});

/**
 * The glowing polygonal light rim framing the shrinking central aperture opening (e.g., the small hexagon of light).
 * c0 is accent polygonal light band, c1 is core hot inner edge, c2 is primary outer aperture halo.
 */
export const apertureGlow = defineShape({
  name: 'aperture-glow',
  about: 'A glowing polygonal rim around the open centre of a leaf shutter aperture.',
  params: {
    blades: 6,
    aperture: 0.25,
    curve: 0.22,
    spin: 0,
    width: 0.042,
    glow: 1,
    outer: 0.84,
  },
  glsl: `${IRIS_BLADES_GLSL}
vec4 shape(vec2 uv) {
  float r = length(uv);
  float quadFade = 1.0 - smoothstep(0.86, 0.96, r);
  if (quadFade <= 0.001 || p_width <= 0.003) return vec4(c0, 0.0);

  vec4 sh = evalShutter(uv, p_blades, p_aperture, p_curve, p_spin);
  float w = max(p_width, PIXEL * 0.9);
  float dRing = abs(sh.x) - w * 0.5;
  float inMouth = fill(r - p_outer);

  float lineA = fillw(dRing, max(w * 2.2, 0.04)) * inMouth;
  float innerGlow = EDGE * clamp(p_glow, 0.2, 2.0) * 0.58 * halo(max(dRing, 0.0), w * 2.8 + 0.075) * quadFade * inMouth;
  // Soft warm light bloom filling the small central hexagon when stopped down.
  float holeBloom = EDGE * clamp(p_glow, 0.2, 2.0) * 0.36 * fill(sh.x) * (1.0 - smoothstep(0.14, 0.55, p_aperture)) * quadFade;
  float a = max(lineA, max(innerGlow, holeBloom));
  if (a <= 0.001) return vec4(c0, 0.0);

  float hotCore = fillw(abs(sh.x) - w * 0.28, max(w * 1.4, 0.025));
  vec3 edgeCol = mix(c0, c1, clamp(hotCore * 0.84, 0.0, 0.95));
  vec3 haloCol = mix(c2, c0, 0.65);
  vec3 col = mix(haloCol, edgeCol, clamp(lineA / max(a, 1e-4), 0.0, 1.0));
  return vec4(col, a);
}`,
});
