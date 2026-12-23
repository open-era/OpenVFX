// Custom shapes for light.sunrise-egg-cracking: a giant sky-egg shell cracking open along a jagged
// hairline horizon fracture with widening dawn light leak, and a fan of sunlit morning rays.
import { defineShape } from '../core/define.ts';

/**
 * Giant sky-egg dome split by a travelling jagged hairline horizon crack.
 * `p_progress` (0..1) drives the hairline crack left-to-right across `p_crackLen`;
 * `p_split` separates the upper shell dome subtly as `p_leak` widens the glowing light gap inside;
 * `p_close` (0..1) cleanly shrinks/dissolves the cracked shell at the end of the play.
 * Colours: c0 = sunlit shell edge & fracture lip, c1 = twilight sky-egg shell body, c2 = blazing light-leak yolk core.
 */
export const sunriseEggShell = defineShape({
  name: 'sunrise-egg-shell',
  about: 'A giant sky-egg dome splitting along a jagged hairline horizon crack with golden dawn light leaking through.',
  params: {
    progress: 0.7,
    crackLen: 1,
    leak: 1,
    split: 1,
    close: 0,
  },
  glsl: `vec4 shape(vec2 uv) {
  float flatMode = step(EDGE, 0.2);
  float s = max(1.0 - p_close * 0.92, 0.001);
  vec2 q = uv / s;

  // Jagged hairline horizon fracture curve y = crackY(x) across the equator of the sky-egg
  float j1 = 0.065 * sin(q.x * 11.5 + 0.6);
  float j2 = 0.032 * sin(q.x * 26.0 - 1.1);
  float j3 = 0.015 * cos(q.x * 47.0 + 0.4);
  float crackY = -0.04 + j1 + j2 + j3;

  // Left-to-right crack propagation along [-0.66, +0.66] scaled by p_crackLen
  float halfReach = 0.66 * clamp(p_crackLen, 0.4, 1.25);
  float xStart = -halfReach;
  float xTip = mix(xStart, halfReach, clamp(p_progress, 0.0, 1.0));
  float behindTip = smoothstep(xTip + 0.03, xTip - 0.05, q.x) * step(xStart - 0.03, q.x) * smoothstep(0.02, 0.10, p_progress);
  // Gap width widens progressively behind the travelling crack tip
  float openAmt = clamp((xTip - q.x) / max(halfReach * 1.35, 0.25), 0.0, 1.0) * behindTip;
  float gapHalf = (0.016 + 0.095 * p_leak * p_split * openAmt) * smoothstep(0.02, 0.14, p_progress);

  // Separate upper shell dome visibly upward with a playful slight tilt once the crack opens across
  float splitPhase = smoothstep(0.30, 0.96, p_progress);
  float isTop = step(crackY, q.y);
  float topLift = 0.135 * p_split * splitPhase * isTop;
  float tiltAng = -0.09 * p_split * splitPhase * isTop;
  float ct = cos(tiltAng);
  float st = sin(tiltAng);
  vec2 qRel = vec2(q.x, q.y - topLift);
  vec2 qShell = vec2(ct * qRel.x - st * qRel.y, st * qRel.x + ct * qRel.y);

  // Sculpted egg SDF strictly inside [-0.70, 0.70] x [-0.76, 0.76]: fuller base, gently tapered crown
  float taper = 1.0 - 0.20 * clamp((qShell.y + 0.55) / 1.25, 0.0, 1.0);
  vec2 eggP = vec2(qShell.x / (0.60 * taper), qShell.y / 0.68);
  float dEgg = (length(eggP) - 1.0) * 0.58 * s;

  // Distance to the jagged crack gap carved strictly behind the travelling tip (intact ahead of xTip!)
  float rawCrack = (abs(q.y - (crackY + topLift * 0.45)) - gapHalf) * s;
  float dCrackBand = max(rawCrack, max(xStart - q.x, q.x - xTip) * s);
  float dCrackCarve = mix(1.0, dCrackBand, step(0.03, p_progress));

  // Two fine branching hairline offshoots sprouting near the middle of the crack
  float branch1Y = crackY + 0.34 * max(0.0, q.x + 0.18) + 0.02 * sin(q.x * 28.0);
  float dBranch1 = max(abs(q.y - branch1Y) - 0.013, max(-0.18 - q.x, q.x - min(xTip, 0.12))) * s;
  float branch2Y = crackY - 0.30 * max(0.0, 0.26 - q.x) + 0.018 * cos(q.x * 24.0);
  float dBranch2 = max(abs(q.y - branch2Y) - 0.013, max(-0.08 - q.x, q.x - min(xTip, 0.26))) * s;
  float dBranches = min(dBranch1, dBranch2);

  // Solid shell with the widening crack gap carved out ONLY behind the crack tip
  float dShell = max(dEgg, -dCrackCarve);
  // Glowing dawn light-leak cavity inside the egg where the crack has opened
  float dLeak = max(min(dCrackCarve, dBranches), dEgg + 0.015 * s);

  float vis = step(0.06, 1.0 - p_close);
  float cShell = fillw(dShell, max(0.06 * s, 0.03)) * vis;
  float cLeak = fillw(dLeak, max(0.055 * s, 0.025)) * vis * smoothstep(0.02, 0.10, p_progress);

  // Warm rim & inner-edge bounce light shining onto the fractured shell lips
  float nearCrack = exp(-pow(max(dCrackCarve, 0.0) / max(0.18 * s, 0.03), 2.0)) * behindTip;
  float rimLight = smoothstep(-0.18 * s, 0.0, dEgg) * (0.45 + 0.55 * clamp(qShell.y + 0.5, 0.0, 1.0));

  // Soft golden bloom escaping out of the widening crack on soft themes
  float leakHalo = (1.0 - flatMode) * EDGE * (0.35 + 0.45 * p_leak) * vis
    * halo(max(dLeak, 0.0), 0.14) * smoothstep(0.03, 0.14, p_progress)
    * (1.0 - smoothstep(0.82, 0.96, max(abs(uv.x), abs(uv.y))));
  float shellHalo = (1.0 - flatMode) * EDGE * 0.22 * vis
    * halo(max(dEgg, 0.0), 0.10)
    * (1.0 - smoothstep(0.84, 0.96, max(abs(uv.x), abs(uv.y))));

  float closeFade = mix(1.0 - smoothstep(0.55, 1.0, p_close), 1.0, flatMode);
  float solid = max(cShell * mix(0.86, 1.0, flatMode), cLeak);
  float cover = max(solid * closeFade, max(leakHalo, shellHalo) * closeFade);

  // Colour: twilight sky-egg body (c1) -> sunlit rim & warm fracture edge (c0) -> blazing yolk-gold light leak (c2)
  float upperTint = mix(0.16, 0.32, isTop * behindTip);
  vec3 shellCol = mix(c1, c0, clamp(upperTint + rimLight * 0.34 + nearCrack * 0.48 * p_leak, 0.0, 0.85));
  vec3 leakCol = mix(c0, c2, clamp(0.55 + 0.45 * openAmt, 0.5, 1.0));
  vec3 col = mix(shellCol, leakCol, clamp(cLeak, 0.0, 1.0));
  col = mix(c2, col, clamp(solid, 0.0, 1.0));
  col = inked(col, min(dShell, dEgg) * 1.25);

  return vec4(col, clamp(cover, 0.0, 1.0));
}`,
});

/**
 * Radiant fan of dawn sunbeams spilling outward from the widening sky-egg fracture.
 * Strictly bounded inside radius 0.84 with smooth radial taper so zero quad clipping occurs.
 * Colours: c0 = main sunlit ray shafts, c1 = blazing center core, c2 = golden accent alternate rays.
 */
export const dawnLightFan = defineShape({
  name: 'dawn-light-fan',
  about: 'A radiant fan of dawn sunbeams spilling outward from a cracked sky-egg horizon.',
  params: {
    rays: 9,
    leak: 1,
    spin: 0,
    scale: 1,
  },
  glsl: `vec4 shape(vec2 uv) {
  float flatMode = step(EDGE, 0.2);
  float s = max(p_scale, 0.001);
  vec2 q = uv / s;
  float r = length(q);
  float ang = atan(q.y, q.x) + p_spin;

  float n = max(p_rays, 4.0);
  float sector = 6.2831853 / n;
  float idx = floor((ang + 3.14159265) / sector);
  float local = mod(ang + 3.14159265, sector) - 0.5 * sector;

  // Alternating long and medium dawn sunbeams fanning wider outward like true sunrise light shafts!
  float alt = mod(idx, 2.0);
  float rayLen = mix(0.78, 0.62, alt);
  float baseAng = sector * mix(0.24, 0.16, alt) * clamp(0.68 + 0.32 * p_leak, 0.52, 1.32);

  // Sunbeams fan wider from center toward outer edge, rounding gently near the tip
  float rNorm = clamp(r / rayLen, 0.0, 1.0);
  float widthProfile = (0.42 + 0.58 * rNorm) * (1.0 - smoothstep(0.82, 1.02, rNorm));
  float dAng = (abs(local) - baseAng * widthProfile) * max(r, 0.08);
  float dRad = max(r - rayLen, 0.06 - r);
  float dRay = max(dAng, dRad) * s;

  float vis = step(0.10, p_scale);
  float cRay = fillw(dRay, max(0.05 * s, 0.025)) * vis;
  // Soft radial falloff on soft themes; crisp sunbeam wedges on flat themes
  float radFade = mix((1.0 - smoothstep(0.24, rayLen, r)) * (0.62 + 0.34 * p_leak), 1.0, flatMode);
  float softGlow = (1.0 - flatMode) * EDGE * (0.28 + 0.24 * p_leak) * vis
    * exp(-r * 3.6)
    * (1.0 - smoothstep(0.76, 0.94, r * s));

  float cover = max(cRay * radFade, softGlow);
  vec3 rayCol = mix(c0, c2, alt * 0.88);
  rayCol = mix(c1, rayCol, smoothstep(0.10, 0.42, r));
  vec3 col = inked(rayCol, dRay * 1.4);

  return vec4(col, clamp(cover, 0.0, 1.0));
}`,
});
