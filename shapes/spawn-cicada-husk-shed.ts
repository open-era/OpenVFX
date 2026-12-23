// Shapes for spawn.cicada-husk-shed: a parting cicada carapace, its glowing dorsal seam, and the cracked root breach.
import { defineShape } from '../core/define.ts';

/**
 * A moulted cicada carapace split vertically along its dorsal seam into two curved chitin halves.
 * c0 is the pale carapace plate, c1 the deeper segmented chitin ribs, and c2 the bright inner dorsal lip.
 */
export const cicadaHusk = defineShape({
  name: 'cicada-husk',
  about: 'Two symmetrical curved carapace halves parted along a central dorsal seam, with chitin rib ridges.',
  params: {
    split: 0.14,
    width: 0.42,
    height: 0.84,
    ribs: 6,
    bloom: 1,
    rim: 0.13,
  },
  glsl: `vec4 shape(vec2 uv) {
  vec2 q = vec2(abs(uv.x), uv.y);

  // Each half-shell peels outward from the bottom abdomen pivot as the dorsal seam opens.
  float pivotY = -0.74;
  vec2 rel = vec2(q.x - p_split * 0.48, q.y - pivotY);
  float tilt = clamp(p_split * 0.52, 0.0, 0.36);
  vec2 p = rot2(-tilt) * rel;
  p.y += pivotY;

  // Tapered organic cicada carapace profile: rounded upper thorax shoulders, tapered pointed abdomen below.
  float h = max(p_height, 0.25);
  float yn = (p.y - 0.02) / h;
  float yC = clamp(yn, -1.0, 1.0);
  // Broadest around y = +0.28 (thorax), tapering smoothly to a narrow crown and a long segmented abdomen tail.
  float thorax = 0.86 + 0.34 * exp(-pow(abs((yC - 0.3) * 2.1), 2.0)) - 0.28 * (1.0 - smoothstep(-0.95, -0.15, yC));
  float env = sqrt(max(1.0 - yC * yC, 0.0));
  float halfW = max(p_width * thorax * env, 0.015);

  // Signed distance to the curved outer carapace edge and the clean inner dorsal split (p.x >= 0).
  float dOuter = (p.x - halfW) * 0.85;
  float dCap = (abs(yn) - 1.0) * h;
  float dOval = length(max(vec2(dOuter, dCap), vec2(0.0))) + min(max(dOuter, dCap), 0.0);
  // Subtle thoracic waist pinch separating upper pronotum from segmented abdomen.
  float pinch = exp(-pow(abs((yn - 0.02) * 6.5), 2.0));
  float dShell = max(dOval + pinch * 0.026 * smoothstep(0.08, 0.34, p.x), -p.x);

  float px = max(PIXEL, 0.7071 * length(fwidth(uv)));
  float keep = step(0.8 * px, p_width);
  float solidCov = fill(dShell);
  float glowCov = EDGE * p_bloom * 0.36 * halo(max(dShell, 0.0), 0.12) * (1.0 - smoothstep(0.86, 1.0, length(uv)));
  float cover = max(solidCov, glowCov) * keep;

  // Overlapping chitin tergite rib bands curving gently downward toward the outer flank.
  float ribCoord = p.y * p_ribs * 3.14159 + p.x * 2.6;
  float ribWave = sin(ribCoord);
  float ribGroove = smoothstep(0.08, 0.68, ribWave);
  float flankShade = smoothstep(0.05, max(halfW * 0.92, 0.14), p.x);
  // Abdomen segments carry stronger ridges than the smooth upper thorax dome.
  float segMask = 0.5 + 0.5 * (1.0 - smoothstep(-0.35, 0.48, yn));
  vec3 plate = mix(c0, c1, clamp(0.24 + 0.52 * ribGroove * segMask + 0.34 * flankShade, 0.0, 1.0));

  // Luminous dorsal seam lip hugging the freshly parted inner edge.
  float lip = 1.0 - smoothstep(0.0, max(p_rim, 0.035), p.x);
  vec3 body = mix(plate, c2, lip * (0.55 + 0.25 * EDGE));

  vec3 inkedBody = inked(body, dShell);
  vec3 outRgb = mix(c1, inkedBody, clamp(solidCov / max(cover, 0.0001), 0.0, 1.0));
  return vec4(outRgb, cover);
}`,
});

/**
 * The luminous emergence fissure rising between the parted carapace halves, with delicate inner wing-vein chevrons.
 * c0 is the warm dusk accent glow, c1 the hot core spine, and c2 the outer vein/fringe tint.
 */
export const dorsalSeam = defineShape({
  name: 'dorsal-seam',
  about: 'A tapered glowing dorsal fissure with rising pulse waves and curved gossamer emergence veins.',
  params: {
    width: 0.17,
    height: 0.82,
    veins: 1,
    flow: 2,
    bloom: 1,
  },
  thin: 'width',
  glsl: `vec4 shape(vec2 uv) {
  vec2 q = vec2(abs(uv.x), uv.y);
  float h = max(p_height, 0.2);
  float yn = clamp(q.y / h, -1.0, 1.0);

  // Tapered spindle fissure widest at the upper thorax and pointed cleanly at head and tail.
  float spindle = max(1.0 - yn * yn, 0.0);
  float bulge = 0.85 + 0.35 * exp(-pow(abs((yn - 0.22) * 2.4), 2.0));
  float wave = 1.0 + 0.14 * sin(q.y * 8.0 - U * 6.2831853 * p_flow);
  float halfW = max(p_width * (0.18 + 0.82 * pow(spindle, 0.8)) * bulge * wave, 0.004);
  float dVert = abs(q.y) - h;
  float dFissure = length(max(vec2(q.x - halfW, dVert), vec2(0.0))) + min(max(q.x - halfW, dVert), 0.0);

  // Sweeping gossamer wing-vein arcs fanning gently outward from the upper thorax seam (stays graceful, no horns).
  float vY = q.y - 0.16 * h;
  float arcCurve = 0.28 * sin(clamp(q.x * 3.2, 0.0, 1.57)) + 0.14 * q.x;
  float wingSpan = 0.42 + 0.12 * p_veins;
  float dWing1 = max(abs(vY - arcCurve) - max(p_width * 0.22 * p_veins, 0.001), max(q.x - wingSpan, p_width * 0.35 - q.x));
  float dWing2 = max(abs(vY + 0.16 - arcCurve * 0.72) - max(p_width * 0.17 * p_veins, 0.001), max(q.x - wingSpan * 0.82, p_width * 0.35 - q.x));
  float dWings = min(dWing1, dWing2);
  float hasVeins = step(0.05, p_veins);
  float dAll = hasVeins > 0.5 ? min(dFissure, dWings) : dFissure;

  float px = max(PIXEL, 0.7071 * length(fwidth(uv)));
  float keep = step(0.65 * px, p_width);
  float solid = max(fill(dFissure), hasVeins * fillw(dWings, 0.32));
  float haloGlow = EDGE * p_bloom * 0.62 * halo(max(dAll, 0.0), p_width * 1.7 + 0.07) * (1.0 - smoothstep(0.84, 1.0, length(uv)));
  float cover = max(solid, haloGlow) * keep;

  // Hot luminous core down the center spine, rich accent across the fissure, c2 along the gossamer wing veins.
  float spine = 1.0 - smoothstep(0.0, max(halfW * 0.6, 0.015), q.x);
  float risePulse = 0.5 + 0.5 * sin(q.y * 9.5 - U * 6.2831853 * p_flow);
  vec3 seamRgb = mix(c0, c1, clamp(spine * (0.52 + 0.32 * risePulse), 0.0, 1.0));
  vec3 veinRgb = mix(c2, c0, 0.48);
  float isWing = hasVeins * (1.0 - smoothstep(-0.01, 0.01, dWings - dFissure));
  vec3 bodyRgb = mix(seamRgb, veinRgb, isWing);
  float inkD = dAll * max(1.0, 0.11 / max(p_width, 0.001));
  vec3 finalRgb = mix(c0, inked(bodyRgb, inkD), clamp(solid / max(cover, 0.0001), 0.0, 1.0));
  return vec4(finalRgb, cover);
}`,
});

/**
 * Cracked clay & thornwake root breach ring on the ground (space: 'ground').
 * c0 is the earthen rim, c1 the glowing crack lines, c2 the warm inner dusk breach.
 */
export const rootBreach = defineShape({
  name: 'root-breach',
  about: 'A cracked earthen ring with radiating root fissures and a warm inner breach.',
  params: {
    radius: 0.74,
    width: 0.12,
    cracks: 7,
    fill: 0.24,
    turn: 1,
    bloom: 1,
  },
  thin: 'width',
  glsl: `vec4 shape(vec2 uv) {
  float r = length(uv);
  float ang = atan(uv.y, uv.x);
  float n = max(p_cracks, 3.0);
  float cell = 6.2831853 / n;
  float spin = U * cell * p_turn;
  float a = ang - spin;

  // Organic thornwake root wobble around the earthen lip.
  float wob = 0.036 * sin(a * n + PLAY * 6.2831853) + 0.018 * cos(a * (n * 2.0) - PLAY * 4.0);
  float rimR = p_radius + wob;
  float dRim = abs(r - rimR) - p_width * 0.5;

  // Radiating cracked-clay fissures reaching outward from the breach lip.
  float localA = mod(a + cell * 0.5, cell) - cell * 0.5;
  float crackW = max(p_width * 0.4, 0.022) * (1.0 - smoothstep(rimR * 0.85, rimR + 0.23, r));
  float dCrackAngle = abs(localA) * max(r, 0.15) - crackW;
  float dCrackRadial = max(rimR - 0.12 - r, r - (rimR + 0.22));
  float dCrack = max(dCrackAngle, dCrackRadial);

  // Warm inner breach lip inside the cracked clay ring.
  float innerR = p_radius * 0.6;
  float dInner = abs(r - innerR) - p_width * 0.3;

  float px = max(PIXEL, 0.7071 * length(fwidth(uv)));
  float keep = step(0.65 * px, p_width);
  float dAll = min(dRim, min(dCrack, dInner));
  float solid = max(fill(dRim), max(fillw(dCrack, 0.42), fillw(dInner, 0.5)));
  float bloom = EDGE * p_bloom * 0.44 * halo(max(dAll, 0.0), p_width * 1.6 + 0.05) * (1.0 - smoothstep(0.88, 1.0, r));
  float pool = p_fill * fill(r - rimR) * mix(1.0, 0.25 + 0.75 * smoothstep(0.0, rimR, r), EDGE);
  float cover = max(solid, max(bloom, pool)) * keep;

  // Paint ring, cracks and inner lip cleanly with c0, c1 and c2.
  float isCrack = 1.0 - smoothstep(-0.01, 0.01, dCrack - dRim);
  float isInner = 1.0 - smoothstep(-0.01, 0.01, dInner - min(dRim, dCrack));
  vec3 col = mix(c0, c1, isCrack);
  col = mix(col, c2, isInner);
  float inkD = dAll * max(1.0, 0.12 / max(p_width, 0.001));
  vec3 inkedCol = inked(col, inkD);
  vec3 poolCol = mix(c2, c1, smoothstep(0.0, rimR, r));
  vec3 outRgb = mix(poolCol, inkedCol, clamp(solid / max(cover, 0.0001), 0.0, 1.0));
  return vec4(outRgb, cover);
}`,
});
