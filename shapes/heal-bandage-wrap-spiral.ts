// Shapes for heal.bandage-wrap-spiral: wooden apothecary worktable board, turned wooden bandage spool
// with shrinking wound cotton roll, and warm healing coil-seal halo. All WGSL-portable.
import { defineShape } from '../core/define.ts';

/** Rounded wooden worktable board with subtle plank grain and inlaid accent trim under the unrolling bandage. */
export const tablePool = defineShape({
  name: 'table-pool',
  about: 'A rounded wooden apothecary worktable mat with subtle horizontal plank grain and an inlaid border.',
  params: { open: 1, gleam: 0.5 },
  thin: '',
  glsl: `vec4 shape(vec2 uv) {
  float s = max(p_open, 0.001);
  vec2 q = uv / s;
  vec2 box = abs(q) - vec2(0.84, 0.54);
  float d = length(max(box, 0.0)) + min(max(box.x, box.y), 0.0) - 0.12;
  float dInlay = abs(d + 0.085);

  // Subtle horizontal wood grain lines + soft lamp pool across the tabletop.
  float grain = 0.5 + 0.5 * sin(q.y * 28.0 + vnoise(vec2(q.x * 3.0, q.y * 6.0)) * 2.2);
  float pool = (1.0 - smoothstep(0.0, 0.95, length(q - vec2(0.18, 0.02))));
  float rimLine = stroke(dInlay, max(0.036, PIXEL * 1.1));
  // Subtle decorative apothecary corner brass studs inside the border inlay.
  vec2 qCorner = abs(q) - vec2(0.74, 0.44);
  float cornerStud = fillw(length(qCorner) - 0.055, 0.25);

  // Keep tabletop primarily deep c0 (secondary) wood so the pale cotton spiral pops cleanly on top,
  // with subtle c1 (primary) warm lamplight pool and crisp c2 (accent) inlaid border trim & corner studs.
  vec3 wood = mix(c0, c1, clamp(pool * 0.28 + grain * 0.12, 0.0, 1.0));
  vec3 col = mix(wood, c2, clamp(max(rimLine * 0.94, cornerStud * 0.92), 0.0, 1.0));

  float bodyA = EDGE > 0.2 ? fill(d) * 0.52 : fill(d);
  float rimA = rimLine * 0.85;
  float a = max(bodyA, rimA) * step(0.03, p_open);
  return vec4(inked(col, d), a);
}`,
});

/** Turned wooden bobbin spool whose wound cotton roll turns and slims as the strip unrolls. */
export const woodenSpool = defineShape({
  name: 'wooden-spool',
  about: 'An upright turned wooden spool with wooden end flanges, a center spindle peg and a cotton roll that slims as it unrolls.',
  params: { open: 1, fullness: 0.85, spin: 0 },
  thin: '',
  glsl: `vec4 shape(vec2 uv) {
  float s = max(p_open, 0.001);
  vec2 q = uv / s;

  // Wound cotton cylinder around the wooden barrel: width slims as fullness drops from 1 to 0.28.
  float rollW = mix(0.24, 0.58, clamp(p_fullness, 0.0, 1.0));
  vec2 dRollV = abs(q) - vec2(rollW, 0.44);
  float dRoll = length(max(dRollV, 0.0)) + min(max(dRollV.x, dRollV.y), 0.0) - 0.04;

  // Top and bottom turned wooden spool flanges in 3/4 perspective.
  float dTopFlange = (length((q - vec2(0.0, 0.50)) / vec2(0.70, 0.20)) - 1.0) * 0.34;
  float dBotFlange = (length((q - vec2(0.0, -0.50)) / vec2(0.72, 0.22)) - 1.0) * 0.34;
  float dFlanges = min(dTopFlange, dBotFlange);

  // Center wooden/brass spindle peg poking through the top flange.
  float dPin = (length((q - vec2(0.0, 0.55)) / vec2(0.18, 0.10)) - 1.0) * 0.18;

  float dAll = min(min(dRoll, dFlanges), dPin);

  // Cylindrical shading & turning thread grooves on the wound cotton bobbin (c1 primary + c2 core lit crest).
  float nx = clamp(q.x / max(rollW, 0.01), -1.0, 1.0);
  float nz = sqrt(max(0.0, 1.0 - nx * nx));
  float bands = 0.5 + 0.5 * sin(q.y * 24.0 + p_spin * 6.2831853);
  float rollLit = clamp(0.30 + 0.58 * nz + 0.16 * nx, 0.0, 1.0) * mix(0.84, 1.08, bands);
  vec3 cottonCol = mix(c1, c2, smoothstep(0.45, 0.90, rollLit));

  // Wooden flange shading (c0 deep turned wood, slightly warmed on lit rim).
  float woodLit = clamp(0.35 + 0.45 * (q.x + 0.5) + 0.25 * step(0.0, q.y), 0.0, 1.0);
  vec3 woodCol = mix(c0, c1, smoothstep(0.36, 0.94, woodLit) * 0.45);

  float isFlange = 1.0 - smoothstep(-0.015, 0.015, dFlanges - dRoll);
  float isPin = 1.0 - smoothstep(-0.015, 0.015, dPin - min(dFlanges, dRoll));

  vec3 col = mix(cottonCol, woodCol, isFlange);
  col = mix(col, c2, isPin);

  float solidA = fill(dAll);
  float edgeFade = 1.0 - smoothstep(0.82, 0.99, max(abs(uv.x), abs(uv.y)));
  float glowA = EDGE * 0.26 * halo(max(dAll, 0.0), 0.14) * edgeFade;
  return vec4(inked(col, dAll), max(solidA, glowA) * step(0.03, p_open));
}`,
});

/** Warm healing seal halo & delicate plus-star emblem blooming softly over the settled bandage coil. */
export const coilHalo = defineShape({
  name: 'coil-halo',
  about: 'A soft concentric healing ring and gentle plus-cross glint that blooms over the settled cotton coil.',
  params: { radius: 0.72, width: 0.09, cross: 0.34, open: 1 },
  thin: 'width',
  glsl: `vec4 shape(vec2 uv) {
  float s = max(p_open, 0.001);
  vec2 q = uv / s;
  float r = length(q);

  float dRing = abs(r - p_radius) - p_width * 0.5;
  // Gentle rounded healing plus emblem at the centre of the settled coil.
  vec2 qa = abs(q);
  float arm = max(p_cross, 0.01);
  float thick = arm * 0.30;
  float dH = length(max(qa - vec2(arm, thick), 0.0)) + min(max(qa.x - arm, qa.y - thick), 0.0) - 0.03;
  float dV = length(max(qa - vec2(thick, arm), 0.0)) + min(max(qa.x - thick, qa.y - arm), 0.0) - 0.03;
  float dCross = min(dH, dV);

  float dAll = min(dRing, dCross);
  float isCross = 1.0 - smoothstep(-0.02, 0.02, dCross - dRing);
  vec3 col = mix(c0, c2, smoothstep(p_radius * 0.5, p_radius, r) * 0.35);
  col = mix(col, c1, isCross);

  float solidA = max(fillw(dRing, 0.38), fillw(dCross, 0.40));
  float edgeFade = 1.0 - smoothstep(0.80, 0.98, length(uv));
  float haloA = EDGE * 0.52 * halo(max(dAll, 0.0), 0.22) * edgeFade;
  float a = max(solidA, haloA) * step(0.04, p_open);
  // Pure healing light emblem: no dark outline in flat themes so it reads as luminous care.
  return vec4(col, a);
}`,
});
