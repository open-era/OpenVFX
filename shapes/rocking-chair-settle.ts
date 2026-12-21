import { defineShape } from '../core/define.ts';

// A spindle-back wooden rocking chair in three-quarter view, its two curved runners resting on the floor line.
// Layout shared with effects/ambient/rocking-chair-settle.ts: floor at uv.y = -0.82; a runner is a circular arc of
// radius 0.92 * curve whose lowest point touches the floor, so the effect's rolling motion rolls the runners true.
const CHAIR_LAYOUT = `
float rcCap(vec2 q, vec2 a, vec2 b, float r) {
  vec2 ab = b - a;
  float t = clamp(dot(q - a, ab) / max(dot(ab, ab), 0.0001), 0.0, 1.0);
  return length(q - a - ab * t) - r;
}
float rcTaper(vec2 q, vec2 top, vec2 bot, float wt, float wb) {
  float t = clamp((top.y - q.y) / max(0.001, top.y - bot.y), 0.0, 1.0);
  vec2 c = mix(top, bot, t);
  float hw = mix(wt, wb, t);
  float dx = abs(q.x - c.x) - hw;
  float dy = max(q.y - top.y, bot.y - q.y);
  return length(max(vec2(dx, dy), 0.0)) + min(max(dx, dy), 0.0);
}
// Signed distance to the rounded parallelogram spanned from a to b and then across by d.
float rcPara(vec2 q, vec2 a, vec2 b, vec2 d, float r) {
  vec2 e = b - a;
  float det = e.x * d.y - e.y * d.x;
  vec2 w = q - a;
  vec2 st = vec2(w.x * d.y - w.y * d.x, e.x * w.y - e.y * w.x) / det;
  float le = length(e);
  float ld = length(d);
  vec2 p = vec2((st.x - 0.5) * le, (st.y - 0.5) * ld);
  vec2 h = vec2(le * 0.5, ld * 0.5);
  vec2 dd = abs(p) - (h - r);
  return length(max(dd, 0.0)) + min(max(dd.x, dd.y), 0.0) - r;
}
// A rounded runner band following the circle of radius R centred at (0, cy), spanning +-0.58 across.
float rcRunner(vec2 q, float R, float cy, float hw) {
  vec2 rq = vec2(q.x, q.y - cy);
  float rad = length(rq);
  float al = atan(rq.x, -rq.y) * R;
  vec2 d = abs(vec2(rad - R, al)) - vec2(0.0, 0.58 - hw);
  return length(max(d, 0.0)) + min(max(d.x, d.y), 0.0) - hw;
}
float rcSpindle(vec2 q, vec2 a, vec2 b, vec2 dep, float f, float r) {
  return rcCap(q, mix(a, a + dep, f), mix(b, b + dep, f), r);
}
`;

export const rockingChair = defineShape({
  name: 'rocking-chair',
  about: 'A spindle-back wooden rocking chair in three-quarter view, rolling on two curved runners.',
  params: { curve: 1, width: 1, back: 1 },
  glsl: `${CHAIR_LAYOUT}
vec4 shape(vec2 uv) {
  vec2 q = uv;
  float px = step(0.0005, PIXEL);
  float wf = max(p_width, 0.5);
  float R = 0.92 * max(p_curve, 0.5);
  float cy = -0.82 + R;
  vec2 dep = vec2(-0.18, 0.115) * wf;
  vec2 fq = q - dep;
  float topY = 0.20 + 0.42 * p_back;
  float ph = PLAY * 6.2831853;
  vec3 line = min(c0, min(c1, c2)) * 0.23;
  float inkK = mix(1.1, 0.035 / max(PIXEL, 0.01), px);

  // Shared geometry of the near side; the far side is the same profile shifted by the depth vector dep.
  vec2 seatA = vec2(-0.44, -0.11);
  vec2 seatB = vec2(0.42, -0.11);
  vec2 legTopF = vec2(0.35, -0.16);
  vec2 legTopB = vec2(-0.34, -0.16);
  float legBotFx = 0.39;
  float legBotBx = -0.38;
  vec2 legBotF = vec2(legBotFx, cy - sqrt(max(0.0, R * R - legBotFx * legBotFx)) + 0.025);
  vec2 legBotB = vec2(legBotBx, cy - sqrt(max(0.0, R * R - legBotBx * legBotBx)) + 0.025);
  vec2 postBot = vec2(-0.40, -0.14);
  vec2 postTop = vec2(-0.48, topY);
  vec2 armTop = vec2(0.34, 0.19);
  vec2 armBot = vec2(0.33, -0.14);
  vec2 armFront = vec2(0.405, 0.215);
  vec2 armRear = vec2(-0.415, 0.255);
  vec2 spinBot = vec2(-0.38, -0.11);
  vec2 spinTop = vec2(-0.46, topY - 0.03);
  float hwRock = 0.040 * wf;
  float legWt = 0.046 * wf;
  float legWb = 0.036 * wf;
  float armW = 0.030 * wf;

  // Distances on the near side and its far copy.
  float dRockN = rcRunner(q, R, cy, hwRock);
  float dRockF = rcRunner(fq, R, cy, hwRock);
  float dLegNF = rcTaper(q, legTopF, legBotF, legWt, legWb);
  float dLegNB = rcTaper(q, legTopB, legBotB, legWt, legWb);
  float dLegFF = rcTaper(fq, legTopF, legBotF, legWt, legWb);
  float dLegFB = rcTaper(fq, legTopB, legBotB, legWt, legWb);
  float dLegsN = min(dLegNF, dLegNB);
  float dLegsF = min(dLegFF, dLegFB);
  float dStretchN = rcCap(q, vec2(-0.36, -0.45), vec2(0.37, -0.47), 0.021 * wf);
  float dStretchF = rcCap(fq, vec2(-0.36, -0.45), vec2(0.37, -0.47), 0.021 * wf);
  float dCross = min(
    rcCap(q, vec2(0.37, -0.46), vec2(0.37, -0.46) + dep, 0.018 * wf),
    rcCap(q, vec2(-0.36, -0.44), vec2(-0.36, -0.44) + dep, 0.018 * wf));
  float dPostN = rcTaper(q, postTop, postBot, 0.034 * wf, 0.046 * wf);
  float dPostF = rcTaper(fq, postTop, postBot, 0.034 * wf, 0.046 * wf);
  float dArmPostN = rcTaper(q, armTop, armBot, armW * 0.9, armW * 1.15);
  float dArmPostF = rcTaper(fq, armTop, armBot, armW * 0.9, armW * 1.15);
  float dArmRailN = min(rcCap(q, armFront, armRear, armW * 1.12), length(q - armFront) - armW * 1.6);
  float dArmRailF = min(rcCap(fq, armFront, armRear, armW * 1.12), length(fq - armFront) - armW * 1.6);
  float dCrest = rcCap(q, postTop - dep * 0.12, postTop + dep * 1.10, 0.044 * wf);
  float dMidRail = rcCap(q, mix(postBot, postTop, 0.5), mix(postBot, postTop, 0.5) + dep, 0.026 * wf);
  float dSpindles = min(
    min(rcSpindle(q, spinBot, spinTop, dep, 0.16, 0.0135 * wf), rcSpindle(q, spinBot, spinTop, dep, 0.33, 0.0135 * wf)),
    min(rcSpindle(q, spinBot, spinTop, dep, 0.50, 0.0135 * wf),
      min(rcSpindle(q, spinBot, spinTop, dep, 0.67, 0.0135 * wf), rcSpindle(q, spinBot, spinTop, dep, 0.84, 0.0135 * wf))));
  float dSeatTop = rcPara(q, seatA, seatB, dep, 0.030);
  float dSeatRailN = rcCap(q, seatA + vec2(0.04, -0.045), seatB + vec2(-0.04, -0.045), 0.045 * wf);
  float dSeatRailF = rcCap(fq, seatA + vec2(0.04, -0.045), seatB + vec2(-0.04, -0.045), 0.045 * wf);
  float dFrontApron = rcCap(q, seatB + vec2(0.0, -0.055), seatB + dep + vec2(0.0, -0.055), 0.042 * wf);

  // Lighting and wood grain: light from the upper left, grain running along each piece.
  float lit = clamp(0.54 - 0.46 * q.x + 0.18 * (q.y + 0.1), 0.0, 1.0);
  float gr = 0.5 + 0.5 * sin(q.y * mix(38.0, 16.0, px) + 2.0 * sin(q.x * 9.0 + ph) + ph);
  float gh = 0.5 + 0.5 * sin(q.x * mix(34.0, 15.0, px) + 2.2 * sin(q.y * 11.0 + ph) + ph * 1.4);
  float grain = 1.0 - px;
  vec3 woodV = mix(c1, c0, clamp(0.22 + 0.74 * lit, 0.0, 1.0));
  woodV = mix(woodV, c1 * 0.62, (1.0 - gr) * 0.26 * grain);
  vec3 woodH = mix(c1, c0, clamp(0.22 + 0.74 * lit, 0.0, 1.0));
  woodH = mix(woodH, c1 * 0.62, (1.0 - gh) * 0.26 * grain);
  vec3 farWood = mix(c1 * 0.62, c1 * 0.92, 0.22 + 0.56 * gr);
  farWood = mix(farWood, c0 * 0.58, 0.20 * lit);
  vec3 rungWood = mix(c1 * 0.74, c0, 0.28 + 0.28 * gh);
  vec3 railWood = mix(c1 * 0.74, c0, 0.32 + 0.36 * gh);

  // Runner: a bright worn strip along its outer rim.
  float radN = length(vec2(q.x, q.y - cy));
  float rimN = smoothstep(R + 0.006, R + hwRock * 0.82, radN);
  vec3 rockWood = mix(woodH, c2, 0.52 * rimN);
  rockWood = mix(rockWood, c1 * 0.56, (1.0 - smoothstep(-hwRock, -hwRock * 0.2, radN - R)) * 0.55);

  // Seat top: lit plane, grain running back to front, bright bevel along its near edge.
  float topLit = clamp(0.40 - 0.30 * q.x + 1.35 * (q.y + 0.12), 0.0, 1.0);
  float sg = 0.5 + 0.5 * sin(q.x * mix(30.0, 13.0, px) + 2.0 * sin(q.y * 18.0 + ph) + ph * 0.8);
  vec3 seatWood = mix(c1, c0, 0.26 + 0.62 * topLit);
  seatWood = mix(seatWood, c1 * 0.68, (1.0 - sg) * 0.22 * grain);
  float bevel = 1.0 - smoothstep(0.0, 0.014, abs(dSeatTop + 0.028));
  seatWood = mix(seatWood, c2, 0.40 * bevel);
  seatWood = mix(seatWood, c1 * 0.50, (1.0 - smoothstep(0.0, 0.022, abs(dSeatTop + 0.062))) * 0.45);

  // Paint from the far side forward, darkening each part's rim where it crosses in front of another.
  float ln = 1.0 - 0.25 * px;
  vec3 paint = c1 * 0.52;
  paint = mix(paint, farWood, fillw(dRockF, 0.06));
  paint = mix(paint, farWood, fillw(dLegsF, 0.06));
  paint = mix(paint, farWood * 0.88, fillw(dStretchF, 0.05));
  paint = mix(paint, farWood, fillw(dArmPostF, 0.05));
  paint = mix(paint, farWood, fillw(dArmRailF, 0.05));
  paint = mix(paint, farWood, fillw(dPostF, 0.05));
  paint = mix(paint, rungWood * 0.72, fillw(dCross, 0.05));
  paint = mix(paint, farWood, fillw(dSpindles, 0.05));
  paint = mix(paint, railWood * 0.76, fillw(dSeatRailF, 0.05));
  paint = mix(paint, rungWood * 0.82, fillw(dMidRail, 0.05));
  paint = mix(paint, line, fillw(dSeatTop - 0.018 * mix(1.0, 2.2, px), 0.03) * ln);
  paint = mix(paint, seatWood, fillw(dSeatTop, 0.05));
  paint = mix(paint, line, fillw(dRockN - 0.018 * mix(1.0, 2.0, px), 0.03) * ln);
  paint = mix(paint, rockWood, fillw(dRockN, 0.05));
  paint = mix(paint, line, fillw(dLegsN - 0.018 * mix(1.0, 2.0, px), 0.03) * ln);
  paint = mix(paint, woodV, fillw(dLegsN, 0.05));
  paint = mix(paint, line, fillw(dStretchN - 0.012 * mix(1.0, 2.0, px), 0.03) * ln);
  paint = mix(paint, rungWood, fillw(dStretchN, 0.05));
  paint = mix(paint, line, fillw(dArmPostN - 0.012 * mix(1.0, 2.0, px), 0.03) * ln);
  paint = mix(paint, woodV, fillw(dArmPostN, 0.05));
  paint = mix(paint, line, fillw(dArmRailN - 0.014 * mix(1.0, 2.0, px), 0.03) * ln);
  paint = mix(paint, mix(woodH, c2, 0.22), fillw(dArmRailN, 0.05));
  paint = mix(paint, line, fillw(dSeatRailN - 0.018 * mix(1.0, 2.0, px), 0.03) * ln);
  paint = mix(paint, railWood, fillw(dSeatRailN, 0.05));
  paint = mix(paint, line, fillw(dFrontApron - 0.016 * mix(1.0, 2.0, px), 0.03) * ln);
  paint = mix(paint, railWood * 0.88, fillw(dFrontApron, 0.05));
  paint = mix(paint, line, fillw(dPostN - 0.016 * mix(1.0, 2.0, px), 0.03) * ln);
  paint = mix(paint, woodV, fillw(dPostN, 0.05));
  vec3 crestWood = mix(woodH, c2, 0.24 + 0.42 * (1.0 - smoothstep(0.0, 0.012, abs(dCrest + 0.022))));
  paint = mix(paint, line, fillw(dCrest - 0.018 * mix(1.0, 2.0, px), 0.03) * ln);
  paint = mix(paint, crestWood, fillw(dCrest, 0.05));

  float dAll = min(min(dRockN, dRockF), min(min(dLegsN, dLegsF), min(min(dStretchN, dStretchF), dCross)));
  dAll = min(dAll, min(min(dPostN, dPostF), min(min(dArmPostN, dArmPostF), min(dArmRailN, dArmRailF))));
  dAll = min(dAll, min(min(dSpindles, dCrest), min(dMidRail, min(dSeatTop, dSeatRailF))));
  dAll = min(dAll, min(min(dSeatRailN, dFrontApron), dCrest));
  return vec4(inked(paint, dAll * inkK), fillw(dAll, 0.12));
}`,
});

export const chairCushion = defineShape({
  name: 'chair-cushion',
  about: 'A tufted seat pad and buttoned back pad in the rocking chair, following the same three-quarter frame.',
  params: { width: 1, back: 1 },
  glsl: `${CHAIR_LAYOUT}
vec4 shape(vec2 uv) {
  vec2 q = uv;
  float px = step(0.0005, PIXEL);
  float wf = max(p_width, 0.5);
  vec2 dep = vec2(-0.18, 0.115) * wf;
  float ph = PLAY * 6.2831853;
  float inkK = mix(1.0, 0.03 / max(PIXEL, 0.01), px);

  // Seat pad: a stuffed parallelogram between the rails.
  vec2 padA = vec2(-0.37, -0.075) + dep * 0.06;
  vec2 padB = vec2(0.34, -0.075) + dep * 0.06;
  vec2 padD = dep * 0.88;
  float dPad = rcPara(q, padA, padB, padD, 0.065);
  vec2 eS = padB - padA;
  float detS = eS.x * padD.y - eS.y * padD.x;
  vec2 wS = q - padA;
  float tsS = clamp((eS.x * wS.y - eS.y * wS.x) / detS, 0.0, 1.0);
  vec2 btnS0 = mix(padA, padB, 0.30) + padD * 0.5;
  vec2 btnS1 = mix(padA, padB, 0.70) + padD * 0.5;
  float dBtnS = min(length(q - btnS0), length(q - btnS1)) - 0.028;
  float litS = clamp(0.24 + 0.66 * (1.0 - tsS) - 0.22 * q.x + 0.24 * sin(3.14159 * tsS), 0.0, 1.0);
  vec3 fabricS = mix(c1, c0, clamp(0.44 + 0.56 * litS, 0.0, 1.0));
  fabricS = mix(fabricS, c2, 0.42 * smoothstep(0.62, 0.94, litS) * (1.0 - px));
  float rimS = 1.0 - smoothstep(0.0, 0.024, abs(dPad + 0.030));
  fabricS = mix(fabricS, c1 * 0.55, 0.40 * rimS);
  fabricS = mix(fabricS, c1 * 0.42, fillw(dBtnS, 0.03));
  fabricS = mix(fabricS, c2, 0.6 * fillw(min(length(q - btnS0), length(q - btnS1)) - 0.008, 0.02));
  float seamS = 0.5 + 0.5 * sin((tsS * 2.0 - 1.0) * 14.0 + ph);
  fabricS = mix(fabricS, c1 * 0.68, 0.15 * (1.0 - seamS) * (1.0 - px));

  // Back pad: a buttoned cushion hung on the spindles between the posts.
  vec2 bpadC = vec2(-0.35, 0.04) + dep * 0.10;
  vec2 bpadT = vec2(-0.425, 0.04 + 0.40 * p_back) + dep * 0.10;
  vec2 bpadD = dep * 0.80;
  float dBack = rcPara(q, bpadC, bpadT, bpadD, 0.048);
  vec2 eB = bpadT - bpadC;
  float detB = eB.x * bpadD.y - eB.y * bpadD.x;
  vec2 wB = q - bpadC;
  float tsB = clamp((eB.x * wB.y - eB.y * wB.x) / detB, 0.0, 1.0);
  vec2 btnB0 = mix(bpadC, bpadT, 0.32) + bpadD * 0.5;
  vec2 btnB1 = mix(bpadC, bpadT, 0.68) + bpadD * 0.5;
  float dBtnB = min(length(q - btnB0), length(q - btnB1)) - 0.024;
  float litB = clamp(0.26 + 0.62 * (1.0 - tsB) - 0.20 * q.x + 0.22 * sin(3.14159 * tsB), 0.0, 1.0);
  vec3 fabricB = mix(c1, c0, clamp(0.44 + 0.56 * litB, 0.0, 1.0));
  fabricB = mix(fabricB, c2, 0.40 * smoothstep(0.62, 0.94, litB) * (1.0 - px));
  float rimB = 1.0 - smoothstep(0.0, 0.022, abs(dBack + 0.028));
  fabricB = mix(fabricB, c1 * 0.55, 0.40 * rimB);
  fabricB = mix(fabricB, c1 * 0.42, fillw(dBtnB, 0.028));
  fabricB = mix(fabricB, c2, 0.55 * fillw(min(length(q - btnB0), length(q - btnB1)) - 0.007, 0.018));

  float dAll = min(dPad, dBack);
  vec3 paint = c1 * 0.55;
  paint = mix(paint, fabricB, fillw(dBack, 0.05));
  paint = mix(paint, fabricS, fillw(dPad, 0.05));
  paint = mix(paint, c1 * 0.5, (1.0 - smoothstep(0.0, 0.02, abs(dAll + 0.012))) * 0.35);
  return vec4(inked(paint, dAll * inkK), fillw(dAll, 0.11));
}`,
});

export const rockerSway = defineShape({
  name: 'rocker-sway',
  about: 'Three curved arcs on the side a leaning rocking chair rocks toward, shrinking as it settles.',
  params: { lean: 0 },
  glsl: `float swayArc(vec2 p, float cx, float y0, float hl, float hw, float bow) {
  float dx = abs(p.x - cx - bow * p.y * p.y) - hw;
  float dy = abs(p.y - y0) - hl;
  return length(max(vec2(dx, dy), 0.0)) + min(max(dx, dy), 0.0);
}
vec4 shape(vec2 uv) {
  float a = clamp(abs(p_lean), 0.0, 1.0);
  float side = p_lean >= 0.0 ? 1.0 : -1.0;
  vec2 p = vec2(uv.x * side, uv.y);
  float bow = 0.30 - 0.08 * a;
  float d1 = swayArc(p, 0.60 + 0.06 * a, 0.0, 0.46 * a, 0.036, bow);
  float d2 = swayArc(p, 0.74 + 0.05 * a, 0.02, 0.38 * a, 0.031, bow);
  float d3 = swayArc(p, 0.87 + 0.03 * a, 0.035, 0.28 * a, 0.026, bow);
  float d = min(d1, min(d2, d3));
  d = mix(1.0, d, step(0.05, a));
  vec3 rgb = mix(c0, c1, clamp((p.x - 0.56) / 0.34, 0.0, 1.0));
  return vec4(rgb, fillw(d, 0.07));
}`,
});
