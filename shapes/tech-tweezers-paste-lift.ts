// Shapes for tech.tweezers-paste-lift: the PCB solder pad the paste rests on, a flat painted paste speck and
// tweezer blade for Canvas hosts, and the bright silver glint at the pinch.
import { defineShape } from '../core/define.ts';

/** Rounded solder pad on a board patch: mask frame, brushed copper pad and bright rim. Lies on the floor. */
export const pastePad = defineShape({
  name: 'paste-pad',
  about: 'A rounded PCB pad on a solder-mask board patch, brushed metal with a bright rim.',
  params: { sheen: 1 },
  glsl: `vec4 shape(vec2 uv) {
  // board patch, solder-mask window and copper pad, all rounded rectangles
  vec2 b = abs(uv) - vec2(0.67, 0.56);
  float dBoard = length(max(b, 0.0)) + min(max(b.x, b.y), 0.0) - 0.16;
  vec2 m = abs(uv) - vec2(0.5, 0.37);
  float dMask = length(max(m, 0.0)) + min(max(m.x, m.y), 0.0) - 0.1;
  vec2 p = abs(uv) - vec2(0.34, 0.22);
  float dPad = length(max(p, 0.0)) + min(max(p.x, p.y), 0.0) - 0.065;
  float brush = 0.5 + 0.5 * sin(uv.y * 30.0 + sin(uv.x * 3.4 + SEED * 6.2831853) * 1.3);
  float sheen = clamp(p_sheen, 0.0, 2.0);
  vec3 board = mix(c0, c2, 0.18);
  vec3 mask = mix(c0, c1, 0.32);
  vec3 metal = mix(mix(c1, c0, 0.34), c2, (0.12 + 0.5 * brush) * sheen * 0.8);
  float rimD = abs(dPad) - 0.028;
  vec3 col = mix(board, mask, fill(dMask));
  col = mix(col, metal, fill(dPad));
  col = mix(col, c2, fill(rimD) * 0.55 * sheen);
  float a = fill(dBoard);
  return vec4(inked(col, dBoard), a);
}`,
});

/** Painted solder-paste lump for Canvas hosts: a shaded dome wider than it is tall (uv spans -1..1). */
export const pasteSpeck = defineShape({
  name: 'paste-speck',
  about: 'A squat metallic solder-paste blob with a hot sheen, for flat shapes.',
  params: {},
  glsl: `vec4 shape(vec2 uv) {
  vec2 q = vec2(uv.x / 0.95, uv.y / 0.4);
  float d = (length(q) - 1.0) * 0.4;
  float lite = (1.0 - smoothstep(-0.5, 0.4, uv.y));
  vec3 col = mix(c1, c0, lite);
  float hl = max(0.0, 1.0 - length((uv - vec2(-0.26, 0.14)) / vec2(0.34, 0.14)));
  col = mix(col, c2, hl * 0.8);
  return vec4(inked(col, d), fillw(d, 0.5));
}`,
});

/** Painted steel blade for Canvas hosts: pointed tip at uv.y -1, flat back at uv.y +1. */
export const tweezerBlade = defineShape({
  name: 'tweezer-blade',
  about: 'A slim tapered steel tweezer blade with a brushed sheen edge.',
  params: { sheen: 1 },
  glsl: `vec4 shape(vec2 uv) {
  float t = clamp((uv.y + 1.0) * 0.5, 0.0, 1.0);
  // the quad is 0.12 wide against 1 tall, so the blade fills most of its width at the back
  float w = 0.05 + 0.66 * pow(t, 0.72);
  float d = max(abs(uv.x) - w, abs(uv.y) - 1.0);
  float across = clamp(uv.x / (w + 0.004) * 0.5 + 0.5, 0.0, 1.0);
  float sheen = 0.5 + 0.5 * sin(uv.y * 9.0 + 0.6);
  vec3 col = mix(c0, c1, 0.2 + 0.75 * across);
  col = mix(col, c2, smoothstep(0.6, 0.98, across) * (0.4 + 0.35 * sheen) * clamp(p_sheen * 2.0, 0.0, 1.0));
  return vec4(inked(col, d), fillw(d, 0.16));
}`,
});

/** A sharp four-point silver sparkle with a hot core: the glint of the jaws closing on solder paste. */
export const silverGlint = defineShape({
  name: 'silver-glint',
  about: 'A four-point sparkle with a hot core, for a brief metallic glint.',
  params: { reach: 0.8, core: 0.16, sharp: 10 },
  glsl: `vec4 shape(vec2 uv) {
  float r = length(uv);
  float ang = atan(uv.y, uv.x);
  // four-point star in polar form: long thin arms along the two axes, bounded by p_reach
  float edge = p_reach * pow(abs(cos(2.0 * ang)), p_sharp);
  float dStar = r - min(edge, 0.97);
  float dCore = r - p_core;
  float d = min(dStar, dCore);
  float a = max(fillw(d, 0.16), EDGE * 0.45 * halo(max(d, 0.0), 0.06));
  vec3 col = mix(c1, c0, fillw(dCore, 0.2));
  return vec4(col, a);
}`,
});
