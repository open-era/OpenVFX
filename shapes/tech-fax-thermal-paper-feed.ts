// Shapes for tech.fax-thermal-paper-feed: fax feed housing, advancing thermal paper sheet with stepped ripples & scanlines,
// and twin rubber platen rollers that close onto the paper and step forward.
// Every animated term reads U (layer time 0..1) with integer cycle counts per period, so sustained loops close seamlessly.
import { defineShape } from '../core/define.ts';

/**
 * Retro fax machine platen housing bay with recessed paper throat slot, side guide cheeks and status LED pip.
 * c0: machine casing body (secondary); c1: bevel rails, guide trims & LED pip (accent); c2: warm thermal throat glow (primary).
 */
export const faxPlatenChassis = defineShape({
  name: 'fax-platen-chassis',
  about:
    'A retro fax feed housing with recessed paper slot, guide rails and status indicator: c0 housing, c1 trim & LED, c2 thermal throat.',
  params: {
    /** Integer stepper feed cycles per period (1..4, rounded) driving LED blink. */
    speed: 2,
    /** Solid opening/closing scale (0..1). */
    open: 1,
    /** 1 for flat/opaque styles (fx.look.solid > 0), 0 for soft translucent glow. */
    solid: 0,
    /** Calm mode (1 steadies LED pulse for reduced motion). */
    calm: 0,
  },
  glsl: `vec4 shape(vec2 uv) {
  const float TURN = 6.2831853;
  float S = clamp(p_solid, 0.0, 1.0);
  float op = clamp(p_open, 0.0, 1.0);
  if (op <= mix(0.02, 0.16, S)) return vec4(0.0);

  vec2 p = uv / max(op, 0.05);
  float spd = clamp(floor(p_speed + 0.5), 1.0, 4.0);
  float live = 1.0 - clamp(p_calm, 0.0, 1.0);

  // Outer stepped fax casing shell with bevelled shoulders.
  vec2 qOut = abs(p) - vec2(0.76, 0.56);
  float dShell = (length(max(qOut, vec2(0.0))) + min(max(qOut.x, qOut.y), 0.0) - 0.14) * op;
  // Recessed dark interior platen throat where the paper & rollers meet.
  vec2 qBay = abs(p) - vec2(0.58, 0.36);
  float dBay = (length(max(qBay, vec2(0.0))) + min(max(qBay.x, qBay.y), 0.0) - 0.06) * op;

  float body = fill(dShell);
  float inBay = 1.0 - smoothstep(-0.02, 0.02, dBay);

  // Horizontal casing vent louvres & side guide cheeks in c1 (accent).
  float topEdge = 1.0 - smoothstep(0.0, mix(0.08, 0.055, S), abs(dShell + 0.05 * op));
  float ventBand = step(0.42, abs(p.y)) * step(abs(p.x), 0.56) * (1.0 - smoothstep(0.015, 0.032, abs(fract((p.x + 0.6) * 5.0) - 0.5) / 5.0));
  float guideRail = step(0.54, abs(p.x)) * step(abs(p.x), 0.66) * step(abs(p.y), 0.42);

  // Blinking status LED on the right housing shoulder, pulsing on each feed step.
  float ledD = length(p - vec2(0.75, 0.40)) - 0.065;
  float ledMask = 1.0 - smoothstep(-0.015, 0.015, ledD);
  float ledPulse = 0.55 + 0.45 * live * (0.5 + 0.5 * cos(U * TURN * spd));

  // Warm recessed thermal printhead glow inside the throat bay.
  float throatGlow = inBay * exp(-p.y * p.y * 10.0) * 0.65;

  vec3 col = mix(c0, c0 * 0.52, inBay * 0.72);
  col = mix(col, c1, clamp(topEdge * 0.55 + guideRail * 0.62 + ventBand * 0.45, 0.0, 1.0));
  col = mix(col, c2, clamp(throatGlow, 0.0, 1.0));
  col = mix(col, mix(c2, c1, 0.55), ledMask * ledPulse);

  float boxMask = 1.0 - smoothstep(0.86, 0.99, max(abs(uv.x), abs(uv.y)));
  float haloA = (1.0 - S) * EDGE * 0.30 * halo(max(dShell, 0.0), 0.14) * boxMask * op;
  float cover = max(body, haloA);
  vec3 bodyInked = inked(col, dShell);
  vec3 finalRgb = mix(c2, bodyInked, clamp(body / max(cover, 1e-4), 0.0, 1.0));
  return vec4(finalRgb, cover);
}`,
});

/**
 * Advancing sheet of thermal fax paper moving through the grip in crisp stepper ticks, with subtle horizontal ripples
 * near the roller nip and dotted thermal scanlines emerging below the printhead.
 * c0: lit thermal sheet body (primary); c1: hot print-line seam & ripple crest (core); c2: dotted fax text rows (accent).
 */
export const faxThermalSheet = defineShape({
  name: 'fax-thermal-sheet',
  about:
    'Advancing sheet of thermal fax paper with stepped feed ticks, grip ripples and dotted scanlines: c0 paper body, c1 ripple/burn highlight, c2 printed fax lines.',
  params: {
    /** Integer stepped advance cycles per period (1..4, rounded). */
    speed: 2,
    /** Paper ripple amplitude passing the roller grip (0..2.5). */
    ripple: 1,
    /** Boldness of the dotted thermal fax scanlines (0.35..1.8). */
    density: 1,
    /** Constant per-play phase offset 0..1. */
    phase: 0,
    /** Solid opening/closing scale (0..1). */
    open: 1,
    /** 1 for flat/opaque styles (fx.look.solid > 0), 0 for soft translucent glow. */
    solid: 0,
    /** Calm mode (1 steadies step ripples for reduced motion). */
    calm: 0,
  },
  glsl: `vec4 shape(vec2 uv) {
  const float TURN = 6.2831853;
  float S = clamp(p_solid, 0.0, 1.0);
  float op = clamp(p_open, 0.0, 1.0);
  if (op <= mix(0.02, 0.16, S)) return vec4(0.0);

  vec2 p = uv / max(op, 0.05);
  float spd = clamp(floor(p_speed + 0.5), 1.0, 4.0);
  float ph = fract(p_phase);
  float live = 1.0 - clamp(p_calm, 0.0, 1.0);
  float rip = clamp(p_ripple, 0.0, 2.5) * live;
  float dens = clamp(p_density, 0.35, 1.8);

  // Stepped mechanical advance: smooth staircase (integer cycles per period -> seamless loop!).
  float stepsPerPeriod = spd * 4.0;
  float stepPhase = U * stepsPerPeriod;
  float stepFrac = fract(stepPhase);
  // Crisp stepper tick impulse right at the start of each step (0..0.35), settling flat before next tick.
  float tickImpulse = exp(-stepFrac * 5.2) * sin(min(stepFrac * 9.0, 3.14159));
  float steppedU = (floor(stepPhase) + smoothstep(0.0, 0.42, stepFrac)) / stepsPerPeriod;

  // Paper ripples horizontally right as it passes the roller grip around y = 0, with a serrated tear-off bottom edge.
  float nearGrip = exp(-p.y * p.y * 5.0);
  float wave = sin(p.x * 11.5 + stepPhase * TURN * 0.25 + ph * TURN) * 0.068 * rip * (0.45 + 0.85 * tickImpulse) * nearGrip;
  float edgeFlare = 0.04 * rip * (0.4 + 0.6 * tickImpulse) * nearGrip;
  float tearEdge = 0.024 * abs(fract(p.x * 9.0) - 0.5) * step(p.y, -0.55);

  vec2 qSheet = abs(p - vec2(wave * 0.60, 0.0)) - vec2(0.66 + edgeFlare, 0.82 - tearEdge);
  float dSheet = (length(max(qSheet, vec2(0.0))) + min(max(qSheet.x, qSheet.y), 0.0) - 0.035) * op;
  float body = fill(dSheet);

  // Advancing dotted thermal fax rows below the printhead (y < 0.05) + clean header guide lines above.
  float scrollY = p.y + steppedU * spd * 1.20;
  float rowFreq = 5.0 * (0.75 + 0.30 * dens);
  float rowId = floor(scrollY * rowFreq);
  float rowF = abs(fract(scrollY * rowFreq) - 0.5) * 2.0;
  float lineThickness = clamp(0.24 + 0.14 * dens, 0.18, 0.52);
  float inMargin = step(abs(p.x), 0.50);
  // Vary fax line lengths and dotted blocks deterministically per row (wrapped mod so hash stays finite).
  float rowKey = fract(sin(mod(rowId, 32.0) * 12.9898 + ph * 43.0) * 758.5453);
  float colGate = step(p.x, mix(-0.08, 0.48, rowKey));
  float dotBreak = step(0.18, fract(p.x * 7.5 + rowKey * 3.0));
  float belowHead = (1.0 - smoothstep(-0.06, 0.14, p.y));
  float printedLine = inMargin * colGate * dotBreak * belowHead * (1.0 - smoothstep(lineThickness - 0.08, lineThickness + 0.08, rowF));

  // Subtle unprinted guide rules entering from top feed tray (y > 0.10).
  float topMarginLine = inMargin * step(0.14, p.y) * (1.0 - smoothstep(0.06, 0.16, rowF)) * 0.35;

  // Bright ripple crease & thermal print-line burn right at the grip (y ≈ 0).
  float rippleCrest = nearGrip * clamp(0.45 + 0.55 * sin(p.x * 11.0 + stepPhase * TURN * 0.25 + ph * TURN), 0.0, 1.0) * clamp(rip * 0.45, 0.0, 0.85);
  float nipBurn = exp(-p.y * p.y * 42.0) * (0.55 + 0.45 * tickImpulse);

  // Paper body c0 (primary), ripple & nip highlight c1 (core), printed fax text rows c2 (accent).
  vec3 col = mix(c0, c1, clamp(rippleCrest * 0.55 + nipBurn * 0.72, 0.0, 1.0));
  col = mix(col, c2, clamp(printedLine * 0.92 + topMarginLine * 0.45, 0.0, 1.0));

  float boxMask = 1.0 - smoothstep(0.86, 0.99, max(abs(uv.x), abs(uv.y)));
  float haloA = (1.0 - S) * EDGE * 0.38 * halo(max(dSheet, 0.0), 0.14) * boxMask * op;
  float cover = max(body, haloA);
  vec3 bodyInked = inked(col, dSheet);
  vec3 finalRgb = mix(c0, bodyInked, clamp(body / max(cover, 1e-4), 0.0, 1.0));
  return vec4(finalRgb, cover);
}`,
});

/**
 * Twin horizontal rubber platen rollers on metal axles that close onto the thermal sheet by p_grip and step forward
 * in sync with the sheet feed, showing ribbed rubber treads and a glossy wear stripe.
 * c0: ribbed rubber drums (secondary); c1: axle caps & glossy wear highlight (accent); c2: tight nip highlight (core).
 */
export const faxPlatenRollers = defineShape({
  name: 'fax-platen-rollers',
  about:
    'Two ribbed rubber platen rollers closing on a thermal sheet and stepping forward: c0 rubber drums, c1 axle & glossy wear shine, c2 grip nip highlight.',
  params: {
    /** Closing clamp pressure (0 = open apart, 1 = standard grip, 1.8 = tight squeeze). */
    grip: 1,
    /** Integer stepped feed cycles per period (1..4, rounded). */
    speed: 2,
    /** Solid opening/closing scale (0..1). */
    open: 1,
    /** 1 for flat/opaque styles (fx.look.solid > 0), 0 for soft translucent glow. */
    solid: 0,
    /** Calm mode (1 slows tread spin for reduced motion). */
    calm: 0,
  },
  glsl: `vec4 shape(vec2 uv) {
  const float TURN = 6.2831853;
  float S = clamp(p_solid, 0.0, 1.0);
  float op = clamp(p_open, 0.0, 1.0);
  if (op <= mix(0.02, 0.16, S)) return vec4(0.0);

  vec2 p = uv / max(op, 0.05);
  float grp = clamp(p_grip, 0.0, 2.0);
  float spd = clamp(floor(p_speed + 0.5), 1.0, 4.0);
  float live = 1.0 - clamp(p_calm, 0.0, 1.0);

  // Twin rollers sit above and below y = 0 with a crisp visible nip channel; higher grip pressure pulls them closer!
  float sep = mix(0.58, 0.28, clamp(grp * 0.55, 0.0, 1.0));
  float drumH = 0.16;
  float drumW = 0.72;

  // Stepped rotation phase matching faxThermalSheet.
  float steps = spd * 4.0;
  float stepPhase = U * steps;
  float steppedRot = live * (floor(stepPhase) + smoothstep(0.0, 0.42, fract(stepPhase))) / steps;

  // Upper & lower horizontal rubber drums + thin steel axles protruding slightly at left & right ends.
  vec2 qTop = abs(p - vec2(0.0, sep)) - vec2(drumW, drumH);
  float dTop = length(max(qTop, vec2(0.0))) + min(max(qTop.x, qTop.y), 0.0) - 0.05;
  vec2 qBot = abs(p - vec2(0.0, -sep)) - vec2(drumW, drumH);
  float dBot = length(max(qBot, vec2(0.0))) + min(max(qBot.x, qBot.y), 0.0) - 0.05;
  float dDrums = min(dTop, dBot);

  vec2 qAxT = abs(p - vec2(0.0, sep)) - vec2(0.84, 0.045);
  float dAxT = length(max(qAxT, vec2(0.0))) + min(max(qAxT.x, qAxT.y), 0.0) - 0.02;
  vec2 qAxB = abs(p - vec2(0.0, -sep)) - vec2(0.84, 0.045);
  float dAxB = length(max(qAxB, vec2(0.0))) + min(max(qAxB.x, qAxB.y), 0.0) - 0.02;
  float dAxles = min(dAxT, dAxB);

  float d = min(dDrums, dAxles) * op;
  float body = fill(d);

  // Local cylindrical coordinate on whichever roller is nearest.
  float isTop = step(0.0, p.y);
  float localY = (p.y - (isTop > 0.5 ? sep : -sep)) / drumH; // -1..1 across drum height
  float isAxle = step(dAxles, dDrums - 0.002);

  // Rotating horizontal rubber tread grooves moving in opposite surface directions (pulling paper downward!).
  float treadDir = isTop > 0.5 ? 1.0 : -1.0;
  float treadWave = sin((localY * 3.14159 + steppedRot * spd * TURN * treadDir) * 2.0);
  float treadBand = mix(smoothstep(-0.2, 0.5, treadWave), step(0.2, treadWave), S);

  // Vertical ribbed rubber grip segments & central glossy wear-shine stripe in c1 (accent).
  float segGroove = 1.0 - smoothstep(0.0, 0.04, abs(fract((p.x + 0.72) * 2.8) - 0.5) / 2.8);
  float wearShine = exp(-pow(abs(localY - 0.35), 2.0) * 9.0) * step(abs(p.x), 0.56);
  // Bright nip compression line along the inner side facing y = 0.
  float nipFace = exp(-pow(abs(abs(p.y) - max(sep - drumH, 0.02)), 2.0) * 65.0) * clamp(grp * 0.75, 0.25, 1.0);

  vec3 drumCol = mix(c0 * 0.65, c0, treadBand);
  drumCol = mix(drumCol, c1, clamp(wearShine * 0.72 + segGroove * 0.34, 0.0, 1.0));
  drumCol = mix(drumCol, c2, clamp(nipFace * 0.70, 0.0, 1.0));
  vec3 col = mix(drumCol, c1, isAxle * 0.92);

  float boxMask = 1.0 - smoothstep(0.86, 0.99, max(abs(uv.x), abs(uv.y)));
  float haloA = (1.0 - S) * EDGE * 0.20 * halo(max(d, 0.0), 0.10) * boxMask * op;
  float cover = max(body, haloA);
  vec3 bodyInked = inked(col, d * 1.1);
  vec3 finalRgb = mix(c2, bodyInked, clamp(body / max(cover, 1e-4), 0.0, 1.0));
  return vec4(finalRgb, cover);
}`,
});
