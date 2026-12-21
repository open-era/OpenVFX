import { defineShape } from '../core/define.ts';

export const panelPlate = defineShape({
  name: 'dumbwaiter-panel-plate',
  about: 'Wall plate of a service lift call panel with a shaft slot, floor lamps and a rising green confirmation wash.',
  params: { wash: -1.3, rim: 0.085, floors: 4, progress: 0, seed: 0 },
  glsl: `float sdRound(vec2 p, vec2 b, float r) {
  vec2 q = abs(p) - b + r;
  return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - r;
}
vec4 shape(vec2 uv) {
  float wash = 1.0 - smoothstep(p_wash - 0.05, p_wash + 0.07, uv.y);
  float band = smoothstep(p_wash - 0.17, p_wash - 0.04, uv.y) * (1.0 - smoothstep(p_wash - 0.04, p_wash + 0.04, uv.y));
  float shade = smoothstep(-0.88, 0.88, uv.y);

  // outer plate and recessed face
  vec2 bOut = vec2(0.68, 0.88);
  float dOuter = sdRound(uv, bOut, 0.12);
  float rim = clamp(p_rim, 0.04, 0.16);
  vec2 bFace = bOut - rim;
  float dFace = sdRound(uv, bFace, max(0.03, 0.12 - rim));

  vec3 bezN = c1 * (0.72 + 0.30 * shade);
  vec3 bezG = c2 * (0.66 + 0.34 * shade);
  vec3 faceN = c0 * (0.40 + 0.24 * shade);
  vec3 faceG = c2 * (0.34 + 0.28 * shade);
  vec3 bez = mix(bezN, bezG, wash);
  vec3 face = mix(faceN, faceG, wash);

  // brushed sheen on the bezel, seeded so each play catches a different highlight
  float sheenX = mix(-0.58, 0.58, p_seed);
  float sheen = 1.0 - smoothstep(0.0, 0.05, abs(uv.x + uv.y * 0.30 - sheenX));
  bez = mix(bez, mix(bez, c0, 0.30) * 1.20, 0.55 * sheen);

  // lip highlight at the outer edge and shadow where the face meets the bezel
  float lip = stroke(dOuter + 0.018, 0.010);
  bez = mix(bez, mix(c0, c1, 0.50) * 1.30, 0.70 * lip);
  float edgeShadow = 1.0 - smoothstep(0.0, 0.035, dFace);
  face = face * (0.82 + 0.18 * edgeShadow);

  // leading edge of the green wash
  vec3 bandCol = mix(c2 * 1.30, c1, 0.18);
  bez = mix(bez, bandCol, 0.70 * band);
  face = mix(face, bandCol, 0.85 * band);

  // shaft slot
  vec2 slotC = vec2(0.0, -0.20);
  vec2 slotB = vec2(0.26, 0.52);
  float dSlot = sdRound(uv - slotC, slotB, 0.07);
  vec3 slotCol = mix(c0 * 0.24, c2 * 0.16, wash) * (0.72 + 0.38 * smoothstep(0.0, 0.15, -dSlot));
  vec3 slotRim = mix(mix(c0, c1, 0.45) * 1.15, mix(c2, c1, 0.40) * 1.15, wash);

  // guide rails inside the slot
  float dRail = max(abs(abs(uv.x) - 0.215) - 0.008, abs(uv.y + 0.20) - 0.47);
  vec3 railCol = mix(c0 * 0.42, c2 * 0.26, wash);

  // floor stops beside the slot, lit as the car climbs and turned green by the wash
  float fcount = max(p_floors, 2.0);
  float aTick = 0.0;
  vec3 tickCol = c0 * 0.40;
  float haloLamp = 0.0;
  for (int i = 0; i < 7; i++) {
    float fi = float(i);
    float on = step(fi, fcount - 0.5);
    float fy = mix(-0.58, 0.22, fi / (fcount - 1.0));
    float lit = step(fi / (fcount - 1.0) - 0.03, p_progress);
    float gl = 1.0 - smoothstep(p_wash - 0.05, p_wash + 0.07, fy);
    float d = sdRound(vec2(abs(uv.x) - 0.42, uv.y - fy), vec2(0.072, 0.022), 0.02);
    float a = on * fillw(d, 0.12);
    vec3 offC = c0 * 0.30;
    vec3 onC = mix(mix(c1, c0, 0.15) * 1.05, c2 * 1.08, gl);
    tickCol = mix(tickCol, mix(offC, onC, lit), a);
    aTick = max(aTick, a);
    haloLamp = max(haloLamp, on * lit * (1.0 - smoothstep(0.0, 0.075, max(d, 0.0))) * 0.20);
  }

  // recessed socket for the status lamp
  vec2 lampP = uv - vec2(0.0, 0.57);
  float dSock = length(lampP) - 0.185;
  float gSock = 1.0 - smoothstep(p_wash - 0.05, p_wash + 0.07, 0.57);
  vec3 sockCol = mix(c0 * 0.28, c2 * 0.20, gSock);
  vec3 sockRim = mix(mix(c0, c1, 0.45), mix(c2, c1, 0.42), gSock) * 1.20;

  // corner screws
  vec2 sp = vec2(abs(uv.x), abs(uv.y)) - vec2(0.545, 0.745);
  float dScr = length(sp) - 0.026;
  float gScr = 1.0 - smoothstep(p_wash - 0.05, p_wash + 0.07, uv.y);
  vec3 scrCol = mix(mix(c0, c1, 0.55), mix(c2, c1, 0.50), gScr);
  vec3 scrHole = mix(c0 * 0.40, c2 * 0.25, gScr);

  vec3 col = bez;
  col = mix(col, face, fillw(dFace, 0.6));
  col = mix(col, slotCol, fillw(dSlot, 0.25));
  col = mix(col, railCol, fillw(dRail, 0.10));
  col = mix(col, slotRim, stroke(dSlot, 0.020));
  col = mix(col, tickCol, aTick);
  col = mix(col, tickCol * 1.25, haloLamp);
  col = mix(col, sockCol, fillw(dSock, 0.35));
  col = mix(col, sockRim, stroke(dSock, 0.016));
  col = mix(col, scrCol, fillw(dScr, 0.10));
  col = mix(col, scrHole, fillw(length(sp) - 0.010, 0.08));
  return vec4(inked(clamp(col, 0.0, 1.0), dOuter), fill(dOuter));
}`,
});

export const liftCar = defineShape({
  name: 'dumbwaiter-lift-car',
  about: 'Small dumbwaiter tray car riding a hoist cable inside the panel shaft.',
  params: { carY: -0.58, carW: 0.18, carH: 0.105, arrive: 0 },
  glsl: `float sdRound(vec2 p, vec2 b, float r) {
  vec2 q = abs(p) - b + r;
  return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - r;
}
vec4 shape(vec2 uv) {
  float cy = p_carY;
  float hw = p_carW;
  float hh = p_carH;
  float top = cy + hh;

  // hoist cable from the car roof to the shaft head
  float cableH = max(0.31 - top, 0.0);
  vec2 cq = vec2(uv.x, uv.y - (top + cableH * 0.5));
  float dCable = sdRound(cq, vec2(0.014, cableH * 0.5 + 0.002), 0.004);
  float aCable = fillw(dCable, 0.08) * step(0.01, cableH);
  vec3 cableCol = mix(c1 * 0.55, c1 * 0.90, smoothstep(top, 0.31, uv.y));

  // hanger eye where the cable meets the car roof
  vec2 eye = uv - vec2(0.0, top + 0.016);
  float dEye = sdRound(eye, vec2(0.045, 0.018), 0.012);
  float aEye = fillw(dEye, 0.10);
  vec3 eyeCol = mix(c1 * 0.85, c2 * 1.05, smoothstep(0.2, 0.8, p_arrive));

  // tray car body
  vec2 p = uv - vec2(0.0, cy);
  float dCar = sdRound(p, vec2(hw, hh), min(0.045, hh * 0.8));
  float sh = smoothstep(-hh, hh, p.y);
  vec3 body = c0 * (0.74 + 0.42 * sh);
  // recessed window cut into the tray
  float dWin = sdRound(p - vec2(0.0, -0.004), vec2(max(hw - 0.038, 0.02), max(hh - 0.036, 0.02)), 0.025);
  vec3 winCol = c0 * (0.20 + 0.24 * sh);
  // bright shelf bar near the top of the tray
  float dBar = sdRound(p - vec2(0.0, hh * 0.34), vec2(hw * 0.58, 0.013), 0.010);
  vec3 barCol = c1 * 0.95;
  // small status lamp on the tray face that turns green on arrival
  vec2 dp = p - vec2(0.0, -hh * 0.30);
  float dDot = length(dp) - 0.020;
  float ar = smoothstep(0.15, 0.65, p_arrive);
  vec3 dotCol = mix(c1 * 0.80, c2 * 1.10, ar);

  vec3 carCol = body;
  carCol = mix(carCol, winCol, fillw(dWin, 0.25));
  carCol = mix(carCol, barCol, fillw(dBar, 0.10));
  carCol = mix(carCol, dotCol, fillw(dDot, 0.10));
  carCol = inked(carCol, dCar * 2.2);
  float aCar = fillw(dCar, 0.25);

  vec3 col = mix(cableCol, eyeCol, aEye);
  col = mix(col, carCol, aCar);
  float a = max(max(aCable, aEye), aCar);
  return vec4(col, a);
}`,
});

export const arrivalLamp = defineShape({
  name: 'dumbwaiter-arrival-lamp',
  about: 'Status lamp above the lift shaft: an up arrow while the car climbs, popping to a green check on arrival.',
  params: { arrive: 0, pop: 0 },
  glsl: `float sdSeg(vec2 p, vec2 a, vec2 b) {
  vec2 v = b - a;
  return length(p - a - v * clamp(dot(p - a, v) / max(dot(v, v), 0.00001), 0.0, 1.0));
}
vec4 shape(vec2 uv) {
  vec2 p = uv - vec2(0.0, 0.57);
  float r = 0.152 * (1.0 + 0.16 * p_pop);
  float dLamp = length(p) - r;
  float ar = smoothstep(0.10, 0.72, p_arrive);

  vec3 fillN = c0 * (0.66 + 0.26 * smoothstep(-r, r, p.y));
  vec3 fillG = c2 * (0.82 + 0.26 * smoothstep(-r, r, p.y));
  vec3 col = mix(fillN, fillG, ar);
  // flash toward the hot core as the bell rings
  col = mix(col, mix(c2, c1, 0.55), 0.22 * p_pop);
  // bezel ring
  vec3 rimCol = mix(mix(c0, c1, 0.35), mix(c2, c1, 0.35), ar);
  col = mix(col, rimCol * 1.12, stroke(dLamp, 0.016));

  // up arrow while climbing
  float aUp = 1.0 - smoothstep(0.12, 0.40, p_arrive);
  float dUp = min(sdSeg(p, vec2(0.0, -0.082), vec2(0.0, 0.016)),
    min(sdSeg(p, vec2(0.0, 0.080), vec2(-0.058, 0.004)),
        sdSeg(p, vec2(0.0, 0.080), vec2(0.058, 0.004))));
  float inkUp = stroke(dUp, 0.017) * aUp;

  // check mark drawn in two strokes on arrival
  float t1 = clamp((p_arrive - 0.24) / 0.34, 0.0, 1.0);
  float t2 = clamp((p_arrive - 0.48) / 0.32, 0.0, 1.0);
  vec2 a = vec2(-0.068, 0.002);
  vec2 b = vec2(-0.020, -0.056);
  vec2 d = vec2(0.074, 0.060);
  float dChk = min(sdSeg(p, a, mix(a, b, t1)), sdSeg(p, b, mix(b, d, t2)));
  float inkChk = stroke(dChk, 0.019) * step(0.001, t1);

  col = mix(col, c1, max(inkUp, inkChk));
  return vec4(inked(col, dLamp * 1.6), fillw(dLamp, 0.3));
}`,
});

export const bellPing = defineShape({
  name: 'dumbwaiter-bell-ping',
  about: 'Two expanding bell rings announcing the lift arrival.',
  params: { prog: 0, thick: 0.05 },
  thin: 'thick',
  glsl: `vec4 shape(vec2 uv) {
  float r = length(uv);
  float t1 = p_prog;
  float t2 = clamp((p_prog - 0.22) / 0.78, 0.0, 1.0);
  float R1 = mix(0.12, 0.60, 1.0 - pow(1.0 - t1, 3.0));
  float R2 = mix(0.10, 0.86, 1.0 - pow(1.0 - t2, 3.0));
  float w1 = p_thick * (1.0 - t1 * t1);
  float w2 = p_thick * (1.0 - t2 * t2);
  float ring1 = stroke(r - R1, w1) * step(0.001, w1);
  float ring2 = stroke(r - R2, w2) * step(0.001, w2) * step(0.001, p_prog - 0.22);
  vec3 col1 = mix(c1, c0, 0.25 + 0.75 * t1);
  vec3 col2 = mix(mix(c0, c1, 0.25), c2, t2);
  float a = max(ring1, ring2);
  vec3 col = mix(col2, col1, ring1 / max(ring1 + ring2 * (1.0 - ring1), 0.0001));
  return vec4(col, a);
}`,
});
