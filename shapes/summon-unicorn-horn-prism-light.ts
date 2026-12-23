// Custom shapes for summon.unicorn-horn-prism-light: a sculpted spiral unicorn horn whose grooves ignite
// ridge-by-ridge from base to tip, and a radiant multi-ray spectral prism fan bursting from the horn tip.
import { defineShape } from '../core/define.ts';

/**
 * A vertical tapered spiral unicorn horn whose helical grooves ignite ridge-by-ridge from base to tip.
 * `c0` is the primary lit spiral glow, `c1` is the shaded base/groove body, and `c2` is the warm prismatic ridge crest.
 * Smoothly rounded horn base and sculptural fluted spiral sides; adapts cleanly to neon, toon and pixel themes.
 */
export const unicornHorn = defineShape({
  name: 'unicorn-horn',
  about: 'A tapered spiral unicorn horn with helical grooves that ignite ridge by ridge from base to tip.',
  params: {
    ridges: 5,
    progress: 0.5,
    warmth: 0.65,
    width: 0.42,
    scale: 1,
  },
  glsl: `vec4 shape(vec2 uv) {
  float px = max(PIXEL, 0.7071 * length(fwidth(uv)));
  float flatMode = step(EDGE, 0.2);

  float y0 = -0.84;
  float y1 = 0.84;
  float h = y1 - y0;
  float t = clamp((uv.y - y0) / h, 0.0, 1.0);

  // Tapered conical half-width with smooth rounded brow seating at base and sculpted spiral flutes up the shaft
  float ridges = max(p_ridges, 2.0);
  float baseW = max(p_width * p_scale, 0.001);
  float baseSeat = smoothstep(0.0, 0.08, t);
  float fluteAmp = 0.085 * smoothstep(0.04, 0.18, t) * (1.0 - 0.62 * t);
  float flute = 1.0 + fluteAmp * sin(t * ridges * 6.2831853);
  float halfW = mix(baseW * (0.76 + 0.24 * baseSeat), baseW * 0.10, pow(t, 0.88)) * flute;

  // Signed distance to the tapered horn silhouette with a softly curved base
  float dSide = abs(uv.x) - halfW;
  float baseCurve = y0 + 0.055 * (uv.x * uv.x) / max(baseW * baseW, 0.01);
  float dEnds = max(baseCurve - uv.y, uv.y - y1);
  float dHorn = max(dSide, dEnds);

  // Cylindrical wrap for unmistakable diagonal helical spiral ridges across the cone
  float cylX = clamp(uv.x / max(halfW, 0.015), -1.0, 1.0);
  float spiralPhase = t * ridges * 6.2831853 - cylX * 2.15;
  float groove = 0.5 + 0.5 * cos(spiralPhase);
  float ridgeLine = pow(groove, 2.0);

  // Ridge-by-ridge ignition wavefront climbing from base (0) to tip (1)
  float lit = smoothstep(p_progress + 0.05, p_progress - 0.11, t);
  float front = exp(-pow(abs((t - p_progress) / 0.10), 2.0)) * step(0.02, p_progress) * step(p_progress, 1.18);

  // Clean visibility threshold so shrinking to 0 leaves zero hairline or stray pixel
  float vis = step(0.75 * px, baseW);
  float bodyFill = fill(dHorn) * vis;

  // Soft outer aura glowing strongest around the lit lower portion and active wavefront
  float auraRange = (0.09 + 0.13 * p_warmth) * (0.28 + 0.72 * lit + 0.65 * front);
  float outerGlow = (1.0 - flatMode) * EDGE * (0.5 + 0.3 * p_warmth) * (0.22 + 0.78 * lit)
    * halo(max(dHorn, 0.0), auraRange) * (1.0 - smoothstep(0.84, 1.0, max(abs(uv.x), abs(uv.y))));

  float cover = max(bodyFill, outerGlow);

  // Crisp alternating diagonal spiral bands on flat themes; rich luminous helical grooves on soft themes
  float flatStripe = step(0.5, groove);
  float grooveMask = mix(ridgeLine, flatStripe, flatMode);

  // Distinct colour separation: recessed groove body (c1), lit primary spiral (c0), warm prismatic ridge crest (c2)
  float centreHighlight = 1.0 - 0.42 * cylX * cylX;
  vec3 unlitCol = mix(c1, c0, 0.14 + 0.18 * centreHighlight);
  vec3 litCol = mix(c0, c2, clamp(0.18 + 0.68 * p_warmth * grooveMask + 0.35 * front, 0.0, 1.0));
  vec3 hornRgb = mix(unlitCol, litCol, clamp(lit * (0.35 + 0.65 * grooveMask) + front * 0.9, 0.0, 1.0));

  float inkD = dHorn * max(1.0, 0.11 / max(halfW, 0.03));
  vec3 inkedBody = inked(hornRgb, inkD);
  vec3 glowCol = mix(c0, c2, 0.38 + 0.42 * p_warmth);
  vec3 rgb = mix(glowCol, inkedBody, clamp(bodyFill / max(cover, 1e-4), 0.0, 1.0));

  return vec4(rgb, clamp(cover, 0.0, 1.0));
}`,
});

/**
 * A radiant fan of discrete spectral prism rays erupting upward and outward from the unicorn horn tip.
 * In soft themes each beam feathers gracefully to zero along its length like refracted light; in flat themes each
 * ray forms a crisp tapered diamond-crystal lance with scaled ink outlines so rays stay vibrantly coloured.
 */
export const prismFan = defineShape({
  name: 'prism-fan',
  about: 'A fan of tapered spectral prism light rays splitting upward and outward from the horn tip.',
  params: {
    beams: 5,
    spread: 1.45,
    reach: 0.92,
    width: 0.72,
    warmth: 0.65,
  },
  glsl: `vec4 shape(vec2 uv) {
  float px = max(PIXEL, 0.7071 * length(fwidth(uv)));
  float flatMode = step(EDGE, 0.2);

  // Origin near bottom-centre of the quad so upward rays fill the upper fan smoothly without touching top border
  vec2 q = uv - vec2(0.0, -0.58);
  float r = length(q);
  float ang = atan(-q.x, q.y);

  float halfSpread = max(p_spread * 0.5, 0.14);
  float uAng = ang / halfSpread;
  float beams = max(p_beams, 2.0);

  // Sector index and angular offset within each prism ray
  float fanT = (uAng * 0.5 + 0.5) * beams;
  float idx = floor(clamp(fanT, 0.0, beams - 0.001));
  float centerAng = ((idx + 0.5) / beams * 2.0 - 1.0) * halfSpread;
  float dAng = abs(ang - centerAng);

  // Central rays reach furthest, side rays form a regal arched crown
  float arch = 0.76 + 0.24 * cos(clamp(centerAng / halfSpread, -1.0, 1.0) * 1.5707963);
  float rayLen = max(p_reach * arch * 1.32, 0.01);
  float rayT = clamp(r / max(rayLen, 0.01), 0.0, 1.0);

  // Tapered crystalline lance profile: broad across the mid-beam, narrowing smoothly to a pointed prism tip
  float tipTaper = 1.0 - smoothstep(0.45, 1.0, rayT) * mix(0.65, 0.92, flatMode);
  float slotHalfAng = (halfSpread / beams) * clamp(p_width, 0.0, 1.0) * 0.74 * tipTaper;
  float rayHalfW = max(slotHalfAng * max(r, 0.14), 0.001);
  float arcDist = dAng * max(r, 0.14) - rayHalfW;
  float dRayLen = max(0.05 - r, r - rayLen);
  float dFanMask = (abs(uAng) - 1.02) * max(r, 0.14) * halfSpread;
  float dRay = max(max(arcDist, dRayLen), dFanMask);

  // Faceted prism diamond crown right at the horn tip origin
  float crownR = max(0.14 * p_width * (0.45 + 0.55 * p_reach), 0.001);
  float dCrown = (abs(q.x) + abs(q.y)) * 0.7071 - crownR;

  float vis = step(0.75 * px, p_width * 0.12) * step(0.05, p_reach);
  float cRay = fill(dRay) * vis;
  float cCrown = fill(dCrown) * vis;

  // Smooth ethereal beam falloff along the length in soft themes (no blunt paper-fan cutoff!)
  float softFade = pow(1.0 - smoothstep(0.18, 1.0, rayT), 1.35);
  float rayAlpha = cRay * mix(softFade, 1.0, flatMode);
  float bloom = (1.0 - flatMode) * EDGE * 0.52 * vis * softFade
    * halo(max(min(dRay, dCrown), 0.0), 0.09 + 0.07 * p_warmth)
    * (1.0 - smoothstep(0.86, 1.0, max(abs(uv.x), abs(uv.y))));

  float solid = max(rayAlpha, cCrown);
  float cover = max(solid, bloom);

  // Vivid spectral cycle across rays: primary (c0), accent (c1), bright core-tinted harmonic (c2)
  float band = mod(idx, 3.0);
  vec3 colA = mix(c0, c2, 0.18 * p_warmth);
  vec3 colB = mix(c1, c2, 0.22 * p_warmth);
  vec3 colC = mix(c2, c1, 0.3 + 0.28 * (1.0 - p_warmth));
  vec3 rayCol = band < 0.5 ? colA : (band < 1.5 ? colB : colC);
  rayCol = mix(c2, rayCol, smoothstep(0.05, 0.42, rayT));

  float inkD = dRay * max(1.0, 0.15 / max(rayHalfW, 0.015));
  vec3 inkedRay = inked(rayCol, inkD);
  vec3 inkedCrown = inked(c2, dCrown * 1.4);

  vec3 rgb = mix(rayCol, inkedRay, clamp(cRay, 0.0, 1.0));
  rgb = mix(rgb, inkedCrown, clamp(cCrown, 0.0, 1.0));

  return vec4(rgb, clamp(cover, 0.0, 1.0));
}`,
});
