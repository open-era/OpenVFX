// Shapes for ui.pressure-dial-redline-tremble: round machined pressure dial face with
// graduated scale and hub, pulsing red warning sector, and a tapered pointer that trembles at the limit.
import { defineShape } from '../core/define.ts';

const HELPERS = `
float boxQ(vec2 p, vec2 b) {
  vec2 d = abs(p) - b;
  return max(d.x, d.y);
}
`;

/**
 * Round pressure gauge housing: lit metal bezel with cardinal rivets, recessed brushed face,
 * O(1) polar graduated scale (major divisions split in four), bottom label plate and turned hub.
 * c0: recessed face & rivet seats (secondary), c1: bezel, safe ticks & plate (primary),
 * c2: warning-zone ticks, collar ring & lip pins (accent).
 */
export const redlineDialFace = defineShape({
  name: 'redline-dial-face',
  about: 'A round machined pressure gauge face with lit bezel, brushed recessed dial, graduated ticks and central hub.',
  thin: '',
  params: {
    divisions: 10,
    warnStart: 0.68,
    span: 2.3,
  },
  glsl: `${HELPERS}
vec4 shape(vec2 uv) {
  vec2 q = uv / 0.78;
  float r = length(q);
  float px = max(PIXEL / 0.78, 0.0035);
  float span = p_span;
  float a = atan(q.x, q.y + 1e-5);
  float inScale = step(-span, a) * step(a, span);

  float dOuter = (r - 1.0) * 0.78;
  float dBezelIn = (0.855 - r) * 0.78;
  float cov = fillw(dOuter, 0.22);

  // Recessed brushed face in c0 with radial vignette and a slow glass sheen band.
  float vign = mix(0.70, 1.04, smoothstep(0.04, 0.86, r));
  float brushed = 0.965 + 0.035 * sin(r * 76.0 + a * 2.0);
  vec3 face = c0 * vign * brushed;
  face *= 1.0 - 0.34 * smoothstep(0.75, 0.86, r);
  float sheenPos = -0.82 + 1.64 * U;
  float band = (1.0 - smoothstep(0.0, 0.15, abs(dot(q, vec2(0.64, 0.77)) - sheenPos)));
  face = mix(face, mix(c1, c0, 0.35) * 1.16, band * (0.10 + 0.22 * step(0.2, EDGE)));

  // Graduated scale in O(1) polar sector math: four minor steps per major division.
  float D = clamp(floor(p_divisions + 0.5), 5.0, 16.0);
  float N = D * 4.0;
  float stepAng = 2.0 * span / N;
  float idx = clamp(floor((a + span) / stepAng), 0.0, N - 1.0);
  float ca = -span + (idx + 0.5) * stepAng;
  float rad = dot(q, vec2(sin(ca), cos(ca)));
  float tang = dot(q, vec2(cos(ca), -sin(ca)));
  float mi = mod(idx, 4.0);
  float isMajor = 1.0 - step(0.5, min(mi, 4.0 - mi));
  float outR = 0.815;
  float inR = mix(0.740, 0.650, isMajor);
  float halfW = max(mix(0.012, 0.020, isMajor), px);
  float midR = 0.5 * (outR + inR);
  float halfL = 0.5 * (outR - inR);
  float dTickQ = boxQ(vec2(rad - midR, tang), vec2(halfL, halfW));
  float tickCov = fillw(dTickQ * 0.78, 0.10) * inScale;
  float inWarn = step(p_warnStart, (ca + span) / (2.0 * span));
  vec3 tickCol = c2;
  tickCol = mix(tickCol, c1, 0.22 * (1.0 - inWarn));
  tickCol = mix(tickCol, c2 * 1.18, isMajor * (1.0 - inWarn) * 0.35);

  // Recessed inner dial ring in c2 (accent), carrying concentric pressure grooves.
  float dInnerQ = max(0.235 - r, r - 0.425);
  float innerCov = fillw(dInnerQ * 0.78, 0.14) * step(r, 0.84);
  vec3 innerCol = c2 * (0.62 + 0.16 * brushed + 0.08 * sin(r * 54.0 - a * 2.0));
  innerCol = mix(innerCol, c0 * 0.55, fillw((abs(r - 0.425) - 0.012) * 0.78, 0.08) * 0.75);
  innerCol = mix(innerCol, c0 * 0.55, fillw((abs(r - 0.235) - 0.010) * 0.78, 0.08) * 0.75);

  // Bottom label plate with two vent slots in the open bottom gap of the scale.
  float dPlateQ = boxQ(q - vec2(0.0, -0.735), vec2(0.27, 0.085));
  float plateCov = fillw(dPlateQ * 0.78, 0.12) * step(r, 0.84);
  float dSlotQ = boxQ(vec2(abs(q.x) - 0.11, q.y + 0.735), vec2(0.055, 0.026));
  float slotCov = fillw(dSlotQ * 0.78, 0.08);
  vec3 plateCol = mix(c1 * 0.86, c0 * 0.42, slotCov);

  // Turned hub: collar ring, bevel and rivet.
  float dHubQ = r - 0.185;
  float dCollarQ = r - 0.125;
  float dRivetQ = r - 0.052;
  float hubLit = clamp(0.74 + 0.26 * dot(normalize(q + vec2(1e-4)), vec2(-0.5, 0.86)), 0.55, 1.0);
  vec3 hubCol = mix(c1 * hubLit, c0 * 0.45, fillw(dHubQ * 0.78, 0.14));
  hubCol = mix(c1, c2, fillw((abs(dCollarQ) - 0.014) * 0.78, 0.08) * 0.85);
  hubCol = mix(hubCol, c0 * 0.40, fillw(dCollarQ * 0.78, 0.14));
  hubCol = mix(hubCol, c0 * 0.38, fillw(dRivetQ * 0.78, 0.09));

  // Outer machined bezel in c1 with directional sheen, lip highlight and cardinal rivets.
  float lit = clamp(0.66 + 0.34 * dot(normalize(q + vec2(1e-4)), vec2(-0.55, 0.83)), 0.5, 1.0);
  vec3 bezel = c1 * lit;
  float lip = fillw((abs(r - 0.975) - 0.014) * 0.78, 0.12);
  bezel = mix(bezel, mix(c1, c0, 0.42) * 1.22, lip * 0.55);
  float groove = fillw((abs(r - 0.862) - 0.010) * 0.78, 0.10);
  bezel = mix(bezel, c0 * 0.42, groove * 0.75);
  vec2 aq = abs(q);
  vec2 rv = aq.x > aq.y ? vec2(0.928, 0.0) : vec2(0.0, 0.928);
  float dRivetBQ = length(aq - rv) - max(0.028, px * 1.2);
  bezel = mix(bezel, c0 * 0.38, fillw(dRivetBQ * 0.78, 0.10) * 0.80);
  bezel = mix(bezel, c2 * 0.92, fillw((dRivetBQ + 0.013) * 0.78, 0.08) * 0.55);

  vec3 rgb = face;
  rgb = mix(rgb, innerCol, innerCov);
  rgb = mix(rgb, tickCol, tickCov);
  rgb = mix(rgb, plateCol, plateCov);
  rgb = mix(rgb, hubCol, fillw(dHubQ * 0.78, 0.14));
  float inBezel = fillw(dBezelIn, 0.16);
  rgb = mix(rgb, bezel, inBezel);

  return vec4(inked(rgb, dOuter), cov);
}`,
});

/**
 * Redline warning sector band lying just inside the tick ring, with a hot centre stripe,
 * rapid pressure flicker and edge wobble that grows with the trembling pointer.
 * c0: warning band (accent), c1: hot centre stripe (core), c2: outer edge flush (primary).
 */
export const redlineZoneArc = defineShape({
  name: 'redline-zone-arc',
  about: 'A red warning sector band inside the dial ticks that flickers and wobbles while the pointer trembles.',
  thin: '',
  params: {
    span: 2.3,
    warnStart: 0.68,
    pulse: 0.8,
  },
  glsl: `
vec4 shape(vec2 uv) {
  vec2 q = uv / 0.78;
  float r = length(q);
  float a = atan(q.x, q.y + 1e-5);
  float span = p_span;
  float aW = -span + 2.0 * span * clamp(p_warnStart, 0.0, 0.92);
  float aE = span;
  float trem = clamp(p_pulse, 0.0, 1.6);

  // Rapid pressure flicker and band wobble; T keeps counting smoothly across the held loop.
  float flick = 0.66 + 0.34 * sin(T * 29.0 + PLAY * 6.283) * (0.35 + 0.65 * min(trem, 1.0));
  flick += 0.12 * sin(T * 47.0 + a * 4.0) * min(trem, 1.0);
  float wob = 0.013 * min(trem, 1.25) * sin(T * 37.0 + a * 9.0);

  float inR = 0.450 + wob;
  float outR = 0.638 - wob;
  float dRad = max(inR - r, r - outR);
  float dAng = max(aW - a, a - aE);
  float dQ = max(dRad, dAng * max(r, 0.05));
  float cov = fillw(dQ * 0.78, 0.10);

  float hot = (1.0 - smoothstep(0.0, 0.040, abs(r - (inR + (outR - inR) * 0.42))));
  float inner = (1.0 - smoothstep(0.0, 0.020, abs(r - inR)));
  vec3 rgb = mix(c0, c2, 0.24 * smoothstep(0.595, 0.638, r));
  rgb = mix(rgb, c1, clamp(hot * (0.30 + 0.45 * flick) + inner * 0.20 * flick, 0.0, 1.0));
  rgb *= 0.84 + 0.32 * flick;

  float haloA = step(0.2, EDGE) * 0.42 * halo(max(dQ, 0.0) * 0.78, 0.095) * (0.5 + 0.5 * min(flick, 1.0));
  return vec4(rgb, max(cov, haloA));
}`,
});

/**
 * Tapered pressure pointer with counterweight tail, centre hub, ridge highlight and hot tip.
 * Points up (+y) at angle 0; rotates clockwise with positive angle. Tremble is computed inside
 * the shader from T so it starts exactly at zero when the held layer begins and keeps looping smoothly.
 * c0: pointer blade (accent), c1: counterweight & hub (primary), c2: ridge, collar, rivet & hot tip (core).
 */
export const redlineNeedle = defineShape({
  name: 'redline-needle',
  about: 'A tapered pressure-gauge pointer with counterweight tail and hub that shudders when held in the red.',
  thin: '',
  params: {
    angle: 0,
    width: 1,
    tremble: 0,
    w1: 34.5,
    w2: 56.5,
    w3: 78.5,
    glow: 0.5,
  },
  glsl: `${HELPERS}
vec4 shape(vec2 uv) {
  vec2 q = uv / 0.78;
  float r = length(q);
  float px = max(PIXEL / 0.78, 0.0035);
  float w = clamp(p_width, 0.55, 1.7);
  float pg = clamp(p_glow, 0.0, 1.5);

  // Seeded composite shudder that is zero at T = 0 and smooth over time.
  float wA = 0.56 + 0.18 * PLAY;
  float wB = 0.28 - 0.07 * PLAY;
  float wC = 0.16 - 0.09 * PLAY;
  float ph2 = PLAY * 6.28318;
  float ph3 = PLAY * 12.5664;
  float jit = p_tremble * (wA * sin(T * p_w1)
    + wB * (sin(T * p_w2 + ph2) - sin(ph2))
    + wC * (sin(T * p_w3 + ph3) - sin(ph3)));
  float ang = p_angle + jit;
  vec2 axis = vec2(sin(ang), cos(ang));
  vec2 perp = vec2(cos(ang), -sin(ang));
  float x = dot(q, perp);
  float y = dot(q, axis);

  // Tapered blade with rounded tip.
  float tB = clamp(y / 0.82, 0.0, 1.0);
  float hw = mix(0.085, 0.030, tB) * w;
  float dBlade = max(abs(x) - hw, max(-y, y - 0.82));
  float dTip = length(q - axis * 0.82) - max(0.030 * w, px * 1.1);
  dBlade = min(dBlade, dTip);

  // Counterweight tail with a round weight end.
  float dTail = max(abs(x) - 0.045 * w, max(-0.25 - y, y));
  float dTailEnd = length(q + axis * 0.25) - 0.075 * w;
  dTail = min(dTail, dTailEnd);

  float dHub = r - 0.165;
  float dAll = min(min(dBlade, dTail), dHub);
  float aFill = fillw(dAll * 0.78, 0.18);
  float aGlow = step(0.2, EDGE) * 0.32 * halo(max(dAll, 0.0) * 0.78, 0.075) * (0.45 + 0.55 * pg);

  // Blade in vivid c0 with a slim c2 ridge light and hot tip.
  float ridge = smoothstep(hw, -hw * 0.35, x);
  vec3 blade = mix(c0 * 0.86, mix(c0, c2, 0.20 + 0.26 * pg), ridge);
  blade = mix(blade, c2, smoothstep(0.62, 0.86, y) * (0.22 + 0.36 * pg));

  vec3 rgb = blade;
  float inTail = fillw(min(dTail, dTailEnd) * 0.78, 0.14);
  rgb = mix(rgb, c1 * 0.92, inTail * step(y, 0.0));
  float inHub = fillw(dHub * 0.78, 0.14);
  float hubLit = clamp(0.72 + 0.28 * dot(normalize(q + vec2(1e-4)), vec2(-0.5, 0.86)), 0.55, 1.0);
  rgb = mix(rgb, c1 * hubLit, inHub);
  float inCollar = fillw((abs(r - 0.125) - 0.014) * 0.78, 0.08);
  rgb = mix(rgb, c2, inCollar * 0.85);
  float inRivet = fillw((r - 0.050) * 0.78, 0.12);
  rgb = mix(rgb, c2, inRivet);

  // Ink outline scaled to the narrow blade so flat themes keep its colour core visible.
  float hwUv = hw * 0.78;
  float inkD = dAll * 0.78 * max(1.0, 0.060 / max(hwUv, 0.016));
  rgb = inked(rgb, inkD);

  return vec4(rgb, max(aFill, aGlow));
}`,
});
