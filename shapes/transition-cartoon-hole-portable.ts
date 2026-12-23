// Screen shapes for transition.cartoon-hole-portable: a cartoon portable-hole decal that expands to swallow the screen
// and peels away from a corner in a rolled cylinder curl with a paper pull-tab and cast edge shadow.
// Each visual element is its own shape so games can restyle, recolour or switch off hole, rim, curl and shadow apart.
import { defineShape } from '../core/define.ts';

const SHARED = `
float holeReach() {
  return length(vec2(ASPECT, 1.0) * (1.0 + abs(ANCHOR)));
}

float holeRadius(vec2 q) {
  float reach = holeReach() + 0.06;
  float e = clamp(p_expand, 0.0, 1.0);
  float r = e * reach;
  float wAmp = p_wobble * sin(e * 3.14159265);
  if (wAmp > 0.0001) {
    float ang = atan(q.y, q.x + 1e-5);
    float w = 0.65 * sin(ang * 5.0 + T * 3.4 + PLAY * 6.2831853)
            + 0.35 * sin(ang * 3.0 - T * 2.2 + PLAY * 3.14159265);
    r *= 1.0 + wAmp * w;
  }
  return r;
}

// Signed distance along the peel axis from the curved peel crease.
// Negative = still unpeeled (hole side), positive = already peeled away (revealed scene side).
float peelDist(vec2 q, float curlW) {
  vec2 dir = vec2(cos(p_angle), sin(p_angle));
  vec2 perp = vec2(-dir.y, dir.x);
  vec2 halfBox = vec2(ASPECT, 1.0);
  vec2 centerQ = -ANCHOR * halfBox;
  vec2 rel = q - centerQ;
  float boxProj = abs(dir.x) * halfBox.x + abs(dir.y) * halfBox.y;
  float perpMax = max(abs(perp.x) * halfBox.x + abs(perp.y) * halfBox.y, 0.25);
  float s = dot(rel, dir);
  float pn = dot(rel, perp) / perpMax;
  float peel = clamp(p_peel, 0.0, 1.0);
  float bow = 0.16 * sin(peel * 3.14159265);
  float sCurved = s - bow * pn * pn;
  float tabReach = 0.08 + 0.18 * curlW;
  float shReach = 0.10 + 0.50 * curlW;
  float startCrease = boxProj + curlW + tabReach + 0.05;
  float endCrease = -boxProj - 0.18 - shReach - 0.05;
  float crease = mix(startCrease, endCrease, peel);
  return sCurved - crease;
}

// Signed distance to a rounded box centred at the origin with half-size b and corner radius cr.
float sdRoundBox(vec2 p, vec2 b, float cr) {
  float r = min(cr, min(b.x, b.y) * 0.92);
  vec2 d = abs(p) - max(b - vec2(r), vec2(0.001));
  return length(max(d, vec2(0.0))) + min(max(d.x, d.y), 0.0) - r;
}
`;

/**
 * The deep portable-hole decal interior: expands from radius 0 to swallow the screen, holds full-screen with subtle
 * concentric cartoon depth rings, and is cleanly clipped behind the curved peel crease as it peels away.
 * Paint with color 'primary', color2 'secondary', color3 'accent'.
 */
export const portableHoleCover = defineShape({
  name: 'portable-hole-cover',
  about: 'The expanding and peeling cartoon portable-hole decal interior with subtle depth rings. Animate expand 0..1 to swallow the screen, then peel 0..1 to peel it off.',
  params: { expand: 0, peel: 0, angle: 0.61, curl: 0.22, wobble: 0.045, tint: 0.25, px: 0, whole: 0, calm: 0 },
  glsl: `${SHARED}
vec4 shape(vec2 uv) {
  if (p_expand <= 0.0005 || p_peel >= 0.9995) return vec4(c0, 0.0);
  vec2 q = (uv - ANCHOR) * vec2(ASPECT, 1.0);
  float len = length(q);
  float r = holeRadius(q);
  float dHole = len - r;
  float hard = step(0.5, p_px);
  float cel = max(hard, 1.0 - smoothstep(0.1, 0.4, EDGE));

  // Expanding circle coverage (1 inside the expanding hole, 0 outside).
  float holeCov = fillw(dHole, 0.30);
  holeCov = mix(holeCov, step(dHole, 0.0), hard);
  if (p_expand >= 0.999) holeCov = 1.0;

  // Peel mask (1 on the unpeeled side where peelDist <= 0, 0 on the peeled side).
  float dPeel = peelDist(q, p_curl);
  float peelCov = 1.0;
  if (p_peel > 0.0005) {
    peelCov = fillw(dPeel, 0.22);
    peelCov = mix(peelCov, step(dPeel, 0.0), hard);
  }
  float cov = holeCov * peelCov;
  if (cov <= 0.001) return vec4(c0, 0.0);

  // Concentric cartoon depth rings inside the abyss: slow inward drift when moving, still in reduced motion.
  float reach = max(holeReach(), 0.5);
  float radial = len / reach;
  float drift = p_calm > 0.5 ? 0.0 : T * 0.6;
  float ringPhase = fract(radial * 4.2 + drift);
  float ringSoft = smoothstep(0.46, 0.78, ringPhase) * (1.0 - smoothstep(0.78, 0.98, ringPhase));
  float ringStep = step(0.64, ringPhase) * (1.0 - step(0.84, ringPhase));
  float ringWave = mix(ringSoft, ringStep, cel) * smoothstep(0.08, 0.28, radial);

  // Subtle cartoon vignette deepening toward the hole centre.
  float depth = smoothstep(0.08, 0.95, radial);

  vec3 colour;
  if (p_whole < 0.5) {
    // Classic deep cartoon black portable hole: velvet ink core with subtle secondary-tinted depth rings.
    vec3 abyss = mix(INK, c1, p_tint * 0.08);
    vec3 rimShade = mix(INK, c1, p_tint * 0.32);
    vec3 ringTint = mix(INK, c1, min(1.0, p_tint * 0.58 + 0.04));
    colour = mix(abyss, rimShade, depth * 0.72);
    colour = mix(colour, ringTint, ringWave * (0.20 + 0.45 * p_tint));
    float innerEdge = p_peel > 0.001 ? max(0.0, -dPeel) : max(0.0, -dHole);
    float edgeW = p_peel > 0.001 ? 0.14 : min(0.14, max(r * 0.28, 0.03));
    float edgeLit = (1.0 - smoothstep(0.0, edgeW, innerEdge)) * (p_peel > 0.001 ? 0.22 : (1.0 - step(0.999, p_expand)) * 0.26);
    colour = mix(colour, c0, edgeLit * (0.18 + 0.42 * p_tint));
  } else {
    // Recoloured: c0 is the deep centre, c1 paints the outer abyss and depth rings, c2 lights the tunnel crests and edge.
    float outerBand = mix(smoothstep(0.24, 0.88, radial), step(0.46, radial), cel);
    float secShare = clamp(outerBand * 0.78 + ringWave * 0.48, 0.0, 1.0);
    colour = mix(c0, c1, secShare);
    // Moving cartoon depth-ring accent crest plus a proportional edge glow along the active moving border.
    float ringCrest = mix(
      smoothstep(0.68, 0.84, ringPhase) * (1.0 - smoothstep(0.84, 0.98, ringPhase)),
      step(0.76, ringPhase) * (1.0 - step(0.86, ringPhase)),
      cel
    ) * smoothstep(0.14, 0.32, radial);
    float innerEdge = p_peel > 0.001 ? max(0.0, -dPeel) : max(0.0, -dHole);
    float edgeW = p_peel > 0.001 ? 0.30 : min(0.24, max(r * 0.28, 0.04));
    float moving = p_peel > 0.001 ? smoothstep(0.0, 0.06, p_peel) * (1.0 - smoothstep(0.94, 1.0, p_peel))
                                  : smoothstep(0.0, 0.06, p_expand) * (1.0 - smoothstep(0.94, 1.0, p_expand));
    float edgeGlow = mix(1.0 - smoothstep(0.0, edgeW, innerEdge), step(innerEdge, edgeW * 0.55), cel) * moving;
    float accShare = clamp(ringCrest * 0.65 + edgeGlow * 0.58, 0.0, 0.85);
    colour = mix(colour, c2, accShare);
  }
  return vec4(colour, cov);
}`,
});

/**
 * The bold cartoon border around the expanding portable hole, its paper pull-tab during expansion, and the crisp
 * seam edge along the peel crease. Paint with color 'accent', color2 'primary', color3 'secondary'.
 */
export const portableHoleRim = defineShape({
  name: 'portable-hole-rim',
  about: 'The cartoon rim, pull-tab and peel-crease edge of the portable hole decal.',
  params: { expand: 0, peel: 0, angle: 0.61, curl: 0.22, wobble: 0.045, rim: 0.032, units: 4, px: 0 },
  glsl: `${SHARED}
vec4 shape(vec2 uv) {
  if (p_expand <= 0.0005 || p_peel >= 0.9995) return vec4(c0, 0.0);
  vec2 q = (uv - ANCHOR) * vec2(ASPECT, 1.0);
  float hard = step(0.5, p_px);
  float cel = max(hard, 1.0 - smoothstep(0.1, 0.4, EDGE));
  float w = p_rim * (UNIT > 0.0 ? UNIT * p_units : 1.0);
  if (hard > 0.5) w = max(w, 1.25 * PIXEL);

  float a = 0.0;
  vec3 col = c0;

  // Phase 1: bold cartoon rim around the expanding round decal + paper pull-tab on the liftAngle side.
  if (p_expand < 0.999 && p_peel <= 0.001) {
    float r = holeRadius(q);
    float dHole = length(q) - r;
    float fadeIn = smoothstep(0.0, 0.08, p_expand);
    float fadeOut = 1.0 - smoothstep(0.90, 1.0, p_expand);
    float rimEnv = fadeIn * fadeOut;
    float wf = w * mix(1.0, clamp(rimEnv * 2.2, 0.0, 1.0), cel);
    float rimMask = mix(stroke(dHole, wf), step(abs(dHole), wf), hard);
    rimMask *= mix(rimEnv, step(0.01, rimEnv), cel);

    float innerStripe = mix(stroke(dHole + wf * 0.42, wf * 0.34), step(abs(dHole + wf * 0.42), wf * 0.34), hard);
    vec3 rimCol = mix(c0 * 0.82, c1 * 0.85, innerStripe * 0.72);
    if (uStyle.z > 0.0) {
      float outBand = step(wf * 0.62, abs(dHole));
      rimCol = mix(rimCol, INK, outBand * 0.9);
    }

    // Rounded paper pull-tab attached seamlessly to the liftAngle edge of the expanding decal.
    vec2 dir = vec2(cos(p_angle), sin(p_angle));
    vec2 perp = vec2(-dir.y, dir.x);
    vec2 loc = vec2(dot(q, dir), dot(q, perp));
    float tabScale = sin(clamp(p_expand, 0.0, 1.0) * 3.14159265);
    float tabLen = (0.10 + 0.28 * p_curl) * tabScale;
    float tabHalfW = (0.09 + 0.20 * p_curl) * tabScale;
    vec2 tabRel = loc - vec2(r + tabLen * 0.28, 0.0);
    float dTab = sdRoundBox(tabRel, vec2(tabLen * 0.60, tabHalfW), tabHalfW * 0.55);
    float tabMask = mix(fillw(dTab, 0.22), step(dTab, 0.0), hard) * step(0.02, tabScale);
    float grip = mix(stroke(tabRel.x - tabLen * 0.06, max(w * 0.26, 0.008)), step(abs(tabRel.x - tabLen * 0.06), max(w * 0.26, PIXEL)), hard);
    grip *= step(abs(tabRel.y), tabHalfW * 0.52);
    vec3 tabCol = mix(c0 * 0.82, c1 * 0.65, grip * 0.55);
    tabCol = inked(tabCol, dTab);

    col = mix(rimCol, tabCol, tabMask);
    a = max(rimMask, tabMask);
  }

  // Phase 3: crisp highlight seam running along the peel crease where the decal separates from the wall.
  if (p_peel > 0.001) {
    float dPeel = peelDist(q, p_curl);
    float seamW = w * 0.65;
    float seam = mix(stroke(dPeel, seamW), step(abs(dPeel), seamW), hard);
    float peelEnv = smoothstep(0.0, 0.03, p_peel) * (1.0 - smoothstep(0.97, 1.0, p_peel));
    seam *= mix(peelEnv, step(0.01, peelEnv), cel);
    vec3 seamCol = mix(c0 * 0.82, c1 * 0.85, 0.35);
    if (uStyle.z > 0.0) seamCol = mix(seamCol, INK, step(seamW * 0.62, abs(dPeel)) * 0.88);
    if (seam > a) {
      col = seamCol;
      a = seam;
    }
  }

  return vec4(col, a);
}`,
});

/**
 * The curled-back sticker roll and underside backing: a curled crescent lip on the expanding decal, then a
 * full 3D-shaded cylindrical paper roll + attached pull-tab sweeping across the screen during the peel-away.
 * Paint with color 'accent', color2 'secondary', color3 'primary'.
 */
export const portableHoleCurl = defineShape({
  name: 'portable-hole-curl',
  about: 'The rolled-up decal peel curl and cylindrical sticker backing sweeping across the screen.',
  params: { expand: 0, peel: 0, angle: 0.61, curl: 0.22, wobble: 0.045, px: 0 },
  glsl: `${SHARED}
vec4 shape(vec2 uv) {
  if (p_expand <= 0.0005 || p_peel >= 0.9995) return vec4(c0, 0.0);
  vec2 q = (uv - ANCHOR) * vec2(ASPECT, 1.0);
  float hard = step(0.5, p_px);
  float cel = max(hard, 1.0 - smoothstep(0.1, 0.4, EDGE));
  vec2 dir = vec2(cos(p_angle), sin(p_angle));
  vec2 perp = vec2(-dir.y, dir.x);

  // Phase 1: a curled crescent lip tucked just inside the liftAngle side of the expanding hole.
  if (p_peel <= 0.001) {
    if (p_expand >= 0.999) return vec4(c0, 0.0);
    float r = holeRadius(q);
    float dHole = length(q) - r;
    vec2 loc = vec2(dot(q, dir), dot(q, perp));
    float lipEnv = sin(clamp(p_expand, 0.0, 1.0) * 3.14159265);
    float lipThick = p_curl * 0.72 * lipEnv;
    float dBack = (r - lipThick) - loc.x;
    float dLip = max(dHole, dBack);
    float lipMask = mix(fillw(dLip, 0.22), step(dLip, 0.0), hard) * step(0.015, lipEnv);
    if (lipMask <= 0.001) return vec4(c0, 0.0);
    float t = clamp((loc.x - (r - lipThick)) / max(lipThick, 0.001), 0.0, 1.0);
    float cyl = sin(t * 3.14159265);
    vec3 base = mix(c1 * 0.55, c0 * 0.78, mix(smoothstep(0.0, 0.58, cyl), step(0.34, cyl), cel));
    vec3 gloss = mix(c0 * 0.92, c2, 0.25);
    vec3 lit = mix(base, gloss, mix(smoothstep(0.76, 0.96, cyl), step(0.82, cyl), cel));
    lit = inked(lit, dLip);
    return vec4(lit, lipMask);
  }

  // Phase 3: the full cylindrical sticker roll + unified die-cut pull-tab sweeping cleanly across the screen.
  float dPeel = peelDist(q, p_curl);
  float dRoll = max(dPeel, -(dPeel + p_curl));

  // Pull-tab sits seamlessly merged into the trailing edge of the roll (dPeel = -p_curl).
  vec2 halfBox = vec2(ASPECT, 1.0);
  vec2 centerQ = -ANCHOR * halfBox;
  float perpCoord = dot(q - centerQ, perp);
  float tabLen = 0.08 + 0.18 * p_curl;
  float tabHalfW = 0.12 + 0.24 * p_curl;
  vec2 tabRel = vec2(dPeel + p_curl + tabLen * 0.18, perpCoord);
  float dTab = sdRoundBox(tabRel, vec2(tabLen * 0.65, tabHalfW), tabHalfW * 0.5);

  // Unified silhouette so the pull-tab and rolled sticker share one continuous crisp cartoon outline.
  float dUnion = min(dRoll, dTab);
  float mask = mix(fillw(dUnion, 0.18), step(dUnion, 0.0), hard);
  if (mask <= 0.001) return vec4(c0, 0.0);

  // Cylinder cross-section shading: deep curved trough -> satin sticker backing -> crisp specular highlight ridge.
  float t = clamp(-dPeel / max(p_curl, 0.001), 0.0, 1.0);
  float cyl = sin(t * 3.14159265);
  float shadeSoft = smoothstep(0.05, 0.58, cyl);
  float hiSoft = smoothstep(0.80, 0.97, cyl);
  float shadeStep = step(0.32, cyl);
  float hiStep = step(0.82, cyl);
  vec3 under = mix(c1 * 0.52, c0 * 0.78, mix(shadeSoft, shadeStep, cel));
  vec3 glossCol = mix(c0 * 0.94, c2, 0.24);
  vec3 rollCol = mix(under, glossCol, mix(hiSoft * 0.72, hiStep * 0.68, cel));
  // Subtle edge shading along the leading crease and trailing lip (masked off where the tab joins).
  float onTabZone = 1.0 - smoothstep(tabHalfW * 0.85, tabHalfW * 1.05, abs(perpCoord));
  float leadTrim = 1.0 - smoothstep(0.0, 0.18, t);
  float trailTrim = smoothstep(0.80, 1.0, t) * (1.0 - onTabZone * 0.85);
  rollCol = mix(rollCol, c1 * 0.5, max(leadTrim, trailTrim) * 0.55);

  // Pull-tab surface with a subtle embossed grip line and gentle fold line where it joins the roll.
  float inTabExt = (1.0 - smoothstep(-0.015, 0.015, dPeel + p_curl));
  float grip = mix(stroke(tabRel.x + tabLen * 0.12, 0.011), step(abs(tabRel.x + tabLen * 0.12), max(0.011, PIXEL)), hard)
             * step(abs(tabRel.y), tabHalfW * 0.52);
  float foldLine = mix(stroke(dPeel + p_curl, 0.008), step(abs(dPeel + p_curl), max(0.008, PIXEL)), hard)
                 * step(abs(tabRel.y), tabHalfW * 0.85);
  vec3 tabCol = mix(c0 * 0.80, c1 * 0.55, max(grip * 0.6, foldLine * 0.4));

  vec3 col = mix(rollCol, tabCol, inTabExt);
  // Single continuous cartoon ink outline around the unified roll + tab silhouette.
  if (uStyle.z > 0.0) {
    float inkW = uStyle.z * 0.11;
    float outline = hard > 0.5 ? step(-max(inkW, PIXEL), dUnion) : smoothstep(-inkW - 0.004, -inkW + 0.004, dUnion);
    col = mix(col, INK, outline * 0.92);
  }
  return vec4(col, mask);
}`,
});

/**
 * Directional edge shadow thrown beneath the expanding decal rim (shifted away from liftAngle) and cast under the
 * peeling roll onto the newly revealed scene and unpeeled decal. Paint with color 'secondary', color2 'primary'.
 */
export const portableHoleShadow = defineShape({
  name: 'portable-hole-shadow',
  about: 'Cast shadow thrown beneath the lifted rim and peeling roll of the portable hole decal.',
  params: { expand: 0, peel: 0, angle: 0.61, curl: 0.22, wobble: 0.045, strength: 0.65, px: 0, whole: 0 },
  glsl: `${SHARED}
vec4 shape(vec2 uv) {
  if (p_strength <= 0.001 || p_expand <= 0.0005 || p_peel >= 0.9995) return vec4(c0, 0.0);
  vec2 q = (uv - ANCHOR) * vec2(ASPECT, 1.0);
  float hard = step(0.5, p_px);
  float cel = max(hard, 1.0 - smoothstep(0.1, 0.4, EDGE));
  vec2 dir = vec2(cos(p_angle), sin(p_angle));
  vec3 shCol = p_whole > 0.5 ? mix(c0 * 0.45, c1 * 0.35, 0.25) : mix(INK, c0, 0.16);

  // Phase 1: offset drop shadow thrown outside the expanding portable hole opposite to liftAngle.
  if (p_peel <= 0.001) {
    if (p_expand >= 0.999) return vec4(shCol, 0.0);
    float env = sin(clamp(p_expand, 0.0, 1.0) * 3.14159265);
    float shOff = (0.05 + 0.16 * p_curl) * p_strength * env;
    float shW = (0.07 + 0.26 * p_curl) * p_strength * env;
    float r = holeRadius(q);
    float dSelf = length(q) - r;
    float dSh = length(q + dir * shOff) - (r + shW * 0.38);
    float softSh = (1.0 - smoothstep(-0.02, shW, dSh)) * smoothstep(-0.01, 0.02, dSelf);
    float flatSh = step(dSh, shW * 0.6) * step(0.0, dSelf);
    float a = mix(softSh * 0.72, flatSh * 0.62, cel) * p_strength * env;
    return vec4(shCol, a);
  }

  // Phase 3: cast shadow thrown along the peel crease onto the newly revealed scene AND behind the roll lip.
  float dPeel = peelDist(q, p_curl);
  float frontW = (0.10 + 0.50 * p_curl) * p_strength;
  float backW = (0.07 + 0.32 * p_curl) * p_strength;
  float fSoft = step(0.0, dPeel) * (1.0 - smoothstep(0.0, max(frontW, 0.001), dPeel));
  float fFlat = step(0.0, dPeel) * step(dPeel, frontW * 0.68);
  float frontA = mix(fSoft * 0.76, fFlat * 0.60, cel);
  float behind = -(dPeel + p_curl);
  float bSoft = step(0.0, behind) * (1.0 - smoothstep(0.0, max(backW, 0.001), behind));
  float bFlat = step(0.0, behind) * step(behind, backW * 0.62);
  float backA = mix(bSoft * 0.58, bFlat * 0.48, cel);

  float a = max(frontA, backA) * p_strength;
  return vec4(shCol, a);
}`,
});
