// Shapes for ui.bicycle-lean-angle: road horizon baseline, degree-ticked inclinometer protractor arc,
// active lean sweep band, tilting rear-view racing bicycle silhouette, and apex inclinometer needle.
import { defineShape } from '../core/define.ts';

/**
 * Horizontal road contact plane beneath the bicycle tire with a center 0-degree plumb tick and
 * lean-biased contact pad. c0 road bar, c1 contact pad highlight, c2 upright plumb notch.
 */
export const leanHorizon = defineShape({
  name: 'lean-horizon',
  about: 'A road contact baseline with a center upright plumb notch and lean-biased contact pad.',
  params: { width: 0.052, span: 0.78, lean: 0, warn: 0, solid: 0 },
  glsl: `vec4 shape(vec2 uv) {
  float hw = p_width * 0.5;
  float vis = step(0.005, hw);
  float px = max(PIXEL, 0.7071 * length(fwidth(uv)));
  float drawHw = max(hw, 0.65 * PIXEL * vis);

  // Road plane bar slightly below the wheel contact pivot at y = -0.38.
  vec2 bp = uv - vec2(0.0, -0.42);
  float endTaper = 1.0 - 0.35 * smoothstep(p_span * 0.55, p_span, abs(bp.x));
  vec2 barBox = abs(bp) - vec2(p_span, drawHw * endTaper);
  float dBar = length(max(barBox, 0.0)) + min(max(barBox.x, barBox.y), 0.0);

  // Upright 0-degree plumb notch extending down from the road center.
  vec2 np = uv - vec2(0.0, -0.50);
  vec2 notchBox = abs(np) - vec2(max(drawHw * 0.95, 0.65 * PIXEL * vis), max(0.072, drawHw * 1.55));
  float dNotch = length(max(notchBox, 0.0)) + min(max(notchBox.x, notchBox.y), 0.0);

  // Tire contact pad shifting slightly toward the cornering lean direction.
  float padShift = clamp(p_lean * 0.13, -0.18, 0.18);
  vec2 cp = uv - vec2(padShift, -0.405);
  vec2 padBox = abs(cp) - vec2(0.15 + 0.045 * abs(p_lean), drawHw * 1.2);
  float dPad = length(max(padBox, 0.0)) + min(max(padBox.x, padBox.y), 0.0);

  float dAll = min(min(dBar, dNotch), dPad);
  float barMask = fillw(dBar, max(drawHw * 2.5, 0.08)) * vis * step(0.45 * px, drawHw);
  float notchMask = fillw(dNotch, max(drawHw * 2.5, 0.08)) * vis;
  float padMask = fillw(dPad, max(drawHw * 2.6, 0.09)) * vis;
  float body = max(max(barMask, notchMask), padMask);

  float edgeFade = (1.0 - smoothstep(0.84, 0.98, abs(uv.x))) * (1.0 - smoothstep(0.84, 0.98, abs(uv.y)));
  float glowA = (1.0 - p_solid) * EDGE * (0.28 + 0.18 * p_warn) * halo(max(dAll, 0.0), hw * 2.0 + 0.03) * edgeFade * vis;
  float a = max(body, glowA);

  vec3 col = mix(c0, c2, clamp(notchMask, 0.0, 1.0));
  col = mix(col, c1, clamp(padMask, 0.0, 1.0));
  float inkD = dAll * max(1.0, 0.12 / max(drawHw, 1e-4));
  vec3 inkedRgb = inked(col, inkD);
  vec3 outRgb = mix(col, inkedRgb, clamp(body / max(a, 0.0001), 0.0, 1.0));
  return vec4(outRgb, a);
}`,
});

/**
 * Upper semicircular lean-angle protractor track with symmetric degree tick marks and redline warning ends.
 * c0 track rail, c1 redline warning ends and outer ticks, c2 upright center mark and inner trim.
 */
export const leanProtractor = defineShape({
  name: 'lean-protractor',
  about: 'A semicircular degree-ticked lean angle protractor track with outer redline warning zones.',
  params: {
    radius: 0.76,
    width: 0.056,
    span: 1.05,
    warnSpan: 0.68,
    ticks: 8,
    tickLen: 0.11,
    tickW: 0.036,
    solid: 0,
  },
  glsl: `vec4 shape(vec2 uv) {
  vec2 p = uv - vec2(0.0, -0.38);
  float r = length(p);
  float hw = p_width * 0.5;
  float vis = step(0.005, hw);
  float px = max(PIXEL, 0.7071 * length(fwidth(uv)));
  float drawHw = max(hw, 0.65 * PIXEL * vis);

  // Symmetric upper arc SDF from -p_span to +p_span radians around +y (12 o'clock).
  float sp = clamp(p_span, 0.25, 1.48);
  vec2 q = vec2(abs(p.x), p.y);
  vec2 sc = vec2(sin(sp), cos(sp));
  float capSide = step(q.y * sc.x, q.x * sc.y);
  float dArcCenter = mix(abs(r - p_radius), length(q - sc * p_radius), capSide);
  float dTrack = dArcCenter - drawHw;

  // Degree tick marks evenly distributed across [-sp, +sp] with 0-degree always centered.
  float hasTicks = step(0.5, p_ticks) * step(0.005, min(p_tickW, p_tickLen));
  float halfN = max(1.0, floor(p_ticks * 0.5 + 0.5));
  float nSeg = halfN * 2.0;
  float stepA = (2.0 * sp) / nSeg;
  float ang = atan(p.x, p.y + 1e-6);
  float idx = clamp(floor(ang / stepA + 0.5), -halfN, halfN);
  float ca = idx * stepA;
  float sn = sin(ca);
  float cs = cos(ca);
  vec2 tp = vec2(p.x * cs - p.y * sn, p.x * sn + p.y * cs);

  float isCenter = 1.0 - step(0.5, abs(idx));
  float isEnd = step(halfN - 0.5, abs(idx));
  float isMajor = max(isCenter, isEnd);
  float curLen = p_tickLen * (1.0 + 0.35 * isMajor);
  float thw = max(p_tickW * (0.5 + 0.12 * isMajor), 0.6 * PIXEL * hasTicks);
  float thl = max(curLen * 0.5, 0.75 * PIXEL * hasTicks);
  vec2 tb = abs(tp - vec2(0.0, p_radius + drawHw * 0.75 + thl)) - vec2(thw, thl);
  float dTick = length(max(tb, 0.0)) + min(max(tb.x, tb.y), 0.0);

  float trackMask = fillw(dTrack, max(drawHw * 2.4, 0.08)) * vis * step(0.45 * px, drawHw);
  float tickMask = fillw(dTick, max(curLen * 1.4, 0.09)) * hasTicks * vis;
  float dAll = hasTicks > 0.5 ? min(dTrack, dTick) : dTrack;

  float edgeFade = (1.0 - smoothstep(0.86, 0.99, abs(uv.x))) * (1.0 - smoothstep(0.86, 0.99, abs(uv.y)));
  float trackGlow = (1.0 - p_solid) * EDGE * 0.24 * halo(max(dTrack, 0.0), hw * 1.8 + 0.025) * edgeFade * vis;
  float tickGlow = (1.0 - p_solid) * EDGE * 0.28 * halo(max(dTick, 0.0), p_tickW * 1.4 + 0.022) * edgeFade * hasTicks * vis;

  float trackA = max(trackMask * mix(0.90, 1.0, p_solid), trackGlow);
  float tickA = max(tickMask, tickGlow);
  float a = max(trackA, tickA);

  // Outer redline warning zones on both ends of the dial.
  float absAng = abs(ang);
  float inWarn = p_solid > 0.5
    ? step(p_warnSpan, absAng)
    : smoothstep(p_warnSpan - 0.045, p_warnSpan + 0.045, absAng);
  float centerRidge = 1.0 - clamp(dArcCenter / max(drawHw, 1e-4), 0.0, 1.0);
  vec3 trackCol = mix(c0, c2, 0.22 * centerRidge);
  trackCol = mix(trackCol, c1, inWarn * 0.92);

  float tickWarn = step(p_warnSpan - 0.01, abs(ca));
  vec3 tickCol = mix(c0, c1, max(tickWarn, 0.65 * (1.0 - isCenter)));
  tickCol = mix(tickCol, c2, isCenter);

  float inkTrack = dTrack * max(1.0, 0.13 / max(drawHw, 1e-4));
  float inkTick = dTick * max(1.0, 0.11 / max(thw, 1e-4));
  vec3 inkedTrack = inked(trackCol, inkTrack);
  vec3 inkedTick = inked(tickCol, inkTick);
  float pickTick = clamp(tickMask + (1.0 - trackMask) * step(trackA, tickA), 0.0, 1.0);
  vec3 bodyRgb = mix(inkedTrack, inkedTick, pickTick);
  vec3 glowRgb = mix(trackCol, tickCol, pickTick);
  float bodyCov = max(trackMask, tickMask);
  vec3 outRgb = mix(glowRgb, bodyRgb, clamp(bodyCov / max(a, 0.0001), 0.0, 1.0));
  return vec4(outRgb, a);
}`,
});

/**
 * Bold active lean-angle sweep arc filling from 0 degrees (upright) out to the current signed lean angle.
 * c0 normal lean primary colour, c1 redline warning accent, c2 hot inner ridge highlight.
 */
export const leanSweep = defineShape({
  name: 'lean-sweep',
  about: 'A rounded-cap active lean sweep band filling from upright 0 degrees to the current bank angle.',
  params: {
    radius: 0.76,
    width: 0.118,
    lean: 0.45,
    warnSpan: 0.68,
    warn: 0,
    pulse: 0,
    solid: 0,
  },
  glsl: `vec4 shape(vec2 uv) {
  vec2 p = uv - vec2(0.0, -0.38);
  float px = max(PIXEL, 0.7071 * length(fwidth(uv)));
  float hw = p_width * 0.5 * (1.0 + 0.28 * p_pulse);
  float vis = step(0.005, hw);
  float drawHw = max(hw, 0.72 * PIXEL * vis);

  // Flip x when leaning left so the arc always spans [0, span] clockwise from +y.
  float sgn = p_lean >= 0.0 ? 1.0 : -1.0;
  float span = max(abs(p_lean), 0.035);
  vec2 sp = vec2(p.x * sgn, p.y);
  float mid = 0.5 * span;
  float cm = cos(mid);
  float sm = sin(mid);
  vec2 rotP = vec2(sp.x * cm - sp.y * sm, sp.x * sm + sp.y * cm);
  vec2 q = vec2(abs(rotP.x), rotP.y);

  float ap = 0.5 * span;
  vec2 sc = vec2(sin(ap), cos(ap));
  float capSide = step(q.y * sc.x, q.x * sc.y);
  float dCenter = mix(abs(length(q) - p_radius), length(q - sc * p_radius), capSide);
  float d = dCenter - drawHw;

  // Position along the sweep from 0 at upright to 1 at the current lean tip.
  float ang = max(0.0, atan(sp.x, sp.y + 1e-6));
  float along = clamp(ang / max(span, 0.001), 0.0, 1.0);
  float pastWarn = p_solid > 0.5
    ? step(p_warnSpan, ang)
    : smoothstep(p_warnSpan - 0.06, p_warnSpan + 0.06, ang);
  float warnMix = clamp(max(pastWarn, p_warn * (0.4 + 0.6 * along)), 0.0, 1.0);

  vec3 baseRgb = mix(c0, c1, warnMix);
  float ridge = 1.0 - clamp(dCenter / max(drawHw, 1e-4), 0.0, 1.0);
  float ridgeHot = mix(smoothstep(0.55, 0.92, ridge) * 0.45, ridge * 0.48, EDGE);
  float tipHot = smoothstep(0.65, 1.0, along) * 0.22;
  vec3 fillRgb = mix(baseRgb, c2, clamp(ridgeHot + tipHot + p_pulse * 0.3, 0.0, 0.82));

  float inkD = d * max(1.0, 0.11 / max(drawHw, 1e-4));
  vec3 inkedRgb = inked(fillRgb, inkD);

  float body = fillw(d, max(drawHw * 2.4, 0.08)) * vis * step(0.45 * px, drawHw);
  float edgeFade = (1.0 - smoothstep(0.86, 0.99, abs(uv.x))) * (1.0 - smoothstep(0.86, 0.99, abs(uv.y)));
  float glowA = (1.0 - p_solid) * EDGE * (0.40 + 0.24 * p_pulse) * halo(max(d, 0.0), hw * 1.7 + 0.03) * edgeFade * vis;
  float a = max(body, glowA);
  vec3 outRgb = mix(baseRgb, inkedRgb, clamp(body / max(a, 0.0001), 0.0, 1.0));
  return vec4(outRgb, a);
}`,
});

/**
 * Rear-view racing bicycle silhouette (narrow tire, rear axle & pedals, A-frame seat stays, saddle,
 * and drop handlebars with brake hoods) banking cleanly around its road contact patch.
 * c0 frame and handlebars, c1 tire and pedals, c2 saddle, hub and brake hoods.
 */
export const leanBike = defineShape({
  name: 'lean-bike',
  about: 'A tilting rear-view racing bicycle silhouette with tire, frame stays, pedals, saddle and drop handlebars.',
  params: { lean: 0.45, scale: 1.0, warn: 0, solid: 0 },
  glsl: `vec4 shape(vec2 uv) {
  float sc = max(p_scale, 0.001);
  float vis = step(0.05, sc);
  float px = max(PIXEL, 0.7071 * length(fwidth(uv)));

  // Rotate around the road contact patch at (0, -0.38) so positive p_lean tilts clockwise (right).
  vec2 p = uv - vec2(0.0, -0.38);
  float cl = cos(p_lean);
  float sl = sin(p_lean);
  vec2 q = vec2(p.x * cl - p.y * sl, p.x * sl + p.y * cl);
  float unitScale = 0.53 * sc;
  vec2 b = q / unitScale;
  float bx = abs(b.x);
  vec2 sym = vec2(bx, b.y);

  // 1. Rear tire (bold upright wheel profile from contact patch y=0.05 to y=0.60).
  vec2 tPa = b - vec2(0.0, 0.05);
  vec2 tBa = vec2(0.0, 0.54);
  float tH = clamp(dot(tPa, tBa) / dot(tBa, tBa), 0.0, 1.0);
  float dTire = (length(tPa - tBa * tH) - 0.092) * unitScale;

  // 2. Pedals & crank arms sticking out left/right near wheel center.
  vec2 crankBox = abs(sym - vec2(0.15, 0.28)) - vec2(0.12, 0.034);
  float dCrank = (length(max(crankBox, 0.0)) + min(max(crankBox.x, crankBox.y), 0.0)) * unitScale;
  vec2 pedalBox = abs(sym - vec2(0.29, 0.28)) - vec2(0.082, 0.048);
  float dPedal = (length(max(pedalBox, 0.0)) + min(max(pedalBox.x, pedalBox.y), 0.0)) * unitScale;
  float dDarkPart = min(dTire, min(dCrank, dPedal));

  // 3. Rear triangle seat stays + central seat post / head tube.
  vec2 sPa = sym - vec2(0.135, 0.30);
  vec2 sBa = vec2(-0.135, 0.40);
  float sH = clamp(dot(sPa, sBa) / dot(sBa, sBa), 0.0, 1.0);
  float dStays = (length(sPa - sBa * sH) - 0.046) * unitScale;

  vec2 pPa = b - vec2(0.0, 0.52);
  vec2 pBa = vec2(0.0, 0.46);
  float pH = clamp(dot(pPa, pBa) / dot(pBa, pBa), 0.0, 1.0);
  float dPost = (length(pPa - pBa * pH) - 0.052) * unitScale;

  // 4. Drop handlebars: wide racing top bar + deep drop hooks with clean space above the saddle.
  vec2 hbPa = sym - vec2(0.0, 0.98);
  vec2 hbBa = vec2(0.42, 0.0);
  float hbH = clamp(dot(hbPa, hbBa) / dot(hbBa, hbBa), 0.0, 1.0);
  float dTopBar = (length(hbPa - hbBa * hbH) - 0.054) * unitScale;

  vec2 drPa = sym - vec2(0.42, 0.98);
  vec2 drBa = vec2(0.05, -0.20);
  float drH = clamp(dot(drPa, drBa) / dot(drBa, drBa), 0.0, 1.0);
  float dDrop = (length(drPa - drBa * drH) - 0.048) * unitScale;

  vec2 hkPa = sym - vec2(0.47, 0.78);
  vec2 hkBa = vec2(-0.09, -0.04);
  float hkH = clamp(dot(hkPa, hkBa) / dot(hkBa, hkBa), 0.0, 1.0);
  float dHook = (length(hkPa - hkBa * hkH) - 0.045) * unitScale;

  float dFrame = min(min(dStays, dPost), min(dTopBar, min(dDrop, dHook)));

  // 5. Accent highlights: saddle, upright brake hoods, and wheel hub cap.
  vec2 sadBox = abs(b - vec2(0.0, 0.71)) - vec2(0.135, 0.050);
  float dSaddle = (length(max(sadBox, 0.0)) + min(max(sadBox.x, sadBox.y), 0.0) - 0.018) * unitScale;
  float dHood = (length(sym - vec2(0.40, 1.07)) - 0.058) * unitScale;
  float dHub = (length(b - vec2(0.0, 0.30)) - 0.074) * unitScale;
  float dAccent = min(min(dSaddle, dHood), dHub);

  float dAll = min(dDarkPart, min(dFrame, dAccent));
  float minFeat = max(0.03 * sc, 0.55 * px);
  float body = fillw(dAll, max(0.095 * sc, 0.065)) * vis * step(0.35 * px, minFeat);

  // Pick crisp part colours: secondary tire/pedals, primary frame/bars, accent saddle/hoods/hub.
  float wFrame = (1.0 - smoothstep(-0.012, 0.012, dFrame - dDarkPart));
  float wAccent = (1.0 - smoothstep(-0.012, 0.012, dAccent - min(dFrame, dDarkPart)));
  vec3 partCol = mix(c1, c0, wFrame);
  partCol = mix(partCol, c2, wAccent);

  float inkD = dAll * max(1.0, 0.14 / max(0.052 * sc, 1e-4));
  vec3 inkedRgb = inked(partCol, inkD);

  float edgeFade = (1.0 - smoothstep(0.86, 0.99, abs(uv.x))) * (1.0 - smoothstep(0.86, 0.99, abs(uv.y)));
  float glowA = (1.0 - p_solid) * EDGE * (0.24 + 0.14 * p_warn) * halo(max(dAll, 0.0), 0.052) * edgeFade * vis;
  float a = max(body, glowA);
  vec3 outRgb = mix(partCol, inkedRgb, clamp(body / max(a, 0.0001), 0.0, 1.0));
  return vec4(outRgb, a);
}`,
});

/**
 * Inclinometer pointer needle, pivot jewel, and outer apex chevron marker riding on the protractor rim.
 * c0 needle body and chevron, c1 inner core highlight, c2 pivot ring and rim trim.
 */
export const leanNeedle = defineShape({
  name: 'lean-needle',
  about: 'A radial inclinometer pointer needle with contact-patch pivot hub and protractor apex chevron.',
  params: {
    radius: 0.76,
    lean: 0.45,
    width: 0.042,
    tipSize: 0.125,
    warn: 0,
    pulse: 0,
    solid: 0,
  },
  glsl: `vec4 shape(vec2 uv) {
  float hw = p_width * 0.5;
  float tip = p_tipSize * (1.0 + 0.18 * p_pulse);
  float vis = step(0.004, hw) * step(0.01, tip);
  float px = max(PIXEL, 0.7071 * length(fwidth(uv)));

  vec2 p = uv - vec2(0.0, -0.38);
  float cl = cos(p_lean);
  float sl = sin(p_lean);
  vec2 q = vec2(p.x * cl - p.y * sl, p.x * sl + p.y * cl);

  // 1. Contact-patch pivot disc.
  float hubR = max(tip * 0.52, 0.85 * PIXEL * vis);
  float dHub = length(q) - hubR;

  // 2. Slim radial pointer shaft extending from pivot out to the protractor arc.
  float shaftTop = p_radius - tip * 0.18;
  vec2 sPa = q - vec2(0.0, 0.0);
  vec2 sBa = vec2(0.0, max(shaftTop, 0.05));
  float sH = clamp(dot(sPa, sBa) / max(dot(sBa, sBa), 0.0001), 0.0, 1.0);
  float shaftHw = max(hw * mix(1.0, 0.58, sH), 0.6 * PIXEL * vis);
  float dShaft = length(sPa - sBa * sH) - shaftHw;

  // 3. Sharp apex diamond-chevron marker sitting right across the protractor rim.
  vec2 ap = q - vec2(0.0, p_radius + tip * 0.24);
  float chevW = max(tip * 0.62, 1.1 * PIXEL * vis);
  float chevH = max(tip * 0.92, 1.3 * PIXEL * vis);
  float dChev = (abs(ap.x) / chevW + abs(ap.y) / chevH - 1.0) * min(chevW, chevH) * 0.72;

  float dAll = min(min(dHub, dShaft), dChev);
  float body = fillw(dAll, max(tip * 1.4, 0.09)) * vis * step(0.45 * px, max(shaftHw, chevW));

  // Crisp inner highlight along chevron center and pivot jewel (kept modest so part recolouring reads strongly).
  float innerSpot = 1.0 - smoothstep(0.0, max(tip * 0.36, 0.03), min(length(ap), length(q)));
  float isHubRing = smoothstep(hubR * 0.45, hubR * 0.95, length(q)) * step(dHub, dShaft + 0.01);
  vec3 baseCol = mix(c0, c2, clamp(isHubRing * 0.75, 0.0, 0.75));
  vec3 fillRgb = mix(baseCol, c1, clamp(innerSpot * 0.55 + p_pulse * 0.2, 0.0, 0.72));

  float inkD = dAll * max(1.0, 0.12 / max(max(shaftHw, tip * 0.32), 1e-4));
  vec3 inkedRgb = inked(fillRgb, inkD);

  float edgeFade = (1.0 - smoothstep(0.86, 0.99, abs(uv.x))) * (1.0 - smoothstep(0.86, 0.99, abs(uv.y)));
  float glowA = (1.0 - p_solid) * EDGE * (0.44 + 0.22 * p_pulse) * halo(max(dAll, 0.0), tip * 0.75 + 0.026) * edgeFade * vis;
  float a = max(body, glowA);
  vec3 outRgb = mix(c0, inkedRgb, clamp(body / max(a, 0.0001), 0.0, 1.0));
  return vec4(outRgb, a);
}`,
});
