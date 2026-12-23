// Shapes for Engine Hoist Swing:
// 1. hoistRoofTruss: overhead steel I-beam roof truss, trolley chain block, and hangar lamp cone.
// 2. hoistSteelChain: interlocking steel chain links with sequential lamp-light glints near top-dead-center.
// 3. hangarJetEngine: heavy suspended turbofan engine nacelle with intake lip, pylon sling and exhaust cone.
import { defineShape } from '../core/define.ts';

/** Overhead hangar steel roof truss girder, chain-block trolley sheave, and subtle lamp light cone. */
export const hoistRoofTruss = defineShape({
  name: 'hoist-roof-truss',
  about: 'Overhead steel roof truss I-beam, diagonal struts, chain hoist pulley block and hangar lamp.',
  params: {
    glint: 1,
    open: 1,
    solid: 0,
  },
  glsl: `
vec4 ehsOver(vec4 top, vec4 under) {
  float a = top.a + under.a * (1.0 - top.a);
  vec3 c = (top.rgb * top.a + under.rgb * under.a * (1.0 - top.a)) / max(a, 1e-4);
  return vec4(c, a);
}
vec4 shape(vec2 uv) {
  float S = clamp(p_solid, 0.0, 1.0);
  float op = clamp(p_open, 0.0, 1.0);
  if (op < 0.04) return vec4(c0, 0.0);
  float px = max(PIXEL, 0.7071 * length(fwidth(uv)));

  // Scale horizontally & vertically around the hoist pivot (0, 0.25) on open/close.
  vec2 p = (uv - vec2(0.0, 0.25)) / max(op, 0.1) + vec2(0.0, 0.25);

  // Soft downward hangar lamp light cone (soft themes only, zero muddy wash in flat themes).
  float lampY = 0.24 - p.y;
  float coneHalf = 0.14 + max(0.0, lampY) * 0.62;
  float coneMask = step(0.0, lampY) * (1.0 - smoothstep(0.0, coneHalf, abs(p.x)))
    * (1.0 - smoothstep(0.35, 1.15, lampY));
  float coneA = coneMask * 0.24 * clamp(p_glint, 0.4, 1.6) * (1.0 - S) * op;
  vec4 col = vec4(mix(c1, c2, 0.55), clamp(coneA, 0.0, 0.36));

  // Overhead horizontal steel I-beam truss: top chord (y = 0.58) and bottom chord (y = 0.34).
  float beamSpan = 0.86;
  float chordH = max(0.056, 0.95 * PIXEL * S);
  float dTop = max(abs(p.x) - beamSpan, abs(p.y - 0.58) - chordH);
  float dBot = max(abs(p.x) - beamSpan, abs(p.y - 0.34) - chordH);

  // Repeating diagonal Warren-truss web struts between y = 0.34 and y = 0.58.
  float cellW = 0.28;
  float fx = abs(fract(p.x / cellW + 0.5) - 0.5) * cellW; // zig-zag triangle wave
  float strutY = mix(0.34, 0.58, clamp(fx / (cellW * 0.5), 0.0, 1.0));
  float dStrut = max(abs(p.x) - (beamSpan - 0.04), max(abs(p.y - strutY) - max(0.032, 0.8 * PIXEL * S), max(0.32 - p.y, p.y - 0.60)));
  float dTruss = min(min(dTop, dBot), dStrut);

  float on = step(mix(1e-4, 0.65 * px, S), chordH * op);
  float trussA = max(fillw(dTruss, 0.2), (1.0 - S) * EDGE * 0.25 * halo(max(dTruss, 0.0), 0.05)) * on;
  float trussInk = dTruss * max(1.0, 0.22 / max(chordH * op, 1e-4));
  vec3 trussC = mix(c0, c1, smoothstep(0.32, 0.62, p.y) * 0.24);
  col = ehsOver(vec4(inked(trussC, trussInk), clamp(trussA, 0.0, 1.0)), col);

  // Central chain-block trolley housing & circular steel sheave wheel hanging under the truss at (0, 0.22).
  float dBox = max(abs(p.x) - 0.16, abs(p.y - 0.25) - 0.12);
  float dSheave = length(p - vec2(0.0, 0.15)) - 0.11;
  float dBlock = min(dBox, dSheave);
  float blockA = max(fillw(dBlock, 0.2), (1.0 - S) * EDGE * 0.35 * halo(max(dBlock, 0.0), 0.06)) * on;
  float pinMask = fillw(length(p - vec2(0.0, 0.15)) - 0.045, 0.14);
  // Bright lamp housing glint just under the trolley block.
  float lampRim = fillw(max(abs(p.x) - 0.11, abs(p.y - 0.27) - 0.032), 0.14);
  vec3 blockC = mix(c1, c0, pinMask * 0.65);
  blockC = mix(blockC, c2, clamp(lampRim * 0.85, 0.0, 1.0));
  float blockInk = dBlock * max(1.0, 0.12 / max(0.11 * op, 1e-4));
  col = ehsOver(vec4(inked(blockC, blockInk), clamp(blockA, 0.0, 1.0)), col);

  return col;
}`,
});

/** Interlocking vertical steel hoist chain links that catch bright lamp glints near the top of the swing arc. */
export const hoistSteelChain = defineShape({
  name: 'hoist-steel-chain',
  about: 'Interlocking steel hoist chain links from pulley block to hook, glinting in sequence under the lamp.',
  params: {
    links: 7,
    glint: 1,
    centerLit: 1,
    wave: 0,
    open: 1,
    solid: 0,
  },
  glsl: `
vec4 ehsCOver(vec4 top, vec4 under) {
  float a = top.a + under.a * (1.0 - top.a);
  vec3 c = (top.rgb * top.a + under.rgb * under.a * (1.0 - top.a)) / max(a, 1e-4);
  return vec4(c, a);
}
vec4 shape(vec2 uv) {
  float S = clamp(p_solid, 0.0, 1.0);
  float op = clamp(p_open, 0.0, 1.0);
  if (op < 0.04) return vec4(c0, 0.0);
  float px = max(PIXEL, 0.7071 * length(fwidth(uv)));

  // Local chain runs from top anchor (y = +0.58) down to bottom hook shackle (y = -0.56), leaving ample quad margin!
  vec2 p = vec2(uv.x / max(op, 0.15), (uv.y - 0.58) / max(op, 0.12) + 0.58);
  float yTop = 0.58;
  float yBot = -0.56;
  float span = yTop - yBot;
  float nLinks = max(4.0, floor(p_links + 0.5));
  float stepY = span / nLinks;

  // Map p.y into repeating link cells (index 0 at top -> nLinks-1 at bottom).
  float tAlong = clamp((yTop - p.y) / span, 0.0, 1.0);
  float idx = clamp(floor((yTop - p.y) / stepY), 0.0, nLinks - 1.0);
  float cy = yTop - (idx + 0.5) * stepY;
  vec2 lp = vec2(p.x, p.y - cy);
  float inRange = step(yBot - 0.06, p.y) * step(p.y, yTop + 0.03);

  // Alternate bold forged oval ring links and stout edge-on bar links so every link reads clearly at 96 px!
  float isOval = mod(idx, 2.0);
  float ovalR = stepY * 0.54;
  float linkW = max(mix(0.056, 0.068, S), 1.0 * PIXEL * S);
  // Front-facing forged steel oval ring link.
  vec2 qOval = vec2(lp.x / 0.88, lp.y);
  float dOvalOuter = length(vec2(qOval.x, max(abs(qOval.y) - ovalR * 0.34, 0.0))) - ovalR * 0.68;
  float dOval = abs(dOvalOuter) - linkW * 0.58;
  // Edge-on interlocking vertical link bar.
  float dEdge = max(abs(lp.x) - linkW * 0.78, abs(lp.y) - stepY * 0.62);
  float dLink = mix(dEdge, dOval, step(0.5, isOval));

  // Heavy forged steel hoist hook / shackle at the bottom end (y = yBot).
  vec2 hp = p - vec2(0.0, yBot - 0.04);
  float dShackle = abs(length(hp) - 0.10) - max(0.038, 0.9 * PIXEL * S);
  float dHook = max(dShackle, -hp.x - 0.04);
  float dAll = min(dLink + (1.0 - inRange) * 2.0, dHook);

  float on = step(mix(1e-4, 0.65 * px, S), linkW * op);
  float a = max(fillw(dAll, 0.22), (1.0 - S) * EDGE * 0.45 * halo(max(dAll, 0.0), 0.065)) * on;
  if (a < 0.002) return vec4(c0, 0.0);

  // Sequential link lamp-glint: strongest as chain passes under overhead lamp (p_centerLit) cascading down links!
  float linkPhase = idx / max(nLinks - 1.0, 1.0);
  float dWave = abs(linkPhase - p_wave);
  float seqGlint = exp(-dWave * dWave * 14.0) * p_centerLit * clamp(p_glint, 0.3, 1.85);
  float topLamp = (1.0 - smoothstep(0.0, 0.78, tAlong)) * 0.45 * p_centerLit * clamp(p_glint, 0.3, 1.85);

  // Metallic chain link shading: shaded c2 right side -> bright c0 steel body -> hot c1 lamp catch-glint!
  float bevel = (1.0 - smoothstep(-0.14, 0.14, lp.x));
  vec3 linkC = mix(c2, c0, 0.46 + 0.54 * bevel);
  linkC = mix(linkC, c1, clamp(topLamp + seqGlint * 0.92, 0.0, 1.0));

  float inkD = dAll * max(1.0, 0.24 / max(linkW * op, 1e-4));
  vec4 col = vec4(inked(linkC, inkD), clamp(a, 0.0, 1.0));

  // Crisp optical 4-point star glint flashing on the active chain link catching the overhead lamp!
  float starPow = clamp(seqGlint, 0.0, 1.45);
  if (starPow > 0.1 && inRange > 0.5) {
    float reach = min(0.25, (0.10 + 0.12 * starPow) * op);
    float aw = max(0.02 * (0.65 + 0.45 * starPow), 0.85 * PIXEL * S);
    float dH = max(abs(lp.y) - aw * (1.0 - clamp(abs(lp.x) / max(reach, 1e-4), 0.0, 0.95)), abs(lp.x) - reach);
    float dV = max(abs(lp.x) - aw * (1.0 - clamp(abs(lp.y) / max(reach, 1e-4), 0.0, 0.95)), abs(lp.y) - reach);
    float dCore = length(lp) - aw * 1.4;
    float dStar = min(min(dH, dV), dCore);
    float starA = max(fillw(dStar, 0.16), (1.0 - S) * EDGE * 0.72 * halo(max(dStar, 0.0), 0.08))
      * mix(clamp(starPow, 0.0, 1.0), 1.0, S) * step(mix(0.1, 0.28, S), starPow);
    col = ehsCOver(vec4(c1, clamp(starA, 0.0, 1.0)), col);
  }
  return col;
}`,
});

/** Heavy suspended turbofan jet engine nacelle hanging from a steel spreader sling bar. */
export const hangarJetEngine = defineShape({
  name: 'hangar-jet-engine',
  about: 'A heavy turbofan jet engine nacelle in side profile with intake lip, access panels, exhaust cone and sling bar.',
  params: {
    lampLit: 1,
    open: 1,
    solid: 0,
  },
  glsl: `
vec4 ehsEOver(vec4 top, vec4 under) {
  float a = top.a + under.a * (1.0 - top.a);
  vec3 c = (top.rgb * top.a + under.rgb * under.a * (1.0 - top.a)) / max(a, 1e-4);
  return vec4(c, a);
}
vec4 shape(vec2 uv) {
  float S = clamp(p_solid, 0.0, 1.0);
  float op = clamp(p_open, 0.0, 1.0);
  if (op < 0.04) return vec4(c0, 0.0);
  float px = max(PIXEL, 0.7071 * length(fwidth(uv)));

  // Scale cleanly around the top lifting lug (0, +0.46) so the engine stays locked to the chain hook!
  vec2 anchor = vec2(0.0, 0.46);
  vec2 p = (uv - anchor) / max(op, 0.1) + anchor;
  float on = step(mix(1e-4, 0.65 * px, S), 0.2 * op);

  // 1. Overhead lifting spreader sling bar & twin vertical straps connecting hook (0, 0.46) to engine cowl.
  float dBar = max(abs(p.x) - 0.44, abs(p.y - 0.38) - max(0.036, 0.85 * PIXEL * S));
  float dLug = length(p - vec2(0.0, 0.44)) - 0.068;
  float dStraps = max(abs(abs(p.x) - 0.34) - max(0.03, 0.75 * PIXEL * S), max(0.14 - p.y, p.y - 0.38));
  float dSling = min(min(dBar, dLug), dStraps);
  float slingA = max(fillw(dSling, 0.18), (1.0 - S) * EDGE * 0.25 * halo(max(dSling, 0.0), 0.05)) * on;
  float slingInk = dSling * max(1.0, 0.14 / max(0.06 * op, 1e-4));
  vec4 col = vec4(inked(c2, slingInk), clamp(slingA, 0.0, 1.0));

  // 2. Tapered exhaust nozzle cone protruding on the right (+0.52 .. +0.84, centred at y = -0.08).
  vec2 ep = p - vec2(0.56, -0.08);
  float exHalfH = mix(0.24, 0.11, clamp((ep.x + 0.06) / 0.34, 0.0, 1.0));
  float dExhaust = max(abs(ep.y) - exHalfH, max(-0.06 - ep.x, ep.x - 0.28));
  float exA = max(fillw(dExhaust, 0.2), (1.0 - S) * EDGE * 0.25 * halo(max(dExhaust, 0.0), 0.06)) * on;
  vec3 exC = mix(c1, c2, smoothstep(-0.2, 0.2, ep.y) * 0.4);
  float exInk = dExhaust * max(1.0, 0.12 / max(0.16 * op, 1e-4));
  col = ehsEOver(vec4(inked(exC, exInk), clamp(exA, 0.0, 1.0)), col);

  // 3. Main heavy turbofan cowling nacelle (-0.64 .. +0.56, centred at y = -0.08), smoothly barrelled.
  vec2 np = p - vec2(-0.04, -0.08);
  float tX = clamp((np.x + 0.60) / 1.20, 0.0, 1.0);
  // Slight aerodynamic barrel bulge in the middle, gently tapering toward the rear exhaust lip.
  float cowlH = 0.32 + 0.055 * sin(tX * 3.14159265) - 0.05 * smoothstep(0.55, 1.0, tX);
  vec2 boxQ = abs(np) - vec2(0.54, cowlH - 0.07);
  float dCowl = length(max(boxQ, 0.0)) + min(max(boxQ.x, boxQ.y), 0.0) - 0.07;
  float cowlA = max(fillw(dCowl, 0.22), (1.0 - S) * EDGE * 0.32 * halo(max(dCowl, 0.0), 0.08)) * on;

  // Cylindrical metal shading: overhead hangar lamp catches the upper cowling crown!
  float crown = smoothstep(-cowlH, cowlH, np.y);
  vec3 cowlC = mix(mix(c0, c1, 0.42), c0, smoothstep(0.0, 0.55, crown));
  float topSheen = smoothstep(0.56, 0.9, crown) * (0.45 + 0.55 * clamp(p_lampLit, 0.2, 1.5));
  cowlC = mix(cowlC, c2, clamp(topSheen * 0.62, 0.0, 0.8));

  // Recessed intake lip ring on the left front (-0.54) and crisp cowling access-panel seam lines!
  float dIntake = length((np - vec2(-0.56, 0.0)) / vec2(0.10, cowlH * 0.84)) - 1.0;
  float intakeMask = fillw(dIntake * 0.14, 0.16);
  // Subtle fan blade hint stripes inside the dark intake mouth.
  float fanRibs = step(0.5, fract((np.y + 0.35) * 9.0)) * 0.25;
  cowlC = mix(cowlC, mix(c1, c2, fanRibs), intakeMask * 0.88);

  // Vertical cowling access seams & horizontal trim stripe.
  float seam1 = stroke(np.x + 0.18, max(0.015, 0.7 * PIXEL * S));
  float seam2 = stroke(np.x - 0.22, max(0.015, 0.7 * PIXEL * S));
  float stripe = stroke(np.y + 0.02, max(0.028, 0.8 * PIXEL * S)) * step(-0.42, np.x) * step(np.x, 0.46);
  cowlC = mix(cowlC, c1, clamp(max(seam1, seam2) * 0.65, 0.0, 0.75));
  cowlC = mix(cowlC, c2, clamp(stripe * 0.72, 0.0, 0.8));

  float cowlInk = dCowl * max(1.0, 0.12 / max(0.28 * op, 1e-4));
  col = ehsEOver(vec4(inked(cowlC, cowlInk), clamp(cowlA, 0.0, 1.0)), col);
  return col;
}`,
});
