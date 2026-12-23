// Shapes for tech.lens-grinding-pitch-laps: a turning grooved pitch lap on an iron spindle
// softening under a warm lamp from dull matte to a glossy sheen.
import { defineShape } from '../core/define.ts';

/**
 * Turning flat pitch-lap disc mounted on a machined iron spindle hub.
 * c0: deep pitch body & iron rim (secondary), c1: travelling thermal warmth (primary), c2: glossy sheen & bevel glint (core).
 */
export const pitchLapDisc = defineShape({
  name: 'pitch-lap-disc',
  about:
    'A turning grooved pitch lap disc on an iron spindle hub that warms from dull matte to a glossy sheen. ' +
    'c0 is the pitch and iron body, c1 the warm heat zone, c2 the specular gloss and rim glint.',
  params: {
    radius: 0.78,
    angle: 0,
    warmth: 0,
    sheen: 0,
    grooves: 5,
    glowAmt: 1,
    solid: 0,
    chunk: 1,
    lampAngle: 0.85,
    phase: 0,
  },
  thin: '',
  glsl: `
vec4 lapOver(vec4 top, vec4 under) {
  float a = top.a + under.a * (1.0 - top.a);
  vec3 c = (top.rgb * top.a + under.rgb * under.a * (1.0 - top.a)) / max(a, 1e-4);
  return vec4(c, a);
}
vec4 shape(vec2 uv) {
  float S = clamp(p_solid, 0.0, 1.0);
  float R = max(p_radius, 0.05);
  float r = length(uv);
  float dOuter = r - R;
  float discBody = fill(dOuter);
  float px = max(PIXEL, 0.7071 * length(fwidth(uv)));

  // Lamp direction (upper-right by default).
  vec2 lampDir = vec2(cos(p_lampAngle), sin(p_lampAngle));
  vec2 lampTan = vec2(-lampDir.y, lampDir.x);

  // Normalized disc coordinates and spindle-rotated pitch coordinates.
  vec2 sn = uv / R;
  vec2 rp = rot2(p_angle) * sn;
  float rNorm = r / R;

  // Radial zones: central iron spindle arbor, grooved pitch lap face, outer iron backing bevel.
  float hubR = 0.21;
  float rimInner = 0.86;
  float dHub = r - R * hubR;
  float dPitch = r - R * rimInner;

  // Heat travels across the pitch from the lamp-lit side and centre outward as p_warmth rises.
  float lampFace = 0.5 + 0.5 * dot(sn, lampDir);
  float heatOrigin = 0.48 * lampFace + 0.52 * (1.0 - clamp(rNorm, 0.0, 1.0));
  float warmRaw = smoothstep(0.0, 0.44, p_warmth * 1.48 - (1.0 - heatOrigin) * 0.68);
  // In flat styles, step warmth into crisp bands so the transition reads boldly without mud.
  float localWarm = mix(warmRaw, floor(warmRaw * 3.0 + 0.2) / 3.0, S * 0.75);

  // Travelling thermal front right at the softening boundary.
  float frontBand = exp(-pow(abs((warmRaw - 0.52) * 5.0), 2.0)) * smoothstep(0.04, 0.2, p_warmth) * (1.0 - smoothstep(0.84, 1.0, p_warmth));
  float frontSolid = step(0.35, frontBand);
  float front = mix(frontBand, frontSolid * 0.85, S);

  // Pitch lap machined square channels + subtle concentric lathe rings.
  float gCount = max(2.0, floor(p_grooves + 0.5));
  vec2 gUv = rp * gCount * 0.85;
  vec2 gCell = abs(fract(gUv + 0.5) - 0.5);
  float gDist = min(gCell.x, gCell.y) / max(gCount * 0.85, 1.0) * R;
  float grooveW = max(0.011 * p_chunk * (1.0 - 0.22 * localWarm), 0.7 * px);
  float grooveMask = stroke(gDist, grooveW);

  // Concentric lathe turning rings on the pitch face.
  float lathePhase = fract(rNorm * gCount * 1.15);
  float latheDist = abs(lathePhase - 0.5) * R / max(gCount * 1.15, 1.0);
  float latheMask = stroke(latheDist, max(0.005 * p_chunk, 0.45 * px)) * 0.45;

  // Dull matte grain when cold; melts smooth as localWarm climbs.
  vec2 grainUv = mod(rp * 9.0 + vec2(p_phase * 5.0, p_phase * 3.7), 64.0);
  float grain = vnoise(grainUv);
  float matteGrain = (grain - 0.5) * 0.22 * (1.0 - localWarm * 0.88) * (1.0 - S * 0.45);

  // Base pitch colour: stays rich dark satin pitch as it warms so the glossy sheen crescent pops dramatically.
  // In flat styles (S), keep c0 chroma clear so pitch and iron rim hold their colour cleanly on light backdrops too.
  float glowK = clamp(p_glowAmt, 0.25, 2.0);
  vec3 pitchCold = c0 * (mix(0.36, 0.58, S) + matteGrain);
  vec3 pitchWarm = mix(c0 * mix(0.60, 0.80, S), c1 * 0.84, clamp(0.22 + 0.14 * glowK, 0.0, 0.48));
  vec3 pitchCol = mix(pitchCold, pitchWarm, localWarm);

  // Grooves start dark/recessed and catch warm softened bevel light as heat passes through.
  vec3 grooveCold = c0 * 0.17;
  vec3 grooveWarm = mix(c1, c2, 0.42);
  vec3 grooveCol = mix(grooveCold, grooveWarm, clamp(localWarm * 0.82 + front * 0.6, 0.0, 1.0));
  pitchCol = mix(pitchCol, grooveCol, clamp(grooveMask * 0.78 + latheMask * 0.32, 0.0, 0.88));

  // Travelling thermal wave brightens the active softening ridge.
  pitchCol = mix(pitchCol, mix(c1, c2, 0.48), front * clamp(0.5 + 0.22 * glowK, 0.0, 0.85));

  // Glossy specular sheen crescent on the softened pitch face (tracks lampDir, does not spin with disc).
  vec2 specRel = sn - lampDir * 0.34;
  float alongL = dot(specRel, lampDir);
  float acrossL = dot(specRel, lampTan);
  // Curved elliptical reflection mimicking an overhead warm lamp on glossy softened pitch.
  float curveShift = acrossL * acrossL * 0.46;
  float specEllipse = length(vec2((alongL + curveShift) / 0.22, acrossL / 0.56));
  float specSoft = (1.0 - smoothstep(0.24, 1.02, specEllipse)) * smoothstep(0.14, 0.85, localWarm);
  float specTight = (1.0 - smoothstep(0.10, 0.44, length(vec2((alongL + curveShift * 0.75) / 0.11, acrossL / 0.34)))) * smoothstep(0.28, 0.9, localWarm);
  float sheenAmt = clamp(p_sheen, 0.0, 2.0);
  float specBand = mix(specSoft, step(0.36, specSoft), S) * clamp(0.55 * sheenAmt, 0.0, 0.94);
  float specCore = mix(specTight, step(0.42, specTight), S) * clamp(0.72 * sheenAmt, 0.0, 0.98);
  // Secondary subtle opposite rim reflection for optical polish depth.
  float backSheen = (1.0 - smoothstep(0.18, 0.68, length(sn + lampDir * 0.50))) * localWarm * sheenAmt * 0.34 * (1.0 - S * 0.35);
  pitchCol = mix(pitchCol, mix(c1, c2, 0.55), clamp(specBand + backSheen, 0.0, 0.92));
  pitchCol = mix(pitchCol, c2, clamp(specCore, 0.0, 0.98));

  // Outer iron backing plate with rotating machined chuck notches and warm bevel glint.
  float angRot = atan(rp.y, rp.x);
  float notchWave = abs(sin(angRot * 3.0));
  float notchMask = smoothstep(0.92, 0.99, notchWave) * smoothstep(rimInner, 0.96, rNorm);
  float rimLamp = pow(max(0.0, dot(normalize(sn + vec2(1e-4, 0.0)), lampDir)), 2.0);
  vec3 ironCol = mix(c0 * mix(0.64, 0.86, S), mix(c0, c1, 0.45), 0.32 + 0.48 * rimLamp);
  ironCol = mix(ironCol, c2, clamp(rimLamp * (0.26 + 0.42 * sheenAmt * localWarm), 0.0, 0.82));
  ironCol = mix(ironCol, c0 * 0.28, notchMask * 0.75);
  // Crisp inner bevel ring between iron rim and pitch face.
  float bevelLine = stroke(dPitch, max(0.016 * p_chunk, 0.75 * px));

  // Combine outer iron plate and pitch face.
  float pitchInside = fillw(dPitch, 0.4);
  vec3 bodyCol = mix(ironCol, pitchCol, pitchInside);
  bodyCol = mix(bodyCol, mix(c1, c2, 0.65 * localWarm), bevelLine * (0.55 + 0.35 * rimLamp));

  // Central turning iron spindle arbor + keyway lug + bore.
  float hubInside = fillw(dHub, 0.35);
  float boreInside = fillw(r - R * 0.075, 0.2);
  // Rotating keyway bar across the spindle collar so turning reads immediately.
  float lugD = max(abs(rp.y) - 0.042, abs(rp.x) - (hubR - 0.02)) * R;
  float lugMask = fillw(lugD, 0.25);
  vec3 hubCol = mix(c0 * 0.72, c1, 0.35 + 0.45 * rimLamp);
  hubCol = mix(hubCol, c2, clamp(lugMask * 0.68 + rimLamp * 0.32, 0.0, 0.92));
  hubCol = mix(hubCol, c0 * 0.25, boreInside * 0.85);
  float hubRing = stroke(dHub, max(0.015 * p_chunk, 0.7 * px));
  bodyCol = mix(bodyCol, hubCol, hubInside);
  bodyCol = mix(bodyCol, mix(c1, c2, 0.55), hubRing * 0.75);

  // Soft warm outer thermal halo around the heated lap (soft themes only).
  float haloA = (1.0 - S) * EDGE * halo(max(dOuter, 0.0), 0.22) * (0.25 + 0.45 * p_warmth) * clamp(glowK, 0.3, 1.6);
  vec4 outCol = vec4(mix(c1, c2, 0.28), haloA);
  outCol = lapOver(vec4(inked(bodyCol, dOuter), discBody), outCol);

  return outCol;
}`,
});

/**
 * Overhead warm workshop lamp beam and thermal light pool illuminating the turning pitch lap.
 * c0: warm lamp light (primary), c1: warm side rays (accent), c2: lamp hot aperture (core).
 */
export const warmLampBeam = defineShape({
  name: 'warm-lamp-beam',
  about:
    'An angled overhead warm lamp cone and pool lighting the pitch lap. ' +
    'c0 is the warm pool, c1 the accent rays, c2 the bright lamp hotspot.',
  params: {
    angle: 0.85,
    spread: 0.5,
    warmth: 0.85,
    pool: 0.58,
    solid: 0,
    shimmer: 0,
  },
  thin: '',
  glsl: `
vec4 shape(vec2 uv) {
  float S = clamp(p_solid, 0.0, 1.0);
  vec2 lampDir = vec2(cos(p_angle), sin(p_angle));
  // rot2(a) is column-major (c, -s, s, c), so rot2(+p_angle) maps lampDir onto +x (toward overhead lamp).
  vec2 q = rot2(p_angle) * uv;
  float px = max(PIXEL, 0.7071 * length(fwidth(uv)));

  // Broad warm light pool bathing the lamp-facing side of the turning pitch lap.
  vec2 poolC = lampDir * 0.14;
  float poolR = max(p_pool, 0.15);
  float rPool = length(uv - poolC);
  float poolSoft = pow(clamp(1.0 - rPool / poolR, 0.0, 1.0), 1.9);

  // Smooth volumetric warm lamp cone descending from upper-right across the lap (no hard neck or dark centre seam).
  float along = clamp((0.88 - q.x) / 1.38, 0.0, 1.0);
  float coneHalf = mix(0.26, max(p_spread, 0.36) * 1.12, along);
  float crossT = abs(q.y) / max(coneHalf, 0.08);
  float inCone = exp(-crossT * crossT * 1.75) * (1.0 - smoothstep(0.75, 1.15, crossT));
  float coneSpan = smoothstep(-0.56, 0.04, q.x) * (1.0 - smoothstep(0.58, 0.94, q.x));
  // Gentle volumetric ray shimmer inside the smooth warm cone.
  float rayShimmer = 0.84 + 0.16 * cos((q.y / max(coneHalf, 0.1)) * 7.5 + p_shimmer);
  float coneSoft = inCone * coneSpan * rayShimmer;

  // Soft overhead lamp glow source at upper-right, smoothly fading into the cone.
  float lampDist = length((q - vec2(0.72, 0.0)) * vec2(1.15, 0.85));
  float lampSpot = pow(clamp(1.0 - lampDist / 0.34, 0.0, 1.0), 2.1);

  // Soft theme composite: warm luminous cone & pool without blowing out the pitch grooves underneath.
  float wK = clamp(p_warmth, 0.0, 1.65);
  float softA = clamp((poolSoft * 0.28 + coneSoft * 0.44 + lampSpot * 0.56) * wK, 0.0, 0.78);
  vec3 softCol = mix(c0, c1, clamp(coneSoft * 0.62, 0.0, 0.85));
  softCol = mix(softCol, c2, clamp(lampSpot * 0.72 + poolSoft * 0.16, 0.0, 0.82));

  // Flat themes (toon / pixel): crisp opaque curved workshop lamp shade + 3 clean tapered light rays.
  float rayLen = smoothstep(0.14, 0.24, q.x) * (1.0 - smoothstep(0.68, 0.76, q.x));
  float rayTaper = mix(1.0, 0.58, clamp((q.x - 0.16) / 0.58, 0.0, 1.0));
  float rayW = max(0.046 * clamp(p_warmth, 0.45, 1.35) * rayTaper, 1.25 * px);
  float r0 = abs(q.y);
  float r1 = abs(q.y - (0.80 - q.x) * 0.44);
  float r2 = abs(q.y + (0.80 - q.x) * 0.44);
  float dRay = min(r0, min(r1, r2)) - rayW * 0.5;
  float raysFlat = fillw(dRay, 0.35) * rayLen;

  // Curved overhead lamp shade hood at q = (0.76, 0.0) in accent c1 with a bright core bulb glint c2.
  float capScale = clamp(p_warmth, 0.55, 1.3);
  float dCap = length((q - vec2(0.76, 0.0)) * vec2(1.45, 0.68)) - 0.17 * capScale;
  float capFlat = fillw(dCap, 0.35);
  float bulbFlat = fillw(length((q - vec2(0.73, 0.0)) * vec2(1.4, 0.9)) - 0.065 * capScale, 0.25);

  float flatA = clamp(max(raysFlat, capFlat), 0.0, 1.0);
  vec3 flatCol = mix(c1, c0, step(r0, min(r1, r2)));
  flatCol = mix(flatCol, mix(c1, c2, bulbFlat * 0.85), capFlat);
  float dFlat = min(dCap, mix(1.0, dRay, rayLen));
  flatCol = inked(flatCol, dFlat);

  return vec4(mix(softCol, flatCol, S), mix(softA, flatA, S));
}`,
});

/**
 * Expanding thermal softening wave and glossy specular sweep arc travelling across the pitch lap.
 * c0: thermal wave (accent), c1: glossy highlight (core), c2: trailing warmth (primary).
 */
export const thermalSheenWave = defineShape({
  name: 'thermal-sheen-wave',
  about:
    'A radial thermal softening ring with a lamp-facing glossy specular arc. ' +
    'c0 is the wave band, c1 the specular gloss crescent, c2 the trailing warmth.',
  params: {
    radius: 0.52,
    width: 0.12,
    sheen: 1,
    lampAngle: 0.85,
    solid: 0,
    ripple: 0.025,
  },
  thin: 'width',
  glsl: `
vec4 shape(vec2 uv) {
  float S = clamp(p_solid, 0.0, 1.0);
  float px = max(PIXEL, 0.7071 * length(fwidth(uv)));
  float r = length(uv);
  float ang = atan(uv.y, uv.x);
  vec2 lampDir = vec2(cos(p_lampAngle), sin(p_lampAngle));
  float facing = 0.5 + 0.5 * dot(uv / max(r, 1e-4), lampDir);

  // Subtle organic heat ripple along the circular thermal wave.
  float wob = p_ripple * sin(ang * 5.0 - U * 6.2831853 + PLAY * 6.2831853);
  float w = max(p_width, 0.0);
  float wOn = step(mix(1e-4, 0.75 * px, S), w);
  float dRing = abs(r - (p_radius + wob)) - w * 0.5;

  // Glossy specular crescent concentrated on the lamp-facing half of the wave.
  float arcBias = pow(clamp(facing, 0.0, 1.0), 2.4);
  float bandA = fill(dRing) * (0.45 + 0.55 * arcBias);
  float haloA = (1.0 - S) * EDGE * 0.65 * halo(max(dRing, 0.0), w * 1.8 + 0.03) * (0.5 + 0.5 * arcBias);
  float solidA = stroke(r - (p_radius + wob), max(w * 0.5, 0.75 * PIXEL)) * step(0.18, facing + 0.35);
  float a = mix(max(bandA, haloA), solidA, S) * wOn;

  // Colour shifts from trailing warmth (c2) through accent wave (c0) to glossy core (c1) facing the lamp.
  float edgeT = clamp((r - p_radius) / max(w, 1e-3) + 0.5, 0.0, 1.0);
  vec3 col = mix(c2, c0, mix(edgeT, 0.72 + 0.28 * edgeT, S));
  col = mix(col, c1, clamp(arcBias * mix(0.68, 0.42, S) * clamp(p_sheen, 0.3, 1.8), 0.0, 0.88));

  float inkD = dRing * max(1.0, 0.12 / max(w, 1e-4));
  return vec4(inked(col, inkD), clamp(a, 0.0, 1.0));
}`,
});
