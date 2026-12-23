import { defineShape } from '../core/index.ts';

/**
 * Sculpted harmonic lyre shader shared by the luminous voice, its inverted dark-ink
 * shadow twin, and the faint trailing echo outlines.
 *
 * Modes (`mode` param):
 * - 0: luminous lyre (c0=primary frame, c1=core strings & cavity hum, c2=accent ornaments)
 * - 1: shadow twin (c0=secondary dark-ink body, c1=accent negative rim, c2=primary counter-strings)
 * - 2: faint echo outline (c0=accent hollow contour, c1=primary ghost strings)
 */
export const counterLyre = defineShape({
  name: 'counter-lyre',
  about: 'Sculpted five-string harmonic lyre drawn as a luminous voice, an inverted dark-ink shadow twin, or a faint trailing echo outline.',
  params: {
    mode: 0,
    ink: 1,
    hum: 1,
    phase: 0,
    solid: 0,
  },
  glsl: `vec4 shape(vec2 uv) {
  float S = step(0.5, p_solid);
  float inkAmt = clamp(p_ink, 0.25, 2.0);
  float inkMix = clamp((inkAmt - 0.3) / 1.55, 0.0, 1.0);
  float humAmt = clamp(p_hum, 0.1, 2.2);

  // Padded coordinates so soft outer resonance glows never clip the quad border.
  vec2 q = uv * 1.36;
  float ax = abs(q.x);

  // 1. Sculpted rounded soundbox at the base of the lyre (q.y in [-0.58, -0.24])
  float boxT = clamp((q.y + 0.58) / 0.34, 0.0, 1.0);
  float boxHalfW = mix(0.24, 0.36, smoothstep(0.0, 1.0, boxT));
  vec2 bq = vec2(ax, abs(q.y + 0.41));
  vec2 bd = bq - vec2(boxHalfW - 0.055, 0.105);
  float soundboxD = length(max(bd, 0.0)) + min(max(bd.x, bd.y), 0.0) - 0.062;

  // 2. Twin gracefully curved lyre horns sweeping outward then back toward the yoke
  float hy = clamp(q.y, -0.28, 0.53);
  float ht = (hy + 0.28) / 0.81;
  float hornX = 0.305 + 0.135 * sin(ht * 3.14159) + 0.055 * ht + 0.042 * ht * ht * ht;
  float hornThick = mix(0.064, 0.040, ht);
  float hornD = length(vec2(ax - hornX, q.y - hy)) - hornThick;

  // Scrolled finial tips crowning the twin horns
  float finialD = length(vec2(ax - 0.415, q.y - 0.535)) - 0.054;

  // 3. Arched upper crossbar (yoke) bridging the two horns
  float yx = clamp(q.x, -0.44, 0.44);
  float yokeY = 0.405 + 0.036 * cos((yx / 0.44) * 1.5708);
  float yokeD = length(vec2(q.x - yx, q.y - yokeY)) - 0.036;

  // Combined lyre frame SDF
  float frameD = min(min(soundboxD, hornD), min(yokeD, finialD));

  // Soundbox decorative rosette medallion & lower bridge bar
  float rosetteR = length(vec2(q.x, q.y + 0.415));
  float rosetteRingD = abs(rosetteR - 0.088) - 0.020;
  float bridgeD = length(vec2(q.x - clamp(q.x, -0.23, 0.23), q.y + 0.27)) - 0.020;

  // 4. Five vibrating harp strings spanning from the lower bridge to the arched yoke
  float strSpan = clamp((q.y + 0.27) / 0.68, 0.0, 1.0);
  float inStrY = step(-0.27, q.y) * step(q.y, 0.425);
  float strEnv = sin(strSpan * 3.14159);
  float strD = 10.0;
  float pegD = 10.0;
  for (int k = 0; k < 5; k++) {
    float fk = float(k) - 2.0;
    float sx = fk * 0.105;
    float vib = sin(p_phase * (6.28318 + float(k) * 1.45) + float(k) * 1.25) * 0.022 * humAmt * strEnv;
    float sd = length(vec2(q.x - (sx + vib), q.y - clamp(q.y, -0.27, 0.415)));
    strD = min(strD, sd);
    float py = 0.405 + 0.036 * cos((sx / 0.44) * 1.5708);
    pegD = min(pegD, length(vec2(q.x - sx, q.y - py)) - 0.024);
  }

  // Open harp cavity mask for harmonic string glow
  float cavityW = 0.30 + 0.10 * sin(strSpan * 3.14159);
  float cavityMask = smoothstep(cavityW + 0.05, cavityW - 0.08, ax) * smoothstep(-0.30, -0.18, q.y) * (1.0 - smoothstep(0.34, 0.45, q.y));

  float aa = mix(max(0.014, PIXEL * 1.6), 0.004, S);
  float edgeFade = (1.0 - smoothstep(0.62, 0.96, length(uv)));

  vec3 col = vec3(0.0);
  float a = 0.0;

  if (p_mode < 0.5) {
    // ---- MODE 0: LUMINOUS LYRE (c0=primary, c1=core, c2=accent) ----
    float frameFill = smoothstep(aa, -aa, frameD);
    float innerHighlight = (1.0 - smoothstep(-0.042, -0.008, frameD));
    float stringW = mix(0.014 + 0.006 * humAmt, 0.022 + 0.004 * humAmt, S);
    float strFill = smoothstep(stringW + aa, stringW - aa, strD) * inStrY;
    float strGlow = exp(-strD * strD / (0.0022 * (0.7 + 0.55 * humAmt))) * inStrY * (1.0 - S) * 0.72;
    float ornament = max(
      smoothstep(aa, -aa, rosetteRingD),
      max(smoothstep(aa, -aa, pegD), smoothstep(aa, -aa, finialD + 0.014))
    );
    float bridgeFill = smoothstep(aa, -aa, bridgeD);
    float holeDark = (1.0 - smoothstep(0.045, 0.068, rosetteR));

    float cavityGlow = cavityMask * (0.16 + 0.24 * humAmt) * (1.0 - S) * edgeFade;
    float outerHalo = exp(-max(frameD, 0.0) * 7.8) * (0.34 + 0.16 * humAmt) * (1.0 - S) * edgeFade;

    if (S > 0.5) {
      vec3 bodyCol = mix(c0, mix(c0, c1, 0.45), step(0.45, innerHighlight));
      bodyCol = mix(bodyCol, c0 * 0.55, holeDark * frameFill);
      bodyCol = mix(bodyCol, c2, max(ornament, bridgeFill * 0.75));
      float strOn = step(0.5, strFill);
      float shapeD = min(frameD, strD - stringW + (1.0 - inStrY) * 2.0);
      vec3 baseCol = mix(c1, bodyCol, frameFill);
      baseCol = mix(baseCol, c1, strOn * (1.0 - frameFill * 0.6));
      col = inked(baseCol, frameD);
      a = max(fill(frameD), strOn);
    } else {
      vec3 bodyCol = mix(c0, mix(c0, c1, 0.55), innerHighlight * 0.78);
      bodyCol = mix(bodyCol, c0 * 0.42, holeDark * 0.8);
      bodyCol = mix(bodyCol, c2, clamp(ornament * 0.92 + bridgeFill * 0.55, 0.0, 1.0));
      vec3 glowCol = mix(c0, c2, 0.42) * outerHalo + mix(c1, c0, 0.35) * (cavityGlow + strGlow);
      float solidA = clamp(frameFill + strFill * 0.95, 0.0, 1.0);
      vec3 solidCol = mix(c1, bodyCol, frameFill);
      solidCol = mix(solidCol, c1, strFill * 0.85);
      col = solidCol * solidA + glowCol * (1.0 - solidA * 0.65);
      a = clamp(solidA + outerHalo * 0.82 + cavityGlow * 0.72 + strGlow * 0.85, 0.0, 1.0);
    }
  } else if (p_mode < 1.5) {
    // ---- MODE 1: SHADOW TWIN (c0=secondary ink, c1=accent negative rim, c2=primary counter-strings) ----
    float frameFill = smoothstep(aa, -aa, frameD);
    float rimWidth = mix(0.015 + 0.008 * inkMix, 0.020 + 0.006 * inkMix, S);
    float rimBand = smoothstep(rimWidth + aa, rimWidth - aa, abs(frameD));
    float stringW = mix(0.013 + 0.005 * humAmt, 0.020 + 0.004 * humAmt, S);
    float strFill = smoothstep(stringW + aa, stringW - aa, strD) * inStrY;
    float ornament = max(
      smoothstep(aa, -aa, rosetteRingD),
      max(smoothstep(aa, -aa, pegD), smoothstep(aa, -aa, bridgeD))
    );

    // Richly tinted secondary ink body so recolours and secondary colour lists read strongly on dark and light!
    float shadeFactor = mix(0.92, 0.62, inkMix);
    float innerBevel = (1.0 - smoothstep(-0.052, -0.010, frameD));
    vec3 inkBody = c0 * mix(min(1.0, shadeFactor + 0.16), shadeFactor, innerBevel);

    if (S > 0.5) {
      vec3 fillCol = mix(inkBody, c2, ornament * 0.72);
      float strOn = step(0.5, strFill);
      vec3 baseCol = mix(c2, fillCol, frameFill);
      baseCol = mix(baseCol, c1, rimBand * (1.0 - step(0.35, innerBevel)));
      float outerD = frameD - rimWidth * 0.65;
      col = inked(baseCol, outerD);
      a = max(max(fill(outerD), rimBand), strOn);
    } else {
      float breathHalo = exp(-max(frameD, 0.0) * 5.8) * (0.36 + 0.26 * inkMix) * edgeFade;
      float cavityVeil = cavityMask * (0.24 + 0.28 * inkMix) * edgeFade;
      float strGlow = exp(-strD * strD / 0.0024) * inStrY * 0.48;
      float bodyOp = mix(0.68, 0.96, inkMix);

      vec3 bodyCol = mix(inkBody, c2, clamp(ornament * 0.78, 0.0, 1.0));
      bodyCol = mix(bodyCol, c1, rimBand * 0.85);
      vec3 haloCol = mix(c0, c1, 0.28) * breathHalo + c0 * 0.85 * cavityVeil + c2 * strGlow;

      float mainA = clamp(frameFill * bodyOp + rimBand * (0.72 + 0.25 * inkMix) + strFill * (0.65 + 0.28 * inkMix), 0.0, 1.0);
      vec3 mainCol = mix(c2, bodyCol, clamp(frameFill + rimBand, 0.0, 1.0));
      mainCol = mix(mainCol, c1, rimBand * 0.82);
      col = mainCol * mainA + haloCol * (1.0 - mainA * 0.60);
      a = clamp(mainA + breathHalo * 0.82 + cavityVeil * 0.76 + strGlow * 0.62, 0.0, 1.0);
    }
  } else {
    // ---- MODE 2: FAINT ECHO OUTLINE (c0=accent contour, c1=primary ghost strings) ----
    float strokeW = mix(0.018, 0.024, S);
    float contour = smoothstep(strokeW + aa, strokeW - aa, abs(frameD));
    float ghostStrW = mix(0.009, 0.014, S);
    float ghostStr = smoothstep(ghostStrW + aa, ghostStrW - aa, strD) * inStrY * 0.55;
    float contourGlow = exp(-abs(frameD) * 15.0) * 0.38 * (1.0 - S) * edgeFade;

    if (S > 0.5) {
      float dash = step(-0.1, sin(atan(q.y, q.x) * 14.0 + p_phase * 2.5));
      float on = contour * dash;
      col = mix(c1, c0, 0.72);
      a = on;
    } else {
      col = c0 * (contour + contourGlow) + c1 * ghostStr;
      a = clamp(contour * 0.88 + ghostStr * 0.60 + contourGlow * 0.68, 0.0, 1.0);
    }
  }

  return vec4(col, a * edgeFade);
}`,
});
