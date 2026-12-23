// Custom WGSL-portable shapes for light.fruit-bowl-sunlight-sparkle:
// a footed glazed ceramic tazza with nestled fruit silhouettes, the crawling morning-light rim band,
// and the slanting kitchen-window sunbeam shaft.
import { defineShape } from '../core/define.ts';

/**
 * A classical footed tazza fruit dish seen from an elevated still-life angle:
 * shallow elliptical bowl, turned pedestal stem with decorative knop, flared circular foot,
 * and three glossy fruit silhouettes nestled in the basin catching the moving morning light.
 */
export const tazzaVessel = defineShape({
  name: 'tazza-vessel',
  about: 'A footed ceramic tazza fruit bowl with nestled fruit silhouettes lit by a crawling sun angle.',
  thin: '',
  params: {
    angle: 0,
    glaze: 0.75,
    bloom: 0.4,
  },
  glsl: `float sdEllipseApprox(vec2 p, vec2 r) {
  vec2 e = p / max(r, vec2(1e-4));
  float k0 = length(e);
  float k1 = length(e / max(r, vec2(1e-4)));
  return k0 * (k0 - 1.0) / max(k1, 1e-4);
}

float sdFrustumTazza(vec2 p, float y0, float y1, float r0, float r1) {
  vec2 q = vec2(abs(p.x), p.y);
  vec2 a = vec2(r0, y0);
  vec2 b = vec2(r1, y1);
  vec2 ba = b - a;
  vec2 pa = q - a;
  float h = clamp(dot(pa, ba) / max(dot(ba, ba), 1e-5), 0.0, 1.0);
  float dSide = length(pa - ba * h);
  float dTop = length(vec2(max(q.x - r1, 0.0), q.y - y1));
  float dBot = length(vec2(max(q.x - r0, 0.0), q.y - y0));
  float d = min(dSide, min(dTop, dBot));
  float ry = mix(r0, r1, clamp((q.y - y0) / max(y1 - y0, 1e-5), 0.0, 1.0));
  float sgn = (q.y >= y0 && q.y <= y1 && q.x <= ry) ? -1.0 : 1.0;
  return d * sgn;
}

vec4 shape(vec2 uv) {
  vec2 q = vec2(uv.x * ASPECT, uv.y);
  float flatStyle = step(EDGE, 0.2);

  // Rim ellipse: center (0, 0.24), semi-axes (0.94, 0.26).
  vec2 rimC = vec2(0.0, 0.24);
  vec2 rimR = vec2(0.94, 0.26);
  float dRimOval = sdEllipseApprox(q - rimC, rimR);

  // Shallow curved bowl body beneath the rim (from y = 0.24 down to y = -0.22).
  float dBowlUpper = sdFrustumTazza(q, -0.02, 0.24, 0.72, 0.94);
  float dBowlLower = sdFrustumTazza(q, -0.22, -0.01, 0.22, 0.72);
  float dBowl = min(dRimOval, min(dBowlUpper, dBowlLower));

  // Turned pedestal stem with decorative knop ring and flared circular foot.
  float dStemTop = sdFrustumTazza(q, -0.36, -0.20, 0.13, 0.22);
  float dKnop = sdEllipseApprox(q - vec2(0.0, -0.38), vec2(0.22, 0.068));
  float dStemBot = sdFrustumTazza(q, -0.58, -0.40, 0.20, 0.13);
  float dFoot = sdFrustumTazza(q, -0.71, -0.56, 0.50, 0.22);
  float dFootBase = sdEllipseApprox(q - vec2(0.0, -0.70), vec2(0.50, 0.085));
  float dStand = min(min(dStemTop, dKnop), min(dStemBot, min(dFoot, dFootBase)));

  // Three still-life fruit silhouettes nestled inside the shallow basin (pomelo, pear, lime).
  float dFruit1 = length(q - vec2(-0.26, 0.35)) - 0.24;
  float dFruit2 = sdEllipseApprox(q - vec2(0.24, 0.33), vec2(0.22, 0.19));
  float dFruit3 = length(q - vec2(0.01, 0.26)) - 0.19;
  float dFruits = min(min(dFruit1, dFruit2), dFruit3);
  // Clip fruit bottoms cleanly behind the front lip of the tazza.
  float frontLipY = rimC.y - rimR.y * sqrt(max(0.0, 1.0 - clamp((q.x / rimR.x) * (q.x / rimR.x), 0.0, 1.0)));
  float dFruitVis = max(dFruits, frontLipY - q.y - 0.015);

  float dAll = min(min(dBowl, dStand), dFruitVis);

  // Moving light direction matching the sun crawling around the rim.
  vec2 sunDir = vec2(cos(p_angle), sin(p_angle));
  float nx = clamp(q.x / 0.85, -1.0, 1.0);
  float litSide = 0.5 + 0.5 * clamp(nx * (0.45 + 0.55 * sunDir.x) + (q.y + 0.2) * 0.25, -1.0, 1.0);

  // Base porcelain/ceramic glaze shading: deep c1 shadow to warm c0 body.
  float lit = mix(smoothstep(0.18, 0.82, litSide), step(0.42, litSide), flatStyle);
  vec3 rgb = mix(c1, c0, 0.26 + 0.70 * lit);

  // Interior basin shadow inside the rim ellipse (darker recessed interior behind front lip).
  float inBasin = fillw(dRimOval + 0.045, 0.35);
  rgb = mix(rgb, c1, inBasin * 0.72);

  // Nestled fruit silhouettes shaded warmly in c1/c0 with small crisp c2 sun-grazed highlights.
  float fruitCov = fillw(dFruitVis, 0.45);
  float fSpec1 = 1.0 - smoothstep(0.03, 0.14, length(q - (vec2(-0.26, 0.35) + vec2(0.08 * sunDir.x, 0.10))));
  float fSpec2 = 1.0 - smoothstep(0.03, 0.12, length(q - (vec2(0.24, 0.33) + vec2(0.08 * sunDir.x, 0.09))));
  float fSpec3 = 1.0 - smoothstep(0.025, 0.11, length(q - (vec2(0.01, 0.26) + vec2(0.06 * sunDir.x, 0.08))));
  float fSpec = clamp(max(fSpec1, max(fSpec2, fSpec3)), 0.0, 1.0);
  vec3 fruitBase = mix(c1, c0, 0.48 + 0.34 * lit);
  vec3 fruitRgb = mix(fruitBase, c2, mix(fSpec * 0.75, step(0.45, fSpec) * 0.80, flatStyle));
  rgb = mix(rgb, fruitRgb, fruitCov);

  // Subtle ceramic rim lip edge so the bright crawling sunBand pops dramatically over it.
  float dLipLine = abs(dRimOval) - mix(0.026, 0.032, flatStyle);
  float lipCov = fillw(dLipLine, 0.30);
  rgb = mix(rgb, c0, lipCov * (0.35 + 0.25 * p_glaze));

  // Decorative turned glaze band on the knop and foot rim.
  float footBand = 1.0 - smoothstep(0.015, 0.036, abs(q.y + 0.38));
  float footLip = 1.0 - smoothstep(0.015, 0.036, abs(q.y + 0.69));
  rgb = mix(rgb, c2, max(footBand, footLip) * 0.48 * (1.0 - fruitCov));

  float cov = fillw(dAll, 0.55);
  float edgeFade = (1.0 - smoothstep(0.84, 0.98, abs(uv.x))) * (1.0 - smoothstep(0.84, 0.98, abs(uv.y)));
  float glowA = EDGE * 0.28 * p_bloom * halo(max(dAll, 0.0), 0.14) * edgeFade;
  float a = max(cov, glowA);
  vec3 outRgb = mix(c2, inked(rgb, dAll), smoothstep(0.0, 0.35, cov));
  return vec4(outRgb, a);
}`,
});

/**
 * The bright, thin band of morning light crawling along the lip of the tazza:
 * an illuminated elliptical rim arc brightest at its leading edge (c0), warming into c1/c2 behind it,
 * crowned with a crisp 4-point specular sun-glint star riding the leading lip.
 */
export const tazzaRimBand = defineShape({
  name: 'tazza-rim-band',
  about: 'A thin morning-light band and specular star sliding around an elliptical tazza rim.',
  thin: 'width',
  params: {
    angle: 0,
    width: 0.095,
    arc: 1.5,
    bloom: 0.9,
  },
  glsl: `vec4 shape(vec2 uv) {
  vec2 q = vec2(uv.x * ASPECT, uv.y);
  float flatStyle = step(EDGE, 0.2);

  // Ellipse semi-axes in metric q coordinates (sized to match tazzaVessel lip inside this quad).
  vec2 rad = vec2(ASPECT * 0.735, 0.465);
  vec2 e = q / max(rad, vec2(1e-4));
  float k0 = length(e);
  float k1 = length(e / max(rad, vec2(1e-4)));
  float dEll = k0 * (k0 - 1.0) / max(k1, 1e-4);

  // Angular position around the lip relative to the crawling sun angle.
  float phi = atan(e.y, e.x);
  float behind = mod(p_angle - phi + 6.2831853, 6.2831853);
  float ahead = 6.2831853 - behind;

  float span = max(0.35, p_arc);
  float leadFade = 1.0 - smoothstep(0.0, 0.30, ahead);
  float tailT = clamp(1.0 - behind / span, 0.0, 1.0);
  float along = max(leadFade, pow(tailT, 1.35));
  float inSpan = step(behind, span) + step(ahead, 0.30);
  along *= clamp(inSpan, 0.0, 1.0);

  // Taper width cleanly along the trailing wake so flat themes have zero ghosting.
  float bandW = max(0.018, p_width * mix(0.95, 1.35, flatStyle)) * (0.24 + 0.76 * along);
  float dBand = abs(dEll) - bandW * 0.5;
  float maskBand = mix(smoothstep(0.04, 0.22, along), step(0.16, along), flatStyle);
  float bandCov = fillw(dBand, 0.32) * maskBand;

  // Bold crisp 4-point morning sun glint star riding at the hot crest of the band.
  vec2 headPos = vec2(rad.x * cos(p_angle), rad.y * sin(p_angle));
  vec2 dp = abs(q - headPos);
  float starR = max(0.14, p_width * mix(3.1, 3.6, flatStyle));
  float starT = max(0.036, p_width * mix(0.72, 0.92, flatStyle));
  float dH = (dp.x / (starR * 1.30) + dp.y / starT - 1.0) * starT;
  float dV = (dp.x / starT + dp.y / starR - 1.0) * starT;
  float dStar = min(dH, dV);
  float starCov = fillw(dStar, 0.32);

  float edgeFade = (1.0 - smoothstep(0.80, 0.98, abs(uv.x))) * (1.0 - smoothstep(0.76, 0.98, abs(uv.y)));
  float softGlow = EDGE * 0.62 * p_bloom * max(along * halo(max(dBand, 0.0), 0.16), halo(max(dStar, 0.0), 0.22)) * edgeFade;

  // Colour along the crawling band: hot c0 crest -> vivid c2 shimmer -> warm c1 trailing glow.
  vec3 bandRgb = mix(c1, c2, smoothstep(0.12, 0.60, along));
  bandRgb = mix(bandRgb, c0, smoothstep(0.55, 0.92, along));
  vec3 starRgb = mix(c2, c0, smoothstep(0.0, 0.55, starCov));
  vec3 rgb = mix(bandRgb, starRgb, starCov);

  float cov = max(bandCov, starCov);
  float a = max(cov, softGlow);
  if (flatStyle > 0.5) {
    float dSolid = bandCov > 0.5 ? min(dBand, dStar) : dStar;
    rgb = inked(rgb, dSolid);
    a = cov;
  }
  return vec4(rgb, a);
}`,
});

/**
 * A slanting shaft of morning sunlight descending from above onto the tazza rim.
 * Soft themes draw a feathered kitchen-window shaft; flat themes draw crisp tapered light diamonds
 * hovering in the air above the fruit so they never look like rigid sticks poking out of the bowl.
 */
export const tazzaSunbeam = defineShape({
  name: 'tazza-sunbeam',
  about: 'A slanting diagonal shaft of morning window light falling from above onto a fruit bowl.',
  thin: 'width',
  params: {
    tilt: 0.42,
    width: 0.48,
    drift: 0,
    bloom: 0.8,
  },
  glsl: `vec4 shape(vec2 uv) {
  vec2 q = vec2(uv.x * ASPECT, uv.y);
  float flatStyle = step(EDGE, 0.2);

  // Rotate coordinates by the morning sun tilt angle.
  vec2 p = rot2(p_tilt) * (q - vec2(p_drift * 0.24, 0.0));
  float wMain = max(0.05, p_width * 0.44);
  float wSub = wMain * 0.45;

  // Soft vertical and quad-border falloff so beam ends feather naturally and never clip on quad edges.
  float endFade = (1.0 - smoothstep(0.34, 0.96, abs(uv.y))) * (1.0 - smoothstep(0.50, 0.96, abs(uv.x)));
  float softCov = (1.0 - smoothstep(-wMain * 0.15, wMain * 0.90, abs(p.x))) * 0.56;
  float subCov = (1.0 - smoothstep(-wSub * 0.15, wSub * 0.95, abs(p.x - wMain * 1.55))) * 0.34;
  float softA = clamp(softCov + subCov, 0.0, 1.0) * endFade * p_bloom;

  vec3 rgb = mix(c1, c0, smoothstep(-0.6, 0.6, p.y));
  if (flatStyle > 0.5) {
    // Pure bright un-inked diagonal cel light shafts hovering above the fruit (never dark needles).
    float w1 = max(0.055, p_width * 0.16);
    float h1 = 0.42;
    vec2 a1 = abs(p - vec2(-0.08, 0.34));
    float dF1 = (a1.x / w1 + a1.y / h1 - 1.0) * w1;

    float w2 = max(0.038, p_width * 0.105);
    float h2 = 0.30;
    vec2 a2 = abs(p - vec2(0.32, 0.40));
    float dF2 = (a2.x / w2 + a2.y / h2 - 1.0) * w2;

    float dF = min(dF1, dF2);
    float cF = fillw(dF, 0.35) * step(abs(uv.x), 0.88) * step(abs(uv.y), 0.88);
    return vec4(rgb, cF);
  }
  return vec4(rgb, softA);
}`,
});
