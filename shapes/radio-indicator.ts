// Custom shapes for tech.radio-indicator: a portable radio housing with speaker grille, dial and whip antenna,
// plus a blinking LED bezel/bulb, pulsing radial halo, curved broadcast signal arcs and optical cross-glints.
import { defineShape } from '../core/define.ts';

/**
 * Stylized radio body with rounded housing, recessed speaker grille slots, mini frequency dial,
 * rotary knob, whip antenna with glowing tip bead, and a recessed socket illuminating when the LED blinks.
 * The quad is centered on the LED socket at world (0, 0) so closing/scaling keeps the radio locked to the bulb.
 * c0 = secondary (housing body), c1 = accent (trim, antenna, dial ticks), c2 = primary (knob notch, bounce glow, antenna tip).
 */
export const radioChassis = defineShape({
  name: 'radio-chassis',
  about: 'A stylized radio housing with speaker grille, tuning dial, rotary knob, whip antenna and illuminated LED socket.',
  params: {
    bx: -0.42,
    by: -0.22,
    hw: 0.72,
    hh: 0.48,
    round: 0.11,
    blink: 0.5,
    solid: 0,
  },
  glsl: `float sdRoundBox(vec2 p, vec2 b, float r) {
  vec2 q = abs(p) - b + r;
  return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - r;
}

float sdSegment(vec2 p, vec2 a, vec2 b) {
  vec2 pa = p - a;
  vec2 ba = b - a;
  float h = clamp(dot(pa, ba) / max(dot(ba, ba), 1e-5), 0.0, 1.0);
  return length(pa - ba * h);
}

vec4 shape(vec2 uv) {
  float aspect = SIZE.x / max(SIZE.y, 0.001);
  vec2 q = vec2(uv.x * aspect, uv.y);
  float px = max(PIXEL, 0.7071 * length(fwidth(q)));
  float b = clamp(p_blink, 0.0, 1.0);

  vec2 bc = vec2(p_bx, p_by);
  vec2 p = q - bc;

  // Main rounded radio body.
  float dBody = sdRoundBox(p, vec2(p_hw, p_hh), p_round);

  // Small raised top handle/shoulder bar along the upper-left-center of the radio.
  float dTab = sdRoundBox(p - vec2(-p_hw * 0.16, p_hh + 0.032), vec2(p_hw * 0.34, 0.048), 0.032);
  float dCase = min(dBody, dTab);

  // Whip antenna rising from top-left of chassis with base collar and tip bead.
  vec2 antBase = bc + vec2(-p_hw * 0.68, p_hh - 0.02);
  vec2 antTip = antBase + vec2(-0.11, 0.56);
  float antW = max(0.026, px * 0.82);
  float dAntRod = sdSegment(q, antBase, antTip) - antW;
  float dAntCollar = sdRoundBox(q - (antBase + vec2(0.0, 0.04)), vec2(0.062, 0.048), 0.022);
  float dAntTip = length(q - antTip) - max(0.058, px * 1.05);
  float dAnt = min(min(dAntRod, dAntCollar), dAntTip);

  // Inner faceplate inset & rim bevel.
  float rimW = max(0.036, px * 0.85);
  float dInset = sdRoundBox(p, vec2(p_hw - rimW * 1.45, p_hh - rimW * 1.45), max(0.035, p_round * 0.6));

  // Four horizontal speaker grille slots on the left half of the faceplate.
  float dGrille = 10.0;
  float slotHalfW = p_hw * 0.34;
  float slotHalfH = max(0.026, px * 0.62);
  for (int i = 0; i < 4; i++) {
    float fi = float(i);
    float sy = p_hh * (0.48 - fi * 0.32);
    float ds = sdRoundBox(p - vec2(-p_hw * 0.42, sy), vec2(slotHalfW, slotHalfH), slotHalfH * 0.8);
    dGrille = min(dGrille, ds);
  }

  // Mini frequency tuning window on the lower-right faceplate.
  vec2 dialC = vec2(p_hw * 0.36, -p_hh * 0.46);
  vec2 dialHalf = vec2(p_hw * 0.40, p_hh * 0.21);
  float dDial = sdRoundBox(p - dialC, dialHalf, 0.03);
  float dNeedle = sdRoundBox(p - (dialC + vec2(p_hw * 0.08, 0.0)), vec2(max(0.020, px * 0.62), dialHalf.y * 0.78), 0.01);

  // Rotary knob cleanly positioned between speaker and LED on the middle-center-right.
  vec2 knobC = vec2(p_hw * 0.08, p_hh * 0.28);
  float knobR = p_hh * 0.23;
  float dKnob = length(p - knobC) - knobR;
  float dKnobNotch = sdSegment(p - knobC, vec2(0.0, 0.0), vec2(knobR * 0.65, knobR * 0.45)) - max(0.018, px * 0.55);

  // Recessed LED socket sits right at q = (0, 0).
  float ledDist = length(q);
  float dSocket = ledDist - 0.175;

  // Shading the radio housing using only c0 (secondary), c1 (accent) and c2 (primary).
  float vShade = clamp((p.y / max(p_hh, 0.01)) * 0.5 + 0.5, 0.0, 1.0);
  vec3 bodyCol = mix(c0 * 0.64, c0 * 1.04, vShade);
  float rimMask = fillw(dCase, 0.07) * (1.0 - fillw(dInset, 0.05));
  bodyCol = mix(bodyCol, mix(c0, c1, 0.52), rimMask * 0.78);

  // Speaker grille slots.
  bodyCol = mix(bodyCol, c0 * 0.26, fillw(dGrille, 0.045));

  // Frequency dial window with accent ticks and primary tuner needle.
  float dialMask = fillw(dDial, 0.045);
  float dialTicks = step(0.55, fract((p.x - dialC.x) * 15.0)) * step(abs(p.y - dialC.y), dialHalf.y * 0.48);
  vec3 dialCol = mix(c0 * 0.32, mix(c1, c2, 0.35), dialTicks * 0.62);
  bodyCol = mix(bodyCol, dialCol, dialMask);
  bodyCol = mix(bodyCol, c2, fillw(dNeedle, 0.038) * dialMask);

  // Rotary knob.
  float knobMask = fillw(dKnob, 0.045);
  float knobRim = step(knobR * 0.68, length(p - knobC)) * knobMask;
  vec3 knobCol = mix(c0 * 0.46, c1, knobRim * 0.78);
  knobCol = mix(knobCol, c2, fillw(dKnobNotch, 0.036));
  bodyCol = mix(bodyCol, knobCol, knobMask);

  // Recessed LED socket + warm faceplate bounce glow synchronized with blink.
  bodyCol = mix(bodyCol, c0 * 0.24, fillw(dSocket, 0.045));
  float bounce = exp(-ledDist * ledDist * 6.5) * (0.12 + 0.48 * b);
  bodyCol = mix(bodyCol, mix(c2, c1, 0.32), clamp(bounce, 0.0, 0.56));

  // Antenna colouring: accent shaft + collar, primary tip bead glowing slightly on blink.
  vec3 antCol = mix(c1 * 0.88, c0 * 0.9, fillw(dAntCollar, 0.045));
  antCol = mix(antCol, mix(c1, c2, 0.50 + 0.50 * b), fillw(dAntTip, 0.055));

  float aCase = fillw(dCase, 0.07);
  float aAnt = fillw(dAnt, 0.055);

  vec3 caseInked = inked(bodyCol, dCase);
  vec3 antInked = inked(antCol, dAnt * 1.4);

  vec3 outCol = mix(antInked, caseInked, aCase);
  float aOut = max(aCase, aAnt);

  if (p_solid >= 0.5) {
    aOut = step(0.5, aOut);
  }
  return vec4(outCol, aOut);
}`,
});

/**
 * Radial LED halo sitting behind the blinking indicator bulb.
 * Soft themes: smooth radial glow tapering to 0 well before the quad border.
 * Flat themes (solid >= 0.5): sleek opaque stepped outer corona ring pulsing tightly around the bezel.
 */
export const radioIndicatorHalo = defineShape({
  name: 'radio-indicator-halo',
  about: 'Pulsing radial LED halo around a radio indicator bulb; draws a sleek stepped corona in flat themes.',
  params: { radius: 0.32, blink: 0.5, rest: 0.12, solid: 0 },
  glsl: `vec4 shape(vec2 uv) {
  float r = length(uv);
  float b = clamp(p_blink, 0.0, 1.0);
  float lvl = mix(p_rest, 1.0, b);
  if (p_solid >= 0.5) {
    float px = max(PIXEL, 0.7071 * length(fwidth(uv)));
    // Tighter, sleeker stepped corona ring hugging outside the bezel so it reads as light, not a heavy target.
    float rad = p_radius * (1.02 + 0.16 * b);
    float rawHw = 0.008 + 0.046 * b;
    float hw = rawHw * step(0.022, rawHw);
    float dr = r - rad;
    float d = abs(dr) - hw;
    float inkD = d * max(1.0, 0.12 / max(hw, 1e-4));
    vec3 col = mix(c1, c0, step(0.0, dr));
    float a = stroke(dr, max(hw, 0.85 * PIXEL)) * step(0.75 * px, hw);
    return vec4(inked(col, inkD), a);
  }
  float sigma = max(0.095, p_radius * (0.46 + 0.56 * lvl));
  float g = exp(-(r * r) / (2.0 * sigma * sigma));
  float edgeCut = (1.0 - smoothstep(0.36, 0.95, r));
  float a = clamp(g * edgeCut * (0.14 + 0.64 * lvl), 0.0, 0.78);
  vec3 col = mix(c2, c1, (1.0 - smoothstep(0.26, 0.70, r)));
  col = mix(col, c0, (1.0 - smoothstep(0.04, 0.42, r)));
  return vec4(col, a);
}`,
});

/**
 * The hero blinking LED jewel bulb mounted in a metallic bezel ring.
 * c0 = primary (lit LED dome), c1 = secondary (outer bezel & unlit lens depth), c2 = core/accent (hot center & specular).
 */
export const radioIndicatorBulb = defineShape({
  name: 'radio-indicator-bulb',
  about: 'A domed LED indicator bulb inside a circular bezel that blinks cleanly between bright lit and dim standby states.',
  params: { radius: 0.64, blink: 0.5, rest: 0.14, solid: 0 },
  glsl: `vec4 shape(vec2 uv) {
  float r = length(uv);
  float b = clamp(p_blink, 0.0, 1.0);
  float lvl = mix(p_rest, 1.0, b);

  float bezelR = p_radius;
  float lensR = p_radius * 0.72;
  float dBezel = r - bezelR;
  float dLens = r - lensR;

  // Bezel ring shading (metallic directional rim from c1).
  float bezelLight = clamp((uv.y - uv.x) / max(bezelR, 0.01) * 0.5 + 0.5, 0.0, 1.0);
  vec3 bezelCol = mix(c1 * 0.50, mix(c1, c0, 0.22 + 0.30 * b), bezelLight);

  // Domed glass lens shading: deep unlit jewel at rest -> radiant primary dome with hot core when lit.
  float domeT = clamp(r / max(lensR, 0.01), 0.0, 1.0);
  vec3 unlitCol = mix(c0 * 0.44, c1 * 0.38, domeT * domeT);
  vec3 litCol = mix(c2, c0, smoothstep(0.16, 0.78, domeT));
  vec3 lensCol = mix(unlitCol, litCol, clamp(lvl * 1.08, 0.0, 1.0));

  // Crisp angled glass specular highlight in upper-left of the dome.
  vec2 specPos = vec2(-lensR * 0.28, lensR * 0.28);
  float dSpec = length(uv - specPos) - lensR * (0.20 + 0.06 * b);

  if (p_solid >= 0.5) {
    float aBezel = fillw(dBezel, 0.14);
    float aLens = fillw(dLens, 0.12);
    float aCore = step(r, lensR * (0.22 + 0.36 * b)) * step(0.18, b);
    float aSpec = fillw(dSpec, 0.08) * aLens;
    vec3 flatLens = mix(c1 * 0.50, c0, step(0.30, lvl));
    flatLens = mix(flatLens, c2, max(aCore, aSpec * 0.85));
    vec3 flatCol = mix(bezelCol, flatLens, aLens);
    return vec4(inked(flatCol, dBezel), aBezel);
  }

  float aBezel = fillw(dBezel, 0.10);
  float aLens = fillw(dLens, 0.08);
  float aSpec = fillw(dSpec, 0.08) * (0.45 + 0.55 * b);
  lensCol = mix(lensCol, c2, clamp(aSpec * 0.80, 0.0, 0.90));

  vec3 col = mix(bezelCol, lensCol, aLens);
  float bloom = EDGE * (0.14 + 0.58 * b) * halo(max(dLens, 0.0), lensR * (0.44 + 0.48 * b));
  float a = clamp(max(aBezel, bloom), 0.0, 0.98);
  vec3 finalCol = mix(mix(c0, c2, 0.35 * b), inked(col, dBezel), aBezel);
  return vec4(finalCol, a);
}`,
});

/**
 * Expanding curved radio broadcast arcs pulsing outward from the blinking indicator light.
 * Two staggered arcs sweep outward through an upper-right broadcast cone on each blink beat.
 * c0 = accent (outer arc), c1 = primary (inner arc & leading edge), c2 = core/accent (bright crest).
 */
export const radioSignalArcs = defineShape({
  name: 'radio-signal-arcs',
  about: 'Staggered curved radio signal arcs pulsing outward from a blinking indicator light.',
  params: {
    wave1: 0,
    wave2: 0,
    startR: 0.22,
    endR: 0.88,
    width: 0.085,
    angle: 0.68,
    halfSpan: 0.92,
    solid: 0,
  },
  glsl: `float sdArcBand(vec2 uv, float rad, float hw, float centerAng, float halfSpan) {
  float r = length(uv);
  float a = atan(uv.y, uv.x);
  float da = mod(a - centerAng + 3.14159265, 6.2831853) - 3.14159265;
  float angOut = max(abs(da) - halfSpan, 0.0);
  float dr = r - rad;
  float capDist = length(vec2(dr, angOut * max(rad, 0.05)));
  return capDist - hw;
}

vec4 shape(vec2 uv) {
  float px = max(PIXEL, 0.7071 * length(fwidth(uv)));
  float minD = 10.0;
  float bestW = 0.001;
  float bestLife = 0.0;
  float bestWhich = 0.0;

  for (int i = 0; i < 2; i++) {
    float w = (i == 0) ? p_wave1 : p_wave2;
    if (w > 0.001 && w < 0.999) {
      float easeOut = 1.0 - (1.0 - w) * (1.0 - w) * (1.0 - w);
      float rad = mix(p_startR, p_endR, easeOut);
      float env = smoothstep(0.0, 0.12, w) * (1.0 - smoothstep(0.30, 1.0, w));
      float hw = p_width * 0.5 * (0.42 + 0.58 * env) * (i == 0 ? 1.0 : 0.88);
      if (p_solid >= 0.5) {
        hw = p_width * 0.56 * smoothstep(0.0, 0.10, w) * (1.0 - smoothstep(0.38, 0.92, w));
      }
      if (hw > 0.004) {
        float span = p_halfSpan * (0.72 + 0.28 * easeOut);
        float d = sdArcBand(uv, rad, hw, p_angle, span);
        if (d < minD) {
          minD = d;
          bestW = hw;
          bestLife = w;
          bestWhich = float(i);
        }
      }
    }
  }

  if (minD > 5.0) {
    return vec4(c0, 0.0);
  }

  vec3 col = mix(c1, c0, clamp(bestLife * 0.80 + bestWhich * 0.28, 0.0, 1.0));
  col = mix(col, c2, (1.0 - smoothstep(0.0, 0.48, bestLife)) * 0.42);

  if (p_solid >= 0.5) {
    float vis = step(0.75 * px, bestW);
    float inkD = minD * max(1.0, 0.12 / max(bestW, 1e-4));
    float a = fillw(minD, max(bestW * 2.0, 0.06)) * vis;
    return vec4(inked(col, inkD), a);
  }

  float fadeA = smoothstep(0.0, 0.10, bestLife) * (1.0 - smoothstep(0.22, 1.0, bestLife));
  float body = fillw(minD, max(bestW * 2.0, 0.06)) * (0.18 + 0.82 * fadeA);
  float glowA = EDGE * 0.58 * fadeA * halo(max(minD, 0.0), bestW * 2.4 + 0.028);
  return vec4(col, clamp(max(body, glowA), 0.0, 0.96));
}`,
});

/**
 * Crisp 4-point optical cross-glint flashing over the LED lens at each blink peak.
 * c0 = accent (outer rays), c1 = core/accent (hot inner cross), c2 = primary (mid flare).
 */
export const radioBulbGlints = defineShape({
  name: 'radio-bulb-glints',
  about: 'A 4-point optical cross-flare that flashes crisply over an indicator bulb at each blink peak.',
  params: { blink: 0.5, scale: 1.0, angle: 0, solid: 0 },
  glsl: `vec4 shape(vec2 uv) {
  float b = clamp(p_blink, 0.0, 1.0);
  float s = clamp(p_scale, 0.0, 2.0);
  float px = max(PIXEL, 0.7071 * length(fwidth(uv)));

  vec2 q = rot2(p_angle) * uv;
  float ax = abs(q.x);
  float ay = abs(q.y);

  float flash = smoothstep(0.28, 0.95, b);
  float reach = 0.66 * flash * min(1.0, s);
  if (reach < 0.02) {
    return vec4(c0, 0.0);
  }

  float thin = max(0.026, 0.072 * flash);
  float dH = max(ax - reach, ay - thin * (1.0 - clamp(ax / max(reach, 0.01), 0.0, 1.0) * 0.84));
  float dV = max(ay - reach * 0.84, ax - thin * (1.0 - clamp(ay / max(reach * 0.84, 0.01), 0.0, 1.0) * 0.84));
  float dCore = (ax + ay) * 0.7071 - thin * 1.38;
  float d = min(min(dH, dV), dCore);

  float nr = clamp(length(q) / max(reach, 0.01), 0.0, 1.0);
  vec3 col = mix(c1, c2, smoothstep(0.14, 0.54, nr));
  col = mix(col, c0, smoothstep(0.45, 0.92, nr));

  if (p_solid >= 0.5) {
    float vis = step(0.85 * px, thin) * step(0.18, flash);
    float inkD = d * max(1.0, 0.12 / max(thin, 1e-4));
    float a = fillw(d, max(thin * 2.0, 0.06)) * vis;
    return vec4(inked(col, inkD), a);
  }

  float borderFade = (1.0 - smoothstep(0.72, 0.96, max(abs(uv.x), abs(uv.y))));
  float body = fillw(d, max(thin * 2.0, 0.05)) * (0.28 + 0.72 * flash) * borderFade;
  float bloom = EDGE * 0.48 * flash * halo(max(d, 0.0), thin * 1.9 + 0.022) * borderFade;
  return vec4(col, clamp(max(body, bloom), 0.0, 0.95));
}`,
});
