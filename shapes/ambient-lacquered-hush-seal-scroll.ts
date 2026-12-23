// Custom shape for ambient.lacquered-hush-seal-scroll: glossy organic-lobed molten lacquer wax seal
// pouring and spreading over a rolled scroll with turned wooden roller finials, stiffening into a raised rim
// stamped with an original hush-seal crest and wet specular gloss.
import { defineShape } from '../core/define.ts';

/**
 * Spreading molten lacquer wax seal over a rolled scroll with turned end-rollers, complete with raised cooling rim,
 * carved geometric hush-seal emblem, and a liquid specular gloss crescent.
 * - c0: glossy molten lacquer seal body and raised cooling bead rim (primary)
 * - c1: rolled scroll body, turned wooden roller finials, deep wax basin shadow and cooled recesses (secondary)
 * - c2: wet specular gloss sheen, hot pour centre, and glowing stamped hush-seal emblem grooves (accent)
 * Clean on flat themes (EDGE < 0.2): crisp inked scroll, rollers & scalloped wax silhouette, zero ghost tails.
 */
export const lacquerSeal = defineShape({
  name: 'lacquer-seal',
  about: 'Scalloped glossy lacquer wax seal pouring over a rolled scroll with turned rollers, raised rim and hush crest.',
  params: {
    progress: 0.0,
    pour: 0.0,
    gloss: 1.0,
    rim: 1.0,
    lobes: 6.0,
    bloom: 1.0,
    phase: 0.0,
  },
  glsl: `float sdRoundBox(vec2 p, vec2 b, float r) {
  vec2 q = abs(p) - b + r;
  return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - r;
}

vec4 shape(vec2 uv) {
  float px = max(PIXEL, 0.7071 * length(fwidth(uv)));
  float flatMode = 1.0 - step(0.2, EDGE);
  float prog = clamp(p_progress, 0.0, 1.0);
  float pourT = clamp(p_pour, 0.0, 1.0);
  float gloss = clamp(p_gloss, 0.2, 1.8);
  float rimK = clamp(p_rim, 0.5, 1.7);
  float lobes = clamp(floor(p_lobes + 0.5), 4.0, 8.0);
  float ph = p_phase * 6.28318;

  // Overall lifecycle: opens immediately on pour; on flat themes contracts cleanly to 0 at tail so zero ghosts remain.
  float openEnv = mix(0.58, 1.0, smoothstep(0.0, 0.07, prog));
  float closeEnv = 1.0 - smoothstep(0.74, 0.92, prog);
  float flatShrink = 1.0 - smoothstep(0.76, 0.91, prog) * flatMode;
  float softEnv = openEnv * closeEnv;
  float sz = max(flatShrink, 0.001);

  // ---- 1. Rolled scroll body + narrower turned wooden roller dowels poking cleanly from both ends.
  vec2 scrollHalf = vec2(0.76, 0.23) * sz;
  float dPaper = sdRoundBox(uv, scrollHalf, 0.075 * sz);
  vec2 rollerHalf = vec2(0.88, 0.115) * sz;
  float dRollers = sdRoundBox(uv, rollerHalf, 0.055 * sz);
  float dScroll = min(dPaper, dRollers);

  float scrollAlive = mix(softEnv, step(5.0 * px, scrollHalf.y) * step(prog, 0.905), flatMode);
  float scrollCov = fillw(dScroll, 0.034) * scrollAlive;
  float paperCov = fillw(dPaper, 0.032) * scrollAlive;
  float isRoller = clamp(scrollCov - paperCov, 0.0, 1.0);

  // Cylindrical parchment shading, roller shoulder trim bands, and rolled scroll mouth overlap line.
  float cylShade = clamp(0.55 + 0.45 * sin(clamp(uv.y / max(scrollHalf.y, 0.01), -1.0, 1.0) * 1.5707), 0.0, 1.0);
  float endTrim = smoothstep(scrollHalf.x - 0.1, scrollHalf.x - 0.04, abs(uv.x)) * paperCov;
  float mouthSeam = (1.0 - smoothstep(0.008, 0.028, abs(uv.y + 0.04 * sz))) * paperCov;

  // ---- 2. Organic scalloped molten lacquer pool expanding outward from the pour centre (0, 0).
  float r = length(uv);
  float ang = atan(uv.y, uv.x);
  // Viscosity easing: pours out rapidly at first, then slows and stiffens at the outer rim.
  float spreadEase = 1.0 - pow(1.0 - pourT, 2.35);
  float baseRad = mix(0.16, 0.54, spreadEase) * sz;
  // Asymmetric multi-harmonic wax scallops so the pooled lacquer looks hand-poured, never mechanical.
  float lobeWave = 0.046 * sin(ang * lobes + ph) + 0.02 * cos(ang * (lobes - 2.0) - ph * 1.4);
  float sealRad = baseRad + lobeWave * spreadEase * sz;
  float dSeal = r - sealRad;

  float sealAlive = mix(softEnv, step(5.0 * px, baseRad) * step(prog, 0.905), flatMode);
  float sealCov = fillw(dSeal, 0.032) * sealAlive;

  // Raised beaded wax rim stiffening around the perimeter as heat drains away.
  float rimW = (0.072 + 0.034 * rimK) * sz;
  float rimCenter = sealRad - rimW * 0.55;
  float rimCrest = smoothstep(rimW * 0.54, 0.0, abs(r - rimCenter)) * sealCov;
  float innerBasin = smoothstep(rimCenter - rimW * 0.08, rimCenter - rimW * 0.72, r) * sealCov;

  // ---- 3. Original carved hush-seal crest stamped into the cooling wax basin.
  // Composed of an inner seal ring, opposed hush-crest arcs (sealed veil), a central vertical needle & diamond knot,
  // and four diagonal ward pips — crisp, distinctive, and 100% original geometry.
  float stampEnv = smoothstep(0.3, 0.62, pourT) * (1.0 - smoothstep(0.84, 0.96, prog));
  float sigilScale = max(baseRad, 0.08);
  vec2 suv = uv / sigilScale;
  float sr = length(suv);
  float stroke = 0.03 * rimK;

  float sOuterRing = 1.0 - smoothstep(stroke, stroke + 0.042, abs(sr - 0.62));
  // Two opposed curved hush arcs framing the centre horizontally like a sealed eye / closed lip.
  float arcY = 0.24 * cos(clamp(suv.x / 0.44, -1.0, 1.0) * 1.5707);
  float sHushArcs = (1.0 - smoothstep(stroke, stroke + 0.042, abs(abs(suv.y) - arcY))) * step(abs(suv.x), 0.44);
  // Central vertical sealing needle + central diamond knot.
  float sNeedle = (1.0 - smoothstep(stroke * 0.9, stroke + 0.036, abs(suv.x))) * step(abs(suv.y), 0.52);
  float sDiamond = 1.0 - smoothstep(0.11, 0.16, abs(suv.x) + abs(suv.y));
  // Four diagonal ward pips near the inner ring.
  vec2 diagP = abs(suv) - vec2(0.32, 0.32);
  float sPips = 1.0 - smoothstep(0.055, 0.095, length(diagP));

  float sigil = clamp(max(max(sOuterRing, sHushArcs), max(max(sNeedle, sDiamond), sPips)), 0.0, 1.0) * innerBasin * stampEnv;

  // ---- 4. Wet specular gloss crescent gliding across the upper-left raised rim and dome.
  float glossAng = ang - (2.32 + 0.38 * sin(prog * 3.14159));
  float arcDir = smoothstep(0.18, 0.92, cos(glossAng));
  float rimSpec = rimCrest * arcDir * smoothstep(0.12, 0.42, pourT);
  float domeSpec = (1.0 - smoothstep(0.0, 0.26, length(uv - vec2(-0.14, 0.15) * sz))) * innerBasin;
  float sheen = clamp((rimSpec * 0.98 + domeSpec * 0.46) * gloss, 0.0, 1.25);

  // Hot molten pour glow at the very centre early in the pour, cooling down as the seal sets.
  float hotPool = exp(-r * 6.5 / max(baseRad, 0.12)) * (1.0 - smoothstep(0.28, 0.74, pourT)) * sealCov;

  // ---- 5. Colour composition (strictly theme roles c0, c1, c2).
  // Rolled scroll painted richly in c1 (secondary) with subtle c0 parchment highlight and darker roller dowels.
  vec3 paperCol = mix(c1 * 0.78, mix(c1, c0, 0.34), cylShade * 0.8);
  paperCol = mix(paperCol, c1 * 0.6, clamp(endTrim * 0.58 + mouthSeam * 0.52, 0.0, 0.82));
  vec3 rollerCol = mix(c1 * 0.58, mix(c1, c2, 0.25), cylShade * 0.65);
  vec3 scrollCol = mix(paperCol, rollerCol, isRoller);

  // Lacquer pool body: rich glossy c0 (primary), deepened into c1 (secondary) in the basin recess & lower rim shadow.
  float lowerLip = smoothstep(-0.2, 0.85, -sin(ang - 0.65)) * rimCrest;
  vec3 waxCol = mix(c0, c1, clamp(innerBasin * 0.44 + lowerLip * 0.5, 0.0, 0.8));
  waxCol = mix(waxCol, clamp(c0 * 1.15, vec3(0.0), vec3(1.0)), rimCrest * (1.0 - lowerLip) * 0.36);
  float accentMix = clamp(sigil * 0.9 + hotPool * 0.82 + sheen * 0.78, 0.0, 1.0);
  waxCol = mix(waxCol, c2, accentMix);

  // Combine scroll behind wax seal, with a crisp drop-shadow directly beneath the pooled wax lip.
  float underShadow = (1.0 - smoothstep(0.0, 0.07, dSeal - 0.025)) * scrollCov * (1.0 - sealCov);
  vec3 layeredCol = mix(scrollCol * (1.0 - 0.36 * underShadow), waxCol, sealCov);

  // Crisp ink outline on flat/toon themes around the scroll, roller knobs and scalloped lacquer seal.
  vec3 inkedCol = inked(layeredCol, min(dScroll, dSeal) * 1.45);
  inkedCol = mix(inkedCol, inked(waxCol, dSeal * 1.5), sealCov * 0.85);

  float bodyCov = max(scrollCov, sealCov);
  float outerFade = 1.0 - smoothstep(0.88, 0.985, r);
  float sealGlow = EDGE * p_bloom * (0.28 + 0.16 * gloss) * halo(max(dSeal, 0.0), 0.14) * softEnv * outerFade;
  float totalCov = max(bodyCov, sealGlow);

  vec3 haloRgb = mix(c0, c2, clamp(0.35 + 0.35 * gloss, 0.0, 0.9));
  vec3 finalRgb = mix(haloRgb, inkedCol, clamp(bodyCov / max(totalCov, 1e-4), 0.0, 1.0));
  return vec4(finalRgb, totalCov);
}`,
});
