// Custom shapes for water.hum-bubble-capture: a tapered reed bubble wand with stretched soap membrane, a shallow
// glistening soap dish with lifting meniscus ripples, a wobbling iridescent capture bubble that pinches free into
// a shimmering hollow sphere, and concentric acoustic hum-resonance wave arcs.
// Every shader uses only c0/c1/c2 for colour, keeps generous quad margins against clipping, avoids flat-theme alpha
// smudging, and converts cleanly to WGSL.
import { defineShape } from '../core/define.ts';

export const soapFilmDish = defineShape({
  name: 'soap-film-dish',
  about: 'A shallow rimmed dish of liquid soap with concentric surface meniscus ripples stirred by a lifting reed wand.',
  params: {
    /** Film gloss & meniscus thickness multiplier (0.35..1.85). */
    thickness: 1.0,
    /** Reveal / vanish scale (animate to 0 at end for clean flat-theme exit). */
    open: 1.0,
    /** Per-play random phase in 0..1. */
    phase: 0.0,
  },
  glsl: `
vec4 shape(vec2 uv) {
  float sc = max(p_open, 0.0);
  // Perspective-foreshortened oval soap basin sitting below the dipping wand.
  vec2 p = vec2(uv.x, uv.y * 2.05);
  float r = length(p);
  float rad = 0.66 * sc;
  float dBasin = r - rad;

  // Crisp outer dish rim lip + twin expanding liquid meniscus ripples as the wand lifts out.
  float rimW = (0.052 + 0.024 * clamp(p_thickness, 0.35, 1.85)) * sc;
  float dRim = abs(r - rad) - rimW;
  float r1 = fract(U * 1.45 + p_phase * 0.4) * rad * 0.92;
  float r2 = fract(U * 1.45 + 0.5 + p_phase * 0.4) * rad * 0.92;
  float ripW = (0.024 + 0.012 * clamp(p_thickness, 0.35, 1.85)) * sc;
  float dRip1 = abs(r - r1) - ripW * (1.0 - r1 / max(rad, 0.05));
  float dRip2 = abs(r - r2) - ripW * (1.0 - r2 / max(rad, 0.05));
  float dRips = max(min(dRip1, dRip2), dBasin + 0.02);

  float px = max(PIXEL, 0.7071 * length(fwidth(uv)));
  float vis = step(0.55 * px, rimW);

  float rimA = fillw(dRim, 0.16) * vis;
  float ripA = fillw(dRips, 0.16) * vis;
  float poolA = fillw(dBasin, 0.20) * vis;
  float flatMask = step(EDGE, 0.2);

  float edgeGuard = (1.0 - smoothstep(0.78, 0.96, abs(uv.x))) * (1.0 - smoothstep(0.76, 0.96, abs(uv.y)));
  float haloA = EDGE * 0.46 * halo(max(dBasin, 0.0), 0.11) * vis * edgeGuard;

  float solidA = max(max(rimA, ripA), poolA * (0.46 + 0.54 * flatMask));
  float a = max(solidA, haloA);

  float band = 0.5 + 0.5 * sin(uv.x * 8.0 + uv.y * 5.0 - U * 5.0 + p_phase * 6.2831853);
  vec3 poolCol = mix(c1, c0, 0.36 + 0.48 * band);
  vec3 col = mix(poolCol, c2, clamp(ripA * 0.85 + rimA * 0.65, 0.0, 1.0));
  vec3 finalRgb = mix(c0, inked(col, min(dBasin, dRim)), clamp(max(poolA, rimA) / max(a, 1e-4), 0.0, 1.0));
  return vec4(finalRgb, a);
}`,
});

export const reedBubbleWand = defineShape({
  name: 'reed-bubble-wand',
  about: 'A tapered reed bubble wand with an open eyelet ring holding a trembling stretched soap membrane.',
  params: {
    /** Soap membrane thickness & sheen inside the eyelet (0.35..1.85). */
    thickness: 1.0,
    /** Remaining stretched membrane inside the eyelet (1 when dipped, 0 after bubble pinches off). */
    film: 1.0,
    /** Wand width/presence multiplier (animate to 0 at end for clean flat-theme exit). */
    open: 1.0,
    /** Per-play random phase in 0..1. */
    phase: 0.0,
  },
  glsl: `
vec4 shape(vec2 uv) {
  float sc = max(p_open, 0.0);
  // Tapered reed handle sweeping down-left from the eyelet ring centered at (+0.20, +0.18).
  vec2 ringC = vec2(0.20, 0.18);
  vec2 stemA = vec2(-0.68, -0.58);
  vec2 stemB = vec2(0.04, 0.03);
  vec2 pa = uv - stemA;
  vec2 ba = stemB - stemA;
  float h = clamp(dot(pa, ba) / max(dot(ba, ba), 1e-4), 0.0, 1.0);
  float stemRad = mix(0.062, 0.030, h) * sc;
  float dStem = length(pa - ba * h) - stemRad;

  // Decorative binding ferrule collar right below the reed eyelet.
  vec2 collarP = uv - mix(stemA, stemB, 0.86);
  float dCollar = length(collarP) - 0.058 * sc;

  // Oval reed eyelet loop tilted gently toward the breath stream (+x).
  vec2 rp = rot2(0.30) * (uv - ringC);
  vec2 ep = vec2(rp.x * 1.44, rp.y * 0.90);
  float rEye = length(ep);
  float eyeRad = 0.255 * sc;
  float ringW = 0.036 * sc;
  float dRing = abs(rEye - eyeRad) - ringW;

  // Stretched wobbling soap membrane spanning the eyelet interior before pinch-off.
  float wob = 0.025 * sin(rp.y * 14.0 + U * 12.0 + p_phase * 6.2831853);
  float filmRad = eyeRad * clamp(p_film, 0.0, 1.0);
  float dFilm = length(ep - vec2(wob, 0.0)) - max(filmRad - ringW * 0.48, 0.0);

  float dWand = min(min(dStem, dCollar), dRing);
  float px = max(PIXEL, 0.7071 * length(fwidth(uv)));
  float vis = step(0.55 * px, ringW);
  float filmVis = step(0.55 * px, filmRad * 0.45);

  float wandA = fillw(dWand, 0.15) * vis;
  float filmA = fillw(dFilm, 0.18) * filmVis;
  float flatMask = step(EDGE, 0.2);

  float edgeGuard = (1.0 - smoothstep(0.78, 0.96, abs(uv.x))) * (1.0 - smoothstep(0.76, 0.96, abs(uv.y)));
  float haloA = EDGE * 0.45 * halo(max(dWand, 0.0), 0.09) * vis * edgeGuard;

  float filmOpacity = mix(0.58 + 0.24 * clamp(p_thickness, 0.35, 1.85), 1.0, flatMask);
  float a = max(max(wandA, filmA * filmOpacity), haloA);

  float filmShimmer = 0.5 + 0.5 * sin(rp.y * 12.0 - rp.x * 9.0 + U * 8.0 + p_phase * 6.2831853);
  vec3 filmCol = mix(c0, c2, filmShimmer);
  vec3 wandCol = mix(c1, c0, clamp(0.32 + 0.45 * h, 0.0, 1.0));
  wandCol = mix(wandCol, c2, fillw(dCollar, 0.15) * 0.85);

  vec3 bodyCol = mix(filmCol, wandCol, clamp(wandA / max(max(wandA, filmA), 1e-4), 0.0, 1.0));
  vec3 finalRgb = mix(c0, inked(bodyCol, min(dWand, dFilm)), clamp(max(wandA, filmA) / max(a, 1e-4), 0.0, 1.0));
  return vec4(finalRgb, a);
}`,
});

export const iridescentHumBubble = defineShape({
  name: 'iridescent-hum-bubble',
  about:
    'A hollow soap-thin capture bubble that swells from a stretched teardrop neck into a wobbling iridescent sphere with curved Fresnel rainbow crescents and glossy specular reflections.',
  params: {
    /** Soap film thickness & specular rim weight (0.35..1.85). */
    thickness: 1.0,
    /** Harmonic surface-tension wobble amplitude (0.15..1.9). */
    wobble: 1.0,
    /** Density and contrast of drifting soap-film interference bands (0.25..1.8). */
    iridescence: 1.0,
    /** Teardrop stretch neck toward -x while tethered to the reed wand (1 tethered .. 0 free sphere). */
    tether: 0.0,
    /** Bubble inflation / pop-out scale (0..1; drops to 0 cleanly at end). */
    swell: 1.0,
    /** Per-play random phase in 0..1. */
    phase: 0.0,
  },
  glsl: `
vec4 shape(vec2 uv) {
  float sc = max(p_swell, 0.0);
  // Subtle teardrop pull toward -x while still tethered to the reed eyelet, snapping round on pinch-off.
  float tetherK = clamp(p_tether, 0.0, 1.0);
  vec2 p = uv;
  float leftPull = (1.0 - smoothstep(-0.55, 0.05, p.x)) * tetherK;
  p.y *= 1.0 + 0.52 * leftPull;
  p.x /= 1.0 + 0.25 * tetherK;

  float r = length(p);
  float ang = atan(p.y, p.x);

  // Harmonic surface-tension wobble: damped 2-lobe and 3-lobe breathing oscillation driven by U and p_wobble.
  float wAmp = clamp(p_wobble, 0.15, 1.9) * (0.048 + 0.036 * (1.0 - smoothstep(0.15, 0.85, U)));
  float wPhase = U * 11.5 + p_phase * 6.2831853;
  float lobe = sin(ang * 2.0 + wPhase) * 0.65 + cos(ang * 3.0 - wPhase * 0.82) * 0.35;
  float rad = (0.56 + wAmp * lobe) * sc;
  float dSphere = r - rad;

  // Fresnel rim shell thickness driven directly by p_thickness.
  float thickK = clamp(p_thickness, 0.35, 1.85);
  float rimW = (0.056 + 0.058 * thickK) * sc;
  float dRim = abs(r - (rad - rimW * 0.44)) - rimW * 0.56;

  // Curved spherical interference swirls drifting along the curved dome surface.
  float iriK = clamp(p_iridescence, 0.25, 1.8);
  vec2 swirlUv = p / max(rad, 0.05);
  float rNorm = clamp(length(swirlUv), 0.0, 1.0);
  float domeZ = sqrt(max(0.0, 1.0 - rNorm * rNorm));
  float fresnel = pow(1.0 - domeZ, 1.45);

  float flow = swirlUv.x * (2.2 + 2.3 * iriK) + swirlUv.y * (1.8 + 1.5 * iriK)
    + 0.72 * sin(ang * 2.0 - U * 4.5 + p_phase * 6.2831853)
    - U * 3.8 + domeZ * (2.0 + 1.5 * iriK);
  float bandA = sin(flow);
  float bandB = cos(flow * 1.42 - 1.0 + swirlUv.x * 1.2);

  // Twin glossy window-reflection specular crescents (hero upper-left curved highlight + small dot + lower-right bounce).
  vec2 hiP = swirlUv - vec2(-0.34, 0.38);
  float dSpec1 = max(abs(rNorm - 0.72) - (0.078 + 0.028 * thickK), length(hiP) - 0.36) * rad;
  float dDot1 = (length(swirlUv - vec2(-0.56, 0.08)) - (0.068 + 0.02 * thickK)) * rad;
  vec2 hiP2 = swirlUv - vec2(0.42, -0.38);
  float dSpec2 = max(abs(rNorm - 0.76) - (0.055 + 0.02 * thickK), length(hiP2) - 0.26) * rad;

  // Curved inner iridescent rim crescents hugging the soap shell (so flat themes look unmistakably like a hollow glossy bubble!).
  float cShift = 0.22 * sin(U * 3.8 + p_phase * 6.2831853);
  float dCres1 = max(abs(rNorm - (0.58 + 0.08 * sin(ang * 2.0 + U * 3.5))) - (0.055 + 0.042 * iriK),
    -(swirlUv.x * 0.7 - swirlUv.y * 0.7 + 0.15 + cShift)) * rad;
  float dCres2 = max(abs(rNorm - (0.78 - 0.05 * cos(ang * 3.0 - U * 3.0))) - (0.052 + 0.036 * thickK),
    -(swirlUv.y * 0.65 - swirlUv.x * 0.75 + 0.18 - cShift)) * rad;

  float px = max(PIXEL, 0.7071 * length(fwidth(uv)));
  float vis = step(0.55 * px, rimW);

  float sphereA = fillw(dSphere, 0.18) * vis;
  float rimA = fillw(dRim, 0.15) * vis;
  float specA = max(max(fillw(dSpec1, 0.14), fillw(dDot1, 0.14)), fillw(dSpec2, 0.14)) * sphereA;
  float cresA = max(fillw(dCres1, 0.15), fillw(dCres2, 0.15)) * sphereA;

  float flatMask = step(EDGE, 0.2);
  float innerSheen = clamp(smoothstep(0.18, 0.55, bandA) * 0.65 + smoothstep(0.24, 0.60, bandB) * 0.55, 0.0, 1.0);

  // Soft themes: glassy translucent Fresnel soap shell + shimmering interference ribbons + soft outer glow.
  float softFill = (0.20 + 0.64 * fresnel + 0.30 * innerSheen * (0.45 + 0.55 * thickK) + 0.55 * specA) * sphereA;
  // Flat themes (toon & pixel): hollow crisp outer soap rim + curved Fresnel iridescent crescents + bright window reflections.
  float flatFill = max(rimA, max(specA, cresA));

  float edgeGuard = (1.0 - smoothstep(0.78, 0.96, abs(uv.x))) * (1.0 - smoothstep(0.76, 0.96, abs(uv.y)));
  float haloA = EDGE * 0.50 * halo(max(dSphere, 0.0), 0.11) * vis * edgeGuard;
  float bodyA = mix(softFill, flatFill, flatMask);
  float a = max(bodyA, haloA);

  // Three-role iridescent palette (100% theme/recolour driven):
  // c0 = sunlit upper-left soap pearl, c1 = shadowed lower-right deep-film tone, c2 = grazing iridescent crest & specular shine.
  float litArc = clamp(0.5 + 0.5 * (-swirlUv.x * 0.65 + swirlUv.y * 0.75), 0.0, 1.0);
  float t1 = clamp(0.5 + 0.5 * bandA, 0.0, 1.0);
  float t2 = clamp(0.5 + 0.5 * bandB, 0.0, 1.0);
  vec3 col = mix(c1, c0, mix(litArc, t1, clamp(0.40 + 0.45 * iriK, 0.0, 0.88)));
  col = mix(col, c2, clamp(t2 * (0.42 + 0.48 * iriK) * (0.45 + 0.55 * fresnel), 0.0, 0.92));
  // Lower-right rim anchors c1 while upper-left rim & specular shine in c0/c2 for crisp 3D soap-sphere form.
  col = mix(col, c1, clamp((1.0 - litArc) * rimA * 0.45 * (1.0 - specA), 0.0, 0.55));
  col = mix(col, c2, clamp(specA * 0.90, 0.0, 0.94));

  vec3 finalRgb = mix(c0, inked(col, dSphere), clamp(bodyA / max(a, 1e-4), 0.0, 1.0));
  return vec4(finalRgb, a);
}`,
});

export const humWaveRings = defineShape({
  name: 'hum-wave-rings',
  about: 'Concentric acoustic hum-resonance arcs pulsing softly outward around a captured soap bubble.',
  params: {
    /** Ring thickness & prominence multiplier (0.0..1.8). */
    strength: 1.0,
    /** Ring expansion progress / envelope (0..1). */
    open: 1.0,
    /** Per-play random phase in 0..1. */
    phase: 0.0,
  },
  glsl: `
vec4 shape(vec2 uv) {
  float k = clamp(p_strength, 0.0, 1.8) * clamp(p_open, 0.0, 1.0);
  float r = length(uv);
  float ang = atan(uv.y, uv.x);

  // Two expanding harmonic standing-wave rings broken into graceful humming arcs.
  float r1 = 0.46 + 0.34 * U;
  float r2 = 0.30 + 0.38 * U;
  float wob1 = 0.018 * sin(ang * 4.0 + U * 8.0 + p_phase * 6.2831853);
  float wob2 = 0.015 * cos(ang * 3.0 - U * 7.0 + p_phase * 6.2831853);

  float w1 = (0.024 + 0.015 * k) * (1.0 - 0.52 * U) * clamp(p_open, 0.0, 1.0);
  float w2 = (0.020 + 0.013 * k) * (1.0 - 0.42 * U) * clamp(p_open, 0.0, 1.0);
  float dR1 = abs(r - (r1 + wob1)) - w1;
  float dR2 = abs(r - (r2 + wob2)) - w2;

  // Break rings into singing acoustic arcs so they frame the bubble like visible sound waves.
  float arc1 = smoothstep(-0.35, 0.15, sin(ang * 3.0 + U * 2.5 + p_phase * 6.2831853));
  float arc2 = smoothstep(-0.25, 0.25, cos(ang * 2.0 - U * 2.0 + p_phase * 6.2831853));

  float px = max(PIXEL, 0.7071 * length(fwidth(uv)));
  float vis1 = step(0.95 * px, w1);
  float vis2 = step(0.95 * px, w2);

  float a1 = fillw(dR1, 0.16) * vis1 * step(0.32, arc1);
  float a2 = fillw(dR2, 0.16) * vis2 * step(0.30, arc2);
  float bodyA = max(a1, a2);

  float edgeGuard = (1.0 - smoothstep(0.76, 0.96, abs(uv.x))) * (1.0 - smoothstep(0.76, 0.96, abs(uv.y)));
  float haloA = EDGE * 0.52 * halo(max(min(dR1, dR2), 0.0), 0.085) * max(vis1, vis2) * edgeGuard;
  float a = max(bodyA, haloA);

  vec3 col = mix(c1, c2, clamp(a1 * 0.75 + 0.25, 0.0, 1.0));
  col = mix(col, c0, clamp(a2 * 0.7, 0.0, 0.8));
  vec3 finalRgb = mix(c2, inked(col, min(dR1, dR2)), clamp(bodyA / max(a, 1e-4), 0.0, 1.0));
  return vec4(finalRgb, a);
}`,
});
