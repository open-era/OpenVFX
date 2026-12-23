import { defineShape } from '../core/define.ts';

/**
 * A stylized shorebird / ground bird in profile facing +x, leaning forward and vigorously kicking
 * one leg backward to fling beach shells, pebbles, sand and dust.
 *
 * Colour roles:
 *   c0 = primary (head, neck, body plumage)
 *   c1 = secondary (folded wing, tail feathers, eye accent)
 *   c2 = accent (beak, legs, claws, chest highlight)
 *
 * Animated params:
 *   kick  : 0..1 intensity of the current backward kick (pitches body forward, lifts wing, kicks leg back)
 *   swing : -0.35..1.0 leg swing position (-0.35 cocked forward, 0 scraping sand, 1 high back-kick)
 *   alt   : 0 or 1 alternating which leg is in front/kicking
 *   vis   : 0..1 visibility scale for clean entry/exit without flat-theme ghosting
 *   tilt  : subtle per-seed posture angle in radians
 */
export const kickingBird = defineShape({
  name: 'kicking-bird',
  about: 'A profile ground bird bracing forward and kicking one leg sharply backward through the sand.',
  params: { kick: 0, swing: 0, alt: 0, vis: 1, tilt: 0 },
  glsl: `float kbSeg(vec2 p, vec2 a, vec2 b, float ra, float rb) {
  vec2 pa = p - a;
  vec2 ba = b - a;
  float h = clamp(dot(pa, ba) / max(dot(ba, ba), 1e-5), 0.0, 1.0);
  return length(pa - ba * h) - mix(ra, rb, h);
}

float kbSmin(float a, float b, float k) {
  float h = clamp(0.5 + 0.5 * (b - a) / k, 0.0, 1.0);
  return mix(b, a, h) - k * h * (1.0 - h);
}

vec4 shape(vec2 uv) {
  float vis = clamp(p_vis, 0.0, 1.0);
  if (vis < 0.02) return vec4(0.0);

  // Fit the entire bird + kicking claws + beak + soft halo comfortably inside [-0.84, 0.84] so the quad never clips.
  vec2 p = uv / 0.78;

  float k = clamp(p_kick, 0.0, 1.0);
  float sw = clamp(p_swing, -0.4, 1.15);
  float minT = max(0.032, PIXEL * 0.72);

  // ---- Body frame: pitches forward and bobs down for balance when kicking hard
  vec2 bodyOrigin = vec2(0.08, 0.08 - 0.09 * k);
  float bodyAngle = 0.14 + 0.30 * k + p_tilt;
  vec2 bp = rot2(bodyAngle) * (p - bodyOrigin);

  // Plump teardrop torso (fuller chest on +x, tapering smoothly toward tail on -x)
  vec2 torsoP = vec2(bp.x * 0.90, bp.y / (0.94 + 0.15 * clamp(bp.x * 1.4, -0.5, 0.6)));
  float dTorso = (length(torsoP / vec2(0.43, 0.255)) - 1.0) * 0.255;

  // Swept fanned tail feathers pointing up-left from rear of torso
  float dTail1 = kbSeg(bp, vec2(-0.34, 0.04), vec2(-0.84, 0.26 + 0.10 * k), 0.088, 0.026);
  float dTail2 = kbSeg(bp, vec2(-0.32, -0.04), vec2(-0.75, 0.08 + 0.06 * k), 0.078, 0.022);
  float dTail = min(dTail1, dTail2);

  // Neck + rounded head looking down toward the kicked sand
  vec2 headPos = vec2(0.37 + 0.04 * k, 0.35 - 0.06 * k);
  float dNeck = kbSeg(bp, vec2(0.20, 0.10), headPos, 0.128, 0.118);
  float dHead = length(bp - headPos) - 0.18;
  // Expressive crown crest tuft
  float dCrest = kbSeg(bp, headPos + vec2(-0.11, 0.12), headPos + vec2(-0.27, 0.20), 0.044, 0.014);

  float dBody = kbSmin(dTorso, dNeck, 0.11);
  dBody = kbSmin(dBody, dHead, 0.08);
  dBody = kbSmin(dBody, dCrest, 0.04);
  dBody = kbSmin(dBody, dTail, 0.07);

  // Folded wing nestled along flank, lifting noticeably for balance on each kick
  vec2 wp = rot2(-0.42 * k - 0.06) * (bp - vec2(-0.04, 0.06));
  float dWing = kbSeg(wp, vec2(0.17, 0.02), vec2(-0.40, -0.01), 0.14, 0.05);
  float dWingLower = kbSeg(wp, vec2(0.08, -0.05), vec2(-0.34, -0.09), 0.098, 0.034);
  dWing = min(dWing, dWingLower);

  // Sharp pointed shorebird beak extending right and slightly down
  vec2 beakBase = headPos + vec2(0.14, -0.01);
  vec2 beakTip = headPos + vec2(0.49, -0.10);
  float dBeak = kbSeg(bp, beakBase, beakTip, 0.06, max(0.016, PIXEL * 0.48));

  // Crisp eye detail
  vec2 eyePos = headPos + vec2(0.058, 0.042);
  float dEyeOuter = length(bp - eyePos) - max(0.05, PIXEL * 0.92);
  float dEyeInner = length(bp - (eyePos + vec2(0.012, 0.01))) - max(0.024, PIXEL * 0.48);

  // ---- Two articulated legs (planted standing leg + dramatic backward-kicking leg)
  float legR = max(0.044, minT);
  float toeR = max(0.031, PIXEL * 0.6);
  float altOff = (p_alt - 0.5) * 0.06;

  // Planted supporting leg anchored solidly on the beach at y = -0.76
  vec2 hipPlant = vec2(0.14 + altOff, -0.14 - 0.06 * k);
  vec2 kneePlant = vec2(0.10 + altOff, -0.44 - 0.02 * k);
  vec2 footPlant = vec2(0.18 + altOff, -0.75);
  float dPlantUpper = kbSeg(p, hipPlant, kneePlant, legR * 1.25, legR);
  float dPlantLower = kbSeg(p, kneePlant, footPlant, legR, legR * 0.88);
  float dPlantToeF = kbSeg(p, footPlant, footPlant + vec2(0.19, -0.01), toeR, toeR * 0.72);
  float dPlantToeB = kbSeg(p, footPlant, footPlant + vec2(-0.10, -0.01), toeR, toeR * 0.72);
  float dPlantLeg = min(min(dPlantUpper, dPlantLower), min(dPlantToeF, dPlantToeB));

  // Active kicking leg: sweeps dramatically backward and upward with splayed toes
  vec2 hipKick = vec2(0.03 - altOff, -0.14 - 0.06 * k);
  float swClamped = clamp(sw, 0.0, 1.0);
  float backReach = mix(-0.06, 0.76, swClamped);
  float liftY = mix(0.0, 0.52, pow(swClamped, 1.35));
  float windFwd = max(0.0, -sw) * 0.26;
  vec2 footKick = vec2(0.0 - backReach + windFwd, -0.74 + liftY + max(0.0, -sw) * 0.10);
  vec2 kneeKick = mix(hipKick, footKick, 0.46) + vec2(-0.09 - 0.06 * swClamped, -0.05 + 0.10 * swClamped);

  float dKickUpper = kbSeg(p, hipKick, kneeKick, legR * 1.25, legR);
  float dKickLower = kbSeg(p, kneeKick, footKick, legR, legR * 0.88);
  vec2 kickDir = normalize(footKick - kneeKick + vec2(-0.01, 0.0));
  vec2 kickPerp = vec2(-kickDir.y, kickDir.x);
  float dKickToe1 = kbSeg(p, footKick, footKick + kickDir * 0.17 + kickPerp * 0.10, toeR, toeR * 0.65);
  float dKickToe2 = kbSeg(p, footKick, footKick + kickDir * 0.19 - kickPerp * 0.02, toeR, toeR * 0.65);
  float dKickToe3 = kbSeg(p, footKick, footKick + kickDir * 0.14 - kickPerp * 0.13, toeR, toeR * 0.65);
  float dKickLeg = min(min(dKickUpper, dKickLower), min(dKickToe1, min(dKickToe2, dKickToe3)));

  float dLegs = min(dPlantLeg, dKickLeg);
  float dAll = min(min(dBody, dBeak), min(dWing, dLegs));

  // ---- Shading strictly from c0 (primary), c1 (secondary), c2 (accent)
  float chestBlend = smoothstep(0.02, 0.36, bp.x) * (1.0 - smoothstep(-0.18, 0.18, bp.y));
  vec3 col = mix(c0, mix(c0, c2, 0.55), chestBlend);

  float tailMask = fillw(dTail, 0.28) * (1.0 - smoothstep(-0.45, -0.22, bp.x));
  col = mix(col, c1, tailMask);

  float wingMask = fillw(dWing, 0.26);
  float wingEdge = smoothstep(-0.08, 0.01, dWing) * wingMask;
  col = mix(col, mix(c1, c2, 0.32 * wingEdge), wingMask);

  float beakMask = fillw(dBeak, 0.14);
  col = mix(col, c2, beakMask);

  float plantMask = fillw(dPlantLeg, 0.15) * (1.0 - fillw(dBody, 0.18));
  float kickMask = fillw(dKickLeg, 0.15) * (1.0 - fillw(dBody, 0.18));
  col = mix(col, mix(c1, c2, 0.45), plantMask);
  col = mix(col, c2, kickMask);

  float eyeRing = fillw(dEyeOuter, 0.08);
  float eyeDot = fillw(dEyeInner, 0.05);
  col = mix(col, c1 * 0.42, eyeRing);
  col = mix(col, c2, eyeDot);

  float isThin = max(fillw(dLegs - 0.02, 0.12), fillw(dBeak - 0.02, 0.12));
  float inkDist = mix(dAll, dAll * 1.45, isThin * (1.0 - fillw(dBody, 0.2)));
  float bodyA = fill(dAll);
  float haloA = EDGE * 0.28 * halo(max(dAll, 0.0), 0.10);
  float a = max(bodyA, haloA);
  return vec4(inked(col, inkDist), a);
}`,
});

/**
 * Natural disturbed beach sand scrape: a crescent sand mound piled behind the foot with
 * three tapered fanning claw-rake grooves carved into the sand. Designed for space: 'ground'.
 *
 * Colour roles:
 *   c0 = secondary (carved claw grooves)
 *   c1 = primary (soft sand scrape bed & mound)
 *   c2 = accent (sunlit sand rim)
 */
export const sandScratch = defineShape({
  name: 'sand-scratch',
  about: 'A disturbed beach sand scrape with three tapered fanning claw-rake grooves.',
  params: { reveal: 1, shrink: 1, spread: 0.7 },
  glsl: `float ssTaperSeg(vec2 p, vec2 a, vec2 b, float ra, float rb) {
  vec2 pa = p - a;
  vec2 ba = b - a;
  float h = clamp(dot(pa, ba) / max(dot(ba, ba), 1e-5), 0.0, 1.0);
  return length(pa - ba * h) - mix(ra, rb, h);
}

vec4 shape(vec2 uv) {
  float sh = clamp(p_shrink, 0.0, 1.0);
  float rev = clamp(p_reveal, 0.0, 1.0);
  if (sh < 0.02 || rev < 0.02) return vec4(0.0);

  // Keep the entire sand scrape and its soft halo cleanly inside [-0.82, 0.82] of the quad.
  vec2 p = uv / 0.80;
  float sp = clamp(p_spread, 0.35, 1.4);

  // Irregular crescent sand divot behind the bird's foot (wider at the rear -x, pinched at +x)
  float n = (vnoise(p * 4.5 + vec2(PLAY * 6.3, 2.7)) - 0.5) * 0.09;
  float dOuterEll = (length((p - vec2(-0.14, 0.0)) / vec2(0.76, 0.44 * (0.75 + 0.25 * sp))) - 1.0) * 0.44 + n;
  // Carve a gentle crescent hollow on the +x side so it reads as a scooped-out sand fan
  float dScoop = (length((p - vec2(0.32, 0.0)) / vec2(0.46, 0.32)) - 1.0) * 0.32;
  float dMound = max(dOuterEll, -dScoop);

  // Three tapered claw-rake grooves radiating slightly backward from +x to -x
  float len = mix(0.24, 0.96, rev);
  float wBack = max(0.068, PIXEL * 0.9) * sh;
  float wFront = max(0.028, PIXEL * 0.5) * sh;
  float g1 = ssTaperSeg(p, vec2(0.42, 0.13 * sp), vec2(0.42 - len * 0.92, 0.30 * sp), wFront, wBack);
  float g2 = ssTaperSeg(p, vec2(0.48, 0.0), vec2(0.48 - len * 1.08, 0.01), wFront * 1.1, wBack * 1.12);
  float g3 = ssTaperSeg(p, vec2(0.40, -0.14 * sp), vec2(0.40 - len * 0.90, -0.28 * sp), wFront, wBack);
  float dGrooves = min(g1, min(g2, g3));

  float dAll = min(dMound, dGrooves);
  float moundMask = fill(dMound);
  float grooveMask = fillw(dGrooves, 0.22);

  // Shade the kicked sand mound with primary->accent toward the piled rear lip, grooves in secondary
  float rimGrad = (1.0 - smoothstep(-0.75, 0.15, p.x));
  vec3 col = mix(c1, c2, rimGrad * 0.65);
  col = mix(col, c0, grooveMask * 0.92);

  float a = max(moundMask * (EDGE < 0.2 ? 1.0 : 0.72), max(grooveMask, EDGE * 0.25 * halo(max(dAll, 0.0), 0.09)));
  return vec4(inked(col, dAll * 1.15), a);
}`,
});
