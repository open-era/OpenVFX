// Shapes for water.courtyard-rain-training-puddles: the rain-slicked courtyard flagstone puddle with looping ripples
// and the side-profile martial-arts student bending into a slow forward warm-up stretch. All GLSL converts to WGSL.
import { defineShape } from '../core/define.ts';

/**
 * A 3/4-perspective wet courtyard flagstone puddle catching cool dawn light and rhythmic rain ripples.
 * Padded inside [-0.76, 0.76] so soft glow never clips the quad border.
 * c0: wet stone sheen & ripple crests (primary), c1: rain-darkened flagstones & puddle depth (secondary), c2: cool dawn reflection (accent).
 */
export const courtyardPuddle = defineShape({
  name: 'courtyard-puddle',
  about: 'A rain-slicked courtyard flagstone puddle with rhythmic raindrop ripples and cool dawn sheen.',
  params: {
    reveal: 1,
    light: 1,
    phase: 0,
  },
  thin: '',
  glsl: `vec4 shape(vec2 uv) {
  float sc = clamp(p_reveal, 0.0, 1.0);
  float alive = step(0.05, sc);
  vec2 q = uv / max(sc, 0.05);

  // Soft irregular shallow puddle silhouette lying in 3/4 perspective on courtyard flagstones.
  vec2 eUv = q / vec2(0.72, 0.56);
  float r = length(eUv);
  float ang = atan(eUv.y, eUv.x);
  float wobble = 0.055 * sin(ang * 2.0 + 0.6) + 0.032 * cos(ang * 3.0 - 0.9);
  float dPuddle = (r - (0.94 + wobble)) * 0.42;

  // Subtle flagstone paving joint grid visible beneath the shallow rainwater film.
  float gx = abs(fract((q.x + 0.35) * 2.2) - 0.5);
  float gy = abs(fract((q.y + 0.25) * 3.0) - 0.5);
  float joint = (1.0 - smoothstep(0.018, 0.075, min(gx, gy)));

  // Two looping raindrop ripple rings synced cleanly to p_phase (wraps 0..1 seamlessly).
  float ph1 = fract(p_phase);
  float ph2 = fract(p_phase + 0.5);
  vec2 rp1 = (q - vec2(-0.28, 0.10)) / vec2(0.45, 0.32);
  vec2 rp2 = (q - vec2(0.30, -0.09)) / vec2(0.42, 0.30);
  float dR1 = abs(length(rp1) - mix(0.10, 0.95, ph1)) * 0.28 - max(0.026 * (1.0 - 0.45 * ph1), 0.9 * PIXEL);
  float dR2 = abs(length(rp2) - mix(0.10, 0.95, ph2)) * 0.28 - max(0.026 * (1.0 - 0.45 * ph2), 0.9 * PIXEL);
  float rip1 = fillw(dR1, 0.05) * (1.0 - smoothstep(0.68, 1.0, ph1));
  float rip2 = fillw(dR2, 0.05) * (1.0 - smoothstep(0.68, 1.0, ph2));
  float ripples = clamp(rip1 + rip2, 0.0, 1.0);

  // Cool dawn sky reflection band across the wet puddle surface.
  float cool = clamp(p_light, 0.25, 1.85);
  float skyGrad = smoothstep(-0.45, 0.45, q.y * 0.8 - q.x * 0.35);
  float rimSheen = fillw(abs(dPuddle) - max(0.026, 0.85 * PIXEL), 0.05);

  vec3 col = mix(c1, c0, 0.22 + 0.46 * skyGrad);
  col = mix(col, c1, 0.36 * joint);
  col = mix(col, c2, clamp((0.55 * ripples + 0.45 * rimSheen + 0.24 * skyGrad) * clamp(cool * 0.72, 0.3, 1.25), 0.0, 1.0));

  float body = fillw(dPuddle, 0.05);
  float softGlow = step(0.2, EDGE) * EDGE * 0.26 * halo(max(dPuddle, 0.0), 0.09);
  float a = max(body, softGlow) * alive;
  return vec4(inked(col, dPuddle), a);
}`,
});

/**
 * A side-profile martial-arts student performing a slow, rhythmic forward warm-up stretch in the rain.
 * Padded inside [-0.72, 0.72] so soft glow never clips the quad border.
 * c0: damp training gi / tunic (primary), c1: shadowed stance legs & obi sash (secondary), c2: cool dawn rim light (accent).
 */
export const stretchingStudent = defineShape({
  name: 'stretching-student',
  about: 'A side-profile martial-arts student bending smoothly into a forward warm-up stretch in the rain.',
  params: {
    reveal: 1,
    bend: 0.5,
    facing: 1,
    light: 1,
  },
  thin: '',
  glsl: `float segDist(vec2 p, vec2 a, vec2 b) {
  vec2 pa = p - a;
  vec2 ba = b - a;
  float h = clamp(dot(pa, ba) / max(dot(ba, ba), 1e-5), 0.0, 1.0);
  return length(pa - ba * h);
}

vec4 shape(vec2 uv) {
  float sc = clamp(p_reveal, 0.0, 1.0);
  float alive = step(0.05, sc);
  float dir = p_facing < 0.0 ? -1.0 : 1.0;
  // Scale around the grounded feet anchor (-0.66 / 1.18 = -0.559 in uv) so the student never hovers while opening/closing!
  float footUvY = -0.66 / 1.18;
  vec2 scaledUv = vec2(uv.x / max(sc, 0.05), (uv.y - footUvY) / max(sc, 0.05) + footUvY);
  vec2 q = vec2(scaledUv.x * dir, scaledUv.y) * 1.18;

  // Bend amount 0 (upright inhale) -> 1 (deep forward stretch exhale).
  float b = clamp(p_bend, 0.0, 1.0);
  float bendAng = mix(0.28, 1.02, b);
  vec2 fwd = vec2(sin(bendAng), cos(bendAng));

  // Stance legs planted firmly on the wet courtyard flagstones (y = -0.68).
  vec2 footBack = vec2(-0.24, -0.66);
  vec2 footFront = vec2(0.20, -0.66);
  vec2 kneeBack = vec2(-0.18, -0.32);
  vec2 kneeFront = vec2(0.14 + 0.04 * b, -0.30 - 0.03 * b);
  vec2 hip = vec2(-0.08 - 0.05 * b, -0.02 - 0.05 * b);

  // Torso hinging forward from the hip along bendAng.
  vec2 chest = hip + fwd * 0.28;
  vec2 shoulder = hip + fwd * 0.44;
  vec2 headC = shoulder + vec2(sin(bendAng + 0.25), cos(bendAng + 0.25)) * 0.17;

  // Arms reaching smoothly forward and down toward the front knee/shin during the stretch.
  vec2 elbow = shoulder + vec2(0.18 + 0.06 * b, -0.15 - 0.10 * b);
  vec2 hand = elbow + vec2(0.14 + 0.04 * b, -0.18 - 0.10 * b);

  // Flowing obi sash tail hanging lightly behind the waist.
  vec2 sashEnd = hip + vec2(-0.20 - 0.05 * b, -0.24 + 0.03 * b);

  float dLegB = min(segDist(q, footBack, kneeBack), segDist(q, kneeBack, hip)) - 0.086;
  float dLegF = min(segDist(q, footFront, kneeFront), segDist(q, kneeFront, hip)) - 0.090;
  float dLegs = min(dLegB, dLegF);

  // Rounded martial-arts gi tunic torso, wide sleeve & shoulder curve.
  float dTorso = segDist(q, hip + vec2(0.0, 0.03), shoulder) - 0.148;
  float dArm = min(segDist(q, shoulder, elbow) - 0.072, segDist(q, elbow, hand) - 0.056);
  float dHead = length(q - headC) - 0.132;
  float dSash = segDist(q, hip + vec2(-0.04, 0.0), sashEnd) - 0.044;

  float dUpper = min(min(dTorso, dArm), dHead);
  float dAll = min(min(dLegs, dUpper), dSash);

  // Obi waist belt band around the hip.
  float dBelt = length(q - hip) - 0.132;
  float onBelt = fillw(abs(dBelt) - 0.035, 0.04) * fillw(dTorso, 0.04);

  // Cool dawn rim light catching the upper arched back, head crown and reaching arm.
  float cool = clamp(p_light, 0.25, 1.85);
  float rimEdge = smoothstep(-0.08, 0.0, dAll) * smoothstep(-0.25, 0.45, q.y - hip.y + 0.15);
  float backLight = smoothstep(-0.1, 0.45, dot(normalize(q - chest + vec2(1e-4)), vec2(0.35, 0.94)));

  // Distinct colour roles: secondary stance legs & sash, primary gi tunic & head, accent dawn rim-light & belt trim.
  float onUpper = fillw(dUpper, 0.045);
  float onSash = fillw(dSash, 0.04) * (1.0 - onUpper);
  vec3 legCol = mix(c1, c0, 0.26 * smoothstep(-0.7, 0.0, q.y));
  vec3 tunicCol = mix(c0, c1, 0.28 * (1.0 - backLight));
  vec3 col = mix(legCol, tunicCol, onUpper);
  col = mix(col, c1, 0.65 * onSash);
  col = mix(col, c2, clamp((0.68 * rimEdge + 0.35 * backLight) * clamp(cool * 0.68, 0.3, 1.2) + 0.62 * onBelt, 0.0, 1.0));

  float dUv = dAll / 1.18;
  float body = fillw(dUv, 0.05);
  float softGlow = step(0.2, EDGE) * EDGE * 0.28 * halo(max(dUv, 0.0), 0.08);
  float a = max(body, softGlow) * alive;
  return vec4(inked(col, dUv), a);
}`,
});
