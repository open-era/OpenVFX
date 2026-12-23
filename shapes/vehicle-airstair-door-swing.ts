// Custom shapes for vehicle.airstair-door-swing:
// - `airstairDoorFrame`: rounded aircraft cabin doorway seat, warm spilling cabin light, ribbed boarding sill and thin shadow bar sliding across the threshold.
// - `airstairDoorPanel`: rounded cabin door panel with oval porthole window, latch handle and articulated goose-neck hinge arm lifting and swinging outward.
// Both are 100% WGSL-portable (no loops > 8, no discard/while, guarded divisions) with generous border margin.
import { defineShape } from '../core/define.ts';

const DOOR_HELPERS = `
// Signed distance to a rounded rectangle centered at origin with half-size b and corner radius r.
float doorRoundBox(vec2 p, vec2 b, float r) {
  vec2 q = abs(p) - b + vec2(r);
  return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - r;
}

float doorSeg(vec2 p, vec2 a, vec2 b) {
  vec2 pa = p - a, ba = b - a;
  float h = clamp(dot(pa, ba) / max(dot(ba, ba), 1e-6), 0.0, 1.0);
  return length(pa - ba * h);
}
`;

export const airstairDoorFrame = defineShape({
  name: 'airstair-door-frame',
  about:
    'Rounded aircraft cabin doorway with warm spilling interior light, ribbed boarding sill and a thin shadow bar sliding across the threshold: c0 fuselage/shadow, c1 spilling cabin light, c2 seal rim.',
  params: {
    /** 0..1 outward swing progress of the door panel (drives cabin light reveal and sliding threshold shadow). */
    swing: 0.5,
    /** 0..1 lift progress of the door unseating off the threshold. */
    lift: 0.5,
    /** Cabin light intensity (0.3..1.8). */
    cabinLight: 1,
    /** Threshold sliding shadow depth (0.2..1.0). */
    shadowDepth: 0.75,
    /** 0..1 clean geometric close/dissolve at end of play so flat themes vanish with zero ghosts. */
    close: 0,
  },
  glsl: `${DOOR_HELPERS}
vec4 shape(vec2 uv) {
  float cl = clamp(p_close, 0.0, 1.0);
  float scale = max(1.0 - cl * cl, 0.001);
  if (cl >= 0.94 || (EDGE < 0.2 && scale < 0.30)) return vec4(c0, 0.0);

  // Position the cabin doorway slightly left of center (-0.22) so the door swings cleanly right into the open frame.
  vec2 p = (uv - vec2(-0.22, 0.02)) / scale;
  vec2 doorHalf = vec2(0.25, 0.44);
  float rad = 0.09;

  float dInner = doorRoundBox(p, doorHalf, rad);
  float dOuter = doorRoundBox(p, doorHalf + vec2(0.064, 0.064), rad + 0.042);

  // Threshold apron slab beneath the doorway where the thin door shadow slides across (full solid alpha in flat themes: zero pixel checker!).
  vec2 threshP = p - vec2(0.25, -0.49);
  float dThresh = doorRoundBox(threshP, vec2(0.52, 0.115), 0.042);

  float dAll = min(dOuter, dThresh);
  if (dAll > 0.18) return vec4(c0, 0.0);

  float frameA = fillw(dOuter, 0.48);
  float threshA = fillw(dThresh, 0.42) * (EDGE < 0.2 ? 1.0 : (0.72 + 0.28 * clamp(p_swing + 0.25 * p_lift, 0.0, 1.0)));
  float bodyA = max(frameA, threshA);

  float reveal = clamp(p_swing * 1.18 + p_lift * 0.32, 0.0, 1.0);
  float lightGain = clamp(p_cabinLight, 0.3, 1.8);
  // Warm interior cabin spill halo in soft themes only (kept strictly inside quad border).
  float spillHalo = EDGE * 0.42 * reveal * min(lightGain, 1.45) * halo(max(dInner, 0.0), 0.17) * (1.0 - cl);
  float a = max(bodyA, spillHalo);
  if (a < 0.002) return vec4(c0, 0.0);

  // Fuselage doorway surround (c0 secondary), glowing rubber seal lip (c2 accent), warm sunlit cabin opening (c1 primary).
  float inOpening = fillw(dInner, 0.38);
  float onSeal = stroke(dInner, max(0.018, PIXEL * 0.52));

  // Interior cabin wall gradient + subtle ribbed boarding sill steps near bottom of open doorway.
  float cabinGrad = smoothstep(-0.44, 0.40, p.y) * 0.55 + 0.45;
  float sillRibs = step(0.5, fract(p.y * 16.0)) * (1.0 - smoothstep(-0.42, -0.22, p.y)) * 0.22;
  vec3 cabinCol = mix(c1 * 0.84, mix(c1, c2, 0.36), clamp(cabinGrad * (0.65 + 0.35 * lightGain), 0.0, 1.0));
  cabinCol = mix(cabinCol, c0 * 0.72, sillRibs);
  vec3 frameCol = mix(c0 * 0.70, c0, (1.0 - smoothstep(-0.02, 0.08, dOuter)));

  // Threshold floor illuminated by spilling cabin light, with a CRISP THIN SHADOW BAR sliding across as the door passes overhead!
  float shadowX = mix(-0.16, 0.62, clamp(p_swing, 0.0, 1.0));
  float shadowW = mix(0.065, 0.135, clamp(p_shadowDepth, 0.2, 1.0));
  float shadowBar = 1.0 - smoothstep(shadowW * 0.42, shadowW * 1.05, abs(p.x - shadowX));
  float shadowMask = shadowBar * clamp(p_shadowDepth, 0.2, 1.0) * smoothstep(0.04, 0.20, p_swing);
  float threshCone = (1.0 - smoothstep(-0.15, 0.72, p.x)) * (0.35 + 0.65 * reveal);
  vec3 threshLit = mix(c0 * 0.82, c1, clamp(threshCone * (0.55 + 0.45 * lightGain), 0.0, 1.0));
  vec3 threshCol = mix(threshLit, c0 * 0.28, shadowMask * 0.92);

  vec3 col = mix(threshCol, frameCol, frameA);
  col = mix(col, cabinCol, inOpening * reveal);
  col = mix(col, c2, onSeal * (0.68 + 0.32 * clamp(p_lift, 0.0, 1.0)));

  vec3 outCol = mix(mix(c1, c2, 0.45), inked(col, dAll), bodyA);
  return vec4(outCol, a);
}`,
});

export const airstairDoorPanel = defineShape({
  name: 'airstair-door-panel',
  about:
    'Lifting and swinging aircraft cabin door panel with oval porthole, handle bar and articulated goose-neck hinge arm: c0 door body, c1 hinge/porthole accent, c2 bevel trim.',
  params: {
    /** 0..1 vertical unseat lift progress. */
    lift: 0.5,
    /** Vertical lift distance in uv units (0.04..0.18). */
    liftAmt: 0.08,
    /** 0..1 outward swing arc progress along +x. */
    swing: 0.5,
    /** Maximum outward swing angle in radians (0.45..1.65). */
    swingMax: 1.15,
    /** Vertical arc tilt of the hinge sweep in radians (-0.35..0.35). */
    hingeTilt: 0.14,
    /** 0..1 stop-latch lock flash when the door clicks home. */
    latchFlash: 0,
    /** 0..1 clean geometric close/dissolve at end of play. */
    close: 0,
  },
  glsl: `${DOOR_HELPERS}
vec4 shape(vec2 uv) {
  float cl = clamp(p_close, 0.0, 1.0);
  float scale = max(1.0 - cl * cl, 0.001);
  if (cl >= 0.94 || (EDGE < 0.2 && scale < 0.30)) return vec4(c0, 0.0);

  vec2 p = uv / scale;
  float liftY = clamp(p_lift, 0.0, 1.0) * clamp(p_liftAmt, 0.02, 0.20);
  float sw = clamp(p_swing, 0.0, 1.0);
  float ang = sw * clamp(p_swingMax, 0.35, 1.75);
  float tilt = clamp(p_hingeTilt, -0.4, 0.4);

  // Seated door center is (-0.22, 0.02); hinge pivot mounts cleanly on the right jamb at (+0.05, 0.06).
  vec2 seatPos = vec2(-0.22, 0.02 + liftY);
  float swingDistX = 0.54 * sin(ang * 0.85) + 0.12 * sw;
  float swingArcY = 0.055 * sin(sw * 3.14159265) + tilt * 0.45 * swingDistX;
  vec2 panelPos = seatPos + vec2(swingDistX, swingArcY);

  // Perspective foreshortening + slight panel bank as the door swings outward on its goose-neck hinge arm.
  float widthScale = mix(1.0, max(0.50, abs(cos(ang * 0.52))), sw);
  float panelTilt = tilt * 0.48 * sw;
  vec2 lp = rot2(-panelTilt) * (p - panelPos);

  vec2 panelHalf = vec2(0.24 * widthScale, 0.42);
  float rad = min(0.088, panelHalf.x * 0.72);
  float dPanel = doorRoundBox(lp, panelHalf, rad);

  // Prominent articulated curved goose-neck hinge arm clearly visible bridging the doorway jamb to the open panel!
  vec2 jambPivot = vec2(0.05, 0.06 + liftY * 0.35);
  vec2 armElbow = mix(jambPivot, panelPos, 0.48) + vec2(0.02, -0.17 - 0.05 * sw);
  vec2 panelAttach = panelPos + vec2(-panelHalf.x * 0.82, -0.04);
  float armW = max(0.030, PIXEL * 0.7);
  float dArm1 = doorSeg(p, jambPivot, armElbow) - armW;
  float dArm2 = doorSeg(p, armElbow, panelAttach) - armW * 0.90;
  float dPivotPin = length(p - jambPivot) - armW * 1.55;
  float dElbowPin = length(p - armElbow) - armW * 1.30;
  float dArm = min(min(dArm1, dArm2), min(dPivotPin, dElbowPin));

  float dAll = min(dPanel, dArm);
  if (dAll > 0.16) return vec4(c0, 0.0);

  float panelA = fillw(dPanel, 0.42);
  float armA = fillw(dArm, 0.34) * smoothstep(0.02, 0.16, sw + p_lift * 0.35);
  float bodyA = max(panelA, armA);

  float flash = clamp(p_latchFlash, 0.0, 1.0);
  float glowA = EDGE * (0.28 + 0.42 * flash) * halo(max(dAll, 0.0), 0.12) * (1.0 - cl);
  float a = max(bodyA, glowA);
  if (a < 0.002) return vec4(c0, 0.0);

  // Sculpted aircraft door features inside lp:
  // 1. Classic oval cabin porthole window in upper half
  vec2 winP = (lp - vec2(0.0, 0.17)) / vec2(max(0.115 * widthScale, 0.048), 0.145);
  float dWin = (length(winP) - 1.0) * min(0.115 * widthScale, 0.145);
  float inWin = fillw(dWin, 0.32);
  float winRim = stroke(dWin, max(0.018, PIXEL * 0.52));

  // 2. Horizontal mechanical latch handle bar & recessed lower kickplate seam
  float dHandle = doorRoundBox(lp - vec2(0.0, -0.05), vec2(0.145 * widthScale, 0.028), 0.012);
  float onHandle = fillw(dHandle, 0.25);
  float lowerKick = (1.0 - smoothstep(-0.22, -0.16, lp.y));

  // Balanced c0 (primary door skin), c2 (secondary lower kickplate & hinge housing), c1 (accent hinge arm, handle, porthole & bevel rim).
  float sheen = 0.5 + 0.5 * smoothstep(-0.35, 0.40, lp.y + lp.x * 0.4);
  vec3 skinCol = mix(c0 * 0.84, c0, sheen);
  skinCol = mix(skinCol, c2, lowerKick * 0.78);
  vec3 winCol = mix(c2 * 0.58, c1, clamp(0.55 + 0.40 * smoothstep(-0.08, 0.10, lp.y - 0.17) + 0.30 * flash, 0.0, 1.0));
  skinCol = mix(skinCol, winCol, inWin);
  skinCol = mix(skinCol, c1, clamp(winRim * 0.92 + onHandle * (0.86 + 0.14 * flash), 0.0, 1.0));
  // Crisp outer accent trim along the panel edge (brightens on latch lock).
  float rimGleam = smoothstep(-0.042, -0.004, dPanel) * (0.35 + 0.65 * flash);
  skinCol = mix(skinCol, c1, rimGleam * 0.82);

  // Articulated metallic goose-neck hinge arm with gleaming accent pivot/elbow pins so it reads crisply in neon as well as toon/pixel.
  float pinHot = max(smoothstep(armW * 1.45, 0.0, dPivotPin), smoothstep(armW * 1.15, 0.0, dElbowPin));
  vec3 armCol = mix(c2, c1, clamp(0.72 + 0.28 * pinHot + 0.25 * flash, 0.0, 1.0));
  vec3 col = mix(armCol, skinCol, panelA);

  vec3 outCol = mix(mix(c0, c1, 0.5), inked(col, dAll), bodyA);
  return vec4(outCol, a);
}`,
});
