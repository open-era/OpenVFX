// Tilted arcane rune ring: a foreshortened celestial band with twin border rails and marching geometric glyphs.
// Turns by `spin` whole turns per period (U), so integer spin values loop seamlessly without jumps.
import { defineShape } from '../core/define.ts';

export const runeRing = defineShape({
  name: 'rune-ring-2',
  about:
    'A tilted 3D-foreshortened arcane ring with twin rails and marching geometric runes. Colour with c0 (main), c1 (highlight) and c2 (deep back side).',
  params: {
    /** Full width of the rune band in plane units. */
    width: 0.16,
    /** Vertical foreshortening cos(inclination), 0.25..1.0: smaller is more steeply tilted. */
    tilt: 0.5,
    /** Number of rune cells around the circumference; rounded to an integer in GLSL. */
    runes: 12,
    /** Full turns per period (read from U); its magnitude also sets wave cycles per period. */
    spin: 1,
    /** Extra turn offset, in turns. Keep at 1 in a looping layer so close.p.turn can spin it out smoothly. */
    turn: 0,
    /** Constant per-ring angular phase and glyph seed, 0..1. */
    phase: 0,
    /** Multiplier on the inner/outer rails; animate to 0 on close to dissolve cleanly on flat themes. */
    rim: 1,
    /** Multiplier on the rune glyphs; 0 draws clean uninscribed rings, animate to 0 on close. */
    glyph: 1,
    /** Stroke thickness multiplier (scaled by theme chunk for crisp flat/pixel lines). */
    line: 1,
    /** Wave travel blend: 0 holds standing concentric rings, 1 sweeps rings across the radius. */
    expand: 0,
    /** Per-ring wave phase stagger in 0..1. */
    wavePhase: 0,
    /** Falloff strength over travel and back-arc depth, 0..1. */
    fade: 0.25,
    /** Number of concentric trailing echo rings, 0..3. */
    echoes: 0,
    /** Optical caustic double-crest refraction strength, 0..1. */
    refraction: 0,
    /** Travel direction blend: 0 outward, 1 inward converging. */
    dirIn: 0,
    /** Multi-harmonic wave wobble around the ring circumference, 0..1. */
    wobble: 0,
  },
  glsl: `float sdSeg(vec2 p, vec2 a, vec2 b) {
  vec2 pa = p - a, ba = b - a;
  float h = clamp(dot(pa, ba) / max(dot(ba, ba), 1e-5), 0.0, 1.0);
  return length(pa - ba * h);
}

// Eight crisp geometric arcane runes in local cell space q in [-1, 1]^2.
float sdRune(vec2 q, float id) {
  int k = int(mod(floor(id + 0.5), 8.0));
  if (k == 0) {
    // Staff with inscribed lozenge
    float d = sdSeg(q, vec2(0.0, -0.80), vec2(0.0, 0.80));
    vec2 a = abs(q);
    d = min(d, abs(a.x * 0.82 + a.y * 0.57 - 0.38));
    return d;
  }
  if (k == 1) {
    // Apex chevron with crossbar
    float d = sdSeg(q, vec2(-0.56, -0.74), vec2(0.0, 0.80));
    d = min(d, sdSeg(q, vec2(0.56, -0.74), vec2(0.0, 0.80)));
    d = min(d, sdSeg(q, vec2(-0.48, -0.08), vec2(0.48, -0.08)));
    return d;
  }
  if (k == 2) {
    // Branched arcane staff
    float d = sdSeg(q, vec2(0.0, -0.80), vec2(0.0, 0.80));
    d = min(d, sdSeg(q, vec2(0.0, 0.10), vec2(0.56, 0.70)));
    d = min(d, sdSeg(q, vec2(0.0, -0.10), vec2(-0.56, -0.70)));
    return d;
  }
  if (k == 3) {
    // Capped hourglass sigil
    float d = sdSeg(q, vec2(-0.50, -0.74), vec2(0.50, 0.74));
    d = min(d, sdSeg(q, vec2(0.50, -0.74), vec2(-0.50, 0.74)));
    d = min(d, sdSeg(q, vec2(-0.50, 0.74), vec2(0.50, 0.74)));
    return d;
  }
  if (k == 4) {
    // Forked trident
    float d = sdSeg(q, vec2(0.0, -0.80), vec2(0.0, 0.80));
    d = min(d, sdSeg(q, vec2(-0.54, 0.70), vec2(0.0, 0.06)));
    d = min(d, sdSeg(q, vec2(0.54, 0.70), vec2(0.0, 0.06)));
    return d;
  }
  if (k == 5) {
    // Stacked twin chevrons
    float d = sdSeg(q, vec2(-0.54, 0.08), vec2(0.0, 0.76));
    d = min(d, sdSeg(q, vec2(0.54, 0.08), vec2(0.0, 0.76)));
    d = min(d, sdSeg(q, vec2(-0.48, -0.74), vec2(0.0, -0.14)));
    d = min(d, sdSeg(q, vec2(0.48, -0.74), vec2(0.0, -0.14)));
    return d;
  }
  if (k == 6) {
    // Open bracket with focus dot
    float d = sdSeg(q, vec2(-0.36, -0.70), vec2(-0.36, 0.70));
    d = min(d, sdSeg(q, vec2(-0.36, 0.70), vec2(0.28, 0.48)));
    d = min(d, sdSeg(q, vec2(-0.36, -0.70), vec2(0.28, -0.48)));
    d = min(d, length(q - vec2(0.24, 0.0)) - 0.14);
    return d;
  }
  // Angled Z-glyph
  float d = sdSeg(q, vec2(-0.50, 0.72), vec2(0.50, 0.72));
  d = min(d, sdSeg(q, vec2(0.50, 0.72), vec2(-0.50, -0.72)));
  d = min(d, sdSeg(q, vec2(-0.50, -0.72), vec2(0.50, -0.72)));
  return d;
}

vec4 shape(vec2 point) {
  // Only the opening reads elapsed time. The ongoing tilt and full turns use the periodic clock.
  float back = clamp(T / 0.28, 0.0, 1.0) - 1.0;
  float grow = max(0.05, 1.0 + 0.78 * back * back * (2.70158 * back + 1.70158));
  vec2 uv = point / grow;
  float tilt = clamp(p_tilt, 0.24, 1.0);
  vec2 p = vec2(uv.x, uv.y / tilt);
  float r = length(p);
  float ang = r > 1e-4 ? atan(p.y, p.x) : 0.0;
  float baseR = 0.76;
  float halfW = p_width * 0.5;
  // First-order gradient magnitude of r(uv) so rails keep uniform screen-space weight around the tilted ellipse.
  float grad = max(1.0, length(vec2(p.x, p.y / tilt)) / max(r, 1e-4));

  float expAmt = clamp(p_expand, 0.0, 1.0);
  float dirIn = clamp(p_dirIn, 0.0, 1.0);
  float fadeAmt = clamp(p_fade, 0.0, 1.0);
  float cyc = floor(abs(p_spin) + 0.5);
  float rawT = fract(U * cyc + p_wavePhase);
  float waveT = mix(rawT, 1.0 - rawT, dirIn);
  float standBreathe = 1.0 - 0.08 * dirIn * (0.5 + 0.5 * sin(6.2831853 * U + p_phase * 6.2831853));
  float standR = baseR * standBreathe;
  float travelR = mix(baseR * 0.16, baseR, waveT);
  float R = mix(standR, travelR, expAmt);

  float birth = smoothstep(0.0, 0.12, rawT);
  float deathStart = mix(0.84, 0.22, fadeAmt);
  float death = 1.0 - smoothstep(deathStart, 1.0, rawT);
  float waveEnv = mix(1.0, birth * death, expAmt);

  // Seamless multi-harmonic circumference wobble (integer angular & temporal frequencies).
  float wobCyc = max(1.0, cyc);
  float wobDir = dirIn > 0.5 ? -1.0 : 1.0;
  float wobPhase = 6.2831853 * (wobCyc * U * wobDir + p_phase);
  float wob = clamp(p_wobble, 0.0, 1.0) * (
    0.068 * sin(ang * 5.0 + wobPhase) +
    0.036 * sin(ang * 8.0 - wobPhase + 1.7)
  );
  float rEff = r + wob * baseR;

  float drPlane = rEff - R;
  float dBandScreen = (abs(drPlane) - halfW) / grad;

  // Gentle 3D depth shading: front arc (p.y < 0) reads hotter and brighter, back arc (p.y > 0) shifts toward c2.
  float front = 1.0 - smoothstep(-0.78, 0.78, sin(ang));
  float frontFade = mix(1.0, mix(0.30, 1.0, front), clamp(fadeAmt * 1.05, 0.0, 1.0));
  float isSoft = step(0.2, EDGE);
  float isFlat = 1.0 - isSoft;
  float widthEnv = mix(1.0, waveEnv * mix(1.0, frontFade, 0.45), isFlat);
  float alphaEnv = mix(waveEnv * frontFade, waveEnv > 0.08 ? 1.0 : 0.0, isFlat);

  // Twin border rails framing the rune band, or a crisp single ripple crest when runes are disabled.
  float hasGlyph = step(0.005, p_glyph);
  float railOff = halfW * 0.90;
  float railW = max(0.015 * p_line * p_rim * mix(1.45, 1.0, hasGlyph) * widthEnv, 0.0);
  float dOuter = abs(drPlane - railOff) / grad;
  float dInner = abs(drPlane + railOff) / grad;
  float dTwin = min(dOuter, dInner);
  float dCrest = abs(drPlane) / grad;
  float dRails = mix(dCrest, dTwin, hasGlyph);
  float railsA = (p_rim > 0.005 && widthEnv > 0.06) ? stroke(dRails, railW) * alphaEnv : 0.0;

  // Marching runes around the circumference, seamless across +-PI and integer spin turns.
  float count = max(4.0, floor(p_runes + 0.5));
  float cell = 6.2831853 / count;
  float winding = abs(p_spin) > 0.5 ? sign(p_spin) * 0.2 : 0.0;
  float rot = 6.2831853 * (p_spin * U + p_turn + p_phase - winding * back * back);
  float a = ang - rot;
  float idx = floor(a / cell + 0.5);
  float localA = a - idx * cell;

  float cellHalfArc = 0.5 * cell * R;
  float glyphScale = min(halfW * 0.68, cellHalfArc * 0.68);
  vec2 q = vec2(localA * R, drPlane) / max(glyphScale, 0.01);

  float kMod = mod(idx, count);
  float seedVal = fract(p_phase * 13.7 + PLAY * 5.3) * 17.0;
  float runeId = floor(hash21(vec2(kMod + 1.0, seedVal)) * 8.0);
  float dGlyph = (sdRune(q, runeId) * glyphScale) / sqrt(grad);
  // Keep glyph strokes neatly inside the band rails.
  dGlyph = max(dGlyph, (abs(drPlane) - halfW * 0.78) / grad);
  float glyphW = max(0.018 * p_line * p_glyph * widthEnv, 0.0);
  float glyphA = (p_glyph > 0.005 && widthEnv > 0.06) ? stroke(dGlyph, glyphW) * alphaEnv : 0.0;

  // Concentric trailing echo rings (0..3) nested smoothly inside the quad.
  float echoA = 0.0;
  float echoInkA = 0.0;
  float echoBloom = 0.0;
  if (p_echoes > 0.005 && p_rim > 0.005) {
    for (int e = 1; e <= 3; e++) {
      float ef = float(e);
      float eStr = clamp(p_echoes - (ef - 1.0), 0.0, 1.0);
      if (eStr > 0.005) {
        float eRawT = fract(U * cyc + p_wavePhase - ef * 0.13);
        float eWaveT = mix(eRawT, 1.0 - eRawT, dirIn);
        float eBirth = smoothstep(0.0, 0.12, eRawT);
        float eDeath = 1.0 - smoothstep(deathStart, 1.0, eRawT);
        float eWaveEnv = mix(1.0, eBirth * eDeath, expAmt);
        float eStandR = max(0.08, R - ef * (0.11 + 0.03 * p_width));
        float eTravelR = mix(baseR * 0.16, baseR, eWaveT);
        float eR = mix(eStandR, eTravelR, expAmt);
        float dEcho = abs(rEff - eR) / grad;
        float decay = 1.0 - 0.22 * ef;
        float eW = max(0.008, 0.014 * p_line * p_rim * decay * eStr * mix(1.0, eWaveEnv, isFlat));
        float eVis = mix(eWaveEnv * decay * eStr * frontFade, eWaveEnv > 0.12 ? 1.0 : 0.0, isFlat);
        float ea = eWaveEnv > 0.08 ? stroke(dEcho, eW) * eVis : 0.0;
        echoA = max(echoA, ea);
        if (uStyle.z > 0.0 && uStyle.x < 0.5 && p_rim > 0.28 && eWaveEnv > 0.12) {
          float ePad = clamp(uStyle.z * 0.08, 0.0, 0.016) * smoothstep(0.28, 0.72, p_rim);
          echoInkA = max(echoInkA, stroke(dEcho, eW + ePad));
        }
        echoBloom += halo(dEcho, eW * 2.6 + 0.035) * eWaveEnv * decay * eStr * 0.42;
      }
    }
  }

  // Optical caustic refraction rim: displaced leading specular crest and trailing shaded trough.
  float refrAmt = clamp(p_refraction, 0.0, 1.0);
  float refrLeadA = 0.0;
  float refrTrailA = 0.0;
  float refrBloom = 0.0;
  if (refrAmt > 0.005 && p_rim > 0.005 && widthEnv > 0.06) {
    float refrDir = dirIn > 0.5 ? -1.0 : 1.0;
    float refrShift = (0.042 + 0.04 * halfW) * (0.45 + 0.55 * refrAmt);
    float caustic = 0.55 + 0.45 * sin(ang * 6.0 + 6.2831853 * (U * wobCyc * 2.0 + p_phase * 3.0));
    float dLead = abs(drPlane - refrShift * refrDir) / grad;
    float dTrail = abs(drPlane + refrShift * refrDir) / grad;
    float refrW = max(0.007, 0.013 * p_line * p_rim * refrAmt * widthEnv * (0.65 + 0.35 * caustic));
    float refrVis = mix(alphaEnv * refrAmt * (0.55 + 0.45 * caustic), refrAmt > 0.1 ? 1.0 : 0.0, isFlat);
    refrLeadA = stroke(dLead, refrW) * refrVis;
    refrTrailA = stroke(dTrail, refrW * 0.9) * refrVis * (isFlat > 0.5 ? 1.0 : 0.82);
    refrBloom = halo(dLead, refrW * 3.0 + 0.045) * refrAmt * waveEnv * caustic * 0.65;
  }

  // For outlined themes (e.g. toon), draw a crisp ink rim behind the coloured rails and runes so thin strokes pop
  // cleanly without turning solid ink. Drop the ink rim early as p_rim / p_glyph shrink so closing leaves no dark wires.
  float inkA = echoInkA;
  if (uStyle.z > 0.0 && uStyle.x < 0.5 && widthEnv > 0.08) {
    float pad = clamp(uStyle.z * 0.11, 0.0, 0.022);
    float rPad = pad * smoothstep(0.28, 0.72, p_rim);
    float gPad = pad * 0.75 * smoothstep(0.28, 0.72, p_glyph);
    float rInk = p_rim > 0.28 ? stroke(dRails, railW + rPad) : 0.0;
    float gInk = p_glyph > 0.28 ? stroke(dGlyph, glyphW + gPad) : 0.0;
    inkA = max(inkA, max(rInk, gInk));
  }

  // Subtle ribbon fill on soft themes (0 on flat/pixel themes to avoid translucent patches or dithering).
  float bandFill = isSoft * hasGlyph * 0.18 * fillw(dBandScreen, 0.35) * clamp(p_rim, 0.0, 1.0) * alphaEnv;

  // Soft bloom fading out cleanly before the quad edge so glow is never clipped into a square.
  float edgeFade = 1.0 - smoothstep(0.88, 0.99, length(uv));
  float bloomA = EDGE * isSoft * 0.55 * (
    halo(dRails, railW * 3.2 + 0.055) * clamp(p_rim, 0.0, 1.0) * waveEnv * frontFade +
    halo(max(dGlyph, 0.0), glyphW * 2.8 + 0.045) * clamp(p_glyph, 0.0, 1.0) * 0.78 * waveEnv * frontFade +
    echoBloom +
    refrBloom
  ) * edgeFade;

  float innerBias = dirIn * (1.0 - smoothstep(-max(halfW, 1e-4), 0.0, drPlane)) * 0.45;
  vec3 railCol = mix(mix(c2, c0, 0.38 + 0.62 * front), c1, innerBias);
  vec3 glyphCol = mix(c0, c1, 0.42 + 0.58 * front);
  vec3 fillCol = mix(c2, c0, 0.30 + 0.35 * front);
  vec3 echoCol = mix(c2, c0, 0.42 + 0.42 * front);
  vec3 refrLeadCol = mix(c0, c1, 0.78);
  vec3 refrTrailCol = mix(c2, c0, 0.25);

  float paintA = max(max(railsA, glyphA), max(echoA, max(refrLeadA, refrTrailA)));
  float solidA = max(paintA, inkA);
  float cover = clamp(max(max(solidA, bandFill), bloomA), 0.0, 1.0);
  vec3 col = fillCol;
  if (inkA > 0.001) {
    col = mix(col, INK, clamp(inkA / max(max(inkA, bandFill), 1e-4), 0.0, 1.0));
  }
  if (echoA > 0.001) {
    col = mix(col, echoCol, clamp(echoA / max(max(echoA, max(inkA, bandFill)), 1e-4), 0.0, 1.0));
  }
  if (refrTrailA > 0.001) {
    col = mix(col, refrTrailCol, clamp(refrTrailA / max(max(refrTrailA, max(echoA, max(inkA, bandFill))), 1e-4), 0.0, 1.0));
  }
  col = mix(col, railCol, clamp(railsA / max(max(railsA, max(echoA, max(inkA, bandFill))), 1e-4), 0.0, 1.0));
  if (refrLeadA > 0.001) {
    col = mix(col, refrLeadCol, clamp(refrLeadA / max(max(refrLeadA, max(railsA, max(inkA, bandFill))), 1e-4), 0.0, 1.0));
  }
  col = mix(col, glyphCol, clamp(glyphA / max(max(paintA, inkA), 1e-4), 0.0, 1.0));
  return vec4(col, cover);
}`,
});
