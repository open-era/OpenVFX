// Shapes for ambient.sung-pearl-oyster: a rippling seabed sand floor with concentric harmonic rings,
// and a choir bed of hinged fluted pearl oysters opening in turn as a sung note passes over them.
import { defineShape } from '../core/define.ts';

/**
 * Pale sea floor bed under the oyster choir with concentric rings of disturbed sand spreading outward.
 * c0: pale sand floor & ring crests (primary), c1: deep sand troughs & seabed edge (secondary),
 * c2: shimmering harmonic caustics & crisp acoustic ripple crests (accent).
 */
export const oysterSandBed = defineShape({
  name: 'oyster-sand-bed',
  about: 'A pale seafloor sand bed with concentric harmonic rings of disturbed sand spreading outward.',
  params: { span: 0.74, spacing: 1, phase: 0, pitch: 1, scale: 1 },
  thin: 'scale',
  glsl: `vec4 shape(vec2 uv) {
  float px = max(PIXEL, 0.7071 * length(fwidth(uv)));
  float cut = PIXEL > 0.0 ? 0.6 * PIXEL : 0.85 * px;
  float sc = clamp(p_scale, 0.0, 1.2);
  if (sc < 0.12) return vec4(c0, 0.0);

  float rx = p_span * mix(0.65, 1.0, smoothstep(0.0, 0.35, sc));
  float ry = 0.44 * sc;
  if (ry < cut * 1.5) return vec4(c0, 0.0);

  vec2 q = vec2(uv.x / max(rx, 0.05), uv.y / max(ry, 0.05));
  float r = length(q);
  float dBed = (r - 1.0) * min(rx, ry);

  float softOnly = step(0.2, EDGE);
  float solidCov = fillw(dBed, 0.36) * step(cut, ry);
  float glowCov = softOnly * EDGE * 0.34 * halo(max(dBed, 0.0), 0.14)
    * (1.0 - smoothstep(0.82, 1.0, max(abs(uv.x), abs(uv.y))));
  float cover = max(solidCov, glowCov);

  // Concentric disturbed sand ripples spreading outward seamlessly over p_phase (0..1)
  float sp = clamp(p_spacing, 0.5, 1.8);
  float freq = (3.8 / sp) * (0.82 + 0.24 * clamp(p_pitch, 0.4, 2.0));
  float waveArg = r * freq * 6.2831853 - p_phase * 6.2831853;
  float ringCrest = 0.5 + 0.5 * sin(waveArg);
  float ringTrough = 0.5 - 0.5 * sin(waveArg);
  float ringSharp = pow(ringCrest, 2.4) * (1.0 - smoothstep(0.74, 1.0, r));
  float flatRipple = step(0.66, ringCrest) * step(r, 0.94);
  float flatTrough = step(0.62, ringTrough) * step(r, 0.96);

  // Travelling harmonic caustic sweeping left-to-right across the sand rings
  float sweepX = -0.9 + 1.8 * fract(p_phase);
  float caustic = exp(-pow(abs((q.x - sweepX) * 2.2), 2.0)) * ringSharp;

  vec3 bedCol = mix(c1, c0, 0.45 + 0.48 * (1.0 - smoothstep(0.4, 1.0, r)));
  if (EDGE < 0.2) {
    // Crisp unmuddied cel bands: primary sand, secondary trough rings, pure accent crest rings
    bedCol = mix(c0, c1, flatTrough * 0.72 + step(0.86, r) * 0.65);
    bedCol = mix(bedCol, c2, flatRipple * 0.92);
  } else {
    bedCol = mix(bedCol, c2, clamp(0.48 * ringSharp + 0.55 * caustic, 0.0, 0.94));
  }
  bedCol = inked(bedCol, dBed);

  vec3 rgb = mix(c2, bedCol, clamp(solidCov / max(cover, 0.0001), 0.0, 1.0));
  return vec4(rgb, cover);
}`,
});

/**
 * Row of hinged fluted pearl oysters on the seabed opening and closing their valves in turn, revealing luminous pearls.
 * c0: upper scalloped oyster shells (primary), c1: lower shell cradle, mantle interior & flutes (secondary),
 * c2: luminous glowing pearl, iridescent inner nacre & singing hum halo (accent).
 */
export const oysterChoirBed = defineShape({
  name: 'oyster-choir-bed',
  about: 'A choir bed of hinged fluted pearl oysters opening their valves in turn to reveal glowing pearls.',
  params: { span: 0.66, count: 5, phase: 0, pitch: 1, open: 1, scale: 1 },
  thin: 'scale',
  glsl: `float sdEllipseApprox(vec2 p, vec2 r) {
  vec2 q = p / max(r, vec2(0.01));
  return (length(q) - 1.0) * min(r.x, r.y);
}

vec4 shape(vec2 uv) {
  float px = max(PIXEL, 0.7071 * length(fwidth(uv)));
  float cut = PIXEL > 0.0 ? 0.6 * PIXEL : 0.85 * px;
  float sc = clamp(p_scale, 0.0, 1.2);
  if (sc < 0.12) return vec4(c0, 0.0);

  float n = clamp(floor(p_count + 0.5), 3.0, 5.0);
  float halfSpan = p_span * mix(0.65, 1.0, smoothstep(0.0, 0.35, sc));
  float gapeMax = clamp(p_open, 0.25, 1.75);
  float pitch = clamp(p_pitch, 0.4, 2.0);

  float dLower = 1e6;
  float dCavity = 1e6;
  float dPearl = 1e6;
  float dUpper = 1e6;
  float flutePattern = 0.0;
  float humBright = 0.0;

  // Fixed 5-oyster choir loop (<= 8 steps, WGSL-portable, branchless mask)
  for (int i = 0; i < 5; i++) {
    float on = step(float(i) + 0.5, n);
    float off = (1.0 - on) * 1e6;
    float u = n > 1.5 ? float(i) / (n - 1.0) : 0.5;
    float cx = mix(-halfSpan, halfSpan, u);
    // Gentle natural seabed reef arc
    float cy = -0.14 * sc + sin(u * 3.14159265) * 0.10 * sc;

    // Travelling sung-note wave opens each oyster in turn (exact 2*PI periodic in p_phase)
    float ang = p_phase * 6.2831853 - u * 4.4;
    float sing = pow(0.5 + 0.5 * sin(ang), 1.5);
    float shiver = sin(p_phase * 6.2831853 * 2.0 + float(i) * 1.7) * 0.014 * pitch * sing * sc;
    float lift = (0.045 + 0.115 * sing * gapeMax) * sc;

    vec2 q = uv - vec2(cx, cy);
    float shellW = mix(0.245, 0.178, (n - 3.0) / 2.0) * sc;
    float shellH = 0.132 * sc;

    // Bold scalloped fluted ridges fanning across the clamshell valves
    float fanAng = atan(q.y + 0.04 * sc, q.x);
    float flutes = sin(fanAng * 7.0) * 0.016 * sc;

    // Lower cupped valve resting in the sand
    float dLow = sdEllipseApprox(q - vec2(0.0, -0.055 * sc), vec2(shellW, shellH * 0.88)) + flutes * 0.6;
    dLower = min(dLower, dLow + off);

    // Connected hinged interior mantle bridging lower & upper valves seamlessly so shells never float apart!
    float cavH = max(0.055 * sc, shellH * 0.55 + lift * 0.72);
    float dCav = sdEllipseApprox(q - vec2(0.0, 0.01 * sc + lift * 0.34), vec2(shellW * 0.90, cavH));
    dCavity = min(dCavity, dCav + off);

    // Luminous round pearl cradled inside the gaping shell, pulsing brighter while singing
    float pearlR = (0.062 + 0.018 * sing) * mix(1.12, 0.94, (n - 3.0) / 2.0) * sc;
    float dPrl = length(q - vec2(0.0, 0.005 * sc + lift * 0.28 + shiver * 0.4)) - pearlR;
    dPearl = min(dPearl, dPrl + off);

    // Hinged upper scalloped clamshell lid arcing cleanly over the mantle & pearl
    float upperY = 0.055 * sc + lift * 0.78 + shiver;
    float upperH = shellH * (0.86 - 0.08 * sing);
    float dUp = sdEllipseApprox(q - vec2(0.0, upperY), vec2(shellW * 1.02, upperH)) + flutes;
    dUpper = min(dUpper, dUp + off);

    float localMask = on * exp(-dot(q * 3.2, q * 3.2));
    flutePattern = max(flutePattern, localMask * (0.5 + 0.5 * sin(fanAng * 7.0)));
    humBright = max(humBright, on * sing * exp(-dot((q - vec2(0.0, 0.04 * sc)) * 2.8, (q - vec2(0.0, 0.04 * sc)) * 2.8)));
  }

  float dShells = min(dLower, dUpper);
  float dAll = min(min(dShells, dCavity), dPearl);
  float softOnly = step(0.2, EDGE);

  float lowCov = fillw(dLower, 0.34) * step(cut, 0.06 * sc);
  float cavCov = fillw(dCavity, 0.32) * step(cut, 0.04 * sc);
  float prlCov = fillw(dPearl, 0.28) * step(cut, 0.03 * sc);
  float upCov = fillw(dUpper, 0.34) * step(cut, 0.06 * sc);

  float solidCov = max(max(lowCov, upCov), max(cavCov, prlCov));
  float glowCov = softOnly * EDGE * (0.30 + 0.38 * humBright) * halo(max(dAll, 0.0), 0.14)
    * (1.0 - smoothstep(0.82, 1.0, max(abs(uv.x), abs(uv.y))));
  float cover = max(solidCov, glowCov);

  // Paint shells cleanly in secondary/primary with rich dark mantle cavity and glowing accent pearl
  vec3 lowCol = mix(c1, c0, 0.24 + 0.24 * flutePattern);
  lowCol = inked(lowCol, dLower);

  vec3 cavCol = EDGE < 0.2 ? c1 * 0.68 : mix(c1, c2, 0.26 + 0.38 * humBright);
  cavCol = inked(cavCol, dCavity);

  vec3 prlCol = mix(c2, c0, EDGE < 0.2 ? 0.0 : (0.20 + 0.20 * humBright));
  prlCol = inked(prlCol, dPearl);

  vec3 upCol = mix(c0, c1, 0.24 * (1.0 - flutePattern));
  if (EDGE >= 0.2) {
    upCol = mix(upCol, c2, 0.22 * flutePattern + 0.26 * humBright);
  }
  upCol = inked(upCol, dUpper);

  vec3 solidRgb = lowCol;
  solidRgb = mix(solidRgb, cavCol, cavCov);
  solidRgb = mix(solidRgb, upCol, upCov);
  // Keep the singing pearl crisp and luminous in front of the cavity lip
  solidRgb = mix(solidRgb, prlCol, prlCov);

  vec3 rgb = mix(c2, solidRgb, clamp(solidCov / max(cover, 0.0001), 0.0, 1.0));
  return vec4(rgb, cover);
}`,
});
