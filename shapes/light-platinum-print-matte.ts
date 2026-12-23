// Custom shapes for light.platinum-print-matte: a deckle-edged fine-art matte platinum print sheet whose
// procedural cotton-rag tooth casts tiny directional shadows under a sweeping low raking lamp, an embossed
// plate-mark border with crisp gallery corner ticks, and a sweeping low-angle grazing lamp band.
// Every shader reads U (0..1) and p_phase (from fx.rand) for seamless looping, uses only c0/c1/c2 for colour,
// keeps generous quad margins against clipping, and converts cleanly to WGSL.
import { defineShape } from '../core/define.ts';

const PAPER_GLSL = `
float matteRoundedBox(vec2 p, vec2 b, float r) {
  vec2 q = abs(p) - b + vec2(r);
  return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - r;
}
float matteDeckleEdge(vec2 uv, float deckle, float phase) {
  // Hand-torn cotton-rag deckle wobble along the perimeter of the sheet.
  float ang = atan(uv.y, uv.x);
  float d1 = sin(ang * 11.0 + phase * 6.2831853) * 0.45
           + cos(ang * 19.0 - phase * 4.2) * 0.32
           + sin(ang * 31.0 + 1.4) * 0.23;
  return d1 * 0.024 * deckle;
}
float matteToothHeight(vec2 p, float depth, float phase) {
  // Fine tactile cotton-rag paper tooth hollows + delicate horizontal laid-paper fibres.
  vec2 sp = p * (15.0 + 7.5 * depth) + vec2(phase * 13.7, phase * 9.3);
  float coarse = vnoise(sp * 0.72);
  float tooth = vnoise(sp);
  float fine = vnoise(sp * 2.15 + vec2(5.7, 3.1));
  float laid = 0.5 + 0.5 * sin(p.y * 54.0 + coarse * 2.0);
  return (0.34 * coarse + 0.40 * tooth + 0.18 * fine + 0.08 * laid) * (0.48 + 0.72 * depth);
}
`;

export const matteToothSheet = defineShape({
  name: 'matte-tooth-sheet',
  about:
    'A deckle-edged fine-art platinum print sheet whose procedural paper tooth casts tiny directional shadows ' +
    'and sparkles with mineral grain facets as a low raking lamp sweeps smoothly across the surface.',
  params: {
    /** Base raking lamp angle in radians. */
    angle: 0.45,
    /** Relief depth and coarseness of the paper tooth grain. */
    depth: 0.8,
    /** Contrast of cast hollow shadows and grazing ridge highlights. */
    contrast: 0.85,
    /** Breadth of the sweeping raking lamp band across the sheet. */
    beam: 0.9,
    /** Deckle-edge border roughness. */
    deckle: 0.65,
    /** Whole raking sweep cycles per loop period; 0 holds steady for reduced motion. */
    wave: 1.0,
    /** Per-play random phase in 0..1. */
    phase: 0.0,
    /** Opening/closing scale envelope inside the quad (1 standing). */
    open: 1.0,
  },
  glsl: `${PAPER_GLSL}
vec4 shape(vec2 uv) {
  vec2 halfExt = vec2(0.72, 0.57) * p_open;
  float deckleWob = matteDeckleEdge(uv, p_deckle, p_phase);
  float dSheet = matteRoundedBox(uv, halfExt, 0.048 * p_open) + deckleWob;

  // Sweeping low raking lamp: angle rocks gently and illumination band glides across the sheet seamlessly.
  float sweep = sin(6.2831853 * p_wave * U);
  float sweepCos = cos(6.2831853 * p_wave * U);
  float liveAngle = p_angle + 0.62 * sweep * p_wave;
  vec2 lightDir = vec2(cos(liveAngle), sin(liveAngle));

  // Position of the raking beam centre sweeping smoothly across the matte sheet.
  float beamCenter = 0.46 * sweep * p_wave;
  float along = dot(uv, lightDir);
  float beamSpan = 0.22 + 0.28 * p_beam;
  float rakingBand = exp(-pow(abs((along - beamCenter) / max(beamSpan, 0.1)), 2.0));

  // Procedural paper tooth directional relief: sample tooth height along lightDir to cast tiny hollow shadows.
  float eps = 0.015 + 0.008 * p_depth;
  float h0 = matteToothHeight(uv, p_depth, p_phase);
  float hPlus = matteToothHeight(uv + lightDir * eps, p_depth, p_phase);
  float hMinus = matteToothHeight(uv - lightDir * eps, p_depth, p_phase);
  float slope = (hPlus - hMinus) * (2.2 + 2.6 * p_contrast);

  // Tiny crisp shadows inside hollows facing away from the lamp; velvety mineral facets on crests catching it.
  float hollowShadow = clamp(-slope * (0.58 + 0.65 * rakingBand), 0.0, 1.0);
  float ridgeLit = clamp(slope * (0.45 + 0.92 * rakingBand), 0.0, 1.0);
  float facet = smoothstep(0.66 - 0.12 * p_contrast, 0.94, h0) * rakingBand * (0.52 + 0.48 * abs(sweepCos));

  // Inner embossed platinum print plate zone with a soft archival horizon tonal gradient inside the matte border.
  float dPlate = matteRoundedBox(uv, halfExt * vec2(0.80, 0.76), 0.022 * p_open);
  float inPlate = 1.0 - smoothstep(-0.02, 0.02, dPlate);
  float printHorizon = smoothstep(-0.36, 0.34, uv.y + 0.08 * sin(uv.x * 3.8 + p_phase * 6.2831853));
  float plateTone = mix(0.24, 0.64, printHorizon);

  // Rich three-role tonal palette:
  // c1 = deep matte shadow hollows & rich print mid-darks, c0 = dove-matte rag border & lit paper tooth, c2 = raking specular sheen & sparkling mineral crests.
  float marginTone = 0.54 + 0.28 * rakingBand;
  float fieldTone = mix(marginTone, plateTone + 0.26 * rakingBand, inPlate);
  vec3 col = mix(c1, c0, clamp(fieldTone - 0.48 * hollowShadow + 0.36 * ridgeLit, 0.0, 1.0));

  // Cast shadow bevel on the edge facing away from the low lamp gives genuine paper-sheet thickness.
  float bevelShadow = smoothstep(-0.14, 0.0, dSheet) * clamp(-dot(normalize(uv + vec2(1e-4)), lightDir) * 0.5 + 0.5, 0.0, 1.0);
  col = mix(col, c1, clamp(bevelShadow * 0.52 + hollowShadow * 0.42 * p_contrast, 0.0, 0.84));

  // Grazing highlight sheen and sparkling mineral tooth facets in c2 (accent), kept delicate so tones never blow out.
  col = mix(col, c2, clamp(ridgeLit * 0.46 * rakingBand + facet * 0.68, 0.0, 0.92));

  float bodyA = fillw(dSheet, 0.22);
  float edgeGuard = (1.0 - smoothstep(0.78, 0.96, abs(uv.x))) * (1.0 - smoothstep(0.76, 0.96, abs(uv.y)));
  float haloA = EDGE * 0.40 * (0.45 + 0.55 * rakingBand) * halo(max(dSheet, 0.0), 0.13) * edgeGuard;
  float a = max(bodyA, haloA);
  vec3 finalRgb = mix(c0, inked(col, dSheet), clamp(bodyA / max(a, 1e-4), 0.0, 1.0));
  return vec4(finalRgb, a);
}`,
});

export const printPlateFrame = defineShape({
  name: 'print-plate-frame',
  about:
    'An embossed fine-art print plate-mark border and crisp L-shaped gallery corner marks catching directional raking light.',
  params: {
    /** Base raking lamp angle in radians. */
    angle: 0.45,
    /** Stroke half-width of the embossed plate-mark border in UV units; 0 hides cleanly on flat themes. */
    width: 0.014,
    /** Whole sweep cycles per loop period; 0 holds steady for reduced motion. */
    wave: 1.0,
    /** Sheet scale envelope inside the quad. */
    open: 1.0,
  },
  glsl: `${PAPER_GLSL}
vec4 shape(vec2 uv) {
  vec2 plateExt = vec2(0.575, 0.435) * p_open;
  float dBox = abs(matteRoundedBox(uv, plateExt, 0.018 * p_open));

  // Crisp L-shaped gallery crop corners framed neatly outside the embossed plate-mark (no crossing plus-marks).
  vec2 q = abs(uv);
  vec2 cPos = plateExt + vec2(0.055 * p_open);
  float arm = 0.058 * p_open;
  float segH = max(abs(q.y - cPos.y), max(q.x - cPos.x, (cPos.x - arm) - q.x));
  float segV = max(abs(q.x - cPos.x), max(q.y - cPos.y, (cPos.y - arm) - q.y));
  float dLine = min(dBox, min(segH, segV));

  float sweep = sin(6.2831853 * p_wave * U);
  float liveAngle = p_angle + 0.62 * sweep * p_wave;
  vec2 lightDir = vec2(cos(liveAngle), sin(liveAngle));
  float catchLight = clamp(0.5 + 0.5 * dot(normalize(uv + vec2(1e-4)), lightDir), 0.0, 1.0);

  float px = max(PIXEL, 0.7071 * length(fwidth(uv)));
  float vis = step(0.55 * px, p_width);
  float w = max(p_width, 0.65 * PIXEL);

  float lineA = stroke(dLine, w) * vis;
  float edgeGuard = (1.0 - smoothstep(0.78, 0.96, abs(uv.x))) * (1.0 - smoothstep(0.76, 0.96, abs(uv.y)));
  float glowA = EDGE * 0.52 * (0.4 + 0.6 * catchLight) * halo(max(dLine - w, 0.0), 0.065) * vis * edgeGuard;
  float a = max(lineA, glowA);

  vec3 col = mix(c2, c0, 0.35 + 0.65 * catchLight);
  col = mix(col, c1, smoothstep(0.52, 0.96, catchLight) * 0.78);
  return vec4(col, a);
}`,
});

export const rakingLamp = defineShape({
  name: 'raking-lamp',
  about:
    'A low-angle grazing lamp beam sweeping smoothly across the matte paper sheet, with parallel light sheen bands.',
  params: {
    /** Base raking lamp angle in radians. */
    angle: 0.45,
    /** Breadth of the sweeping light band in UV units; 0 hides cleanly on flat themes. */
    beam: 0.30,
    /** Whole sweep cycles per loop period; 0 holds steady for reduced motion. */
    wave: 1.0,
    /** Sheet clip envelope inside the quad. */
    open: 1.0,
  },
  glsl: `${PAPER_GLSL}
vec4 shape(vec2 uv) {
  vec2 clipExt = vec2(0.70, 0.55) * p_open;
  float dClip = matteRoundedBox(uv, clipExt, 0.045 * p_open);

  float sweep = sin(6.2831853 * p_wave * U);
  float liveAngle = p_angle + 0.62 * sweep * p_wave;
  vec2 lightDir = vec2(cos(liveAngle), sin(liveAngle));
  float along = dot(uv, lightDir);
  float beamCenter = 0.46 * sweep * p_wave;

  // Primary sweeping grazing sheen bar + delicate companion specular stripe.
  float mainW = p_beam * 0.42;
  float subW = p_beam * 0.12;
  float dMain = abs(along - beamCenter) - mainW;
  float dSub = abs(along - (beamCenter + mainW * 1.72)) - subW;
  float dBands = max(min(dMain, dSub), dClip);

  float px = max(PIXEL, 0.7071 * length(fwidth(uv)));
  float vis = step(0.65 * px, p_beam * 0.25);

  // Soft themes draw a silky grazing light wash; flat themes draw crisp diagonal sheen bars with zero ghosts.
  float flatMask = step(EDGE, 0.2);
  float bandA = fillw(dBands, 0.24) * vis * (0.30 + 0.62 * flatMask);
  float softWash = EDGE * 0.56 * exp(-pow(abs((along - beamCenter) / max(p_beam * 0.72, 0.06)), 2.0)) * fillw(dClip, 0.25) * vis;
  float a = max(bandA, softWash);

  float hotCore = exp(-pow(abs((along - beamCenter) / max(p_beam * 0.26, 0.03)), 2.0));
  vec3 col = mix(c2, c0, 0.52);
  col = mix(col, c1, clamp(hotCore * 0.80, 0.0, 1.0));
  return vec4(col, a);
}`,
});
