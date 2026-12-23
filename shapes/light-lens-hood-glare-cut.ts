// Custom shapes for light.lens-hood-glare-cut:
// - `lensGlassGlare`: circular camera lens glass with sunlit glare gradient, diagonal optical coating sheen, and sleek outer barrel rim.
// - `lensHoodPetals`: side-by-side pointed petal-tip sunshade shadow wedges cutting inward from the upper sun-struck rim with a razor diffraction edge.
// - `lensFlareGhosts`: diagonal chain of hexagonal optical flare ghosts and aperture rings, cropped cleanly against the petal shadow wedges.
// All three are 100% WGSL-portable (fixed loop bounds <= 6, no discard/while, guarded divisions).
import { defineShape } from '../core/define.ts';

const HOOD_SHARED = `
// Side-by-side petal-tip sunshade shadow wedges cutting down from the upper sun-struck rim of the lens (radius rad).
// Returns signed distance: negative inside the dark shadow wedges, positive in the clear sunlit lens glass.
float petalShadowSdf(vec2 uv, float rad, float petals, float depth, float sunTilt) {
  vec2 q = rot2(-sunTilt) * uv;
  float r = length(q);
  // Angle measured from straight up (+y, the sun direction): 0 at top center, +/-PI at bottom.
  float topAng = atan(q.x, q.y);
  float n = clamp(floor(petals + 0.5), 2.0, 6.0);
  // Petals sit side by side along the upper sun-facing frame arc (span ~ +/-1.18 rad around +y).
  float arcHalf = 1.18;
  float inArc = smoothstep(arcHalf + 0.28, arcHalf - 0.14, abs(topAng));

  // Crisp pointed wedge scallops sitting side by side across the upper arc:
  // Each petal tip projects a sharp curved triangular shadow wedge downward toward the glass center.
  float phase = (topAng / arcHalf) * n * 0.5 + 0.5 * n;
  float cell = abs(fract(phase) - 0.5) * 2.0; // 0 at each wedge spine/tip, 1 at the valley between wedges
  // Pointed petal-tip profile: sharp inward tip (cell near 0) rising smoothly to a narrow rim bridge (cell near 1).
  float tipProfile = pow(1.0 - cell, 1.55);
  // Subtle envelope so outer corner petals taper gracefully into the circular hood bezel.
  float env = 0.42 + 0.58 * cos(clamp(topAng / (arcHalf + 0.18), -1.0, 1.0) * 1.5707963);

  float dAmt = clamp(depth, 0.16, 0.78);
  // Base thin circular bezel shade around the whole lens rim + deep side-by-side petal shadow wedges along the upper edge.
  float rimInset = 0.085 + inArc * dAmt * (0.20 + 0.80 * tipProfile) * env;
  float cutR = rad * (1.0 - rimInset);
  // Negative inside the outer bezel / petal shadow wedges (r > cutR), positive inside the sunlit glass (r < cutR).
  return cutR - r;
}
`;

export const lensGlassGlare = defineShape({
  name: 'lens-glass-glare',
  about:
    'Circular camera lens front element struck by overhead sun glare with diagonal coating reflection and outer optical bezel: c0 glare, c1 coating tint, c2 specular arc.',
  params: {
    /** Glass disc radius in uv units (kept <= 0.72 for full halo room). */
    radius: 0.7,
    /** Sun tilt angle in radians. */
    sunTilt: 0.28,
    /** Sunlit glare intensity (0.3..1.8). */
    glare: 1,
    /** 0..1 seamless breathing amplitude (1 full cycle per period via U). */
    breathe: 1,
  },
  glsl: `vec4 shape(vec2 uv) {
  float r = length(uv);
  float rad = clamp(p_radius, 0.2, 0.74);
  float dDisc = r - rad;
  if (dDisc > 0.22) return vec4(c0, 0.0);

  vec2 q = rot2(-p_sunTilt) * uv;
  float bodyA = fill(dDisc);
  // Warm atmospheric sun-spill bloom over the upper sunward lip (soft themes only).
  float sunSide = smoothstep(-0.15, 0.92, q.y / max(rad, 0.05));
  float haloA = EDGE * 0.40 * clamp(p_glare, 0.3, 1.6) * halo(max(dDisc, 0.0), 0.16) * (0.35 + 0.65 * sunSide);
  float a = max(bodyA, haloA);

  // Seamless 1-cycle optical shimmer breathing over U.
  float breath = 0.5 + 0.5 * cos(U * 6.2831853) * clamp(p_breathe, 0.0, 1.0);
  float yNorm = clamp(q.y / max(rad, 0.05) * 0.5 + 0.5, 0.0, 1.0);
  // Diagonal glass coating reflection streak + curved inner lens element crescent.
  float diag = exp(-pow(abs((q.x * 0.45 + q.y * 0.89 - rad * (0.14 + 0.09 * breath)) / (rad * 0.34)), 2.0));
  float innerArc = exp(-pow(abs((r - rad * 0.52) / (rad * 0.11)), 2.0)) * smoothstep(-0.4, 0.7, -q.y / max(rad, 0.05));

  float glareAmt = clamp((0.18 + 0.58 * yNorm + 0.34 * diag) * (0.68 + 0.32 * clamp(p_glare, 0.3, 1.6)), 0.0, 1.0);
  float glareMask = EDGE < 0.2 ? smoothstep(0.42, 0.58, glareAmt) : smoothstep(0.20, 0.78, glareAmt);

  // c1 (secondary) deep lens coating on lower glass, c0 (primary) bright sunlit glare, c2 (accent) optical specular sheen & caustic arc.
  vec3 col = mix(c1, c0, glareMask);
  float caustic = clamp(max(diag * 0.85, innerArc * 0.9) * (0.65 + 0.35 * clamp(p_glare, 0.3, 1.6)), 0.0, 1.0);
  col = mix(col, c2, (EDGE < 0.2 ? smoothstep(0.42, 0.62, caustic) : caustic) * 0.72);

  vec3 outCol = mix(mix(c0, c2, 0.45), inked(col, dDisc), bodyA);
  return vec4(outCol, a);
}`,
});

export const lensHoodPetals = defineShape({
  name: 'lens-hood-petals',
  about:
    'Side-by-side petal-tip sunshade shadow wedges cutting inward from the upper lens edge with a bright grazing-light cut line: c0 deep shadow wedges, c1 diffraction edge, c2 hot tip glint.',
  params: {
    /** Outer lens frame radius in uv units. */
    radius: 0.7,
    /** Number of side-by-side petal wedges along the upper edge (2..6). */
    petals: 4,
    /** How deeply the petal wedges cut inward onto the glass (0.22..0.72). */
    depth: 0.48,
    /** Edge hardness of the shadow cut (0.15 soft penumbra .. 1 razor-sharp optical cut). */
    hardness: 0.85,
    /** Sun tilt angle in radians. */
    sunTilt: 0.28,
    /** Grazing diffraction edge glare strength (0.3..1.8). */
    glare: 1,
  },
  glsl: `${HOOD_SHARED}
vec4 shape(vec2 uv) {
  float rad = clamp(p_radius, 0.2, 0.74);
  float r = length(uv);
  float dOuter = r - (rad + 0.02);
  if (dOuter > 0.14) return vec4(c0, 0.0);

  // dShadow < 0 inside the petal shadow wedges and bezel, > 0 in the sunlit glass.
  float dShadow = petalShadowSdf(uv, rad, p_petals, p_depth, p_sunTilt);
  float dWedge = max(dOuter, dShadow);

  // Edge hardness smoothly controls the optical penumbra width (soft blur vs crisp knife-edge).
  float hard = clamp(p_hardness, 0.12, 1.0);
  float penumbra = mix(0.10, 0.007, hard);
  float wedgeA = EDGE < 0.2
    ? fill(dWedge)
    : (1.0 - smoothstep(-penumbra, penumbra, dShadow)) * fill(dOuter);

  // Crisp bright grazing-sunlight diffraction rim running tightly along the shadow-cut line!
  vec2 q = rot2(-p_sunTilt) * uv;
  float upperMask = smoothstep(-0.35, 0.45, q.y / max(rad, 0.05));
  float rimW = mix(0.052, 0.018, hard);
  float inLens = fill(dOuter + 0.015);
  float cutEdgeA = EDGE < 0.2
    ? stroke(dShadow - rimW * 0.42, max(rimW * 0.78, PIXEL * 0.55)) * inLens * (0.45 + 0.55 * upperMask)
    : exp(-pow(abs((dShadow - rimW * 0.3) / max(rimW * 1.15, 0.011)), 2.0)) * inLens * (0.35 + 0.65 * upperMask) * clamp(0.65 + 0.35 * p_glare, 0.35, 1.15);

  float a = clamp(max(wedgeA, cutEdgeA), 0.0, 1.0);
  if (a < 0.002) return vec4(c0, 0.0);

  // Subtle shade gradient inside the petal wedges (darkening c0 keeps the game's colour/hue/recolour 100% intact while reading as true shadow!).
  float pulse = 0.78 + 0.22 * cos(U * 6.2831853);
  float shade = mix(0.42, 0.68, smoothstep(rad, rad * 0.32, r));
  vec3 wedgeCol = c0 * shade;
  // Bright diffraction highlight at the grazing shadow-cut edge, flaring hottest along the upper sun-struck tips.
  vec3 rimCol = mix(c1, c2, clamp(0.32 + 0.62 * upperMask * pulse, 0.0, 1.0));
  float rimBlend = clamp(cutEdgeA * (1.0 - 0.22 * wedgeA) / max(a, 0.01), 0.0, 1.0);
  vec3 col = mix(wedgeCol, rimCol, rimBlend);

  vec3 outCol = wedgeA > 0.35 ? inked(col, dWedge) : col;
  return vec4(outCol, a);
}`,
});

export const lensFlareGhosts = defineShape({
  name: 'lens-flare-ghosts',
  about:
    'Diagonal chain of hexagonal optical flare ghosts and aperture bokeh rings cropped cleanly against the petal hood shadow edge: c0 accent discs, c1 core ring, c2 primary tint.',
  params: {
    /** Lens radius in uv units. */
    radius: 0.7,
    /** Number of petal wedges for exact shadow cropping (2..6). */
    petals: 4,
    /** Shadow wedge depth for exact cropping (0.22..0.72). */
    depth: 0.48,
    /** Shadow cut edge hardness (0.15..1.0). */
    hardness: 0.85,
    /** Sun tilt angle in radians. */
    sunTilt: 0.28,
    /** Number of hexagonal flare ghosts along the optical axis (1..6). */
    ghosts: 4,
    /** Glare brightness (0.3..1.8). */
    glare: 1,
  },
  glsl: `${HOOD_SHARED}
float hexSdf(vec2 p, float r) {
  vec2 q = abs(p);
  return max(q.x * 0.8660254 + q.y * 0.5, q.y) - r;
}

vec4 shape(vec2 uv) {
  float rad = clamp(p_radius, 0.2, 0.74);
  float dOuter = length(uv) - rad;
  if (dOuter > 0.05) return vec4(c0, 0.0);

  // Exact crop against the petal sunshade shadow so ghosts are sliced crisply off at the shadow boundary!
  float dShadow = petalShadowSdf(uv, rad, p_petals, p_depth, p_sunTilt);
  float hard = clamp(p_hardness, 0.12, 1.0);
  float penumbra = mix(0.08, 0.007, hard);
  float unshaded = EDGE < 0.2 ? step(0.0, dShadow) : smoothstep(-penumbra, penumbra, dShadow);
  float inLens = fill(dOuter);
  if (unshaded * inLens < 0.005) return vec4(c0, 0.0);

  vec2 q = rot2(-p_sunTilt) * uv;
  float cnt = clamp(floor(p_ghosts + 0.5), 1.0, 6.0);
  float shimmer = 0.02 * sin(U * 6.2831853);

  float bestA = 0.0;
  float bestRing = 0.0;
  float bestIdx = 0.0;

  for (int i = 0; i < 6; i++) {
    float fi = float(i);
    if (fi < cnt) {
      float t = (fi + 0.5) / cnt;
      // Diagonal optical flare chain marching across the sunlit glass from upper-right toward lower-left.
      float gy = rad * mix(0.46, -0.58, t) + shimmer * (1.0 - 2.0 * t);
      float gx = rad * mix(0.24, -0.26, t) + rad * 0.05 * sin(fi * 2.7 + PLAY * 6.2831853);
      float gRad = rad * mix(0.11, 0.24, sin(t * 3.14159265)) * (0.82 + 0.22 * clamp(p_glare, 0.3, 1.6));
      float dHex = hexSdf(q - vec2(gx, gy), gRad);
      float fillG = fillw(dHex, 0.35) * (EDGE < 0.2 ? 0.85 : 0.38);
      float ringG = stroke(dHex, max(0.017, PIXEL * 0.52)) * 0.94;
      float gA = max(fillG, ringG);
      if (gA > bestA) {
        bestA = gA;
        bestRing = ringG;
        bestIdx = t;
      }
    }
  }

  float a = clamp(bestA * unshaded * inLens * clamp(0.65 + 0.35 * p_glare, 0.35, 1.2), 0.0, 1.0);
  if (a < 0.002) return vec4(c0, 0.0);

  vec3 base = mix(c2, c0, smoothstep(0.15, 0.85, bestIdx));
  vec3 col = mix(base, c1, clamp(bestRing * 0.74, 0.0, 1.0));
  return vec4(col, a);
}`,
});
