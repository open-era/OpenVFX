// Shapes for water.hand-washing-soap-bubbles: a 3/4-view porcelain washbasin filling with warm
// rippling water, a curved faucet spout, elliptical surface ripples, and slanted morning light.
import { defineShape } from '../core/define.ts';

/**
 * 3/4-view porcelain washbasin with curved ceramic bowl, smooth glazed oval rim, rising warm water
 * surface with soft caustics, and a gliding porcelain rim glaze glint.
 * c0: shaded porcelain bowl & deeper rim tone (secondary), c1: warm basin water & sunlit rim (primary),
 * c2: bright porcelain rim glaze glint & water meniscus highlight (core).
 */
export const porcelainBasin = defineShape({
  name: 'porcelain-basin',
  about:
    'A 3/4-view oval porcelain washbasin with warm rising water and a sweeping glazed rim glint. ' +
    'c0 is the shaded basin body, c1 the warm water and sunlit ceramic, c2 the rim glaze highlight.',
  params: {
    fill: 0.7,
    warmth: 1,
    glintPos: 0.5,
    lightGain: 1,
    ripples: 3,
    solid: 0,
    chunk: 1,
    phase: 0,
  },
  thin: '',
  glsl: `
vec4 basinOver(vec4 top, vec4 under) {
  float a = top.a + under.a * (1.0 - top.a);
  vec3 c = (top.rgb * top.a + under.rgb * under.a * (1.0 - top.a)) / max(a, 1e-4);
  return vec4(c, a);
}
float ellipseDist(vec2 p, vec2 ab) {
  vec2 q = p / max(ab, vec2(1e-4));
  float len = length(q);
  return (len - 1.0) * min(ab.x, ab.y);
}
vec4 shape(vec2 uv) {
  float S = clamp(p_solid, 0.0, 1.0);
  float px = max(PIXEL, 0.7071 * length(fwidth(uv)));

  // 3/4-view basin geometry: rim oval centred at y = +0.16, curved lower bowl belly below it.
  vec2 rimC = vec2(0.0, 0.16);
  vec2 rimOuter = vec2(0.84, 0.34);
  vec2 rimInner = vec2(0.71, 0.25);

  float dRimOut = ellipseDist(uv - rimC, rimOuter);
  float dRimIn = ellipseDist(uv - rimC, rimInner);

  // Lower ceramic bowl silhouette: smooth rounded porcelain belly + gentle curved foot ring (zero flat corners).
  float dBowlRound = ellipseDist(uv - vec2(0.0, 0.14), vec2(0.84, 0.70));
  float dBowlHalf = max(dBowlRound, uv.y - 0.16);
  float dFoot = ellipseDist(uv - vec2(0.0, -0.52), vec2(0.45, 0.11));
  float dBowl = min(dBowlHalf, dFoot);
  float dWhole = min(dRimOut, dBowl);

  float bowlMask = fill(dBowl);
  float rimMask = fill(dRimOut);
  float innerMask = fillw(dRimIn, 0.55);

  // Subtle ceramic pedestal shadow & 3D shading across the curved outer bowl (morning light from upper-right).
  float lightDot = clamp(0.5 + 0.55 * (uv.x / 0.84) + 0.35 * ((uv.y + 0.2) / 0.8), 0.0, 1.0);
  float lightBand = mix(lightDot, floor(lightDot * 3.0 + 0.3) / 3.0, S * 0.75);
  vec3 bowlCol = mix(c0 * mix(0.68, 0.78, S), mix(c0, c1, 0.38), lightBand);
  // Subtle ceramic foot band near bottom of bowl.
  float footBand = (1.0 - smoothstep(-0.54, -0.44, uv.y));
  bowlCol = mix(bowlCol, c0 * 0.56, footBand * 0.55);
  // Specular glaze streak down the sunlit right cheek of the ceramic bowl.
  float cheekDist = length(vec2((uv.x - 0.48) / 0.14, (uv.y + 0.20) / 0.28));
  float cheekGlint = (1.0 - smoothstep(0.25, 1.0, cheekDist)) * clamp(p_lightGain, 0.3, 1.8);
  cheekGlint = mix(cheekGlint, step(0.45, cheekGlint), S);
  bowlCol = mix(bowlCol, c2, clamp(cheekGlint * 0.52, 0.0, 0.75));

  // Inner ceramic cavity wall above the water level.
  vec3 innerWallCol = mix(c0 * 0.62, c1 * 0.85, 0.25 + 0.45 * lightBand);

  // Rising warm water inside the basin cavity: rises slightly up the inner wall as p_fill climbs.
  float levelShift = mix(-0.07, 0.01, clamp(p_fill, 0.0, 1.0));
  vec2 waterC = rimC + vec2(0.0, levelShift);
  float dWater = max(dRimIn, ellipseDist(uv - waterC, rimInner * vec2(0.99, 0.94)));
  float waterMask = fillw(dWater, 0.45);

  // Warm rippling water shading: concentric gentle waves around the pour point (slightly left-of-centre).
  vec2 pourP = waterC + vec2(-0.10, 0.03);
  vec2 wp = (uv - pourP) / vec2(0.70, 0.24);
  float wRad = length(wp);
  float rFreq = max(1.0, floor(p_ripples + 0.5)) * 6.2831853;
  float wave = 0.5 + 0.5 * sin(wRad * rFreq - U * 9.424778 + p_phase * 6.2831853);
  float waveRing = smoothstep(0.55, 0.92, wave) * exp(-wRad * 1.15) * (0.45 + 0.55 * clamp(p_fill, 0.0, 1.0));
  float warmT = clamp(p_warmth * 0.55, 0.15, 1.0);
  vec3 waterDeep = mix(c0 * 0.72, c1, 0.58 + 0.22 * warmT);
  vec3 waterBright = mix(c1, c2, clamp(0.32 + 0.26 * warmT, 0.0, 0.72));
  vec3 waterCol = mix(waterDeep, waterBright, clamp(waveRing * 0.65 + (1.0 - wRad) * 0.35, 0.0, 1.0));
  // Bright foam meniscus rim where warm water meets the porcelain wall.
  float meniscus = stroke(dWater, max(0.016 * p_chunk, 0.75 * px)) * waterMask;
  waterCol = mix(waterCol, c2, meniscus * 0.72);

  // Porcelain rim lip (between dRimOut and dRimIn): luminous glazed band catching morning light.
  float rimRingMask = rimMask * (1.0 - innerMask);
  float rimAng = atan((uv.y - rimC.y) / rimOuter.y, (uv.x - rimC.x) / rimOuter.x);
  // Sweeping morning glaze glint gliding along the front-right curved rim lip.
  float targetAng = mix(-0.95, 0.55, clamp(p_glintPos, 0.0, 1.0));
  float angDiff = atan(sin(rimAng - targetAng), cos(rimAng - targetAng));
  float glazeArc = exp(-angDiff * angDiff * 5.2) * clamp(p_lightGain, 0.3, 1.8);
  float glazeCore = exp(-angDiff * angDiff * 24.0) * clamp(p_lightGain, 0.3, 1.8);
  glazeArc = mix(glazeArc, step(0.38, glazeArc), S);
  glazeCore = mix(glazeCore, step(0.45, glazeCore), S);
  vec3 rimCol = mix(mix(c0 * 0.84, c1, 0.45 + 0.35 * lightBand), c2, clamp(0.28 + glazeArc * 0.55 + glazeCore * 0.45, 0.0, 0.96));

  // Crisp inner rim lip line for architectural clarity.
  float lipLine = stroke(dRimIn, max(0.015 * p_chunk, 0.75 * px));

  // Layer composite from back to front: bowl exterior -> inner cavity -> warm water -> porcelain rim lip.
  vec4 outCol = vec4(inked(bowlCol, dWhole), bowlMask);
  outCol = basinOver(vec4(innerWallCol, innerMask), outCol);
  outCol = basinOver(vec4(waterCol, waterMask), outCol);
  outCol = basinOver(vec4(inked(rimCol, dRimOut), rimRingMask), outCol);
  outCol = basinOver(vec4(mix(c0 * 0.55, c2, 0.45 + 0.45 * glazeArc), lipLine * 0.75), outCol);

  // Soft warm ambient ceramic halo in soft themes.
  float haloA = (1.0 - S) * EDGE * halo(max(dWhole, 0.0), 0.16) * 0.32 * clamp(p_warmth * 0.6 + 0.3, 0.2, 1.2);
  outCol = basinOver(outCol, vec4(mix(c1, c2, 0.3), haloA));

  return outCol;
}`,
});

/**
 * Curved bathroom faucet spout tip perched at the back rim of the washbasin.
 * c0: faucet neck (secondary), c1: warm collar & reflection (accent), c2: specular highlight (core).
 */
export const faucetSpout = defineShape({
  name: 'faucet-spout',
  about:
    'A curved washbasin faucet spout tip with a metallic highlight. ' +
    'c0 is the faucet body, c1 the accent collar, c2 the bright spout glint.',
  params: {
    solid: 0,
    chunk: 1,
    lightGain: 1,
  },
  thin: '',
  glsl: `
float segDist(vec2 p, vec2 a, vec2 b) {
  vec2 pa = p - a, ba = b - a;
  float h = clamp(dot(pa, ba) / max(dot(ba, ba), 1e-4), 0.0, 1.0);
  return length(pa - ba * h);
}
vec4 shape(vec2 uv) {
  float S = clamp(p_solid, 0.0, 1.0);
  // Gooseneck spout curving from left-back base (-0.65, -0.55) up and over to nozzle tip (+0.38, -0.08).
  float dStem = segDist(uv, vec2(-0.52, -0.62), vec2(-0.46, 0.18)) - 0.15;
  float dArc = abs(length(uv - vec2(-0.04, 0.16)) - 0.42) - 0.14;
  float dTop = max(dArc, -uv.y + 0.10);
  float dTip = segDist(uv, vec2(0.38, 0.16), vec2(0.38, -0.14)) - 0.13;
  // Base escutcheon collar resting on basin back edge.
  float dBase = length((uv - vec2(-0.52, -0.60)) * vec2(0.75, 1.85)) - 0.22;
  float dBody = min(min(dStem, dTop), min(dTip, dBase));
  float a = fillw(dBody, 0.45);

  // Accent decorative collar & aerator ring at nozzle tip.
  float dRing = segDist(uv, vec2(0.25, -0.14), vec2(0.51, -0.14)) - 0.075;
  float ringMask = fillw(dRing, 0.35) * a;
  float baseMask = fillw(dBase, 0.35);

  // Metallic upper-right highlight along the gooseneck curve.
  float hi = smoothstep(0.05, 0.48, uv.y + uv.x * 0.4) * clamp(p_lightGain, 0.35, 1.7);
  hi = mix(hi, step(0.45, hi), S);
  vec3 col = mix(c0 * mix(0.72, 0.84, S), c1, clamp(baseMask * 0.72 + ringMask * 0.85 + 0.22, 0.0, 0.92));
  col = mix(col, c2, clamp(hi * 0.78, 0.0, 0.92));

  return vec4(inked(col, dBody), a);
}`,
});

/**
 * Elliptical warm water ripples expanding across the oval basin surface.
 * c0: ripple wave (accent), c1: bright crest glint (core), c2: inner warm spread (primary).
 */
export const basinRipple = defineShape({
  name: 'basin-ripple',
  about:
    'An elliptical ripple ring spreading across the oval washbasin water surface. ' +
    'c0 is the ripple ring, c1 the sunlit crest, c2 the trailing water tint.',
  params: {
    radius: 0.5,
    width: 0.11,
    aspect: 0.36,
    solid: 0,
    lightGain: 1,
  },
  thin: 'width',
  glsl: `
vec4 shape(vec2 uv) {
  float S = clamp(p_solid, 0.0, 1.0);
  float px = max(PIXEL, 0.7071 * length(fwidth(uv)));
  float asp = max(p_aspect, 0.15);
  vec2 q = vec2(uv.x, uv.y / asp);
  float r = length(q);
  float w = max(p_width, 0.0);
  float wOn = step(mix(1e-4, 0.75 * px, S), w);
  float d = (abs(r - p_radius) - w * 0.5) * asp;

  // Brighter toward the sunlit right side of the oval ripple.
  float sunBias = clamp(0.4 + 0.6 * (uv.x / max(p_radius, 0.1)), 0.0, 1.0);
  float softA = max(fillw(d, 0.45), (1.0 - S) * EDGE * 0.6 * halo(max(d, 0.0), w * 0.7 + 0.02));
  float flatA = stroke((r - p_radius) * asp, max(w * asp * 0.55, 0.8 * PIXEL));
  float a = mix(softA, flatA, S) * wOn;

  float t = clamp((r - p_radius) / max(w, 1e-3) + 0.5, 0.0, 1.0);
  vec3 col = mix(c2, c0, mix(t, 0.72 + 0.28 * t, S));
  col = mix(col, c1, clamp(sunBias * mix(0.65, 0.42, S) * clamp(p_lightGain, 0.35, 1.7), 0.0, 0.88));
  float inkD = d * max(1.0, 0.12 / max(w * asp, 1e-4));
  return vec4(inked(col, inkD), clamp(a, 0.0, 1.0));
}`,
});

/**
 * Slanted morning bathroom window sunbeam falling diagonally across the rising steam & basin rim glaze.
 * c0: sunlit window shafts (accent), c1: warm morning haze (primary), c2: bright glaze star glint (core).
 */
export const morningSunbeam = defineShape({
  name: 'morning-sunbeam',
  about:
    'A slanted morning window light beam with soft rays and a porcelain rim glaze star glint. ' +
    'c0 is the accent light rays, c1 the warm sunlit shaft, c2 the rim glaze star glint.',
  params: {
    angle: 0.92,
    gain: 1,
    spread: 0.48,
    glint: 1,
    solid: 0,
    shimmer: 0,
  },
  thin: '',
  glsl: `
vec4 shape(vec2 uv) {
  float S = clamp(p_solid, 0.0, 1.0);
  float px = max(PIXEL, 0.7071 * length(fwidth(uv)));
  // rot2(+angle) maps +lampDir (upper-right window) onto +x.
  vec2 q = rot2(p_angle) * uv;

  // Smooth slanted morning window light shaft descending from upper-right (+x) down across the steam.
  float along = clamp((0.88 - q.x) / 1.52, 0.0, 1.0);
  float halfW = mix(0.30, max(p_spread, 0.35) * 1.12, along);
  float crossT = abs(q.y) / max(halfW, 0.1);
  float beamBody = exp(-crossT * crossT * 1.65) * (1.0 - smoothstep(0.72, 1.12, crossT));
  // Soft radial & axial velvet fade before the quad edge so the sunbeam never shows a sharp quad clip.
  float quadGuard = 1.0 - smoothstep(0.76, 0.98, max(abs(uv.x), abs(uv.y)));
  float beamSpan = smoothstep(-0.66, -0.04, q.x) * (1.0 - smoothstep(0.34, 0.86, q.x)) * quadGuard;
  // Soft window-pane ray bands inside the beam.
  float pane = 0.78 + 0.22 * cos((q.y / max(halfW, 0.1)) * 6.2831853 + p_shimmer);
  float beamSoft = beamBody * beamSpan * pane;

  // Delicate 4-point star glaze glint sitting near the sunlit lower-left end of the beam (rim lip).
  vec2 gp = uv - vec2(-0.18, -0.34);
  float starR = length(gp);
  float starCross = exp(-abs(gp.x) * 26.0 - abs(gp.y) * 5.2) + exp(-abs(gp.y) * 26.0 - abs(gp.x) * 5.2);
  float starSoft = clamp((starCross * 0.75 + exp(-starR * 12.0) * 0.7) * clamp(p_glint, 0.0, 1.6), 0.0, 1.0);

  float gK = clamp(p_gain, 0.25, 1.75);
  float softA = clamp(beamSoft * 0.46 * gK + starSoft * 0.85, 0.0, 0.92);
  vec3 softCol = mix(c1, c0, clamp(0.48 + 0.36 * pane, 0.0, 0.9));
  softCol = mix(softCol, c2, clamp(starSoft * 0.92, 0.0, 0.96));

  // Flat themes (toon / pixel): crisp opaque slanted morning sun slats + crisp 4-point rim glaze star.
  float raySpan = smoothstep(0.02, 0.14, q.x) * (1.0 - smoothstep(0.74, 0.86, q.x));
  float rayW = max(0.088 * clamp(p_gain, 0.55, 1.35), 1.45 * px);
  float dR0 = abs(q.y) - rayW * 0.55;
  float dR1 = abs(q.y - 0.27) - rayW * 0.44;
  float dR2 = abs(q.y + 0.27) - rayW * 0.44;
  float dRays = min(dR0, min(dR1, dR2));
  float raysFlat = fillw(dRays, 0.35) * raySpan;

  // Crisp 4-point diamond glaze star on the porcelain rim.
  float sSize = 0.22 * clamp(p_glint * 0.75 + 0.25, 0.22, 1.35);
  vec2 sg = abs(gp);
  float dStar = (pow(max(sg.x, 1e-4), 0.55) + pow(max(sg.y, 1e-4), 0.55) - pow(max(sSize, 1e-4), 0.55)) * 0.55;
  float starFlat = fillw(dStar, 0.3) * step(0.12, p_glint);

  float flatA = clamp(max(raysFlat, starFlat), 0.0, 1.0);
  vec3 flatCol = mix(c0, c1, step(dR0, min(dR1, dR2)) * 0.42);
  flatCol = mix(flatCol, mix(c0, c2, 0.68), starFlat);
  // Keep ink outline delicate on narrow sun slats so they stay bright coloured rays in toon, never all-ink lines.
  float dFlat = min(mix(1.0, dStar, step(0.12, p_glint)), mix(1.0, dRays * 2.2, raySpan));
  flatCol = inked(flatCol, dFlat);

  return vec4(mix(softCol, flatCol, S), mix(softA, flatA, S));
}`,
});
