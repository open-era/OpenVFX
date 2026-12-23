// Rooftop Cooking Smoke shapes: a stepped plaster parapet wall with a ribbed terracotta clay
// chimney flue behind it, plus a warm glowing fire-throat shimmer at the flue mouth.
import { defineShape } from '../core/define.ts';

const FLUE_HELPER_GLSL = `
float sdBoxFlue(vec2 p, vec2 b, float r) {
  vec2 q = abs(p) - b + vec2(r);
  return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - r;
}
`;

/**
 * Rooftop parapet wall and tapered ribbed clay chimney flue.
 * c0 = terracotta clay body & shaded parapet wall (secondary),
 * c1 = sunlit coping stone & clay collar ribs (accent),
 * c2 = warm hearth light reflected along the flue lip & parapet top (primary).
 */
export const rooftopClayFlue = defineShape({
  name: 'rooftop-clay-flue',
  about: 'A low stepped rooftop parapet wall with a tapered terracotta clay chimney flue rising behind it.',
  params: { hearth: 1, open: 1, bloom: 1 },
  thin: '',
  glsl: `${FLUE_HELPER_GLSL}
vec4 shape(vec2 uv) {
  if (p_open < 0.06) return vec4(0.0);
  float op = clamp(p_open, 0.0, 1.0);
  float ht = clamp(p_hearth, 0.2, 2.0);
  float seedA = fract(PLAY * 13.71) * 5.0;

  // All geometry anchored toward the bottom roofline (-0.58) so closing sinks cleanly into the roof!
  float base = -0.58;
  // 1. Tapered terracotta clay chimney flue standing in the centre behind the parapet.
  float shaftBot = base + 0.28 * op;
  float shaftTop = base + 1.04 * op;
  float flueT = clamp((uv.y - shaftBot) / max(shaftTop - shaftBot, 0.05), 0.0, 1.0);
  float flueW = mix(0.25, 0.17, flueT) * op;
  float dFlueShaft = max(abs(uv.x) - flueW, max(shaftBot - uv.y, uv.y - shaftTop));
  // Flared terracotta chimney lip crown + mid collar rib.
  float lipY = shaftTop - 0.01 * op;
  float ribY = shaftBot + 0.46 * op;
  float dFlueLip = sdBoxFlue(uv - vec2(0.0, lipY), vec2(0.23, 0.078) * op, 0.03 * op);
  float dFlueRib = sdBoxFlue(uv - vec2(0.0, ribY), vec2(0.225, 0.048) * op, 0.02 * op);
  float dFlue = min(dFlueShaft, min(dFlueLip, dFlueRib));

  // 2. Stepped old-town rooftop parapet wall across the foreground with coping stone cap & asymmetric steps.
  float dWall = sdBoxFlue(uv - vec2(0.0, base + 0.24 * op), vec2(0.80, 0.24) * op, 0.04 * op);
  float dCoping = sdBoxFlue(uv - vec2(0.0, base + 0.48 * op), vec2(0.84, 0.068) * op, 0.028 * op);
  float dStepL = sdBoxFlue(uv - vec2(-0.58 * op, base + 0.59 * op), vec2(0.23, 0.095) * op, 0.025 * op);
  float dStepR = sdBoxFlue(uv - vec2(0.62 * op, base + 0.56 * op), vec2(0.18, 0.065) * op, 0.025 * op);
  float dParapet = min(min(dWall, dCoping), min(dStepL, dStepR));

  float dAll = min(dFlue, dParapet);
  float allFill = fill(dAll);
  float softHalo = EDGE * 0.28 * p_bloom * min(ht, 1.6) * halo(max(dFlueLip, 0.0), 0.22 * op) * (1.0 - smoothstep(0.74, 0.96, length(uv)));
  if (allFill < 0.002 && softHalo < 0.002) return vec4(0.0);

  float flueFill = fillw(dFlue, 0.1);
  float parapetFill = fillw(dParapet, 0.1);
  float copingFill = fillw(min(dCoping, min(dStepL, dStepR)), 0.08) * parapetFill;
  float ribFill = fillw(min(dFlueLip, dFlueRib), 0.08) * flueFill;

  // Cylindrical terracotta shading on the clay flue (c0 body, c1 sunlit rib highlight, c2 warm lip glow).
  float cylShade = 0.55 + 0.45 * exp(-pow(abs((uv.x + 0.06 * op) / max(0.14 * op, 0.02)), 2.0));
  float clayTex = vnoise(vec2(uv.x * 10.0 + seedA, uv.y * 14.0));
  vec3 flueCol = c0 * (0.68 + 0.26 * cylShade + 0.12 * clayTex);
  flueCol = mix(flueCol, c1, ribFill * 0.72);
  // Warm firelight catching the upper terracotta throat.
  float mouthGlow = smoothstep(lipY - 0.22 * op, lipY + 0.04 * op, uv.y) * clamp(ht * 0.72, 0.0, 1.0);
  flueCol = mix(flueCol, c2, mouthGlow * 0.78);

  // Rooftop masonry parapet wall: plaster courses in c0, sun-warmed coping stone in c1, fire-kissed top edge in c2.
  float course = smoothstep(0.04, 0.12, abs(fract((uv.y - base) / max(0.16 * op, 0.02)) - 0.5));
  float plaster = vnoise(vec2(uv.x * 8.0 + seedA, uv.y * 8.0));
  vec3 wallCol = c0 * (0.58 + 0.22 * plaster + 0.14 * course);
  wallCol = mix(wallCol, c1 * (0.86 + 0.18 * plaster), copingFill * 0.9);
  float centerWarm = exp(-pow(abs(uv.x / max(0.4 * op, 0.05)), 2.0)) * smoothstep(base + 0.32 * op, base + 0.56 * op, uv.y);
  wallCol = mix(wallCol, c2, centerWarm * 0.54 * min(ht, 1.5));

  // Parapet sits in front of the lower chimney shaft.
  vec3 col = mix(flueCol, wallCol, parapetFill);
  float a = max(allFill, softHalo);
  vec3 finalCol = mix(c2, inked(col, dAll), clamp(allFill / max(a, 0.0001), 0.0, 1.0));
  return vec4(finalCol, clamp(a, 0.0, 1.0));
}`,
});

/**
 * Warm glowing hearth-fire throat perched inside the mouth of the clay chimney flue.
 * c0 = hot ember core (core), c1 = warm hearth flare (accent), c2 = updraft firelight aura (primary).
 */
export const flueHearthGlow = defineShape({
  name: 'flue-hearth-glow',
  about: 'A warm glowing hearth throat sitting inside the clay chimney flue lip, flickering with the cooking draft.',
  params: { hearth: 1, flicker: 0.6, open: 1, bloom: 1 },
  thin: '',
  glsl: `vec4 shape(vec2 uv) {
  if (p_open < 0.06) return vec4(0.0);
  float op = clamp(p_open, 0.0, 1.0);
  float ht = clamp(p_hearth, 0.2, 2.0);
  float fl = clamp(p_flicker, 0.0, 1.0);
  float sc = op * (0.76 + 0.24 * fl);

  // Elliptical glowing ember mouth sitting cleanly inside the clay flue lip.
  vec2 mouthUv = vec2(uv.x / max(0.46 * sc, 0.02), (uv.y + 0.04 * op) / max(0.20 * sc, 0.02));
  float dMouth = (length(mouthUv) - 1.0) * 0.26 * sc;
  float mouthFill = fillw(dMouth, 0.14);

  // Small rising tongue of hearth glow licking up from the centre of the throat.
  vec2 tongueUv = vec2(uv.x / max(0.22 * sc, 0.02), (uv.y - 0.16 * sc) / max(0.32 * sc, 0.02));
  float dTongue = (length(tongueUv) - 1.0) * 0.22 * sc;
  float tongueFill = fillw(dTongue, 0.14);

  float solidA = max(mouthFill, tongueFill);
  float softAura = EDGE * p_bloom * min(ht, 1.8) * (0.36 + 0.44 * fl) * halo(max(min(dMouth, dTongue), 0.0), 0.42 * op) * (1.0 - smoothstep(0.72, 0.98, length(uv)));

  float a = EDGE < 0.2 ? solidA : max(solidA * 0.92, softAura);
  if (a < 0.002) return vec4(0.0);

  vec3 col = mix(c2, c1, clamp(solidA * 0.85 + softAura * 0.5, 0.0, 1.0));
  col = mix(col, c0, clamp(mouthFill * (0.52 + 0.38 * fl), 0.0, 1.0));
  return vec4(col, clamp(a, 0.0, 1.0));
}`,
});
