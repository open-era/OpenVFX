// Custom shapes for ambient.fisherman-scale-reveal: a harbour backdrop, a midground sea, a near jetty and a
// fisherman silhouette whose feet line up with the horizon before the depth layers slide apart in parallax.
import { defineShape } from '../core/define.ts';

/**
 * Harbour sky with a low sun, drifting cloud streaks, a far headland, a banded lighthouse and a few gulls.
 * p_shift slides the distant features sideways in parallax; p_reveal opens the sun halo and the lamp glow.
 * c0 is the sky, c1 the sun and its halo, c2 the headland, lighthouse, clouds and birds.
 */
export const harborBackdrop = defineShape({
  name: 'harbor-backdrop',
  about: 'A harbour sky with a low sun, far headland, striped lighthouse, cloud streaks and gulls that slide in parallax.',
  params: { sunSize: 0.36, sunX: -0.85, shift: 0, reveal: 0, zoom: 1 },
  glsl: `float ridgeAt(float x) {
  float env = smoothstep(0.30, 0.80, x) * (1.0 - smoothstep(2.05, 2.48, x));
  float t = (x - 1.45) / 0.38;
  return env * (0.40 + 0.14 * sin(x * 2.7 + 0.6) + 0.06 * sin(x * 6.4 + 1.9) + 0.12 * exp(-t * t));
}
float segDist(vec2 p, vec2 a, vec2 b) {
  vec2 pa = p - a;
  vec2 ba = b - a;
  float h = clamp(dot(pa, ba) / max(dot(ba, ba), 1e-4), 0.0, 1.0);
  return length(pa - ba * h);
}
vec4 shape(vec2 uv) {
  vec2 qc = (uv - ANCHOR) * vec2(ASPECT, 1.0);
  vec2 p = qc / max(UNIT, 1e-5) / max(p_zoom, 0.001);
  float soft = step(0.2, EDGE);
  float H = 0.10;
  float x = p.x - p_shift;
  vec2 q = vec2(x, p.y);

  // Sky: c0 with a warmer band toward the horizon.
  vec3 col = c0;
  col = mix(col, c1, smoothstep(H + 0.85, H + 0.02, p.y) * 0.30);
  col = mix(col, c2, smoothstep(0.95, 2.80, p.y) * 0.55);

  // Three flat cloud streaks drifting with the backdrop.
  float cl = 0.0;
  for (int i = 0; i < 3; i++) {
    float fi = float(i);
    float cy = 1.98 - fi * 0.28;
    float cx = -1.45 + fi * 1.25 + 0.55 * (hash21(vec2(fi + 3.0, floor(PLAY * 53.0))) - 0.5);
    float rx = 0.68 - fi * 0.12;
    float ry = 0.050 + 0.010 * fi;
    vec2 cq = (q - vec2(cx, cy)) / vec2(rx, ry);
    float d = (length(cq) - 1.0) * ry;
    cl = max(cl, fillw(d, 0.30));
  }
  col = mix(col, mix(c2, c0, 0.38), cl * 0.85);

  // Low sun disc with a soft halo that opens as the reveal lands (soft themes only).
  vec2 sp = q - vec2(p_sunX, 1.20);
  float sr = length(sp);
  float R = max(p_sunSize, 0.05);
  float sunM = fillw(sr - R, 0.45);
  float sunG = soft * EDGE * (0.42 + 0.22 * p_reveal) * halo(max(sr - R, 0.0), 0.70 + 0.22 * p_reveal);
  col = mix(col, c1, clamp(sunM + sunG, 0.0, 1.0));

  // Far headland silhouette with a sunlit rim.
  float ridge = ridgeAt(x);
  float yTop = H + max(ridge, 0.0);
  float dHill = max(p.y - yTop, H - p.y);
  float hillM = fillw(dHill, 0.22) * step(0.004, ridge);
  col = mix(col, inked(mix(c2, c0, 0.12), dHill * 4.0), hillM);
  float rimM = fillw(abs(p.y - (yTop - 0.040)) - 0.040, 0.10) * hillM;
  col = mix(col, c1, rimM * 0.9);

  // Striped lighthouse standing on the headland.
  float lx = 1.45;
  float baseY = H + ridgeAt(lx) - 0.02;
  float topY = 1.08;
  float ty = clamp((p.y - baseY) / max(topY - baseY, 0.001), 0.0, 1.0);
  float hwT = mix(0.100, 0.062, ty);
  float dTower = max(abs(x - lx) - hwT, max(baseY - p.y, p.y - topY));
  float stripe = step(0.5, fract((p.y - baseY) / 0.20 + 0.12));
  vec3 towerCol = mix(mix(c2, c0, 0.15), mix(c2, c0, 0.55), stripe);
  col = mix(col, inked(towerCol, dTower * 4.0), fillw(dTower, 0.16));
  float dGal = max(abs(x - lx) - 0.130, abs(p.y - topY) - 0.026);
  col = mix(col, inked(c2, dGal * 4.0), fillw(dGal, 0.10));
  float lampY = topY + 0.086;
  float dLamp = max(abs(x - lx) - 0.076, abs(p.y - lampY) - 0.064);
  col = mix(col, inked(c1, dLamp * 4.0), fillw(dLamp, 0.12));
  float y0 = lampY + 0.064;
  float y1 = y0 + 0.110;
  float roofW = 0.104 * clamp((y1 - p.y) / max(y1 - y0, 0.001), 0.0, 1.0);
  float dRoof = max(abs(x - lx) - roofW, max(y0 - p.y, p.y - y1));
  col = mix(col, inked(c2, dRoof * 4.0), fillw(dRoof, 0.10));
  float lampG = soft * EDGE * (0.34 + 0.42 * p_reveal) * halo(max(length(q - vec2(lx, lampY)) - 0.050, 0.0), 0.24 + 0.14 * p_reveal);
  col = mix(col, c1, clamp(lampG, 0.0, 1.0));
  col = mix(col, c1, fillw(length(q - vec2(lx, lampY)) - 0.040, 0.10));

  // Far water below the horizon, so no gap ever shows behind the sea layer.
  col = mix(col, mix(c0, c2, 0.35), fillw(p.y - H, 0.16));

  // A few gulls wheeling over the water.
  for (int i = 0; i < 3; i++) {
    float fi = float(i);
    float fx = -1.40 + 3.10 * hash21(vec2(fi + 5.2, floor(PLAY * 61.0))) + 0.75 * p_shift;
    float fy = 1.20 + 0.72 * hash21(vec2(fi + 1.7, floor(PLAY * 37.0)));
    float flap = sin(T * 3.4 + fi * 2.1 + PLAY * 12.0);
    float ws = 0.070 + 0.018 * fi;
    vec2 bp = vec2(fx, fy);
    float dW = min(segDist(q, bp, bp + vec2(-ws, 0.020 + 0.030 * flap)), segDist(q, bp, bp + vec2(ws, 0.020 + 0.030 * flap)));
    col = mix(col, c2, stroke(dW, max(0.011, 0.55 * PIXEL)) * 0.9);
  }
  return vec4(col, 1.0);
}`,
});

/**
 * Stylised harbour sea: rolling crest bands spaced in perspective, a broken sun reflection, a small sailboat and
 * a bobbing channel buoy. p_shift slides the wave pattern and the two craft in midground parallax.
 * c0 is the water body, c1 the crest bands, reflection and horizon shimmer, c2 the troughs and craft.
 */
export const harborSea = defineShape({
  name: 'harbor-sea',
  about: 'A stylised harbour sea with rolling accent crest bands, a sun reflection, a small sailboat and a bobbing buoy sliding in parallax.',
  params: { shift: 0, phase: 0, swell: 0.5, sunX: -0.85, zoom: 1 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 q = (uv - ANCHOR) * vec2(ASPECT, 1.0);
  vec2 p = q / max(UNIT, 1e-5) / max(p_zoom, 0.001);
  float d = max(0.10 - p.y, 0.0);
  float below = fillw(p.y - 0.10, 0.06);
  float x = p.x;

  vec3 col = c0;
  col = mix(col, c1, exp(-d * 2.0) * 0.30);
  col = mix(col, c2, smoothstep(0.8, 2.7, d) * 0.68);
  // Bright horizon band separating the far sea from the sky.
  col = mix(col, mix(c1, c0, 0.22), fillw(d - 0.064, 0.09) * 0.88);

  // Rolling wave crests, spaced in perspective so distant rows pack tighter.
  float crest = 0.0;
  float trough = 0.0;
  float sw = max(p_swell, 0.05) / 0.5;
  for (int i = 0; i < 6; i++) {
    float fi = float(i);
    float t = fi / 5.0;
    float rowD = 0.14 + 2.30 * pow(t, 1.55);
    float amp = (0.012 + 0.050 * t) * sw;
    float k = mix(2.7, 0.95, t);
    float xx = x - p_shift * (0.45 + 0.55 * t);
    float ph = xx * k + p_phase * (0.5 + 0.5 * t) + t * 4.2;
    float yW = rowD + amp * sin(ph) + amp * 0.35 * sin(ph * 2.1 + 1.3);
    float wdt = 0.020 + 0.050 * t;
    float cr = fillw(abs(d - yW) - wdt, 0.12);
    float dash = 0.55 + 0.45 * smoothstep(-0.4, 0.2, sin(xx * (1.3 - 0.55 * t) + t * 5.0));
    crest = max(crest, cr * dash);
    float sh = fillw(abs(d - yW - wdt * 2.1) - wdt * 0.6, 0.15);
    trough = max(trough, sh);
  }
  col = mix(col, c2, trough * 0.85);
  col = mix(col, c1, crest);

  // Sun reflection: broken bright dashes down the water under the sun.
  float refl = 0.0;
  for (int i = 0; i < 5; i++) {
    float fi = float(i);
    float rd = 0.22 + fi * 0.24;
    float spread = 0.13 + 0.15 * fi;
    float gx = p_sunX + 0.07 * sin(T * 1.5 + fi * 1.7 + PLAY * 9.0);
    float rx = (x - gx) / (spread * 2.1);
    float ry = (d - rd) / 0.048;
    refl = max(refl, fillw((length(vec2(rx, ry)) - 1.0) * 0.050, 0.18));
  }
  col = mix(col, c1, refl * 0.9);

  // Small sailboat drifting on the midground water.
  float bx = -1.35 + p_shift * 0.8;
  float sy = clamp((d - 0.11) / 0.30, 0.0, 1.0);
  float sailD = max(abs(x - bx - 0.02) - 0.190 * sy, max(0.11 - d, d - 0.42));
  float hullD = (length(vec2((x - bx) / 0.28, (d - 0.47) / 0.060)) - 1.0) * 0.060;
  col = mix(col, inked(c1, sailD * 3.5), fillw(sailD, 0.16));
  col = mix(col, inked(c2, hullD * 3.5), fillw(hullD, 0.22));

  // Channel buoy bobbing near the horizon.
  float ux = 1.75 + p_shift * 0.8;
  float bobY = 0.26 + 0.025 * sin(T * 1.7 + 0.4);
  float bw = 0.045 + 0.065 * clamp((d - bobY) / 0.17, 0.0, 1.0);
  float bd = max(abs(x - ux) - bw, max(bobY - d, d - (bobY + 0.19)));
  float baseM = fillw((length(vec2((x - ux) / 0.10, (d - bobY) / 0.028)) - 1.0) * 0.028, 0.22);
  float buoyM = max(fillw(bd, 0.15), baseM);
  col = mix(col, inked(c2, bd * 3.5), buoyM);
  float bandM = fillw(max(abs(d - (bobY + 0.150)) - 0.024, abs(x - ux) - bw), 0.12);
  col = mix(col, c1, bandM);
  return vec4(col, below);
}`,
});

/**
 * The fisherman silhouette: wide-brimmed hat, coat, legs and boots, one arm holding a rod whose line swings from a
 * dangling bobber to a floating one as p_cast runs 0 to 1. p_rodReach sets the rod length and float distance.
 * c0 is the lit side of the coat, c1 the hat, boots and shade, c2 the rod, line, bobber and hat band.
 */
export const fishermanFigure = defineShape({
  name: 'fisherman-figure',
  about: 'A standing fisherman silhouette in a wide hat holding a rod whose line casts out to a floating bobber.',
  params: { cast: 0, rodReach: 0.95 },
  glsl: `float segDist(vec2 p, vec2 a, vec2 b) {
  vec2 pa = p - a;
  vec2 ba = b - a;
  float h = clamp(dot(pa, ba) / max(dot(ba, ba), 1e-4), 0.0, 1.0);
  return length(pa - ba * h);
}
vec4 shape(vec2 uv) {
  vec2 p = vec2(uv.x * ASPECT, uv.y);
  float cs = clamp(p_cast, 0.0, 1.0);
  float reach = clamp(p_rodReach, 0.1, 2.0);

  // Body: coat, legs, boots, neck, head, arm.
  float dTorso = segDist(p, vec2(0.01, 0.28), vec2(0.01, -0.02)) - 0.175;
  float tS = clamp((p.y + 0.30) / 0.20, 0.0, 1.0);
  float dSkirt = max(abs(p.x - 0.02) - mix(0.25, 0.18, tS), max(p.y + 0.10, -0.30 - p.y));
  float dLegL = segDist(p, vec2(-0.085, -0.16), vec2(-0.105, -0.76)) - 0.072;
  float dLegR = segDist(p, vec2(0.085, -0.16), vec2(0.110, -0.76)) - 0.072;
  float dNeck = segDist(p, vec2(0.02, 0.44), vec2(0.02, 0.52)) - 0.070;
  float dHead = length(p - vec2(0.02, 0.56)) - 0.105;
  float dArm = segDist(p, vec2(0.14, 0.33), vec2(0.24, 0.10)) - 0.062;
  float dHand = length(p - vec2(0.245, 0.095)) - 0.055;
  float dMain = min(min(dTorso, dSkirt), min(min(dLegL, dLegR), min(dNeck, min(dHead, min(dArm, dHand)))));

  // Wide-brimmed hat, slightly tilted, with a band.
  float ca = cos(-0.10);
  float sa = sin(-0.10);
  vec2 hp = vec2(p.x - 0.015, p.y - 0.615);
  vec2 hr = vec2(ca * hp.x - sa * hp.y, sa * hp.x + ca * hp.y);
  float dBrim = (length(vec2(hr.x / 0.245, hr.y / 0.048)) - 1.0) * 0.048;
  float hc = clamp((p.y - 0.625) / 0.20, 0.0, 1.0);
  float dCrown = max(abs(hr.x) - mix(0.140, 0.104, hc), max(0.610 - p.y, p.y - 0.835));
  float dHat = min(dBrim, dCrown);
  float dBand = max(abs(hr.x) - 0.142, abs(p.y - 0.668) - 0.018);

  // Boots.
  float dBootL = segDist(p, vec2(-0.110, -0.858), vec2(-0.025, -0.872)) - 0.062;
  float dBootR = segDist(p, vec2(0.110, -0.858), vec2(0.195, -0.872)) - 0.062;
  float dBoot = min(dBootL, dBootR);
  float dFig = min(dMain, min(dHat, dBoot));

  float mMain = fillw(dMain, 0.40);
  float mHat = fillw(dHat, 0.30);
  float mBoot = fillw(dBoot, 0.20);
  float mFig = max(mMain, max(mHat, mBoot));

  float shade = smoothstep(-0.08, 0.26, p.x - 0.02);
  vec3 fig = mix(c0, c1, shade * 0.55);
  fig = mix(fig, c1, mHat);
  fig = mix(fig, c1, mBoot);
  fig = mix(fig, c2, fillw(dBand, 0.08) * mHat);
  fig = inked(fig, dFig);
  float a = mFig;

  // Rod from the hand, its angle swinging forward with the cast.
  float ang = mix(0.80, 0.42, cs);
  float len = 0.88 * reach;
  vec2 hand = vec2(0.24, 0.10);
  vec2 dir = vec2(cos(ang), sin(ang));
  vec2 tip = hand + len * dir;
  float dRod = segDist(p, hand, tip) - 0.020;
  float dGrip = segDist(p, hand - 0.13 * dir, hand) - 0.032;
  float mRod = max(fillw(dRod, 0.10), fillw(dGrip, 0.10));
  vec3 col = mix(fig, c2, mRod);
  a = max(a, mRod);

  // Line from the rod tip to the bobber: dangling beside the lamp at rest, floating on the water after the cast.
  vec2 hang = tip + vec2(-0.04, -0.74);
  vec2 floatP = vec2(0.92 + 0.38 * reach, -0.50);
  vec2 bob = mix(hang, floatP, cs);
  bob.y += 0.24 * sin(3.14159265 * cs) * (1.0 - cs);
  vec2 ctrl = mix(tip, bob, 0.5);
  ctrl.x += 0.06 + 0.04 * cs;
  ctrl.y += 0.12 * (1.0 - cs) - 0.03 * cs;
  float dLine = 9.0;
  vec2 prev = tip;
  for (int i = 1; i <= 8; i++) {
    float t = float(i) / 8.0;
    vec2 pt = mix(mix(tip, ctrl, t), mix(ctrl, bob, t), t);
    dLine = min(dLine, segDist(p, prev, pt));
    prev = pt;
  }
  float mLine = stroke(dLine, max(0.010, 0.55 * PIXEL));
  col = mix(col, c2, mLine);
  a = max(a, mLine);

  // Bobber.
  float dBob = length(p - bob) - 0.052;
  float mBob = fillw(dBob, 0.14);
  col = mix(col, c2, mBob);
  col = mix(col, c0, fillw(length(p - bob - vec2(-0.016, 0.016)) - 0.016, 0.08) * mBob);
  a = max(a, mBob);
  return vec4(col, a);
}`,
});

/**
 * Foreground jetty: a plank deck with seams, two tapered mooring posts, a rope coil, rope wraps and a hanging
 * lantern on a bracket. p_planks sets the seam count, p_postHeight the post height, p_reveal the lantern glow.
 * c0 is the lit deck top, c1 the front face and posts, c2 the rope, lantern and its halo.
 */
export const jettyPier = defineShape({
  name: 'jetty-pier',
  about: 'A foreground plank jetty with two mooring posts, rope coil and a hanging lantern that slides in nearest parallax.',
  params: { planks: 6, postHeight: 0.55, reveal: 0 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 p = vec2(uv.x * ASPECT, uv.y);
  float soft = step(0.2, EDGE);
  float deckEnd = 0.55;
  float deckLeft = -2.15;
  float postTop = 0.10 + max(p_postHeight, 0.05);

  // Deck slab: lit top strip and shaded front face.
  float dDeck = max(max(p.x - deckEnd, deckLeft - p.x), max(p.y - 0.10, -0.26 - p.y));
  float deckM = fillw(dDeck, 0.28);
  vec3 col = c0;
  col = mix(col, mix(c1, c0, 0.20), fillw(p.y - 0.004, 0.14));
  float W = deckEnd - deckLeft;
  float u = clamp((p.x - deckLeft) / max(W, 1e-4), 0.0, 1.0) * max(p_planks, 1.0);
  float su = fract(u);
  float seamX = min(su, 1.0 - su) / max(p_planks, 1.0) * W;
  float seamM = fillw(seamX - 0.011, 0.10) * deckM;
  col = mix(col, mix(c1, c0, 0.12), seamM);
  col = mix(col, c1, fillw(abs(p.y - 0.088) - 0.012, 0.08) * deckM * 0.85);
  col = inked(col, dDeck);
  float a = deckM;

  // Three tapered mooring posts rising from the deck.
  for (int i = 0; i < 3; i++) {
    float fi = float(i);
    float px = -2.02 + fi * 1.21;
    float ph = mix(0.74, 1.0, fi * 0.5) * max(p_postHeight, 0.05);
    float topP = 0.10 + ph;
    float w = mix(0.062, 0.050, clamp((p.y - 0.10) / max(ph, 0.01), 0.0, 1.0));
    float dPost = max(abs(p.x - px) - w, max(-0.26 - p.y, p.y - topP));
    float dCap = length(p - vec2(px, topP)) - 0.050;
    float dP = min(dPost, dCap);
    float mP = fillw(dP, 0.18);
    vec3 pc = mix(c1, c0, fillw(p.x - (px - 0.022), 0.10));
    pc = inked(pc, dP * 2.0);
    col = mix(col, pc, mP);
    a = max(a, mP);
  }

  // Rope wraps round the right post.
  float dR1 = max(abs(p.y - 0.335) - 0.017, abs(p.x - 0.40) - 0.062);
  float dR2 = max(abs(p.y - 0.380) - 0.017, abs(p.x - 0.40) - 0.060);
  float mRope = fillw(min(dR1, dR2), 0.12);
  col = mix(col, c2, mRope);
  a = max(a, mRope);

  // Coiled rope resting on the deck.
  float c1e = abs(length(vec2((p.x + 0.45) / 0.105, (p.y - 0.122) / 0.040)) - 1.0) * 0.040;
  float c2e = abs(length(vec2((p.x + 0.45) / 0.062, (p.y - 0.122) / 0.024)) - 1.0) * 0.024;
  float coilM = stroke(min(c1e, c2e), max(0.010, 0.5 * PIXEL));
  col = mix(col, c2, coilM);
  a = max(a, coilM);

  // Bracket arm and hanging lantern on the right post.
  float armY = postTop - 0.055;
  float dArm = max(abs(p.y - armY) - 0.018, max(0.40 - p.x, p.x - 0.58));
  float armM = fillw(dArm, 0.12);
  col = mix(col, c1, armM);
  a = max(a, armM);
  float lx = 0.565;
  float ly = armY - 0.155;
  float dHook = max(abs(p.x - lx) - 0.010, max(p.y - armY, (armY - 0.085) - p.y));
  float dLan = max(abs(p.x - lx) - 0.052, abs(p.y - ly) - 0.072);
  float mHook = fillw(dHook, 0.10);
  float mLan = fillw(dLan, 0.14);
  col = mix(col, c1, mHook);
  col = mix(col, c2, mLan);
  float inner = max(abs(p.x - lx) - 0.030, abs(p.y - ly) - 0.046);
  col = mix(col, c0, fillw(inner, 0.12) * mLan);
  a = max(a, max(mHook, mLan));
  // Soft lantern halo in soft themes, brightening as the reveal lands.
  float lg = soft * EDGE * (0.32 + 0.46 * p_reveal) * halo(max(length(p - vec2(lx, ly)) - 0.075, 0.0), 0.30 + 0.12 * p_reveal);
  float ga = clamp(lg, 0.0, 1.0);
  col = mix(col, c2, ga);
  a = max(a, ga);
  return vec4(col, a);
}`,
});
