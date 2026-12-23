// Travel pushchair folding shapes: an articulated comic pram frame that folds in stepped hinge moves
// into a compact bundle, plus a crisp 4-point comic metallic glint star for each joint click.
import { defineShape } from '../core/define.ts';

/**
 * Side-profile stylized travel pushchair articulated around its central hinge at (0, 0):
 * - p_s1 (0..1) folds the domed canopy hood flat against the backrest;
 * - p_s2 (0..1) swings and telescopes the pushbar handle down across the hinge;
 * - p_s3 (0..1) pinches the front and rear scissor legs + swivel wheels together into a compact bundle.
 * c0 paints the aluminium frame struts, c1 the domed canopy fabric and wheel tires, and c2 the silver hinge pin and wheel hubs.
 */
export const pramFrame = defineShape({
  name: 'pram-frame',
  about: 'An articulated travel pushchair frame that folds its canopy, pushbar and scissor wheels around a central hinge.',
  params: {
    /** Step 1 fold progress (0 open .. 1 canopy folded flat). */
    s1: 0,
    /** Step 2 fold progress (0 open .. 1 pushbar folded down). */
    s2: 0,
    /** Step 3 fold progress (0 open .. 1 scissor legs and wheels pinched into compact bundle). */
    s3: 0,
    /** Thickness multiplier for the aluminium tubes and rims (0.6..1.6). */
    tube: 1,
    /** 0..1 metallic sheen flash across the hinge and frame on each click. */
    sheen: 0.4,
  },
  thin: '',
  glsl: `float pramSeg(vec2 p, vec2 a, vec2 b) {
  vec2 pa = p - a;
  vec2 ba = b - a;
  float h = clamp(dot(pa, ba) / max(dot(ba, ba), 1e-5), 0.0, 1.0);
  return length(pa - ba * h);
}

vec4 shape(vec2 uv) {
  float s1 = clamp(p_s1, 0.0, 1.0);
  float s2 = clamp(p_s2, 0.0, 1.0);
  float s3 = clamp(p_s3, 0.0, 1.0);
  float tw = clamp(p_tube, 0.55, 1.65);
  float rTube = max(PIXEL * 1.25, 0.056 * tw);

  // Central hinge pivot drops slightly as the scissor legs pinch into a compact bundle.
  vec2 H = vec2(0.0, mix(0.05, -0.05, s3));

  // ---- 1. Scissor legs and front/rear swivel wheels (pinch shut during s3).
  float legSpan = mix(0.50, 0.19, s3);
  float legDrop = mix(0.56, 0.40, s3);
  vec2 frontAxle = H + vec2(legSpan, -legDrop);
  vec2 rearAxle = H + vec2(-legSpan * 0.94, -legDrop);
  vec2 seatFront = H + vec2(mix(0.46, 0.25, s3), mix(-0.02, -0.09, s3));
  vec2 seatRear = H + vec2(mix(-0.26, -0.17, s3), mix(-0.04, -0.09, s3));

  float dFrontLeg = pramSeg(uv, H, frontAxle) - rTube;
  float dRearLeg = pramSeg(uv, H, rearAxle) - rTube;
  float dCrossBar = pramSeg(uv, seatRear, seatFront) - rTube * 0.95;

  // ---- 2. Telescoping pushbar handle (swings clockwise down over the seat during s2).
  float barAngle = mix(2.24, 0.34, s2);
  float barLen = mix(0.80, 0.46, s2);
  vec2 handleTip = H + vec2(cos(barAngle), sin(barAngle)) * barLen;
  vec2 gripEnd = handleTip + vec2(-sin(barAngle), cos(barAngle)) * 0.14;
  float dHandle = pramSeg(uv, H, handleTip) - rTube;
  float dGrip = pramSeg(uv, handleTip, gripEnd) - rTube * 1.22;

  // ---- 3. Domed stroller canopy hood & seat cradle (folds smoothly backward during s1, tucks with s3).
  vec2 domeC = H + vec2(mix(0.04, -0.02, s3), mix(0.06, 0.01, s3));
  float domeR = mix(0.48, 0.22, s1) * mix(1.0, 0.72, s3);
  vec2 dp = uv - domeC;
  // Quarter-dome pram hood spanning upward and forward (right/up), flattening as s1 closes.
  float domeSquashY = mix(1.0, 2.2, s1);
  float dDomeCircle = length(vec2(dp.x, dp.y * domeSquashY)) - domeR;
  float dDome = max(dDomeCircle, max(-dp.y + 0.01, -dp.x - 0.14 * mix(1.0, 0.4, s1)));
  // Smooth rounded seat cradle under the canopy.
  float dSeatPad = pramSeg(uv, seatRear + vec2(0.02, 0.07), seatFront - vec2(0.02, -0.05)) - rTube * 1.55;
  float dCanopy = min(dDome, dSeatPad);

  // ---- 4. Wheels (tires in c1, bright hubs in c2) & central silver hinge rivet (c2).
  float wheelR = mix(0.18, 0.155, s3);
  float dWheelF = length(uv - frontAxle) - wheelR;
  float dWheelR = length(uv - rearAxle) - wheelR;
  float dWheels = min(dWheelF, dWheelR);
  float dHubs = min(length(uv - frontAxle), length(uv - rearAxle)) - wheelR * 0.5;
  float dHingeOuter = length(uv - H) - (0.13 * clamp(0.8 + 0.2 * tw, 0.75, 1.25));
  float dHingePin = length(uv - H) - (0.062 * clamp(0.8 + 0.2 * tw, 0.75, 1.25));

  // Combine frame tubes vs fabric/tires vs metallic hubs/hinge.
  float dTubes = min(min(dFrontLeg, dRearLeg), min(dCrossBar, dHandle));
  float dFabric = min(dCanopy, min(dWheels, dGrip));
  float dAll = min(min(dTubes, dFabric), dHingeOuter);

  float isTube = fillw(dTubes, 0.22);
  float isHinge = fillw(dHingeOuter, 0.2);
  float isHub = fillw(dHubs, 0.2);
  float isPin = fillw(dHingePin, 0.2);

  // Diagonal metallic comic sheen band gliding across the aluminium tubes on clicks.
  float sheenBand = exp(-pow(abs((uv.x * 0.8 + uv.y * 0.6 - (0.6 - 1.2 * p_sheen)) * 4.5), 2.0));
  vec3 tubeCol = mix(c0, c2, clamp(sheenBand * 0.55 * (0.45 + 0.55 * p_sheen), 0.0, 0.72));

  vec3 col = c1;
  col = mix(col, tubeCol, isTube);
  col = mix(col, c2, max(isHub, isHinge * 0.88));
  col = mix(col, c0, isPin * 0.55);

  float body = fill(dAll);
  float outerHalo = EDGE * 0.48 * (0.65 + 0.35 * p_sheen) * halo(max(dAll, 0.0), 0.14) * (1.0 - smoothstep(0.84, 0.99, length(uv)));
  float cover = max(body, outerHalo);
  vec3 finalRgb = mix(c0, inked(col, dAll), clamp(body / max(cover, 1e-4), 0.0, 1.0));
  return vec4(finalRgb, cover);
}`,
});

/**
 * Crisp 4-point comic metallic glint star that snaps open at each folding hinge joint.
 * c0 paints the vivid glint rays, c1 the hot centre core.
 */
export const hingeGlint = defineShape({
  name: 'hinge-glint',
  about: 'A sharp 4-point comic metallic glint star with secondary diagonal sparkles for hinge click flashes.',
  params: {
    /** Overall star reach inside the quad (0..0.9). */
    radius: 0.82,
    /** Ray sharpness/slenderness (0.12..0.32). */
    width: 0.2,
  },
  thin: '',
  glsl: `vec4 shape(vec2 uv) {
  float r = max(p_radius, 0.05);
  vec2 q = abs(uv) / r;
  float w = clamp(p_width, 0.1, 0.35);
  float dMain = (pow(q.x, 0.55) + pow(q.y, 0.55) - 1.0) * r * 0.42;
  vec2 qr = abs(rot2(0.7853982) * uv) / (r * 0.52);
  float dDiag = (pow(qr.x, 0.6) + pow(qr.y, 0.6) - 1.0) * r * 0.26;
  float d = min(dMain, dDiag) - w * 0.06;

  float body = fill(d);
  float glowA = EDGE * 0.72 * halo(max(d, 0.0), 0.18) * (1.0 - smoothstep(0.84, 0.99, length(uv)));
  float cover = max(body, glowA);
  float hot = 1.0 - smoothstep(0.0, r * 0.45, length(uv));
  vec3 col = mix(c0, c1, clamp(hot * 0.85, 0.0, 1.0));
  vec3 finalRgb = mix(c0, inked(col, d), clamp(body / max(cover, 1e-4), 0.0, 1.0));
  return vec4(finalRgb, cover);
}`,
});
