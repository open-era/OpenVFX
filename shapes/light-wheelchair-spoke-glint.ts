// Custom shapes for light.wheelchair-spoke-glint:
// - lowSunbeam: slanted shaft of low sunlight entering and exiting cleanly through the spinning wheel
// - spokeDisc: radial steel spokes that flash white across the sun axis and blur into a silver bow-tie disc at speed
// - wheelchairRim: bold rubber tyre, alloy rim, parallel push-rim (handrim) with mounting tabs, and quick-release hub
import { defineShape } from '../core/define.ts';

/** Slanted low sunbeam cutting diagonally across and beyond the wheel. */
export const lowSunbeam = defineShape({
  name: 'low-sunbeam',
  about:
    'A slanted shaft of low sunlight slicing cleanly through the spinning wheel: c0 sunlit shaft, c1 warm outer beam edge, ' +
    'c2 bright sun-axis core rays. Loops seamlessly over U in 0..1.',
  params: {
    angle: 0.48,
    width: 0.36,
    rays: 5,
    pulse: 0.14,
    phase: 0,
    solid: 0,
  },
  thin: '',
  glsl: `
float beamBox(vec2 p, vec2 b, float r) {
  vec2 d = abs(p) - b + vec2(r);
  return length(max(d, 0.0)) + min(max(d.x, d.y), 0.0) - r;
}
vec4 shape(vec2 uv) {
  const float TURN = 6.2831853;
  float S = clamp(p_solid, 0.0, 1.0);
  // Rotate into sunbeam space: q.x runs along the sun ray, q.y runs across its width.
  // Keep shaft length <= 0.80 so even at diagonal angles the quad border stays completely clear (no quad-clipped).
  vec2 q = rot2(-p_angle) * uv;

  // Subtle seamless breathing once per loop period
  float breath = 1.0 + p_pulse * cos(TURN * (U + p_phase));
  // Gently widens like a real low sunbeam fanning across the wheel
  float fan = 0.72 + 0.34 * clamp(q.x * 0.65 + 0.5, 0.0, 1.0);
  float halfW = clamp(p_width, 0.12, 0.54) * fan * breath;
  float halfL = 0.78;
  float dShaft = beamBox(q, vec2(halfL, halfW), min(halfW * 0.85, 0.18));

  // Soft end taper along the ray + parallel light-shaft striations
  float alongFade = 1.0 - smoothstep(0.36, 0.78, abs(q.x));
  float nRays = max(2.0, floor(p_rays + 0.5));
  float stria = 0.5 + 0.5 * cos((q.y / max(halfW, 0.06)) * nRays * 3.1415926 + 0.45 * sin(TURN * U));
  float axisCore = exp(-pow(abs(q.y / max(halfW * 0.42, 0.045)), 2.0));

  // Soft themes: glowing diagonal sunlight shaft; flat themes: 3 crisp parallel cel sun-rays with clean sky gaps
  float softA = (1.0 - smoothstep(-0.06, 0.14, dShaft)) * alongFade * (0.44 + 0.34 * stria + 0.28 * axisCore);
  float rayCenter = beamBox(q, vec2(halfL, max(0.055, halfW * 0.34)), 0.045);
  float rayOuter = beamBox(vec2(q.x, abs(q.y) - halfW * 0.72), vec2(halfL * 0.88, max(0.036, halfW * 0.18)), 0.032);
  float dRays = min(rayCenter, rayOuter);
  float flatA = fill(dRays);
  float a = mix(softA, flatA, S);

  vec3 col = mix(c1, c0, smoothstep(0.18, 0.82, 0.42 + 0.58 * stria));
  col = mix(col, c2, clamp(axisCore * mix(0.68, 0.55, S), 0.0, 0.78));

  float dEdge = mix(dShaft, dRays, S);
  return vec4(inked(col, dEdge), clamp(a, 0.0, 1.0));
}`,
});

/** Radial spokes that flash bright white across the sun axis and blur into a gleaming silver bow-tie disc at speed. */
export const spokeDisc = defineShape({
  name: 'spoke-disc',
  about:
    'Spinning wheelchair spokes inside the rim that flash bright white across the low sun axis and blur into a ' +
    'silver metallic sheen disc as speed builds: c0 silver spoke and disc sheen, c1 ambient reflection, c2 white flash.',
  params: {
    radius: 0.74,
    hub: 0.15,
    spokes: 14,
    turns: 2,
    surge: 0.45,
    sunAngle: 0.48,
    blur: 0.85,
    phase: 0,
    solid: 0,
  },
  thin: '',
  glsl: `
vec4 shape(vec2 uv) {
  const float TURN = 6.2831853;
  float S = clamp(p_solid, 0.0, 1.0);
  float R = clamp(p_radius, 0.25, 0.85);
  float H = clamp(p_hub, 0.06, 0.28);
  float r = length(uv);
  if (r > R + 0.06) return vec4(0.0);

  // Seamless pace cycle over U in 0..1:
  // whole integer turns per period + speed surge peaking at U = 0.5 where spokes blur into a silver bow-tie disc.
  float wholeTurns = floor(p_turns + 0.5);
  float speedPeak = 0.5 - 0.5 * cos(TURN * U);
  float spinTurns = wholeTurns * U + p_surge * (sin(TURN * U) * -0.075);
  float ang = atan(uv.y, uv.x);
  float spinAng = ang - TURN * (spinTurns + p_phase);

  // Radial spoke wire distance in uv units
  float nSpokes = max(4.0, floor(p_spokes + 0.5));
  float sector = TURN / nSpokes;
  float localA = mod(spinAng + 0.5 * sector, sector) - 0.5 * sector;
  float distSpoke = abs(localA) * max(r, H);

  // Minimum pixel-safe wire thickness so spokes stay unbroken in pixel art without turning solid
  float px = max(PIXEL, 0.008);
  float baseW = max(0.015 + 0.006 * (1.0 - clamp(nSpokes / 24.0, 0.0, 1.0)), 0.70 * px);
  float blurAmt = clamp(p_blur * (0.20 + 0.80 * speedPeak), 0.0, 1.35);
  float wireW = baseW * (1.0 + 0.85 * blurAmt);

  // Inside the radial spoke annulus [H, R]
  float dAnn = max(r - R, H - r);
  float inAnn = fill(dAnn);

  // Sun-axis flash alignment: spokes passing through the low sunbeam flare crisp white-hot
  float sunAlign = abs(cos(ang - p_sunAngle));
  float flashCone = pow(sunAlign, mix(10.0, 4.2, clamp(blurAmt * 0.65, 0.0, 1.0)));
  // Metallic silver bow-tie specular sheen across the spinning disc
  float bowTie = pow(abs(cos(ang - p_sunAngle - 0.14)), 2.8);

  // Crisp spoke wire + luminous white-hot flash when aligned with the sunbeam
  float spokeCore = stroke(distSpoke, wireW);
  float spokeGlow = (1.0 - S) * EDGE * halo(distSpoke, wireW * (2.4 + 3.0 * flashCone));
  float spokeMask = max(spokeCore, spokeGlow * (0.42 + 0.58 * flashCone)) * inAnn;

  // Silver motion-blur disc: stays sculpted as a gleaming bow-tie sheen (never turns into a flat pie in pixel/toon)
  float radNorm = clamp((r - H) / max(R - H, 0.1), 0.0, 1.0);
  float brush = 0.5 + 0.5 * sin(radNorm * 28.0 + TURN * U * 2.0);
  float discSoftA = clamp(blurAmt * 0.54 * (0.18 + 0.82 * bowTie) * (0.76 + 0.24 * brush), 0.0, 0.82) * inAnn;
  // Flat themes: sleek tapered silver sheen wedges strictly along the sunlit bow-tie, leaving shaded wheel gaps open!
  float wedgeCut = mix(0.84, 0.44, clamp(blurAmt * 0.72, 0.0, 1.0));
  float flatWedge = step(wedgeCut, bowTie) * step(0.22, blurAmt) * step(0.14, radNorm) * step(radNorm, 0.94);
  float discA = mix(discSoftA, flatWedge * inAnn, S);

  // Colouring:
  // - Shaded spokes & metallic disc rim carry c0 (primary) and c1 (accent)
  // - Spokes crossing the sun axis flash brilliant c2 (white core)
  vec3 discCol = mix(c1, c0, 0.38 + 0.42 * bowTie + 0.14 * brush);
  discCol = mix(discCol, c2, clamp(flashCone * (0.58 + 0.34 * blurAmt), 0.0, 0.92));

  vec3 spokeCol = mix(c1, c0, 0.55 + 0.35 * sunAlign);
  spokeCol = mix(spokeCol, c2, clamp(flashCone * 0.95 + 0.18 * (1.0 - radNorm), 0.0, 0.98));

  float a = clamp(max(discA, spokeMask), 0.0, 1.0);
  // Spokes remain crisp and readable even over the silver disc sheen
  float spokeBlend = clamp(spokeMask / max(a, 1e-4), 0.0, 1.0);
  vec3 col = mix(discCol, spokeCol, max(spokeBlend, spokeCore * 0.85));

  return vec4(col, a);
}`,
});

/** Wheelchair wheel structure: rubber tyre, alloy rim, parallel push-rim with mounting tabs, and quick-release hub. */
export const wheelchairRim = defineShape({
  name: 'wheelchair-rim',
  about:
    'A wheelchair wheel with outer tyre, alloy rim, parallel push-rim with rotating mounting tabs and central hub: ' +
    'c0 alloy rim and hub cap, c1 rubber tyre and outer flange, c2 sunlit push-rim and axle gleam.',
  params: {
    radius: 0.82,
    turns: 2,
    surge: 0.45,
    sunAngle: 0.48,
    phase: 0,
    solid: 0,
  },
  thin: '',
  glsl: `
vec4 shape(vec2 uv) {
  const float TURN = 6.2831853;
  float S = clamp(p_solid, 0.0, 1.0);
  float R = clamp(p_radius, 0.35, 0.85);
  float r = length(uv);
  float ang = atan(uv.y, uv.x);

  // Match spokeDisc's exact seamless spin angle so tyre tread & push-rim tabs lock to the spokes
  float wholeTurns = floor(p_turns + 0.5);
  float spinTurns = wholeTurns * U + p_surge * (sin(TURN * U) * -0.075);
  float spinAng = ang - TURN * (spinTurns + p_phase);

  float px = max(PIXEL, 0.008);

  // 1. Bold outer rubber tyre ring [R - 0.088 .. R]
  float tyreHalf = max(0.044, 0.85 * px);
  float tyreMid = R - tyreHalf;
  float dTyre = abs(r - tyreMid) - tyreHalf;

  // 2. Machined alloy inner rim
  float rimHalf = max(0.025, 0.65 * px);
  float rimMid = R - 2.0 * tyreHalf - rimHalf * 0.8;
  float dRim = abs(r - rimMid) - rimHalf;

  // 3. Signature parallel wheelchair push-rim (handrim) clearly separated inside the alloy rim
  float pushR = R * 0.72;
  float pushHalf = max(0.021, 0.65 * px);
  float dPush = abs(r - pushR) - pushHalf;

  // 4. Six radial push-rim mounting tabs turning with the wheel
  float tabSector = TURN / 6.0;
  float tabA = mod(spinAng + 0.5 * tabSector, tabSector) - 0.5 * tabSector;
  float dTabLine = abs(tabA) * max(r, 0.1) - max(0.015, 0.6 * px);
  float dTabRad = max(r - rimMid, pushR - r);
  float dTabs = max(dTabLine, dTabRad);

  // 5. Central quick-release hub flange + machined axle pin
  float hubR = R * 0.18;
  float dHub = r - hubR;
  float dAxle = r - hubR * 0.44;

  // Sunlit specular angle along the tyre, rim & push-rim
  float sunGlint = pow(abs(cos(ang - p_sunAngle)), 5.0);
  float tread = 0.5 + 0.5 * cos(spinAng * 24.0);

  float dOuter = min(dTyre, dRim);
  float dWheel = min(min(dOuter, min(dPush, dTabs)), dHub);

  vec3 tyreCol = mix(c1, c0, 0.16 * tread + 0.24 * sunGlint);
  vec3 rimCol = mix(c0, c2, 0.30 + 0.54 * sunGlint);
  vec3 pushCol = mix(c0, c2, 0.58 + 0.40 * sunGlint);
  vec3 hubCol = mix(c1, c0, smoothstep(hubR, hubR * 0.42, r));
  hubCol = mix(hubCol, c2, fill(dAxle) * (0.68 + 0.32 * sunGlint));

  vec3 col = tyreCol;
  col = mix(col, rimCol, fill(dRim));
  col = mix(col, rimCol, fill(dTabs));
  col = mix(col, pushCol, fill(dPush));
  col = mix(col, hubCol, fill(dHub));

  float a = max(fill(dWheel), (1.0 - S) * EDGE * 0.22 * halo(max(dWheel, 0.0), 0.08));
  float inkD = dWheel * 1.45;
  return vec4(inked(col, inkD), clamp(a, 0.0, 1.0));
}`,
});
