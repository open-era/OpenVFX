// Shapes for shadow.bouncing-parade-float: cast parade float silhouette shadow, ground contact shadow,
// scalloped bounce impact ring, and the bouncing parade float object.
import { defineShape } from '../core/define.ts';

/**
 * Projected cast shadow of a parade float: twin wheels, scalloped skirt, stacked carnival tiers,
 * and a radiating festival crown silhouette. Shears and softens as the float rises to bounce apex,
 * and sharpens tightly on touchdown.
 */
export const paradeFloatCastShadow = defineShape({
  name: 'parade-float-cast-shadow',
  about: 'Projected cast shadow silhouette of a bouncing parade float with scalloped skirt, tiered deck and crown.',
  params: {
    height: 0.25,
    skew: -0.18,
    length: 1,
    tiers: 2,
    scallop: 1,
    phase: 0,
    solid: 0,
  },
  glsl: `float sdBox(vec2 p, vec2 b) {
  vec2 d = abs(p) - b;
  return length(max(d, 0.0)) + min(max(d.x, d.y), 0.0);
}
vec4 shape(vec2 uv) {
  float S = clamp(p_solid, 0.0, 1.0);
  float h = clamp(p_height, 0.0, 1.0);
  float len = clamp(p_length, 0.55, 1.45);
  float tau = 6.2831853;

  // Foreshorten and shear onto the pavement in front of the float: wheels meet the ground shadow near the top of the
  // quad (q.y near -0.44 after vertical flip) while the scalloped skirt, tiers and sunburst crown project downward
  // and obliquely along the light angle.
  float vScale = mix(0.68, 0.94, clamp((len - 0.55) / 0.9, 0.0, 1.0)) * mix(0.94, 1.08, h);
  float hScale = mix(1.06, 0.88, h);
  vec2 q = vec2(
    (uv.x * ASPECT - (0.42 - uv.y) * p_skew * (0.55 + 0.45 * h)) / max(hScale, 0.5),
    -(uv.y + 0.04) / max(vScale, 0.45)
  );

  // Twin wheels at the base of the float silhouette.
  float dWheelL = length(q - vec2(-0.44, -0.44)) - 0.14;
  float dWheelR = length(q - vec2(0.44, -0.44)) - 0.14;
  float dWheels = min(dWheelL, dWheelR);

  // Scalloped bunting skirt silhouette.
  float wave = abs(sin(q.x * 10.5 + p_phase * tau));
  float hem = -0.37 - 0.085 * p_scallop * wave;
  float skirtCenter = (-0.02 + hem) * 0.5;
  float skirtHalfH = max(0.06, (-0.02 - hem) * 0.5);
  float dSkirt = sdBox(q - vec2(0.0, skirtCenter), vec2(0.68, skirtHalfH)) - 0.025;

  // Stacked carnival tiers (1..3).
  float dTiers = 10.0;
  float tierCount = clamp(p_tiers, 1.0, 3.0);
  float tierH = 0.36 / tierCount;
  for (int i = 0; i < 3; i++) {
    float fi = float(i);
    if (fi + 0.5 <= tierCount) {
      float yMid = -0.02 + (fi + 0.5) * tierH;
      float halfW = 0.56 - fi * 0.13;
      float dT = sdBox(q - vec2(0.0, yMid), vec2(halfW, tierH * 0.52)) - 0.02;
      dTiers = min(dTiers, dT);
    }
  }

  // Crowning festival sunburst / plume fan silhouette on top of the upper tier.
  float topY = 0.34;
  vec2 cr = q - vec2(0.0, topY - 0.02);
  float cAng = atan(cr.y, cr.x);
  float fanR = 0.25 + 0.055 * cos(cAng * 7.0);
  float dCrown = max(length(cr) - fanR, -cr.y - 0.02);

  // Side decorative pennant tips.
  float dPenL = length(q - vec2(-0.62, 0.12)) - 0.085;
  float dPenR = length(q - vec2(0.62, 0.12)) - 0.085;

  float dAll = min(min(dWheels, dSkirt), min(dTiers, min(dCrown, min(dPenL, dPenR))));

  // Soft themes: deep layered umbra with height-reactive penumbra and festive rim.
  float edgeW = mix(0.055, 0.14, h);
  float softFill = fillw(dAll, edgeW);
  float penumbra = halo(max(dAll, 0.0), mix(0.08, 0.22, h)) * EDGE * (1.0 - S) * 0.62;
  float softA = clamp(max(softFill * mix(0.92, 0.68, h), penumbra), 0.0, 0.94);

  // Flat themes: crisp solid cast silhouette with diagonal carnival shadow stripes (un-inked so float pops in front).
  float flatFill = fillw(dAll, 0.045);
  float a = mix(softA, flatFill, S);

  // Colour composition across secondary (c0), accent (c1) and primary (c2) so recolour & 3-colour lists show vividly
  // while diagonal shadow hatching unmistakably reads as a cast pavement shadow in flat & soft themes alike.
  float stripe = step(0.54, fract((q.x * 1.5 + q.y * 1.1) * 4.2));
  float rim = clamp(1.0 - smoothstep(0.0, mix(0.08, 0.11, S), -dAll), 0.0, 1.0);
  float hemBand = clamp(1.0 - smoothstep(0.0, 0.11, abs(q.y - hem)), 0.0, 1.0) * smoothstep(-0.74, -0.58, q.x) * (1.0 - smoothstep(0.58, 0.74, q.x));
  vec3 deepShade = mix(c0 * 0.62, c2 * 0.52, 0.24 * (1.0 - h));
  vec3 hatched = mix(deepShade, c0 * 0.84, stripe * mix(0.28, 0.48, S));
  vec3 col = mix(hatched, c1 * 0.9, clamp(rim * mix(0.52, 0.36, S) + hemBand * 0.44, 0.0, 0.82));
  return vec4(col, a);
}`,
});

/**
 * Ground-space contact shadow anchored directly beneath the float's wheels and scalloped hem.
 * Swells wide and bold on landing, contracts tightly as the float leaps toward apex.
 */
export const paradeGroundShadow = defineShape({
  name: 'parade-ground-shadow',
  about: 'Ground-space contact shadow pool beneath the bouncing parade float wheels that swells on impact and shrinks at apex.',
  params: {
    height: 0.25,
    scallop: 1,
    stretch: 1,
    solid: 0,
  },
  glsl: `vec4 shape(vec2 uv) {
  float S = clamp(p_solid, 0.0, 1.0);
  float h = clamp(p_height, 0.0, 1.0);
  float rx = clamp(0.78 * p_stretch, 0.45, 0.92) * mix(1.04, 0.58, h);
  float ry = 0.54 * mix(1.06, 0.52, h);

  vec2 e = vec2(uv.x / max(rx, 0.1), uv.y / max(ry, 0.1));
  float ang = atan(e.y, e.x);
  float wave = 0.055 * p_scallop * cos(ang * 8.0);
  float dPool = (length(e) - (1.0 + wave)) * min(rx, ry);

  // Twin grounded contact pads beneath the left and right wheels.
  float wx = rx * 0.54;
  vec2 wL = vec2((uv.x + wx) / (rx * 0.34), uv.y / (ry * 0.62));
  vec2 wR = vec2((uv.x - wx) / (rx * 0.34), uv.y / (ry * 0.62));
  float dPads = min(length(wL) - 1.0, length(wR) - 1.0) * ry * 0.5;
  float dAll = min(dPool, dPads);

  float poolIn = fillw(dAll, mix(0.08, 0.045, S));
  float padIn = fillw(dPads, mix(0.07, 0.04, S));
  float glowOut = halo(max(dAll, 0.0), mix(0.18, 0.08, h)) * EDGE * (1.0 - S) * 0.58;
  float a = mix(clamp(max(poolIn * mix(0.88, 0.64, h), glowOut), 0.0, 0.92), poolIn, S);

  float outerRim = clamp(1.0 - smoothstep(0.0, 0.12, -dAll), 0.0, 1.0);
  vec3 baseCol = mix(c0 * 0.66, c2 * 0.56, 0.38 * padIn * (1.0 - 0.35 * h));
  vec3 col = mix(baseCol, c1 * 0.92, outerRim * mix(0.58, 0.42, S));
  return vec4(col, a);
}`,
});

/**
 * Ground-space scalloped bounce shock ring that pulses outward from the pavement on every touchdown.
 * Thickness reaches 0 cleanly between bounces so flat themes never leave a ghost.
 */
export const bounceImpactRing = defineShape({
  name: 'bounce-impact-ring',
  about: 'Scalloped ground rebound ring expanding outward on each parade float touchdown.',
  params: {
    expand: 0,
    thick: 0.08,
    scallop: 1,
    solid: 0,
  },
  glsl: `vec4 shape(vec2 uv) {
  float S = clamp(p_solid, 0.0, 1.0);
  float w = p_thick;
  float alive = step(mix(0.005, 0.018, S), w);
  float pxW = PIXEL > 0.0 ? max(w, PIXEL * 1.05 * alive) : w;

  vec2 e = vec2(uv.x, uv.y * 1.28);
  float ang = atan(e.y, e.x);
  float rad = mix(0.32, 0.84, clamp(p_expand, 0.0, 1.0));
  float lobes = 0.055 * p_scallop * cos(ang * 10.0);
  float d = abs(length(e) - (rad + lobes)) - pxW * 0.5;

  float inside = fillw(d, max(0.04, pxW * 1.25)) * alive;
  float glowA = halo(max(d, 0.0), min(0.14, pxW * 2.2)) * EDGE * (1.0 - S) * 0.75 * alive;
  float a = max(inside, glowA);

  float hot = 1.0 - clamp(p_expand * 1.3, 0.0, 1.0);
  vec3 col = mix(c0, c1, 0.35 + 0.3 * (0.5 + 0.5 * sin(ang * 5.0)));
  col = mix(col, c2, hot * 0.42 * (1.0 - S * 0.5));
  vec3 body = mix(col, inked(col, d), smoothstep(0.04, 0.095, pxW) * S * 0.75);
  return vec4(mix(c0, body, inside), a);
}`,
});

/**
 * The bouncing parade float itself (object part): oversized spinning wheels, scalloped festive skirt
 * with alternating panels, stacked carnival tiers with bunting medallions, crowning starburst plume,
 * elastic squash-and-stretch and playful bounce rock tilt.
 */
export const bouncingParadeFloat = defineShape({
  name: 'bouncing-parade-float',
  about: 'A festive parade float with spinning wheels, scalloped bunting skirt, stacked tiers and sunburst crest that squashes and stretches on every bounce.',
  params: {
    sx: 1,
    sy: 1,
    tilt: 0,
    tiers: 2,
    scallop: 1,
    spin: 0,
    impact: 0,
    solid: 0,
  },
  glsl: `float sdBox(vec2 p, vec2 b) {
  vec2 d = abs(p) - b;
  return length(max(d, 0.0)) + min(max(d.x, d.y), 0.0);
}
vec4 over(vec4 top, vec4 under) {
  float a = top.a + under.a * (1.0 - top.a);
  vec3 c = (top.rgb * top.a + under.rgb * under.a * (1.0 - top.a)) / max(a, 1e-4);
  return vec4(c, a);
}
vec4 shape(vec2 uv) {
  float S = clamp(p_solid, 0.0, 1.0);
  float tau = 6.2831853;

  // Keep a balanced 14% margin inside the quad so squash, stretch and tilt never clip while reading bold at game scale.
  vec2 p = vec2(uv.x * ASPECT, uv.y) * 1.14;
  // Pivot around the bottom wheel line (y = -0.68) for natural squash-and-stretch and playful bounce rock.
  vec2 pivot = vec2(0.0, -0.68);
  vec2 q = p - pivot;
  q = rot2(p_tilt) * q;
  q = vec2(q.x / max(p_sx, 0.65), q.y / max(p_sy, 0.65)) + pivot;

  vec4 acc = vec4(0.0);

  // 1. Crowning sunburst fan behind the top tier (alternating primary c0 and accent c2 rays).
  float topY = 0.28;
  vec2 fr = q - vec2(0.0, topY - 0.04);
  float fAng = atan(fr.y, fr.x);
  float fanR = 0.34 + 0.065 * cos(fAng * 7.0);
  float dFan = max(length(fr) - fanR, -fr.y - 0.02);
  float ray = step(0.5, fract(fAng * 7.0 / 3.14159265));
  vec3 fanCol = mix(c2, c0, ray);
  fanCol = mix(fanCol, c1, 1.0 - smoothstep(-0.07, -0.05, dFan));
  acc = over(vec4(inked(fanCol, dFan), fillw(dFan, 0.22)), acc);

  // 2. Twin festive side pennants waving from the deck rails.
  for (int i = 0; i < 2; i++) {
    float side = i == 0 ? -1.0 : 1.0;
    vec2 pr = q - vec2(side * 0.72, 0.02 + 0.05 * p_impact);
    float dPen = sdBox(pr, vec2(0.11, 0.08)) - 0.03;
    vec3 penCol = i == 0 ? c2 : c1;
    acc = over(vec4(inked(penCol, dPen), fillw(dPen, 0.18)), acc);
  }

  // 3. Oversized bouncing carnival wheels (drawn behind skirt hem so skirt overlaps neatly).
  for (int i = 0; i < 2; i++) {
    float side = i == 0 ? -1.0 : 1.0;
    vec2 wr = q - vec2(side * 0.46, -0.52);
    float rW = length(wr);
    float dW = rW - 0.175;
    float wAng = atan(wr.y, wr.x) + p_spin * tau;
    float spoke = 1.0 - step(0.055 / max(rW, 0.02), abs(sin(wAng * 3.0)));
    vec3 wCol = c1 * 0.62;
    wCol = mix(wCol, c0, 1.0 - smoothstep(-0.055, -0.04, dW));
    wCol = mix(wCol, c2, spoke * (1.0 - step(0.11, rW)));
    wCol = mix(wCol, c2, 1.0 - step(0.045, rW));
    acc = over(vec4(inked(wCol, dW), fillw(dW, 0.2)), acc);
  }

  // 4. Stacked carnival tiers (1..3) with festive medallions and trim.
  float tierCount = clamp(p_tiers, 1.0, 3.0);
  float tierH = 0.42 / tierCount;
  for (int k = 0; k < 3; k++) {
    float fk = float(k);
    if (fk + 0.5 <= tierCount) {
      float y0 = -0.14 + fk * tierH;
      float yc = y0 + tierH * 0.5;
      float wk = 0.64 - fk * 0.14;
      float dT = sdBox(q - vec2(0.0, yc), vec2(wk, tierH * 0.48)) - 0.02;
      vec3 tCol = mod(fk, 2.0) < 0.5 ? c1 : c0;
      float topBand = step(y0 + tierH * 0.72, q.y);
      tCol = mix(tCol, c2, topBand);
      float cell = 0.28;
      vec2 dotP = vec2((fract(q.x / cell + 0.5) - 0.5) * cell, q.y - (yc - tierH * 0.06));
      float dDot = length(dotP) - min(0.055, tierH * 0.24);
      tCol = mix(tCol, c2, (1.0 - step(0.0, dDot)) * (1.0 - topBand));
      acc = over(vec4(inked(tCol, dT), fillw(dT, 0.22)), acc);
    }
  }

  // 5. Painted scalloped bunting skirt over the chassis.
  float bw = 0.76;
  float px = (q.x / bw * 0.5 + 0.5) * 6.0;
  float pi = floor(px);
  float fracX = abs(fract(px) - 0.5) * 2.0;
  float arch = sqrt(max(1.0 - fracX * fracX, 0.0));
  float hem = -0.42 - 0.095 * p_scallop * arch;
  float skMid = (-0.14 + hem) * 0.5;
  float skHalf = max(0.08, (-0.14 - hem) * 0.5);
  float dSk = sdBox(q - vec2(0.0, skMid), vec2(bw, skHalf)) - 0.025;
  float m = mod(pi, 3.0);
  vec3 sCol = m < 0.5 ? c0 : (m < 1.5 ? c1 : c2);
  float trim = 1.0 - step(0.075, q.y - hem);
  sCol = mix(sCol, m > 1.5 ? c0 : c2, trim);
  sCol *= 0.84 + 0.16 * smoothstep(hem, -0.14, q.y);
  acc = over(vec4(inked(sCol, dSk), fillw(dSk, 0.22)), acc);

  // 6. Bright carnival deck rail over the skirt.
  float dRail = sdBox(q - vec2(0.0, -0.12), vec2(bw * 1.04, 0.042)) - 0.015;
  vec3 railCol = mix(c2, c0, 0.25 * p_impact);
  acc = over(vec4(inked(railCol, dRail), fillw(dRail, 0.18)), acc);

  // Soft outer celebratory rim glow on soft themes only.
  float softGlow = (1.0 - S) * EDGE * 0.22 * halo(max(dSk, 0.0), 0.14);
  if (softGlow > acc.a) {
    acc = vec4(mix(c0, c2, 0.5), softGlow);
  }
  return acc;
}`,
});
