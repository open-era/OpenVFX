// Shapes for tech.fusee-chain-winding: vertical steel winding arbor, concave grooved brass fusee cone
// with a climbing, narrowing band of lamplight, and curved flank rim-glint star. All WGSL-portable.
import { defineShape } from '../core/define.ts';

/** Vertical steel winding arbor protruding above and below the fusee cone, with a square winding cap. */
export const arborShaft = defineShape({
  name: 'arbor-shaft',
  about: 'A vertical clockwork arbor axle with a beveled square winding cap at the top and a bearing collar at the base.',
  params: { turn: 1, shaft: 0.11, cap: 0.16 },
  thin: '',
  glsl: `vec4 shape(vec2 uv) {
  float spin = (U * p_turn + PLAY) * 6.2831853;

  // Main central cylindrical axle running top to bottom.
  vec2 dAxleV = abs(uv) - vec2(p_shaft, 0.90);
  float dAxle = length(max(dAxleV, 0.0)) + min(max(dAxleV.x, dAxleV.y), 0.0);

  // Square beveled winding-key arbor finial perched at the top (+y).
  vec2 qTop = uv - vec2(0.0, 0.80);
  vec2 dCapV = abs(qTop) - vec2(p_cap, 0.11);
  float dCap = length(max(dCapV, 0.0)) + min(max(dCapV.x, dCapV.y), 0.0) - 0.02;

  // Bottom bearing collar below the wide base of the fusee cone.
  vec2 qBot = uv - vec2(0.0, -0.82);
  vec2 dColV = abs(qBot) - vec2(p_cap * 1.45, 0.08);
  float dCol = length(max(dColV, 0.0)) + min(max(dColV.x, dColV.y), 0.0) - 0.02;

  float dAll = min(dAxle, min(dCap, dCol));

  // Turning metallic bevel sheen across the vertical steel shaft and square cap.
  float nx = clamp(uv.x / max(p_cap * 1.3, 0.01), -1.0, 1.0);
  float facet = 0.5 + 0.5 * cos(spin * 2.0 + nx * 2.4);
  float isCapOrCol = 1.0 - smoothstep(-0.015, 0.015, min(dCap, dCol) - dAxle);

  vec3 shaftCol = mix(c0, c1, smoothstep(0.28, 0.86, facet));
  vec3 capCol = mix(c2, c1, smoothstep(0.45, 0.92, facet));
  vec3 col = mix(shaftCol, capCol, isCapOrCol);

  float bodyA = fill(dAll);
  float glowA = EDGE * 0.25 * halo(max(dAll, 0.0), 0.12) * (1.0 - smoothstep(0.84, 0.99, max(abs(uv.x), abs(uv.y))));
  return vec4(inked(col, dAll), max(bodyA, glowA));
}`,
});

/** Tall concave-tapered brass fusee cone with turning helical chain grooves and a climbing, narrowing lamp band. */
export const fuseeCone = defineShape({
  name: 'fusee-cone',
  about: 'A tapered grooved horological fusee cone whose bright band of lamplight narrows from wide base to narrow tip on every turn.',
  params: { taper: 1, grooves: 8, turn: 1, band: 1, glint: 1 },
  thin: '',
  glsl: `vec4 shape(vec2 uv) {
  float h = clamp((uv.y + 0.72) / 1.44, 0.0, 1.0);
  float tNorm = clamp((p_taper - 0.35) / 1.30, 0.0, 1.0);
  float rBot = mix(0.56, 0.82, tNorm);
  float rTop = mix(0.38, 0.16, tNorm);

  // Classic horological concave fusee profile plus a toothed great-wheel flange at the wide base.
  float profile = pow(1.0 - h, 1.32);
  float rFlank = mix(rTop, rBot, profile);
  float flange = (1.0 - smoothstep(0.06, 0.12, h)) * 0.075;
  float rEdge = rFlank + flange;

  // Slightly bowed elliptical top and base rims for 3/4 clockwork perspective.
  float bx = clamp(uv.x / max(rBot + 0.075, 0.01), -1.0, 1.0);
  float tx = clamp(uv.x / max(rTop, 0.01), -1.0, 1.0);
  float yBot = -0.72 - 0.075 * sqrt(max(0.0, 1.0 - bx * bx));
  float yTop = 0.72 + 0.045 * sqrt(max(0.0, 1.0 - tx * tx));

  float dx = abs(uv.x) - rEdge;
  float dy = max(yBot - uv.y, uv.y - yTop);
  float dCone = length(max(vec2(dx, dy), 0.0)) + min(max(dx, dy), 0.0);

  // Cylindrical coordinates across the curved cone flank.
  float nx = clamp(uv.x / max(rEdge, 0.01), -0.995, 0.995);
  float nz = sqrt(max(0.0, 1.0 - nx * nx));
  float phi = atan(nx, max(nz, 0.001));

  float spin = (U * p_turn + PLAY) * 6.2831853;

  // Turning helical chain grooves along the sloping flank + notched base great wheel.
  float helix = h * p_grooves * 6.2831853 + phi - spin;
  float grooveWave = 0.5 + 0.5 * sin(helix);
  float grooveRidge = smoothstep(0.14, 0.86, grooveWave);
  float grooveNotch = (1.0 - smoothstep(0.06, 0.32, grooveWave));
  float isBase = (1.0 - smoothstep(0.07, 0.13, h));
  float teeth = smoothstep(0.22, 0.78, 0.5 + 0.5 * sin(phi * 16.0 - spin * 2.0));

  // Climbing band of lamplight: starts at wide base (0), narrows up the flank to tip (1), wraps cleanly.
  float cyc = abs(p_turn) > 0.01 ? fract(U * abs(p_turn) + PLAY) : 0.42;
  float bandHalf = 0.12 * p_band;
  float distH = abs(h - cyc);
  float wrapH = min(distH, 1.0 - distH);
  float bandMask = 1.0 - smoothstep(bandHalf * 0.22, bandHalf * 1.48, wrapH);

  // Cylindrical specular sheen sliding across the curved brass flank as the lamp passes.
  float lampX = mix(-0.36, 0.30, cyc);
  float specCyl = pow(clamp(1.0 - abs(nx - lampX) * 1.25, 0.0, 1.0), 2.0);
  float lightBand = clamp(bandMask * (0.54 + 0.62 * specCyl), 0.0, 1.0);

  // Subtle rim highlight along top crown and base flange lip.
  float rimTop = (1.0 - smoothstep(0.0, 0.08, abs(h - 0.98))) * p_glint * 0.48;
  float rimBot = (1.0 - smoothstep(0.0, 0.05, abs(h - 0.11))) * p_glint * 0.44;
  float litTotal = clamp(lightBand + rimTop + rimBot, 0.0, 1.0);

  // Three-tone metallic shading: c0 (secondary) deep flank & groove valleys, c1 (primary) warm brass ribs, c2 (core) lamp band.
  float shade = clamp(0.24 + 0.62 * nz - 0.18 * nx, 0.0, 1.0);
  shade = mix(shade * 0.58, shade * 1.14, grooveRidge) - grooveNotch * 0.16;
  shade = mix(clamp(shade, 0.0, 1.0), mix(0.45, 1.0, teeth), isBase);
  vec3 brass = mix(c0, c1, smoothstep(0.14, 0.72, shade));

  float bandStep = EDGE > 0.2 ? litTotal : smoothstep(0.26, 0.48, litTotal);
  vec3 col = mix(brass, c2, clamp(bandStep * (0.72 + 0.26 * clamp(p_glint, 0.0, 1.6)), 0.0, 1.0));

  float bodyA = fill(dCone);
  float edgeFade = 1.0 - smoothstep(0.84, 0.99, max(abs(uv.x), abs(uv.y)));
  float glowA = EDGE * 0.44 * (0.30 + 0.70 * litTotal) * halo(max(dCone, 0.0), 0.16) * edgeFade;
  return vec4(inked(col, dCone), max(bodyA, glowA));
}`,
});

/** Narrowing curved rim-glint band and horological 4-point specular star climbing the tapered flank. */
export const taperGlint = defineShape({
  name: 'taper-glint',
  about: 'A curved specular band and four-point glint star that narrows as it climbs the sloping flank of the fusee cone.',
  params: { taper: 1, turn: 1, band: 1, glint: 1 },
  thin: '',
  glsl: `vec4 shape(vec2 uv) {
  float tNorm = clamp((p_taper - 0.35) / 1.30, 0.0, 1.0);
  float rBot = mix(0.56, 0.82, tNorm);
  float rTop = mix(0.38, 0.16, tNorm);

  float cyc = abs(p_turn) > 0.01 ? fract(U * abs(p_turn) + PLAY) : 0.42;
  // Envelope fades cleanly at the wrap seam so restart at wide base is seamless.
  float env = abs(p_turn) > 0.01 ? smoothstep(0.0, 0.10, cyc) * (1.0 - smoothstep(0.90, 1.0, cyc)) : 1.0;

  float rCur = mix(rTop, rBot, pow(1.0 - cyc, 1.32));
  float yCur = mix(-0.72, 0.72, cyc);

  // Curved highlight band spanning the cone's current width (visibly wide at base, narrow near tip).
  float nx = uv.x / max(rCur * 1.04, 0.01);
  float bow = -0.055 * (1.0 - clamp(nx * nx, 0.0, 1.0)) * (0.4 + 0.6 * rCur);
  float halfThick = (0.042 + 0.032 * p_band) * (0.55 + 0.45 * p_glint);
  float dBandY = abs(uv.y - (yCur + bow)) - halfThick;
  float dBandX = abs(uv.x) - rCur * 1.04;
  float dBand = length(max(vec2(dBandX, dBandY), 0.0)) + min(max(dBandX, dBandY), 0.0);

  // Four-point specular star glint sliding along the lit leading edge of the tapered flank.
  float starX = rCur * mix(-0.42, 0.36, cyc);
  vec2 ps = uv - vec2(starX, yCur + bow);
  float starR = (0.14 + 0.12 * p_glint) * (0.65 + 0.35 * (1.0 - cyc * 0.45));
  vec2 qa = abs(ps);
  float dStar = (sqrt(qa.x) + sqrt(qa.y));
  dStar = (dStar * dStar - starR) * 0.48;

  float dAll = min(dBand, dStar);
  float isStar = 1.0 - smoothstep(-0.02, 0.02, dStar - dBand);
  vec3 col = mix(c0, c2, smoothstep(0.0, rCur, rCur - abs(uv.x)));
  col = mix(col, c1, clamp(isStar + 0.45 * smoothstep(halfThick, 0.0, abs(uv.y - (yCur + bow))), 0.0, 1.0));

  float solidA = fillw(dAll, 0.40) * (EDGE > 0.2 ? env : step(0.16, env));
  float edgeFade = 1.0 - smoothstep(0.84, 0.99, max(abs(uv.x), abs(uv.y)));
  float haloA = EDGE * 0.60 * env * clamp(p_glint, 0.0, 1.8) * halo(max(dAll, 0.0), 0.18) * edgeFade;
  float a = max(solidA, haloA) * step(0.01, p_glint);
  // Specular light glint stays pure bright colour with no dark ink outline in flat themes.
  return vec4(col, a);
}`,
});
