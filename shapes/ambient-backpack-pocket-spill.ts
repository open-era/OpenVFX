// Custom shapes for ambient.backpack-pocket-spill: a parting staggered-tooth rucksack zipper and a metallic pull tab.
import { defineShape } from '../core/define.ts';

/**
 * A rucksack zipper running horizontally across [-0.72..+0.72]: zipped shut to the right of `p_open`, parting into
 * staggered metal teeth and a wide Y-shaped pocket opening to the left, with a metallic release flash chasing the slider.
 * All geometry and halos stay comfortably inside [-0.76..0.76] so quad borders never clip.
 */
export const zipperTrack = defineShape({
  name: 'zipper-track',
  about: 'A parting rucksack zipper with staggered metal teeth that flash as they unhook behind the slider. c0 metal teeth & rails, c1 release flash, c2 pocket fabric trim.',
  params: { open: 0.5, teeth: 12, spread: 0.42, flash: 1, bloom: 0.8 },
  glsl: `vec4 shape(vec2 uv) {
  float halfL = 0.70;
  float sliderX = mix(-halfL, halfL, clamp(p_open, 0.0, 1.0));
  float teeth = clamp(floor(p_teeth + 0.5), 5.0, 22.0);
  float sp = clamp(p_spread, 0.14, 0.56);

  // Behind the slider (uv.x < sliderX), the two zipper halves curve smoothly apart into a Y-shaped opening.
  float behind = clamp((sliderX - uv.x) / max(halfL * 1.4, 0.1), 0.0, 1.0);
  float splitY = sp * pow(behind, 0.78);

  // Symmetrical distance to the upper/lower parted zipper tape rails.
  float ay = abs(uv.y);
  float xBound = abs(uv.x) - halfL;
  float tapeThick = max(0.055, 0.85 * PIXEL);
  float dTape = max(abs(ay - (splitY + 0.055)) - tapeThick * 0.5, xBound);

  // Staggered interlocking metal teeth along the inner edge of both rails.
  float pitch = (2.0 * halfL) / teeth;
  float tx = (uv.x + halfL) / pitch;
  float rowSign = step(0.0, uv.y) * 2.0 - 1.0;
  // Upper and lower teeth stagger by half a pitch so they interlock cleanly when zipped.
  float shift = 0.25 * rowSign;
  float cellX = (fract(tx + shift) - 0.5) * pitch;
  float toothW = pitch * 0.28;
  float toothH = 0.052;
  float toothY = splitY + 0.022;
  vec2 tp = vec2(abs(cellX) - toothW, abs(ay - toothY) - toothH * 0.5);
  float dTooth = length(max(tp, 0.0)) + min(max(tp.x, tp.y), 0.0) - 0.008;
  dTooth = max(dTooth, xBound + 0.02);

  // Soft open-pocket interior fill visible between the parted zipper rails behind the slider.
  // Keep flat themes strictly solid (1.0 or 0.0) so toon/pixel never show translucent paint.
  float isSoft = step(0.2, EDGE);
  float inGap = step(uv.x, sliderX) * step(-halfL, uv.x) * mix(step(ay, splitY), smoothstep(splitY + 0.02, splitY - 0.04, ay), isSoft);
  float dInterior = max(ay - max(splitY - 0.01, 0.0), max(-halfL - uv.x, uv.x - sliderX));

  float dMetal = min(dTape, dTooth);
  float metalA = fillw(dMetal, 0.16);
  float gapFade = mix(step(0.05, splitY), smoothstep(0.02, 0.12, splitY) * 0.42, isSoft);
  float gapA = fillw(dInterior, 0.2) * gapFade;
  float haloA = EDGE * 0.48 * p_bloom * halo(max(dMetal, 0.0), 0.09);
  float a = max(max(metalA, haloA), gapA * inGap);

  // Bright release flash wave chasing right behind the pull slider as each tooth unhooks.
  float distToSlider = abs(uv.x - (sliderX - 0.04));
  float flashWave = exp(-distToSlider * (9.5 / max(p_flash, 0.3))) * clamp(p_flash, 0.25, 1.9);
  float isTooth = (1.0 - smoothstep(-0.015, 0.015, dTooth));
  float isTape = (1.0 - smoothstep(-0.015, 0.015, dTape)) * (1.0 - isTooth * 0.7);

  vec3 col = mix(c2, c0, clamp(isTooth + isTape * 0.45, 0.0, 1.0));
  col = mix(col, c1, clamp(flashWave * (0.55 + 0.45 * isTooth), 0.0, 1.0));
  float dOutline = min(dMetal, mix(10.0, dInterior, step(0.06, splitY)));
  float inkD = dOutline * max(1.0, 0.10 / max(tapeThick, 0.015));
  return vec4(inked(col, inkD), a);
}`,
});

/**
 * A metallic zipper slider and dangling teardrop pull tab that rides along the zipper seam.
 * All geometry and halo stay inside [-0.74..0.74] so quad borders never clip.
 */
export const pullTab = defineShape({
  name: 'pull-tab',
  about: 'A metallic rucksack zipper slider with an elongated slotted pull tab. c0 tab body, c1 metallic rim glint, c2 slider block.',
  params: { swing: 0, bloom: 0.8 },
  glsl: `float sdRoundedBox(vec2 p, vec2 b, float r) {
  vec2 q = abs(p) - b + vec2(r);
  return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - r;
}

vec4 shape(vec2 uv) {
  // Compact wedge slider block sitting right on the zipper track at (0, 0).
  float dSlider = sdRoundedBox(uv - vec2(0.08, 0.0), vec2(0.24, 0.19), 0.055);

  // Elongated slotted pull tab hanging cleanly from the slider and swinging with p_swing.
  float ca = cos(p_swing);
  float sa = sin(p_swing);
  vec2 tp = uv - vec2(-0.04, 0.0);
  vec2 rtp = vec2(ca * tp.x + sa * tp.y, -sa * tp.x + ca * tp.y);
  float dTabOuter = sdRoundedBox(rtp - vec2(-0.30, 0.0), vec2(0.36, 0.17), 0.10);
  // Slotted finger hole punched inside the pull tab.
  float dHole = sdRoundedBox(rtp - vec2(-0.38, 0.0), vec2(0.16, 0.06), 0.038);
  float dTab = max(dTabOuter, -dHole);

  float d = min(dSlider, dTab);
  float a = max(fillw(d, 0.18), EDGE * 0.48 * p_bloom * halo(max(d, 0.0), 0.10));

  float isSlider = (1.0 - smoothstep(-0.015, 0.015, dSlider));
  float sheen = (1.0 - smoothstep(0.0, 0.16, abs(uv.y - 0.06)));
  vec3 col = mix(c0, c2, isSlider * 0.85);
  col = mix(col, c1, sheen * 0.58);
  return vec4(inked(col, d), a);
}`,
});
