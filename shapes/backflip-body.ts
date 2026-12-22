// Shapes for jump.backflip-afterimages: an athletic side-view body silhouette that folds into a tight tuck,
// and a ground contact scuff stamp under takeoff and landing. Only c0, c1, c2 and INK are used.
import { defineShape } from '../core/define.ts';

/**
 * A bold side-view body silhouette facing +x. `tuck` (0..1.2) folds the torso, pulls the knees to the chest and
 * wraps the arms around the shins; at 0 the body is extended upright ready for takeoff or landing.
 * `shrink` (0..1) scales the figure about its centre without leaving a faint ghost in flat themes.
 */
export const flipBody = defineShape({
  name: 'backflip-body',
  about: 'A bold side-view flipper silhouette that curls from an upright extension into a tight tuck.',
  params: { tuck: 0.5, shrink: 1, px: 0 },
  thin: 'shrink',
  glsl: `float limb(vec2 p, vec2 a, vec2 b, float ra, float rb) {
  vec2 pa = p - a;
  vec2 ba = b - a;
  float h = clamp(dot(pa, ba) / max(dot(ba, ba), 1e-5), 0.0, 1.0);
  return length(pa - ba * h) - mix(ra, rb, h);
}
vec2 downDir(float a) {
  return vec2(sin(a), -cos(a));
}

vec4 shape(vec2 uv) {
  if (p_shrink <= 0.05) return vec4(c0, 0.0);
  float sc = 1.25 / max(p_shrink, 0.05);
  vec2 p = uv * sc;
  float t = clamp(p_tuck, 0.0, 1.2);
  float t1 = clamp(t, 0.0, 1.0);

  // Hip near the middle of the quad; the torso curls forward over the knees as tuck grows.
  vec2 hip = vec2(-0.02, -0.10);
  float aT = mix(0.12, 1.25, t);
  float torsoLen = mix(0.46, 0.32, t);
  vec2 shoulder = hip + vec2(sin(aT), cos(aT)) * torsoLen;
  vec2 head = shoulder + vec2(sin(aT - 0.28 * t), cos(aT - 0.28 * t)) * mix(0.24, 0.13, t);
  float headR = mix(0.175, 0.155, t1);

  // Legs: a stride landing stance at 0; knees pulled up in front of the chest at tuck 1, heels near the hips.
  float aThigh = mix(0.42, 2.15, t);
  float aShin = mix(-0.16, -0.95, t);
  float aThighB = mix(-0.33, 1.97, t);
  float aShinB = mix(-0.06, -1.03, t);
  float thighLen = mix(0.36, 0.30, t);
  float shinLen = mix(0.36, 0.30, t);
  vec2 kneeF = hip + downDir(aThigh) * thighLen;
  vec2 footF = kneeF + downDir(aShin) * shinLen;
  vec2 kneeB = hip + vec2(-0.04, 0.0) + downDir(aThighB) * (thighLen * 0.97);
  vec2 footB = kneeB + downDir(aShinB) * (shinLen * 0.96);

  // Arms: reaching up-forward in a balance pose at 0; hugging the tucked knees at the apex.
  float aUpper = mix(2.35, 1.60, t);
  float aFore = mix(2.50, -1.10, t);
  float aUpperB = mix(2.95, 1.45, t);
  float aForeB = mix(3.05, -1.25, t);
  float upperLen = mix(0.26, 0.22, t);
  float foreLen = mix(0.24, 0.20, t);
  vec2 elbowF = shoulder + downDir(aUpper) * upperLen;
  vec2 handF = elbowF + downDir(aFore) * foreLen;
  vec2 elbowB = shoulder + vec2(-0.03, 0.0) + downDir(aUpperB) * upperLen;
  vec2 handB = elbowB + downDir(aForeB) * foreLen;

  float dHead = length(p - head) - headR;
  float dTorso = limb(p, hip, shoulder, 0.205, 0.18);
  float dNeck = limb(p, shoulder, head, 0.11, 0.085);
  float dLegs = min(
    min(limb(p, hip, kneeF, 0.14, 0.115), limb(p, kneeF, footF, 0.115, 0.085)),
    min(limb(p, hip, kneeB, 0.13, 0.105), limb(p, kneeB, footB, 0.105, 0.08)));
  float dArms = min(
    min(limb(p, shoulder, elbowF, 0.09, 0.075), limb(p, elbowF, handF, 0.075, 0.062)),
    min(limb(p, shoulder, elbowB, 0.085, 0.07), limb(p, elbowB, handB, 0.07, 0.058)));

  float dBody = min(min(dTorso, min(dNeck, dHead)), min(dLegs, dArms)) / (1.25 * sc);
  // Inner kinetic stripe along the torso and driving thigh, a bold accent contour.
  float dStripe = min(limb(p, hip, shoulder, 0.105, 0.09), limb(p, hip, kneeF, 0.075, 0.062)) / (1.25 * sc);

  float hard = step(0.5, p_px);
  float bodyA = mix(fillw(dBody, 0.24), step(dBody, 0.0), hard);
  float stripeA = mix(fillw(dStripe, 0.2), step(dStripe, 0.0), hard) * bodyA;
  float rimW = max(0.05 * p_shrink, hard * max(PIXEL * 1.15, 0.016));
  float rimA = mix(stroke(dBody, rimW), step(abs(dBody), rimW), hard) * bodyA;

  float soft = smoothstep(0.15, 0.4, EDGE);
  vec3 col = inked(mix(c0, c1, stripeA * 0.85), dBody);
  col = mix(col, mix(c1, c2, 0.35), rimA * 0.9);

  float aCore = max(bodyA, rimA);
  float glowA = soft * EDGE * 0.42 * clamp(p_shrink, 0.0, 1.0) * halo(max(dBody, 0.0), 0.14);
  vec3 outCol = mix(mix(c0, c1, 0.5), col, aCore);
  return vec4(outCol, max(aCore, glowA));
}`,
});

/**
 * A flat ground scuff stamp: an expanding ring, an inner arc and two footprint bars pointing +x.
 * Paint with color 'primary', color2 'secondary', color3 'accent'; animate `radius` outward and fade `width`/`shrink`.
 */
export const flipStamp = defineShape({
  name: 'backflip-stamp',
  about: 'A ground contact scuff: an expanding ring with an inner arc and two footprint bars.',
  params: { radius: 0.62, width: 0.09, shrink: 1, px: 0 },
  thin: 'shrink',
  glsl: `float bar(vec2 p, vec2 a, vec2 b, float ra, float rb) {
  vec2 pa = p - a;
  vec2 ba = b - a;
  float h = clamp(dot(pa, ba) / max(dot(ba, ba), 1e-5), 0.0, 1.0);
  return length(pa - ba * h) - mix(ra, rb, h);
}

vec4 shape(vec2 uv) {
  if (p_shrink <= 0.05) return vec4(c0, 0.0);
  float sc = 1.08 / max(p_shrink, 0.05);
  vec2 p = uv * sc;
  float R = max(p_radius, 0.05);
  float r = length(p);
  float ringD = abs(r - R) - p_width * 0.5;
  float innerD = abs(r - R * 0.58) - p_width * 0.22;
  float footD = min(
    bar(p, vec2(0.14, 0.17) * R, vec2(0.55, 0.16) * R, 0.08 * R, 0.06 * R),
    bar(p, vec2(0.05, -0.17) * R, vec2(0.46, -0.18) * R, 0.08 * R, 0.06 * R));
  float uvs = 1.08 * sc;
  float dRing = ringD / uvs;
  float dInner = innerD / uvs;
  float dFoot = footD / uvs;

  float hard = step(0.5, p_px);
  float aRing = mix(fillw(dRing, 0.16), step(dRing, 0.0), hard);
  float aInner = mix(fillw(dInner, 0.12), step(dInner, 0.0), hard);
  float aFoot = mix(fillw(dFoot, 0.18), step(dFoot, 0.0), hard);

  vec3 col = mix(c0, c1, aInner * 0.85);
  col = mix(col, c2, aFoot * 0.9);
  float aCore = max(max(aRing, aInner), aFoot);

  // Scale the ink distance down on the thin band so the outline does not swallow the whole ring.
  float bandW = max(p_width / max(uvs, 1e-4), 1e-4);
  float inkD = min(dRing, min(dInner, dFoot)) * max(1.0, 0.12 / bandW);
  float soft = smoothstep(0.15, 0.4, EDGE);
  float glowA = soft * EDGE * 0.34 * clamp(p_shrink, 0.0, 1.0) * halo(max(min(min(dRing, dInner), dFoot), 0.0), 0.14);
  vec3 outCol = inked(mix(mix(c0, c1, 0.5), col, aCore), inkD);
  return vec4(outCol, max(aCore, glowA));
}`,
});
