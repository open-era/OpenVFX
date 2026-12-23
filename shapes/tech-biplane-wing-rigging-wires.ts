// Shapes for tech.biplane-wing-rigging-wires: an open biplane upper/lower wing bay with aerodynamic tips, central
// fuselage cowling and cabane/interplane struts, acoustic standing-wave ladder resonance halos, and brass turnbuckles.
import { defineShape } from '../core/define.ts';

/**
 * Front-elevation open biplane wing bay: gracefully cambered upper and lower linen wings with gentle dihedral and
 * rounded tips, central cowling nose fairing with angled cabane struts, and outer streamlined interplane struts.
 * c0 paints the sunlit doped-linen wings & cowling highlight, c1 the wooden struts, cowling body & rib shading,
 * and c2 the reflected singing-wire light along the inner wing spars and brass fittings.
 */
export const biplaneWingBay = defineShape({
  name: 'biplane-wing-bay',
  about: 'Open biplane upper and lower wings with rounded tips, central cowling, cabane/interplane struts and linen ribs.',
  params: { pitch: 2, phase: 0, open: 1 },
  thin: '',
  glsl: `float bwbBox(vec2 q, vec2 b, float r) {
  vec2 d = abs(q) - max(b - r, vec2(0.001));
  return length(max(d, 0.0)) + min(max(d.x, d.y), 0.0) - r;
}

float bwbSeg(vec2 p, vec2 a, vec2 b, float r) {
  vec2 pa = p - a, ba = b - a;
  float h = clamp(dot(pa, ba) / max(dot(ba, ba), 1e-4), 0.0, 1.0);
  return length(pa - ba * h) - r;
}

vec4 shape(vec2 uv) {
  float op = clamp(p_open, 0.0, 1.0);
  if (op < 0.05) return vec4(0.0);

  vec2 p = uv / op;
  float px = max(PIXEL, 0.7071 * length(fwidth(uv)));

  // Gentle classic biplane upward dihedral toward the outer wingtips.
  float wingY = 0.58;
  float wingT = 0.105;
  float dihedral = 0.045 * clamp(abs(p.x) / 0.84, 0.0, 1.0);
  float tipTaperU = 1.0 - 0.24 * pow(clamp(abs(p.x) / 0.84, 0.0, 1.0), 2.8);
  float tipTaperL = 1.0 - 0.24 * pow(clamp(abs(p.x) / 0.77, 0.0, 1.0), 2.8);
  float dUpper = bwbBox(vec2(p.x, p.y - (wingY + dihedral)), vec2(0.84, wingT * tipTaperU), 0.048);
  float dLower = bwbBox(vec2(p.x, p.y + (wingY - dihedral * 0.75)), vec2(0.77, wingT * tipTaperL), 0.048);

  // Compact central fuselage nose cowling & spinner seated cleanly on the lower wing center.
  float dFuse = length(vec2(p.x * 1.05, (p.y + 0.50) * 1.12)) - 0.19;
  float dSpinner = length(vec2(p.x, p.y + 0.50)) - 0.068;

  // Outer streamlined wooden interplane struts (x = +/-0.58) and angled central cabane struts rising from the cowling.
  float dStrutOut = bwbBox(vec2(abs(p.x) - 0.58, p.y), vec2(0.044, wingY + 0.02), 0.016);
  float dCabane = bwbSeg(vec2(abs(p.x), p.y), vec2(0.11, -0.44), vec2(0.19, wingY), 0.028);

  float dStruts = min(dStrutOut, dCabane);
  float dWings = min(dUpper, dLower);
  float dBody = min(dWings, dFuse);
  float d = min(dBody, dStruts) * op;

  // Linen wing rib bands along the span for crisp vintage aviation character.
  float ribWave = sin(p.x * 26.0) * 0.5 + 0.5;
  float ribBand = EDGE < 0.2 ? step(0.68, ribWave) : smoothstep(0.35, 0.85, ribWave);
  float isTopWing = step(dUpper, dLower);
  float localY = isTopWing > 0.5 ? (p.y - (wingY + dihedral)) / wingT : (p.y + (wingY - dihedral * 0.75)) / wingT;
  float underside = (1.0 - smoothstep(-0.75, 0.25, localY));

  // Sweeping ladder-of-light acoustic reflection running across the inner faces of both wings.
  float xNorm = clamp((p.x / 0.76) * 0.5 + 0.5, 0.0, 1.0);
  float noteWave = 0.5 + 0.5 * cos((U * p_pitch + p_phase - xNorm) * 6.2831853);
  float innerFace = isTopWing > 0.5 ? (1.0 - smoothstep(-0.85, 0.0, localY)) : smoothstep(0.0, 0.85, localY);
  float wingGlow = innerFace * pow(noteWave, 1.5);

  vec3 wingCol = mix(c0, c1, clamp(max(underside * 0.52, ribBand * 0.36), 0.0, 1.0));
  wingCol = mix(wingCol, c2, wingGlow * 0.84);

  // Central cowling & spinner: shaded c1 nose ring with lit c0 crown and bright c2 spinner boss.
  float cowlLit = smoothstep(-0.66, -0.36, p.y);
  vec3 fuseCol = mix(c1, c0, cowlLit * 0.62);
  fuseCol = mix(fuseCol, c2, (1.0 - smoothstep(-0.02, 0.02, dSpinner)) * 0.85);

  // Wooden struts: rich c1 body with c0 leading highlight and c2 brass end sockets.
  float socket = smoothstep(wingY - 0.16, wingY - 0.04, abs(p.y));
  vec3 strutCol = mix(c1, c0, 0.24);
  strutCol = mix(strutCol, c2, socket * 0.65);

  float onFuse = step(dFuse, min(dWings, dStruts));
  float onWing = step(dWings, dStruts) * (1.0 - onFuse);
  vec3 col = mix(strutCol, wingCol, onWing);
  col = mix(col, fuseCol, onFuse);

  float keep = PIXEL > 1e-4 ? step(0.75 * px, wingT * op) : smoothstep(0.4 * px, 1.15 * px, wingT * op);
  float cov = fillw(d, 0.45) * keep;
  float inkD = d * max(1.0, 0.14 / max(wingT * op, 1e-3));
  vec3 bodyRgb = inked(col, inkD);
  float glowA = EDGE * (0.28 + 0.36 * wingGlow) * halo(max(d, 0.0), 0.08) * keep;
  float a = max(cov, glowA);
  return vec4(mix(col, bodyRgb, smoothstep(0.0, 0.35, cov)), a);
}`,
});

/**
 * Luminous acoustic standing-wave resonance envelopes behind each singing wire in the bay. As each wire hits its
 * rising note in sequence across the wing, its harmonic antinodes brighten like rungs on a ladder of light.
 * c0 paints the lower harmonic aura, c1 the quiet wire resonance, and c2 the peak singing-note crest.
 */
export const wireHumLadder = defineShape({
  name: 'wire-hum-ladder',
  about: 'Acoustic resonance halos and standing-wave rungs lighting sequentially across the biplane wire bay.',
  params: { wires: 5, pitch: 2, phase: 0, glow: 1, open: 1 },
  thin: '',
  glsl: `vec4 shape(vec2 uv) {
  float op = clamp(p_open, 0.0, 1.0);
  if (op < 0.05 || p_glow < 0.03) return vec4(0.0);

  vec2 p = uv / op;
  // Confine cleanly inside the bay between upper and lower wings (|y| <= 0.50, |x| <= 0.72).
  if (abs(p.y) > 0.54 || abs(p.x) > 0.76) return vec4(0.0);

  float px = max(PIXEL, 0.7071 * length(fwidth(uv)));
  float n = max(3.0, floor(p_wires + 0.5));
  float span = 1.08;
  float spacing = span / max(n - 1.0, 1.0);

  // Nearest wire station index and slanted biplane flying-wire brace angle.
  float idx = clamp(floor((p.x + span * 0.5) / spacing + 0.5), 0.0, n - 1.0);
  float wx = -span * 0.5 + idx * spacing;
  float slant = (mod(idx, 2.0) < 0.5 ? 1.0 : -1.0) * 0.14;
  float wireCenter = wx + p.y * slant;

  // Standing acoustic wave envelope along the wire's vertical span (0 at wing anchors, bulging at harmonic antinodes).
  float vFrac = clamp((p.y + 0.49) / 0.98, 0.0, 1.0);
  float harmonic = max(1.0, floor(p_pitch + 0.5));
  float waveEnv = abs(sin(vFrac * 3.14159265 * harmonic)) * sin(vFrac * 3.14159265);

  // Rising-note ladder sweep across wire index 0..n-1 over the 2 s period.
  float wFrac = idx / max(n - 1.0, 1.0);
  float noteLit = pow(0.5 + 0.5 * cos((U * p_pitch + p_phase - wFrac) * 6.2831853), 1.8);

  float flatW = mix(1.22, 1.0, smoothstep(0.05, 0.3, EDGE));
  float rungHalfW = max((0.013 + 0.028 * waveEnv * noteLit) * p_glow * flatW, 0.72 * px / max(op, 0.1));
  float dWire = max(abs(p.x - wireCenter) - rungHalfW, abs(p.y) - 0.48) * op;

  vec3 col = mix(mix(c1, c0, 0.55), c2, clamp(0.28 + 0.72 * noteLit * (0.4 + 0.6 * waveEnv), 0.0, 1.0));
  float keep = PIXEL > 1e-4 ? step(0.65 * px, rungHalfW * op) : smoothstep(0.35 * px, 1.05 * px, rungHalfW * op);

  if (EDGE < 0.2) {
    // Flat themes: draw crisp solid harmonic resonance pods only on actively singing wires so zero alpha dither.
    float activeMask = step(0.30, noteLit * (0.45 + 0.55 * waveEnv));
    float cov = fillw(dWire, 0.25) * keep * activeMask;
    float inkD = dWire * max(1.0, 0.16 / max(rungHalfW * op, 1e-3));
    return vec4(inked(col, inkD), cov);
  }

  float cov = fillw(dWire, 0.25) * keep;
  float glowA = EDGE * (0.26 + 0.70 * noteLit) * halo(max(dWire, 0.0), 0.075 * p_glow + 0.02) * keep;
  float a = max(cov * (0.42 + 0.58 * noteLit), glowA);
  return vec4(col, a);
}`,
});

/**
 * Brass turnbuckle barrels & anchor pins seated where each flying wire meets the upper and lower wings. Each pair
 * flares brightly in c2 as its wire peaks in the rising ladder of notes.
 */
export const riggingTurnbuckles = defineShape({
  name: 'rigging-turnbuckles',
  about: 'Brass turnbuckle anchor barrels along the upper and lower wing spars that glint with each singing wire.',
  params: { wires: 5, pitch: 2, phase: 0, open: 1 },
  thin: '',
  glsl: `vec4 shape(vec2 uv) {
  float op = clamp(p_open, 0.0, 1.0);
  if (op < 0.05) return vec4(0.0);

  vec2 p = uv / op;
  float px = max(PIXEL, 0.7071 * length(fwidth(uv)));
  float n = max(3.0, floor(p_wires + 0.5));
  float span = 1.08;
  float spacing = span / max(n - 1.0, 1.0);

  float idx = clamp(floor((p.x + span * 0.5) / spacing + 0.5), 0.0, n - 1.0);
  float wx = -span * 0.5 + idx * spacing;
  float slant = (mod(idx, 2.0) < 0.5 ? 1.0 : -1.0) * 0.14;
  float signY = p.y >= 0.0 ? 1.0 : -1.0;
  float anchorY = signY * 0.48;
  float anchorX = wx + anchorY * slant;

  float wFrac = idx / max(n - 1.0, 1.0);
  float noteLit = pow(0.5 + 0.5 * cos((U * p_pitch + p_phase - wFrac) * 6.2831853), 2.0);

  float flatW = mix(1.48, 1.0, smoothstep(0.05, 0.3, EDGE));
  float rad = max((0.032 + 0.024 * noteLit) * flatW, 0.76 * px / max(op, 0.1));
  vec2 q = vec2(p.x - anchorX, p.y - anchorY);
  float dPin = (abs(q.x) * 1.15 + abs(q.y) * 0.85) - rad;
  float d = dPin * op;

  vec3 col = mix(mix(c1, c0, 0.65), c2, noteLit * 0.92);
  float keep = PIXEL > 1e-4 ? step(0.65 * px, rad * op) : smoothstep(0.35 * px, 1.05 * px, rad * op);
  float cov = fillw(d, 0.3) * keep;
  float inkD = d * max(1.0, 0.16 / max(rad * op, 1e-3));
  vec3 bodyRgb = inked(col, inkD);
  float glowA = EDGE * (0.25 + 0.65 * noteLit) * halo(max(d, 0.0), 0.075) * keep;
  float a = max(cov, glowA);
  return vec4(mix(col, bodyRgb, smoothstep(0.0, 0.35, cov)), a);
}`,
});
