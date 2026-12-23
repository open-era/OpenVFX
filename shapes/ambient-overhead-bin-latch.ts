import { defineShape } from '../core/define.ts';

/**
 * Side-profile airliner overhead luggage bin housing with curved fuselage shell, lower baggage shelf,
 * overhead cabin LED valance strip, and a crisp opening shadow seam beneath the lifting lid.
 * c0: outer cabin housing frame, c1: recessed dark interior bin bay & shadow seam, c2: overhead cabin LED strip & hinge rim.
 */
export const binHousing = defineShape({
  name: 'bin-housing',
  about: 'A side-profile airliner overhead bin housing frame with overhead LED strip, recessed bay and opening shadow seam.',
  thin: '',
  params: {
    open: 0,
    glow: 0.9,
    bloom: 1,
  },
  glsl: `float sdBox(vec2 p, vec2 b, float r) {
  vec2 q = abs(p) - b + r;
  return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - r;
}

float sdSeg(vec2 p, vec2 a, vec2 b, float r0, float r1) {
  vec2 pa = p - a;
  vec2 ba = b - a;
  float h = clamp(dot(pa, ba) / max(dot(ba, ba), 1e-5), 0.0, 1.0);
  return length(pa - ba * h) - mix(r0, r1, h);
}

vec4 shape(vec2 uv) {
  // Back cabin bulkhead wall (left), curved top fuselage ceiling valance, and projecting lower baggage shelf lip.
  float backWall = sdBox(uv - vec2(-0.50, -0.02), vec2(0.18, 0.42), 0.08);
  float topRoof = sdSeg(uv, vec2(-0.56, 0.34), vec2(0.16, 0.38), 0.10, 0.09);
  float botShelf = sdSeg(uv, vec2(-0.56, -0.38), vec2(0.58, -0.38), 0.09, 0.075);
  // Recessed interior bay backdrop behind the telescoping gas strut.
  float bayBack = sdBox(uv - vec2(-0.04, -0.04), vec2(0.50, 0.34), 0.08);
  // Hinge boss knuckle at (-0.42, 0.24) and strut anchor lug at (-0.34, -0.26).
  float hingePin = length(uv - vec2(-0.42, 0.24)) - 0.11;

  float frameD = min(min(backWall, topRoof), min(botShelf, hingePin));
  float d = min(frameD, bayBack);
  float cov = fillw(d, 0.44);

  // Overhead cabin LED strip tucked along the top valance edge.
  float ledBar = sdSeg(uv, vec2(-0.48, 0.36), vec2(0.12, 0.38), 0.046, 0.046);
  float ledMask = fillw(ledBar, 0.45);
  float ledGlow = EDGE * 0.46 * p_bloom * clamp(p_glow, 0.2, 1.6) * halo(max(ledBar, 0.0), 0.18);
  float a = max(cov, ledGlow);

  float isFrame = fillw(frameD, 0.45);
  // Opening interior bay: deeper recessed pocket so the bright gas strut reads in sharp contrast!
  float openAmt = clamp(p_open, 0.0, 1.0);
  float bayLight = smoothstep(-0.36, 0.32, uv.y) * openAmt * clamp(p_glow, 0.2, 1.5);
  vec3 bayCol = mix(c1 * 0.62, mix(c1, c2, 0.38), clamp(bayLight * 0.55, 0.0, 0.55));
  // Thin crisp shadow line opening right above the lower shelf lip beneath the lifting lid.
  float seamLine = (1.0 - smoothstep(0.01, 0.055, abs(uv.y - (-0.28 + 0.03 * openAmt)))) * step(-0.34, uv.x) * step(uv.x, 0.52);
  bayCol = mix(bayCol, c1 * 0.32, seamLine * (0.35 + 0.65 * openAmt));

  // Crisp cabin shell frame shading.
  vec3 frameCol = mix(c0, mix(c0, c2, 0.25), clamp(0.45 + uv.y * 0.75, 0.0, 1.0));
  vec3 col = mix(bayCol, frameCol, isFrame);

  // Bright overhead cabin LED valance & hinge pin highlight.
  float pinMask = (1.0 - smoothstep(0.035, 0.095, length(uv - vec2(-0.42, 0.24))));
  col = mix(col, c2, clamp(ledMask * 0.94 + pinMask * 0.62, 0.0, 1.0));

  vec3 haloCol = mix(c2, c0, 0.35);
  return vec4(mix(haloCol, inked(col, d), cov), a);
}`,
});

/**
 * Contoured aircraft overhead bin door panel that pivots around its left hinge (-0.58, 0.0) into an open arc.
 * c0: contoured outer panel face, c1: recessed underside shadow bevel, c2: latch handle & leading-edge catch glint.
 */
export const binLid = defineShape({
  name: 'bin-lid',
  about: 'A contoured overhead bin lid panel with recessed shadow edge and metallic latch handle.',
  thin: '',
  params: {
    glint: 0,
    bloom: 1,
  },
  glsl: `float sdSeg(vec2 p, vec2 a, vec2 b, float r0, float r1) {
  vec2 pa = p - a;
  vec2 ba = b - a;
  float h = clamp(dot(pa, ba) / max(dot(ba, ba), 1e-5), 0.0, 1.0);
  return length(pa - ba * h) - mix(r0, r1, h);
}

vec4 shape(vec2 uv) {
  // Hinge pivot sits at (-0.58, 0.0) in local uv; contoured bin door curves gently out to the latch lip at (+0.58, -0.05).
  float arch = 0.095 * sin(clamp((uv.x + 0.58) / 1.16, 0.0, 1.0) * 3.14159265);
  vec2 p = vec2(uv.x, uv.y - arch);
  float panel = sdSeg(p, vec2(-0.58, 0.0), vec2(0.58, -0.04), 0.115, 0.135);
  // Crisp curved latch handle grip tucked near the outer right lip.
  float latch = sdSeg(uv, vec2(0.30, -0.11), vec2(0.54, -0.11), 0.072, 0.065);
  // Rounded hinge knuckle at the left pivot.
  float knuckle = length(uv - vec2(-0.58, 0.0)) - 0.13;

  float d = min(min(panel, latch), knuckle);
  float cov = fillw(d, 0.44);
  float glowA = EDGE * 0.36 * p_bloom * halo(max(d, 0.0), 0.12);
  float a = max(cov, glowA);

  // Crisp top contour highlight + thin underside shadow bevel line.
  float underBevel = (1.0 - smoothstep(-0.11, 0.02, p.y));
  float topRim = smoothstep(0.02, 0.12, p.y);
  vec3 col = mix(c0, c1, underBevel * 0.68);
  col = mix(col, c2, topRim * 0.30);

  // Highlight the latch handle & flash a crisp glint when the catch releases.
  float latchMask = fillw(latch, 0.45);
  float pinMask = (1.0 - smoothstep(0.035, 0.095, length(uv - vec2(-0.58, 0.0))));
  col = mix(col, c2, clamp(latchMask * (0.76 + 0.24 * p_glint) + pinMask * 0.58, 0.0, 1.0));

  vec3 haloCol = mix(c0, c2, 0.4);
  return vec4(mix(haloCol, inked(col, d), cov), a);
}`,
});
