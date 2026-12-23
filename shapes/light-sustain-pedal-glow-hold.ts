// Shapes for light.sustain-pedal-glow-hold: brass lumen-lyre foot pedal hinge and warm pooled sustain lamp aura.
import { defineShape } from '../core/define.ts';

/** Side-view brass foot lever on a lumen-lyre hinge housing with a glowing glass lamp nestled behind the pivot. */
export const lyrePedalHinge = defineShape({
  name: 'lyre-pedal-hinge',
  about: 'A brass lyre sustain foot pedal: c0 pivoting brass foot lever, c1 lyre hinge housing and base plate, c2 warm glowing lamp behind the hinge.',
  params: { press: 1, travel: 1, warmth: 1 },
  glsl: `vec4 shape(vec2 uv) {
  // Pivot centre sits right-of-centre so the brass foot lever extends cleanly leftward
  vec2 pivot = vec2(0.24, -0.1);
  float press = clamp(p_press, 0.0, 1.0);
  float warm = clamp(p_warmth, 0.15, 2.0);

  // 1. Glowing glass lamp nestled inside the curved lyre yoke behind & above the hinge pivot
  vec2 lampPos = vec2(0.28, 0.16);
  float lampR = 0.21 + 0.045 * press * min(warm, 1.4);
  float dLamp = length(uv - lampPos) - lampR;

  // 2. Stepped bronze/brass lyre hinge housing & floor base plate
  vec2 baseQ = abs(uv - vec2(0.1, -0.38)) - vec2(0.54, 0.075);
  float dBase = length(max(baseQ, vec2(0.0))) + min(max(baseQ.x, baseQ.y), 0.0) - 0.03;

  // Curved lyre-cradle housing yoke rising from the base plate to frame the glowing lamp
  vec2 yokeP = uv - vec2(0.28, 0.12);
  float yokeR = length(vec2(yokeP.x * 0.9, yokeP.y * 0.86));
  float yokeW = max(0.08, 1.35 * PIXEL);
  // Open U-shaped lyre cradle (open at top so the luminous strings & lamp rays rise freely!)
  float dYoke = max(abs(yokeR - 0.34) - yokeW, yokeP.y - 0.24);
  // Base pedestal column linking cradle to base plate
  vec2 pedQ = abs(uv - vec2(0.26, -0.24)) - vec2(0.16, 0.14);
  float dPed = length(max(pedQ, vec2(0.0))) + min(max(pedQ.x, pedQ.y), 0.0) - 0.02;

  // Pivot barrel boss
  float dBoss = length(uv - pivot) - 0.145;
  float dHousing = min(min(min(dBase, dYoke), dPed), dBoss);

  // 3. Pivoting brass foot lever extending LEFT from pivot (-x).
  // Negative angle lifts left tip UP (at rest); positive angle depresses left tip DOWN toward the floor stop!
  float leverAng = mix(-0.32, 0.2 * clamp(p_travel, 0.45, 1.7), press);
  vec2 lp = uv - pivot;
  float cA = cos(-leverAng);
  float sA = sin(-leverAng);
  vec2 rotL = vec2(lp.x * cA - lp.y * sA, lp.x * sA + lp.y * cA);

  // Bold tapered brass lever arm from pivot (x = 0) out to foot pad (x = -0.76)
  vec2 armQ = abs(rotL - vec2(-0.38, 0.0)) - vec2(0.38, max(0.06, 1.25 * PIXEL));
  float dArm = length(max(armQ, vec2(0.0))) + min(max(armQ.x, armQ.y), 0.0) - 0.025;
  // Sculpted brass foot toe-pad at the left tip of the lever
  vec2 padQ = abs(rotL - vec2(-0.74, 0.04)) - vec2(0.15, 0.08);
  float dPad = length(max(padQ, vec2(0.0))) + min(max(padQ.x, padQ.y), 0.0) - 0.04;
  float dLever = min(dArm, dPad);

  // Brass hinge pin rivet at the pivot centre
  float dPin = length(uv - pivot) - max(0.068, 1.2 * PIXEL);

  float dMetal = min(dHousing, dLever);
  float dAll = min(dMetal, dLamp);

  // Shading & role painting: c1 hinge housing/base, c0 pivoting brass foot lever, c2 warm lamp bulb & hinge rivet
  float lampCore = 1.0 - smoothstep(0.0, lampR * 0.85, length(uv - lampPos));
  vec3 lampCol = mix(c2 * 0.88, c2 * (1.06 + 0.24 * press * min(warm, 1.4)), lampCore);
  float brassSheen = 0.84 + 0.26 * smoothstep(-0.08, 0.09, rotL.y);
  vec3 leverCol = c0 * brassSheen;
  vec3 housingCol = mix(c1 * 0.85, c2, 0.34 * press * (1.0 - smoothstep(0.1, 0.5, length(uv - lampPos))));

  float isLever = 1.0 - smoothstep(-0.015, 0.015, dLever);
  float isLamp = (1.0 - smoothstep(-0.015, 0.015, dLamp)) * (1.0 - isLever * 0.85);
  float isPin = 1.0 - smoothstep(-0.012, 0.012, dPin);

  vec3 col = mix(housingCol, lampCol, isLamp);
  col = mix(col, leverCol, isLever);
  col = mix(col, c2, isPin * 0.92);

  float lampHalo = EDGE * (0.25 + 0.44 * press * min(warm, 1.5)) * halo(max(dLamp, 0.0), 0.14);
  float metalHalo = EDGE * 0.2 * halo(max(dMetal, 0.0), 0.08);
  float a = max(fill(dAll), max(lampHalo, metalHalo));
  return vec4(inked(col, dAll * 1.2), a);
}`,
});

/** Warm pooled sustain lamp aura with sculpted radial light flutes behind the brass hinge. */
export const sustainLampPool = defineShape({
  name: 'sustain-lamp-pool',
  about: 'A warm sustain light pool behind the hinge lamp: c0 bright inner corona, c1 outer rim aura, c2 luminous filament glow.',
  params: { radius: 0.68, warmth: 1, shimmer: 0.5 },
  glsl: `vec4 shape(vec2 uv) {
  float r = length(uv);
  float ang = atan(uv.y, uv.x);
  float isSoft = step(0.05, EDGE);
  // Subtle harmonic rays in soft themes; crisp 8-flute sculpted lantern corona ring in flat themes
  float fluteAmp = mix(0.036, 0.014, isSoft);
  float flute = fluteAmp * sin(ang * 8.0 + p_shimmer * 6.2831853) * smoothstep(0.18, p_radius, r);
  float dOuter = r - (p_radius + flute);
  // Crisp concentric lantern glow ring for flat themes so the brass pedal stands out boldly
  float ringW = max(p_radius * 0.24, 1.9 * PIXEL);
  float dFlatRing = abs(r - p_radius * 0.78 - flute * 0.6) - ringW * 0.5;
  float dCore = r - p_radius * 0.34;
  float dFlatAll = min(dFlatRing, dCore);

  float midMask = 1.0 - smoothstep(-0.08, 0.16, r - p_radius * 0.54);
  float coreMask = 1.0 - smoothstep(-0.05, 0.1, dCore);
  float rayBand = 0.88 + 0.12 * cos(ang * 8.0 - p_shimmer * 6.2831853);

  vec3 softCol = mix(c1, c0 * rayBand, midMask);
  softCol = mix(softCol, c2, clamp(coreMask * (0.68 + 0.3 * min(p_warmth, 1.5)), 0.0, 1.0));

  // In flat themes, paint the crisp outer lantern corona in c0 and inner lamp heart in c2 for clean contrast against c1 housing
  vec3 flatCol = mix(c0 * rayBand, c2, 1.0 - smoothstep(-0.02, 0.02, dCore));

  float radialFall = pow(1.0 - smoothstep(0.0, p_radius, r), 1.35);
  float softA = max(fill(dOuter) * (0.24 + 0.66 * radialFall), EDGE * 0.42 * halo(max(dOuter, 0.0), 0.14));
  float flatA = fillw(dFlatAll, ringW);

  vec3 col = mix(flatCol, softCol, isSoft);
  float dInk = mix(dFlatAll, dOuter, isSoft);
  float finalA = mix(flatA, softA, isSoft);
  return vec4(inked(col, dInk * 1.15), finalA);
}`,
});
