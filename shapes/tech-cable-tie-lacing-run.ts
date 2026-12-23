// Shapes for tech.cable-tie-lacing-run: slotted nylon locking head and advancing strap-tip chevron glint.
import { defineShape } from '../core/define.ts';

/** Rounded rectangular cable-tie locking head with a recessed threading slot and glowing ratchet pawl bar. */
export const tieHead = defineShape({
  name: 'tie-head',
  about: 'A beveled cable-tie locking collar: c0 housing body, c1 raised bezel and ratchet pawl, c2 lit threading slot.',
  params: { w: 0.62, h: 0.48, corner: 0.11, slotH: 0.15, glowSlot: 0.5, pawlPulse: 0 },
  glsl: `vec4 shape(vec2 uv) {
  // Rounded box SDF for the outer nylon collar housing (padded inside -1..1 so halos stay off quad borders)
  vec2 b = vec2(p_w, p_h) - vec2(p_corner);
  vec2 q = abs(uv) - b;
  float dOuter = length(max(q, vec2(0.0))) + min(max(q.x, q.y), 0.0) - p_corner;

  // Inner beveled recessed face
  vec2 bIn = max(vec2(p_w * 0.78, p_h * 0.74) - vec2(p_corner * 0.65), vec2(0.02));
  vec2 qIn = abs(uv) - bIn;
  float dInner = length(max(qIn, vec2(0.0))) + min(max(qIn.x, qIn.y), 0.0) - p_corner * 0.65;

  // Horizontal threading slot passing through the collar
  vec2 slotB = vec2(p_w * 1.02, max(p_slotH, 1.2 * PIXEL));
  vec2 qSlot = abs(uv) - slotB;
  float dSlot = length(max(qSlot, vec2(0.0))) + min(max(qSlot.x, qSlot.y), 0.0);

  // Subtle recessed shadow channel hugging the slot walls for crisp mechanical contrast
  vec2 wallB = vec2(p_w * 0.96, max(p_slotH * 1.45, 2.0 * PIXEL));
  vec2 qWall = abs(uv) - wallB;
  float dWall = length(max(qWall, vec2(0.0))) + min(max(qWall.x, qWall.y), 0.0);

  // Ratchet pawl catch tooth seated directly above the slot centre
  vec2 pawlPos = uv - vec2(p_w * 0.14, p_slotH * 1.55);
  vec2 qPawl = abs(pawlPos) - vec2(p_w * 0.28, max(p_slotH * 0.52, 0.95 * PIXEL));
  float dPawl = length(max(qPawl, vec2(0.0))) + min(max(qPawl.x, qPawl.y), 0.0);

  // Colour zones: c0 outer collar housing, c1 beveled inner face, c2 illuminated threading slot and pawl glint
  float isBevel = 1.0 - smoothstep(-0.02, 0.02, dInner);
  float isWall = 1.0 - smoothstep(-0.02, 0.02, dWall);
  float isSlot = 1.0 - smoothstep(-0.02, 0.02, dSlot);
  float isPawl = 1.0 - smoothstep(-0.02, 0.02, dPawl);

  vec3 col = mix(c0, c1, isBevel * 0.55);
  col = mix(col, c0 * 0.62, isWall * 0.65);
  vec3 slotCol = mix(c2, c1, 0.15 + 0.35 * p_pawlPulse);
  col = mix(col, slotCol, isSlot * clamp(0.72 + 0.28 * p_glowSlot, 0.0, 1.0));
  col = mix(col, c2, isPawl * (0.55 + 0.45 * p_pawlPulse));

  // Crisp contained exterior halo on soft themes (zero clipping at quad border)
  float slotGlow = EDGE * 0.42 * p_glowSlot * halo(max(dSlot, 0.0), 0.16) * (1.0 - smoothstep(0.14, 0.36, max(dOuter, 0.0)));
  float bodyGlow = EDGE * 0.26 * halo(max(dOuter, 0.0), 0.13);
  float a = max(fill(dOuter), max(slotGlow, bodyGlow));
  return vec4(inked(col, dOuter), a);
}`,
});

/** Pointed directional glint riding the advancing tapered tip of the cable tie. */
export const tipSpark = defineShape({
  name: 'tip-spark',
  about: 'A sleek pointed chevron glint marking the strap tip: c0 wings, c1 hot core, c2 trailing accent.',
  params: { rx: 0.56, ry: 0.34 },
  glsl: `vec4 shape(vec2 uv) {
  // Asymmetric arrow-diamond pointed toward +x
  float stretch = uv.x > 0.0 ? p_rx : p_rx * 0.72;
  vec2 p = vec2(uv.x / max(stretch, 0.02), uv.y / max(p_ry, 0.02));
  float d = (abs(p.x) + abs(p.y) - 1.0) * min(p_rx, p_ry) * 0.72;
  float r = length(p);
  float coreMix = 1.0 - smoothstep(0.08, 0.62, r);
  float tailMix = (1.0 - smoothstep(-0.75, 0.1, p.x));
  vec3 col = mix(c0, c2, tailMix * 0.65);
  col = mix(col, c1, coreMix);
  float a = max(fillw(d, min(p_rx, p_ry)), EDGE * 0.62 * halo(max(d, 0.0), 0.14));
  return vec4(inked(col, d), a);
}`,
});

/** Recessed illuminated threading slot and pulsing ratchet pawl inlay for the 3D cable-tie head. */
export const tieSlot = defineShape({
  name: 'tie-slot',
  about: 'A glowing threading slot and ratchet pawl bar seated inside the collar housing: c0 recess frame, c1 slot bevel, c2 lit slot and pawl.',
  params: { w: 0.62, h: 0.48, slotH: 0.15, glowSlot: 0.5, pawlPulse: 0 },
  glsl: `vec4 shape(vec2 uv) {
  // Subtle recessed inner bevel band framing the threading channel
  vec2 bIn = vec2(p_w * 0.78, p_h * 0.74);
  vec2 qIn = abs(uv) - bIn;
  float dBevel = length(max(qIn, vec2(0.0))) + min(max(qIn.x, qIn.y), 0.0);

  // Horizontal threading slot passing through the collar
  vec2 slotB = vec2(p_w * 1.0, max(p_slotH, 1.2 * PIXEL));
  vec2 qSlot = abs(uv) - slotB;
  float dSlot = length(max(qSlot, vec2(0.0))) + min(max(qSlot.x, qSlot.y), 0.0);

  // Darkened channel walls hugging the slot
  vec2 wallB = vec2(p_w * 0.96, max(p_slotH * 1.48, 2.0 * PIXEL));
  vec2 qWall = abs(uv) - wallB;
  float dWall = length(max(qWall, vec2(0.0))) + min(max(qWall.x, qWall.y), 0.0);

  // Ratchet pawl catch tooth seated directly above the slot centre
  vec2 pawlPos = uv - vec2(p_w * 0.14, p_slotH * 1.55);
  vec2 qPawl = abs(pawlPos) - vec2(p_w * 0.28, max(p_slotH * 0.52, 0.95 * PIXEL));
  float dPawl = length(max(qPawl, vec2(0.0))) + min(max(qPawl.x, qPawl.y), 0.0);

  float isBevel = fill(dBevel);
  float isWall = fill(dWall);
  float isSlot = fill(dSlot);
  float isPawl = fill(dPawl);

  float a = max(max(isSlot, isPawl), max(isWall * 0.72, isBevel * 0.28));
  vec3 col = mix(c1 * 0.72, c0 * 0.55, isWall);
  vec3 slotCol = mix(c2, c1, 0.15 + 0.35 * p_pawlPulse);
  col = mix(col, slotCol, isSlot * clamp(0.75 + 0.25 * p_glowSlot, 0.0, 1.0));
  col = mix(col, c2, isPawl * (0.62 + 0.38 * p_pawlPulse));
  return vec4(col, a);
}`,
});

/** Slotted 3D cable-tie locking collar housing (124 points, 244 triangles, right/away/up; slot centred at up = 0). */
const tieHeadRawPositions = [-0.5,-0.266,0.008,-0.5,-0.266,0.782,-0.5,0.266,0.008,-0.5,0.266,0.782,-0.476,-0.306,0,-0.476,-0.306,0.79,-0.476,-0.266,0.008,-0.476,-0.266,0.782,-0.476,0.266,0.008,-0.476,0.266,0.782,-0.476,0.306,0,-0.476,0.306,0.79,-0.298,-0.306,0,-0.298,-0.306,0.766,-0.298,-0.306,0.79,-0.298,-0.266,0.008,-0.298,-0.266,0.766,-0.298,-0.266,0.782,-0.298,0.266,0.008,-0.298,0.266,0.766,-0.298,0.266,0.782,-0.298,0.306,0,-0.298,0.306,0.756,-0.298,0.306,0.766,-0.298,0.306,0.79,0.298,-0.306,0.756,0.298,-0.306,0.766,0.298,0.306,0.766,0.298,-0.306,0,0.298,-0.306,0.79,0.298,-0.266,0.008,0.298,-0.266,0.766,0.298,-0.266,0.782,0.298,0.266,0.008,0.298,0.266,0.766,0.298,0.266,0.782,0.298,0.306,0,0.298,0.306,0.79,0.476,-0.306,0,0.476,-0.306,0.79,0.476,-0.266,0.008,0.476,-0.266,0.782,0.476,0.266,0.008,0.476,0.266,0.782,0.476,0.306,0,0.476,0.306,0.79,0.5,-0.266,0.008,0.5,-0.266,0.782,0.5,0.266,0.008,0.5,0.266,0.782,-0.298,-0.306,0.024,-0.298,-0.306,0.035,-0.298,-0.266,0.024,-0.298,0.266,0.024,-0.298,0.306,0.024,0.298,-0.306,0.024,0.298,0.306,0.024,0.298,-0.266,0.024,0.298,0.266,0.024,0.298,0.306,0.035,-0.073,-0.177,0.782,-0.073,-0.177,0.815,-0.073,0.177,0.782,-0.073,0.177,0.815,0.202,-0.177,0.782,0.202,-0.177,0.815,0.202,0.177,0.782,0.202,0.177,0.815,-0.5,-0.266,0.274,-0.5,-0.266,0.516,-0.5,0.065,0.274,-0.5,0.065,0.516,-0.476,-0.306,0.274,-0.476,-0.306,0.516,-0.476,-0.266,0.274,-0.476,-0.266,0.516,0.476,-0.306,0.274,0.476,-0.306,0.516,0.476,-0.266,0.274,0.476,-0.266,0.516,0.5,0.065,0.274,0.5,0.065,0.516,0.5,-0.266,0.274,0.5,-0.266,0.516,-0.355,-0.306,0.185,-0.355,-0.306,0.274,-0.355,-0.306,0.516,-0.355,-0.306,0.605,-0.355,-0.242,0.185,-0.355,-0.242,0.274,-0.355,-0.242,0.516,-0.355,-0.242,0.605,-0.298,-0.306,0.185,-0.298,-0.306,0.605,0.298,-0.306,0.185,0.298,-0.306,0.605,0.355,-0.306,0.185,0.355,-0.306,0.274,0.355,-0.306,0.516,0.355,-0.306,0.605,0.355,-0.242,0.185,0.355,-0.242,0.274,0.355,-0.242,0.516,0.355,-0.242,0.605,-0.355,0.242,0.185,-0.355,0.242,0.605,-0.355,0.306,0.185,-0.355,0.306,0.605,-0.298,0.306,0.185,-0.298,0.306,0.605,0.298,0.306,0.185,0.298,0.306,0.605,0.355,0.242,0.185,0.355,0.242,0.605,0.355,0.306,0.185,0.355,0.306,0.605,-0.048,0.065,0.516,-0.048,-0.089,0.5,-0.048,-0.089,0.516,-0.048,0.065,0.5,0.177,0.065,0.516,0.177,-0.089,0.5,0.177,-0.089,0.516,0.177,0.065,0.5];
export const tieHeadGeometry = {
  kind: 'custom' as const,
  positions: tieHeadRawPositions.map((v, i) => (i % 3 === 2 ? Number((v - 0.395).toFixed(3)) : v)),
  indices: [2,8,6,2,9,8,4,8,10,5,11,9,5,24,11,8,9,10,11,24,23,13,26,16,14,20,24,13,16,17,20,19,23,20,23,24,23,19,27,16,26,31,16,31,32,19,34,27,19,35,34,26,39,29,34,35,27,29,32,26,29,37,32,29,45,37,29,39,45,26,32,31,35,37,27,40,44,42,40,42,48,41,43,45,41,49,43,42,45,43,42,43,49,4,10,12,12,50,4,10,21,12,12,15,50,12,18,15,12,21,18,50,52,55,50,15,52,15,18,30,15,30,52,21,54,18,18,53,33,18,33,30,54,53,18,54,56,53,52,57,55,52,30,57,53,58,33,53,56,58,55,30,28,56,36,33,28,30,36,28,36,44,28,44,38,55,57,30,30,33,36,33,58,56,36,56,44,14,17,20,16,32,17,17,60,20,17,32,60,19,20,35,20,60,62,20,62,35,60,63,62,61,63,60,61,67,63,61,60,65,61,65,67,63,67,62,62,67,66,62,66,35,60,64,65,60,32,64,65,64,67,64,66,67,64,35,66,64,32,35,32,37,35,0,68,70,0,70,2,0,2,6,0,6,68,69,1,71,1,3,71,1,9,3,1,69,7,1,7,9,70,71,3,70,3,2,2,3,9,69,75,7,68,6,74,4,72,6,4,6,8,73,5,7,5,9,7,5,14,24,72,74,6,73,7,75,13,17,14,38,44,40,39,41,45,40,46,78,40,48,46,41,79,47,41,47,49,42,49,48,78,46,82,79,83,47,80,46,48,81,47,83,81,49,47,80,48,49,46,80,82,68,74,70,69,71,75,70,74,89,70,89,80,4,84,72,84,85,72,4,51,84,4,50,51,72,85,74,86,87,73,73,75,86,87,5,73,5,87,13,5,13,14,74,85,89,75,90,86,84,88,85,87,86,91,86,90,91,85,88,89,88,84,92,88,92,100,88,100,89,91,93,87,91,103,93,91,90,103,84,51,92,87,93,13,50,55,51,55,94,51,13,93,25,13,25,26,93,95,25,93,103,95,94,92,51,92,94,100,55,28,38,38,96,55,25,39,26,95,99,25,95,103,99,99,39,25,89,100,101,89,101,80,94,96,100,96,94,55,96,38,76,96,97,100,96,76,97,98,77,99,99,103,98,99,77,39,97,76,78,98,79,77,97,101,100,97,78,101,98,103,102,98,102,79,101,78,80,38,40,76,76,40,78,77,41,39,77,79,41,78,82,80,79,81,83,9,11,10,10,11,106,106,54,10,11,107,106,11,22,107,11,23,22,104,106,105,104,105,113,104,108,106,104,112,108,104,113,112,105,106,107,105,107,109,105,109,113,107,22,109,54,21,10,106,108,54,54,108,59,54,59,56,22,23,27,27,111,22,108,110,59,108,112,110,111,109,22,109,111,113,56,59,44,27,37,45,45,115,27,110,114,59,111,115,113,115,111,27,110,112,114,114,44,59,112,113,114,113,115,114,114,45,44,114,115,45,42,44,45,70,119,71,70,80,119,71,90,75,71,118,90,71,116,118,71,119,116,90,118,102,90,102,103,116,117,118,116,119,117,117,121,118,117,119,121,119,80,123,118,121,122,118,122,102,119,123,121,120,123,81,121,120,122,121,123,120,122,120,81,122,81,102,123,80,81,102,81,79,80,49,81],
};
