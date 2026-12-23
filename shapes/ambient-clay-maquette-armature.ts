// Shapes for ambient.clay-maquette-armature: the sculpted studio plaster bat slab, the braided double-wire maquette
// figure, and the plier-pinch lock clamp at each bend. All GLSL converts cleanly to WGSL.
import { defineShape } from '../core/define.ts';

/**
 * A 3/4-perspective studio plaster bat / workbench turntable slab beneath the armature.
 * Drawn as a clean elliptical slab with a visible bevelled front rim so the figure stands cleanly above it
 * without the board swallowing the legs, and leaves clear open air once the armature lifts free.
 * c0: bevel rim & anchor sockets (primary), c1: plaster bat top & skirt (secondary), c2: guide ticks & release ring (accent).
 */
export const armatureBoard = defineShape({
  name: 'armature-board',
  about: 'A studio plaster bat slab with a bevelled rim, anchor sockets and guide ticks beneath the wire armature.',
  params: { radius: 0.88, reveal: 1, lift: 0, ringW: 0.09 },
  thin: '',
  glsl: `vec4 shape(vec2 uv) {
  float rad = p_radius * p_reveal;
  float alive = step(0.04, rad);

  // Top elliptical face shifted slightly up; cylindrical bat rim thickness below it, padded inside uv [-1, 1].
  vec2 topC = vec2(0.0, 0.08);
  vec2 botC = vec2(0.0, -0.08);
  vec2 radXY = vec2(rad, rad * 0.68);
  vec2 qTop = (uv - topC) / max(radXY, vec2(1e-4));
  vec2 qBot = (uv - botC) / max(radXY, vec2(1e-4));

  float rTop = length(qTop);
  float rBot = length(qBot);
  float scale = rad * 0.78;
  float dTop = (rTop - 1.0) * scale;
  float dBot = (rBot - 1.0) * scale;
  float dSide = max(abs(uv.x) - radXY.x, max(uv.y - topC.y, botC.y - uv.y));
  float dSlab = min(dTop, min(dBot, dSide));

  // Bevel rim and inner turntable guide ring on the top face.
  float rimW = max(p_ringW * 0.52 * p_reveal, 0.9 * PIXEL);
  float dRim = abs(rTop - 0.86) * scale - rimW;
  float gW = max(p_ringW * 0.28 * p_reveal, 0.8 * PIXEL);
  float dGuide = abs(rTop - 0.56) * scale - gW;

  // Radial registration ticks on the bat top face.
  float ang = atan(qTop.y, qTop.x);
  float sector = abs(fract(ang / 0.78539816 + 0.5) - 0.5) * 0.78539816;
  float dTick = max(abs(rTop - 0.71) * scale - rad * 0.08, sector * max(rTop * scale, 0.05) - max(0.026 * p_reveal, 0.8 * PIXEL));

  // Twin wire foot anchor sockets on the top face; release accent collar expands slightly as figure lifts free.
  vec2 sL = topC + vec2(-0.30 * radXY.x, 0.04 * radXY.y);
  vec2 sR = topC + vec2(0.30 * radXY.x, 0.04 * radXY.y);
  float sockR = max(0.085 * rad, 1.1 * PIXEL);
  float dSock = min(
    length((uv - sL) * vec2(1.0, 1.35)) - sockR,
    length((uv - sR) * vec2(1.0, 1.35)) - sockR
  );
  float dCollar = abs(dSock - 0.06 * rad * p_lift) - max(0.032 * rad, 0.85 * PIXEL);

  // Shade skirt deeper (c1) and top face richer (c1 mixed with c0 rim & c2 guides/sockets).
  float onTop = fillw(dTop, max(0.07 * rad, 0.05));
  float groove = 0.5 + 0.5 * sin(rTop * 18.0);
  vec3 topCol = mix(c1, c0, 0.16 + 0.14 * groove * smoothstep(0.15, 0.85, rTop));
  topCol = mix(topCol, c0, fillw(dRim, max(rimW * 2.2, 0.07)));
  topCol = mix(topCol, c2, fillw(min(dGuide, dTick), max(gW * 2.4, 0.06)));
  topCol = mix(topCol, c0, fillw(dSock, max(sockR * 2.0, 0.07)));
  topCol = mix(topCol, c2, fillw(dCollar, max(0.07 * rad, 0.05)) * (0.5 + 0.5 * p_lift));

  // Lower front skirt of the plaster slab uses c1 accented by a primary bottom lip.
  float frontLip = fillw(abs(dBot) - max(0.045 * rad, 0.8 * PIXEL), 0.08);
  vec3 skirtCol = mix(c1, c0, 0.45 * frontLip);
  vec3 col = mix(skirtCol, topCol, onTop);

  float body = fill(dSlab);
  float softGlow = step(0.2, EDGE) * EDGE * 0.28 * halo(max(dSlab, 0.0), 0.14);
  float a = max(body, softGlow) * alive;
  return vec4(inked(col, dSlab), a);
}`,
});

/**
 * A sculpted human clay-maquette wire armature made from braided double-strand soft iron wire.
 * c0: primary wire strand A, c1: secondary wire strand B, c2: accent joint bindings & crown lock.
 */
export const wireArmature = defineShape({
  name: 'wire-armature',
  about: 'A braided double-wire maquette figure that twists taut from feet to crown and stands free.',
  params: {
    gauge: 0.044,
    twists: 6,
    reveal: 1,
    stiff: 1,
    loose: 1,
    sheen: 0,
    lean: 0,
    pose: 0,
  },
  thin: '',
  glsl: `vec3 wireSeg(vec2 q, vec2 a, vec2 b, float twists, float phase, float amp, float clipU) {
  vec2 ba = b - a;
  float len = max(length(ba), 1e-4);
  vec2 dir = ba / len;
  vec2 nrm = vec2(-dir.y, dir.x);
  vec2 pa = q - a;
  float hRaw = dot(pa, dir) / len;
  float h = clamp(hRaw, 0.0, max(clipU, 0.001));
  float taper = sin(clamp(h, 0.0, 1.0) * 3.14159265);
  float ang = h * twists * 6.2831853 + phase;
  float off = amp * taper * sin(ang);
  vec2 dA = pa - dir * (h * len) - nrm * off;
  vec2 dB = pa - dir * (h * len) + nrm * off;
  float frontA = step(0.0, cos(ang));
  float hide = step(0.01, clipU);
  return vec3(mix(9.0, length(dA), hide), mix(9.0, length(dB), hide), frontA);
}

vec3 wireLoop(vec2 q, vec2 ctr, vec2 rad, float twists, float phase, float amp, float clipU) {
  vec2 p = q - ctr;
  vec2 sc = p / max(rad, vec2(1e-4));
  float rr = max(length(sc), 1e-4);
  float k1 = length(p / max(rad * rad, vec2(1e-4)));
  float dBase = rr * (rr - 1.0) / max(k1, 1e-4);
  float ang = atan(sc.y, sc.x);
  float uLoop = fract((ang + 1.5707963) / 6.2831853);
  float symU = 1.0 - abs(uLoop * 2.0 - 1.0);
  float drawn = step(symU, clipU + 0.025);
  float wave = sin(uLoop * twists * 6.2831853 + phase);
  float dA = abs(dBase - amp * wave);
  float dB = abs(dBase + amp * wave);
  float frontA = step(0.0, cos(uLoop * twists * 6.2831853 + phase));
  float hide = step(0.01, clipU) * drawn;
  return vec3(mix(9.0, dA, hide), mix(9.0, dB, hide), frontA);
}

vec3 mergeWire(vec3 cur, vec3 nxt) {
  float mCur = min(cur.x, cur.y);
  float mNxt = min(nxt.x, nxt.y);
  return mNxt < mCur ? nxt : cur;
}

vec4 shape(vec2 uv) {
  // Pad figure coordinates inside the quad so crown knot and soft glow never touch the quad border.
  float qScale = 1.25;
  vec2 qv = uv * qScale;
  float wBase = p_gauge;
  // Cut cleanly to 0 once gauge drops past the exit threshold; never compare against PIXEL so art-pixel themes draw cleanly.
  float minVis = mix(0.012, 0.004, step(0.2, EDGE));
  float alive = step(minVis, wBase);
  float w = max(wBase, 0.90 * PIXEL * qScale);

  // Sequential stiffening wave from feet (0) to crown (1).
  float stLeg = smoothstep(0.02, 0.34, p_stiff);
  float stTorso = smoothstep(0.22, 0.58, p_stiff);
  float stArm = smoothstep(0.42, 0.78, p_stiff);
  float stHead = smoothstep(0.66, 0.96, p_stiff);

  float loLeg = (1.0 - stLeg) * p_loose;
  float loTorso = (1.0 - stTorso) * p_loose;
  float loArm = (1.0 - stArm) * p_loose;
  float loHead = (1.0 - stHead) * p_loose;

  float sway1 = sin(T * 7.5 + SEED * 6.283) * 0.055;
  float sway2 = cos(T * 6.2 + SEED * 4.1) * 0.06;
  float lean = p_lean;
  // Mirror sculptural arm raise based on per-play pose sign so repeated plays vary clearly.
  float flip = p_pose < 0.0 ? -1.0 : 1.0;

  vec2 footL = vec2(-0.24 - 0.06 * loLeg, -0.78);
  vec2 footR = vec2(0.24 + 0.06 * loLeg, -0.78);
  vec2 toeL = footL + vec2(-0.12, 0.0);
  vec2 toeR = footR + vec2(0.12, 0.0);

  vec2 kneeL = vec2(-0.21 - 0.10 * loLeg + sway1 * loLeg, -0.37 - 0.07 * loLeg);
  vec2 kneeR = vec2(0.21 + 0.08 * loLeg + sway1 * loLeg, -0.36 - 0.06 * loLeg);

  vec2 pelvis = vec2(lean * 0.20 + sway1 * loTorso, 0.02 - 0.12 * loLeg);
  vec2 hipL = pelvis + vec2(-0.15, -0.03);
  vec2 hipR = pelvis + vec2(0.15, -0.03);

  vec2 neckBase = vec2(lean * 0.44 + sway2 * loTorso, 0.43 - 0.16 * loTorso);
  vec2 shL = neckBase + vec2(-0.28 + 0.06 * loArm, -0.03 - 0.08 * loArm);
  vec2 shR = neckBase + vec2(0.28 - 0.05 * loArm, -0.02 - 0.06 * loArm);

  // Expressive contrapposto arms (mirrored by pose sign).
  vec2 armDownE = vec2(-0.21 + 0.08 * loArm, -0.20 - 0.09 * loArm + sway1 * loArm);
  vec2 armDownH = vec2(-0.08 + 0.10 * loArm, -0.21 - 0.06 * loArm);
  vec2 armUpE = vec2(0.23 - 0.07 * loArm, 0.08 - 0.22 * loArm + sway2 * loArm);
  vec2 armUpH = vec2(0.10 - 0.08 * loArm, 0.22 - 0.28 * loArm);

  vec2 elbL = shL + (flip > 0.0 ? armDownE : vec2(-armUpE.x, armUpE.y));
  vec2 handL = elbL + (flip > 0.0 ? armDownH : vec2(-armUpH.x, armUpH.y));
  vec2 elbR = shR + (flip > 0.0 ? armUpE : vec2(-armDownE.x, armDownE.y));
  vec2 handR = elbR + (flip > 0.0 ? armUpH : vec2(-armDownH.x, armDownH.y));

  vec2 neckTop = neckBase + vec2(lean * 0.16 + sway1 * loHead, 0.13 - 0.05 * loHead);
  vec2 headCtr = neckTop + vec2(lean * 0.12 + sway2 * loHead, 0.15 - 0.05 * loHead);

  float rLeg = clamp(p_reveal * 3.4, 0.0, 1.0);
  float rTorso = clamp((p_reveal - 0.20) * 3.2, 0.0, 1.0);
  float rArm = clamp((p_reveal - 0.42) * 3.2, 0.0, 1.0);
  float rHead = clamp((p_reveal - 0.64) * 3.2, 0.0, 1.0);

  float amp = min(w * (0.74 + 0.22 * stTorso), 0.044);
  float ph = SEED * 6.2831853;
  float twLeg = max(1.0, p_twists * 0.48);
  float twSpine = max(2.0, p_twists * 0.95);
  float twArm = max(1.0, p_twists * 0.44);
  float twLoop = max(2.0, p_twists * 0.85);

  vec3 res = vec3(9.0, 9.0, 1.0);
  res = mergeWire(res, wireSeg(qv, toeL, footL, 1.0, ph, amp * 0.45, rLeg));
  res = mergeWire(res, wireSeg(qv, toeR, footR, 1.0, ph + 1.0, amp * 0.45, rLeg));
  res = mergeWire(res, wireSeg(qv, footL, kneeL, twLeg, ph + 0.4, amp, rLeg));
  res = mergeWire(res, wireSeg(qv, footR, kneeR, twLeg, ph + 1.7, amp, rLeg));
  res = mergeWire(res, wireSeg(qv, kneeL, hipL, twLeg, ph + 0.9, amp, clamp((p_reveal - 0.08) * 3.4, 0.0, 1.0)));
  res = mergeWire(res, wireSeg(qv, kneeR, hipR, twLeg, ph + 2.1, amp, clamp((p_reveal - 0.08) * 3.4, 0.0, 1.0)));
  res = mergeWire(res, wireSeg(qv, hipL, hipR, 2.0, ph + 0.3, amp * 0.78, rTorso));

  res = mergeWire(res, wireSeg(qv, pelvis, neckBase, twSpine, ph + 1.2, amp * 1.18, rTorso));
  vec2 ribCtr = mix(pelvis, neckBase, 0.56);
  vec2 ribRad = vec2(0.18 - 0.03 * loTorso, 0.17 - 0.02 * loTorso);
  res = mergeWire(res, wireLoop(qv, ribCtr, ribRad, twLoop, ph + 0.6, amp * 0.65, rTorso));

  res = mergeWire(res, wireSeg(qv, shL, shR, max(2.0, p_twists * 0.55), ph + 2.5, amp * 0.92, rArm));
  res = mergeWire(res, wireSeg(qv, shL, elbL, twArm, ph + 1.5, amp * 0.92, rArm));
  res = mergeWire(res, wireSeg(qv, elbL, handL, twArm, ph + 2.8, amp * 0.82, clamp((p_reveal - 0.52) * 3.4, 0.0, 1.0)));
  res = mergeWire(res, wireSeg(qv, shR, elbR, twArm, ph + 0.7, amp * 0.92, rArm));
  res = mergeWire(res, wireSeg(qv, elbR, handR, twArm, ph + 3.4, amp * 0.82, clamp((p_reveal - 0.52) * 3.4, 0.0, 1.0)));

  float rHand = clamp((p_reveal - 0.58) * 3.6, 0.0, 1.0);
  vec2 hOffL = flip > 0.0 ? vec2(-0.02, -0.048) : vec2(-0.02, 0.048);
  vec2 hOffR = flip > 0.0 ? vec2(0.02, 0.048) : vec2(0.02, -0.048);
  res = mergeWire(res, wireLoop(qv, handL + hOffL, vec2(0.052, 0.058), 2.0, ph, amp * 0.42, rHand));
  res = mergeWire(res, wireLoop(qv, handR + hOffR, vec2(0.052, 0.058), 2.0, ph + 1.0, amp * 0.42, rHand));

  res = mergeWire(res, wireSeg(qv, neckBase, neckTop, max(1.5, p_twists * 0.35), ph + 2.0, amp * 0.85, rHead));
  vec2 headRad = vec2(0.14 + 0.015 * loHead, 0.17 - 0.015 * loHead);
  res = mergeWire(res, wireLoop(qv, headCtr, headRad, twLoop, ph + 1.4, amp * 0.78, rHead));

  // Accent binding knots/collars at every major bend.
  float knotR = min(w * 1.48, 0.068);
  float k1 = mix(9.0, length(qv - pelvis) - knotR * 1.18, step(0.18, p_reveal));
  float k2 = mix(9.0, min(length(qv - kneeL), length(qv - kneeR)) - knotR * 0.92, step(0.10, p_reveal));
  float k3 = mix(9.0, min(length(qv - shL), length(qv - shR)) - knotR * 1.08, step(0.44, p_reveal));
  float k4 = mix(9.0, min(length(qv - elbL), length(qv - elbR)) - knotR * 0.88, step(0.54, p_reveal));
  float k5 = mix(9.0, length(qv - neckBase) - knotR * 1.08, step(0.50, p_reveal));
  vec2 crownPin = headCtr + vec2(0.0, headRad.y);
  float k6 = mix(9.0, length(qv - crownPin) - knotR * 1.18, step(0.84, p_reveal));
  float dKnot = min(min(min(k1, k2), min(k3, k4)), min(k5, k6));

  float dStrandA = res.x - w;
  float dStrandB = res.y - w;
  float dWire = min(dStrandA, dStrandB);
  float dAll = min(dWire, dKnot);

  float covA = fillw(dStrandA / qScale, max(w * 2.2 / qScale, 0.04));
  float covB = fillw(dStrandB / qScale, max(w * 2.2 / qScale, 0.04));
  float useA = mix(step(dStrandA, dStrandB), res.z, covA * covB);
  vec3 wireCol = mix(c1, c0, useA);

  float sheenBand = (1.0 - smoothstep(0.0, 0.24, abs(qv.y - mix(-0.85, 0.95, p_sheen)))) * step(0.01, p_sheen) * step(p_sheen, 0.99);
  wireCol = mix(wireCol, c2, 0.58 * sheenBand);
  float knotMask = fillw(dKnot / qScale, max(knotR * 2.0 / qScale, 0.05));
  vec3 col = mix(wireCol, c2, knotMask);

  float dUv = dAll / qScale;
  float body = fillw(dUv, max(w * 2.4 / qScale, 0.05));
  float softGlow = step(0.2, EDGE) * EDGE * 0.45 * halo(max(dUv, 0.0), (w * 1.85 + 0.028) / qScale);
  float a = max(body, softGlow) * alive;

  float inkD = dUv * max(1.0, 0.14 / max(w * 1.8 / qScale, 1e-4));
  return vec4(inked(col, inkD), a);
}`,
});

/**
 * A crisp plier-jaw clamp & metallic lock glint that fires at each armature bend as it pulls tight.
 * c0: hot pinch star (core or primary), c1: jaw rim (primary), c2: lock collar & jaws (accent).
 */
export const plierPinch = defineShape({
  name: 'plier-pinch',
  about: 'Twin opposing plier jaws clamping shut onto a wire joint with a crisp metallic lock glint.',
  params: { close: 0.5, spark: 0.8, width: 0.14 },
  thin: '',
  glsl: `float segDist(vec2 p, vec2 a, vec2 b) {
  vec2 pa = p - a;
  vec2 ba = b - a;
  float h = clamp(dot(pa, ba) / max(dot(ba, ba), 1e-5), 0.0, 1.0);
  return length(pa - ba * h);
}

vec4 shape(vec2 uv) {
  float minVis = mix(0.025, 0.01, step(0.2, EDGE));
  float alive = step(minVis, p_width);
  float w = max(p_width, 0.90 * PIXEL);

  vec2 p = abs(uv);
  float cl = clamp(p_close, 0.0, 1.0);
  float gap = mix(0.32, 0.05, cl);
  float jawTilt = mix(0.22, 0.08, cl);
  vec2 tip = vec2(gap, 0.035);
  vec2 mid = vec2(gap + 0.21, jawTilt);
  vec2 handle = vec2(0.58, jawTilt + 0.17);

  float dJaw1 = segDist(p, tip, mid) - w * 0.44;
  float dJaw2 = segDist(p, mid, handle) - w * 0.52;
  float dJaws = min(dJaw1, dJaw2);

  float sp = clamp(p_spark, 0.0, 1.0);
  float starRad = 0.46 * sp;
  float dCross = min(
    max(p.x - starRad, p.y - w * (0.42 - 0.30 * clamp(p.x / max(starRad, 0.01), 0.0, 1.0))),
    max(p.y - starRad * 0.88, p.x - w * (0.42 - 0.30 * clamp(p.y / max(starRad * 0.88, 0.01), 0.0, 1.0)))
  );
  float ringR = mix(0.12, 0.42, cl);
  float dRing = abs(length(uv) - ringR) - w * 0.32 * sp;
  float dStar = mix(9.0, min(dCross, dRing), step(0.05, sp));

  float dAll = min(dJaws, dStar);
  float covJaw = fillw(dJaws, max(w * 1.8, 0.05));
  float covStar = fillw(dStar, max(w * 1.8, 0.05));

  vec3 jawCol = mix(c1, c2, smoothstep(0.14, 0.52, p.x));
  vec3 starCol = mix(c0, c2, smoothstep(0.06, 0.38, length(uv)));
  vec3 col = mix(jawCol, starCol, covStar * (1.0 - 0.38 * covJaw));

  float body = fillw(dAll, max(w * 2.0, 0.05));
  float softGlow = step(0.2, EDGE) * EDGE * 0.48 * halo(max(dAll, 0.0), w * 1.25 + 0.03);
  float a = max(body, softGlow) * alive;

  float inkD = dAll * max(1.0, 0.13 / max(w * 1.6, 1e-4));
  return vec4(inked(col, inkD), a);
}`,
});
