import { defineShape } from '../core/define.ts';

/** A riverbank burrow mouth: an earthen lip round a luminous opening, with an otter peeking out. */
export const burrowMouth = defineShape({
  name: 'burrow-mouth',
  about: 'A rounded earthen burrow mouth with a glowing interior, lit lip and an otter peering out.',
  params: { open: 0.8, rim: 0.16, head: 1, eyes: 1, phase: 0 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 q = uv * vec2(1.0, 1.13);
  float ang = atan(q.y, q.x);
  float lip = 0.68 + 0.05 * sin(3.0 * ang + p_phase) + 0.03 * sin(5.0 * ang - p_phase * 1.7 + 0.6);
  float e = length(q);
  float inside = e - lip;
  float rimW = max(p_rim, 0.05);
  float rimD = max(inside, 0.0) - rimW;
  float open = clamp(p_open, 0.0, 1.0);
  // Glowing den: accent light around, hot core toward the depths, slow bands of glow.
  float depth = clamp(-inside / max(lip, 0.05), 0.0, 1.0);
  float band = 0.5 + 0.5 * sin(e * 24.0 - T * 2.2 + p_phase + 0.8 * sin(ang * 3.0));
  vec3 lit = mix(c1, c2, clamp(smoothstep(0.35, 1.0, depth) * 0.85 + 0.12 * band * (0.4 + 0.6 * depth), 0.0, 0.92));
  vec3 inner = mix(c0 * 0.6, lit, 0.15 + 0.85 * open);
  inner = mix(inner, c2, 0.55 * open * (1.0 - smoothstep(0.0, 0.14, -inside)));
  // Otter peeking from the glow: dark head and ears, a lighter muzzle, two bright eyes.
  float show = clamp(p_head, 0.0, 1.6) * smoothstep(0.2, 0.8, open);
  vec2 hp = q - vec2(0.0, -0.14);
  float hd = length(hp * vec2(1.12, 1.0)) - 0.40;
  float earL = length(q - vec2(-0.26, 0.16)) - 0.085;
  float earR = length(q - vec2(0.26, 0.16)) - 0.085;
  float headD = min(hd, min(earL, earR));
  float inHead = clamp(fillw(headD, 0.4) * show, 0.0, 1.0);
  inner = mix(inner, c0 * 0.38, inHead * 0.95);
  float muz = length((q - vec2(0.0, -0.26)) * vec2(1.35, 1.0)) - 0.16;
  inner = mix(inner, mix(c0, c1, 0.28), clamp(fillw(muz, 0.18) * show, 0.0, 1.0) * 0.75);
  float eyeOn = smoothstep(0.25, 0.75, open) * clamp(p_eyes, 0.0, 1.0);
  float eyeR = 0.062 * (0.65 + 0.35 * clamp(p_eyes, 0.0, 1.5));
  float eyeL = length((q - vec2(-0.14, 0.03)) * vec2(1.0, 1.25)) - eyeR;
  float eyeRt = length((q - vec2(0.14, 0.03)) * vec2(1.0, 1.25)) - eyeR;
  float eyeD = min(eyeL, eyeRt);
  float eye = fillw(eyeD, 0.09) * eyeOn;
  inner = mix(inner, c2, clamp(eye + 0.38 * eyeOn * halo(max(eyeD, 0.0), 0.12), 0.0, 1.0));
  // Earthen lip around the mouth, lit from inside once open.
  float rimE = max(e - lip, 0.0);
  float tex = 0.88 + 0.12 * sin(ang * 13.0 + p_phase * 5.0) * sin(ang * 21.0 - p_phase * 3.0);
  vec3 rimCol = mix(c0, c1, 0.18 + 0.32 * (rimE / rimW));
  rimCol = mix(rimCol, c2, 0.45 * open * smoothstep(rimW * 0.8, 0.0, rimE));
  rimCol = mix(c0, rimCol, tex);
  float aIn = fill(inside);
  float aRim = fill(rimD) * fill(-inside);
  vec3 col = mix(rimCol, inner, aIn);
  float a = max(aIn, aRim);
  col = inked(col, rimD);
  float outer = 0.0;
  if (EDGE > 0.2) outer = 0.35 * open * halo(max(rimD, 0.0), 0.12);
  col = mix(col, c1, outer);
  a = max(a, outer * (1.0 - a));
  return vec4(col, a);
}`,
});

/** Warm light spilling out of the burrow mouth across the ground. */
export const burrowSpill = defineShape({
  name: 'burrow-spill',
  about: 'A pool of warm light fanning from the burrow mouth across the floor, soft in soft styles and stepped in flat ones.',
  params: { strength: 0.9, core: 0.22, power: 2.1 },
  glsl: `vec4 shape(vec2 uv) {
  float r = length(uv * vec2(0.95, 1.22));
  float hot = length((uv - vec2(0.0, 0.42)) * vec2(1.55, 1.0));
  float k = clamp(p_strength, 0.0, 1.6);
  if (EDGE <= 0.2) {
    float d = (r - 0.94) * 0.5;
    vec3 col = c0;
    if (r < 0.68) col = c1;
    if (r < 0.42 || hot < 0.48) col = c2;
    return vec4(inked(col, d), fill(d));
  }
  float x = clamp(max(0.84 * clamp(1.0 - r, 0.0, 1.0), clamp(1.0 - hot, 0.0, 1.0)), 0.0, 1.0);
  float a = pow(x, max(p_power, 0.4)) * k;
  vec3 col = mix(c0, c1, smoothstep(0.08, 0.5, x));
  col = mix(col, c2, smoothstep(0.5 + 0.1 * p_core, 0.94, x));
  return vec4(col, a);
}`,
});
