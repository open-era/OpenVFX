// Shapes for light.fuselage-polish-glint: the curved riveted aluminium fuselage panel, the folded cotton buffing cloth,
// and the crisp four-point aircraft-metal specular glint. All GLSL converts cleanly to WGSL.
import { defineShape } from '../core/define.ts';

/**
 * A curved, riveted aluminium aircraft fuselage panel that brightens along three parallel horizontal tracks
 * as the folded cotton cloth buffs across it. Padded inside [-0.76, 0.76] x [-0.58, 0.58] so glow never clips.
 * c0: brushed aluminium skin (primary), c1: curved barrel shadow & lap seams (secondary), c2: mirror polish & rivets (accent).
 */
export const aluminiumPanel = defineShape({
  name: 'aluminium-panel',
  about: 'A curved riveted aluminium fuselage panel with brushed metallic barrel shading and multi-pass buff sheen.',
  params: {
    reveal: 1,
    sheen: 1,
    pass1: 0,
    pass2: 0,
    pass3: 0,
    tilt: 0,
  },
  thin: '',
  glsl: `float sdRoundBox(vec2 p, vec2 b, float r) {
  vec2 q = abs(p) - b + vec2(r);
  return length(max(q, vec2(0.0))) + min(max(q.x, q.y), 0.0) - r;
}

vec4 shape(vec2 uv) {
  float sc = clamp(p_reveal, 0.0, 1.0);
  float alive = step(0.05, sc);
  vec2 q = rot2(p_tilt) * (uv / max(sc, 0.05));

  // Gentle barrel arch along x so the panel reads unmistakably as a curved aircraft fuselage skin.
  float arch = 0.075 * (1.0 - clamp((q.x / 0.70) * (q.x / 0.70), 0.0, 1.0));
  vec2 p = vec2(q.x, q.y - arch);

  float dPanel = sdRoundBox(p, vec2(0.70, 0.44), 0.075);
  float dBevel = abs(dPanel) - max(0.022, 0.85 * PIXEL);

  // Horizontal brushed aluminium grain & cylindrical barrel reflection gradient across y (clamped non-negative before pow).
  float ny = clamp((p.y / 0.44) * 0.5 + 0.5, 0.0, 1.0);
  float barrel = pow(max(0.0, 1.0 - abs(ny * 2.0 - 1.10)), 1.4);
  float grain = 0.5 + 0.5 * sin(p.y * 46.0 + sin(p.x * 7.0) * 0.6);

  // Vertical & horizontal aircraft skin lap seams.
  float vSeam = fillw(abs(abs(p.x) - 0.34) - max(0.015, 0.8 * PIXEL), 0.04);
  float hSeam = fillw(abs(abs(p.y) - 0.32) - max(0.014, 0.8 * PIXEL), 0.04);
  float seams = clamp(vSeam + hSeam, 0.0, 1.0);

  // Crisp rows of flush aircraft rivets along upper and lower lap seams.
  float rxCell = fract((p.x + 0.64) * 6.5) - 0.5;
  float inRivX = step(abs(p.x), 0.62);
  float dRivTop = length(vec2(rxCell / 6.5, p.y - 0.372)) - max(0.024, 0.9 * PIXEL);
  float dRivBot = length(vec2(rxCell / 6.5, p.y + 0.372)) - max(0.024, 0.9 * PIXEL);
  float rivets = fillw(min(dRivTop, dRivBot), 0.045) * inRivX;

  // Three horizontal buffed sheen tracks that light up sequentially as each cloth pass glides over them.
  float b1 = (1.0 - smoothstep(0.0, 0.15, abs(p.y - 0.17))) * clamp(p_pass1, 0.0, 1.0);
  float b2 = (1.0 - smoothstep(0.0, 0.15, abs(p.y - 0.00))) * clamp(p_pass2, 0.0, 1.0);
  float b3 = (1.0 - smoothstep(0.0, 0.15, abs(p.y + 0.17))) * clamp(p_pass3, 0.0, 1.0);
  float buffGlow = clamp((b1 + b2 + b3) * clamp(p_sheen * 0.85, 0.35, 1.35), 0.0, 1.0);

  // Colour composition: rich secondary lower barrel -> primary aluminium body -> accent buffed tracks, bevel & rivets.
  vec3 col = mix(c1, c0, 0.22 + 0.56 * clamp(barrel, 0.0, 1.0) + 0.09 * grain);
  col = mix(col, c1, 0.52 * seams);
  col = mix(col, c2, clamp(0.75 * buffGlow + 0.72 * rivets + 0.48 * fillw(dBevel, 0.05), 0.0, 1.0));

  float body = fillw(dPanel, 0.05);
  float softGlow = step(0.2, EDGE) * EDGE * 0.26 * halo(max(dPanel, 0.0), 0.09);
  float a = max(body, softGlow) * alive;
  return vec4(inked(col, dPanel), a);
}`,
});

/**
 * A folded cotton buffing cloth pad pressed smoothly against the fuselage panel.
 * Padded inside [-0.70, 0.70] so glow never clips the quad border.
 * c0: folded cotton pad top (primary), c1: deep crease shadow & underside fold (secondary), c2: stitched rim & highlight (accent).
 */
export const foldedCloth = defineShape({
  name: 'folded-cloth',
  about: 'A soft folded cotton buffing cloth pad with layered pleats that glides along the metal skin.',
  params: { reveal: 1, drag: 0, dir: 1 },
  thin: '',
  glsl: `float sdRoundBox(vec2 p, vec2 b, float r) {
  vec2 q = abs(p) - b + vec2(r);
  return length(max(q, vec2(0.0))) + min(max(q.x, q.y), 0.0) - r;
}

vec4 shape(vec2 uv) {
  float sc = clamp(p_reveal, 0.0, 1.0);
  float alive = step(0.05, sc);
  vec2 q = uv / max(sc, 0.05);

  // Two distinct layered folded cotton cloth flaps tilted slightly as a technician's folded buffing pad.
  float sgn = p_dir < 0.0 ? -1.0 : 1.0;
  vec2 p = rot2(-0.14 * sgn) * vec2(q.x - q.y * 0.16 * clamp(p_drag, 0.0, 1.8) * sgn, q.y);
  float dBase = sdRoundBox(p - vec2(0.03 * sgn, -0.07), vec2(0.50, 0.28), 0.11);
  float dTop = sdRoundBox(p - vec2(-0.05 * sgn, 0.08), vec2(0.44, 0.24), 0.10);
  float dAll = min(dBase, dTop);

  // Clear pressed diagonal fabric pleat creases & stitched fold seam.
  float crease1 = fillw(abs(p.y - (0.09 + 0.05 * sin(p.x * 4.2))) - max(0.024, 0.85 * PIXEL), 0.05);
  float crease2 = fillw(abs(p.y - (-0.05 + 0.04 * cos(p.x * 4.6))) - max(0.022, 0.85 * PIXEL), 0.05);
  float seamEdge = fillw(abs(dTop) - max(0.028, 0.9 * PIXEL), 0.05);

  float onTop = fillw(dTop, 0.045);
  vec3 baseCol = mix(c1, c2, 0.36);
  vec3 topCol = mix(c0, c2, 0.20 + 0.22 * smoothstep(-0.22, 0.28, p.y));
  topCol = mix(topCol, c1, 0.45 * clamp(crease1 + crease2 * 0.65, 0.0, 1.0));
  vec3 col = mix(baseCol, topCol, onTop);
  col = mix(col, c1, 0.48 * seamEdge);

  float body = fillw(dAll, 0.05);
  float softGlow = step(0.2, EDGE) * EDGE * 0.28 * halo(max(dAll, 0.0), 0.09);
  float a = max(body, softGlow) * alive;
  return vec4(inked(col, dAll), a);
}`,
});

/**
 * A crisp four-point specular aircraft-metal star glint flaring along a buffed sheen trail.
 * Padded inside r <= 0.68 so soft glow never clips the quad border.
 * c0: hot star core (core or primary), c1: needle rays (accent), c2: diamond halo ring (primary).
 */
export const polishGlint = defineShape({
  name: 'polish-glint',
  about: 'A sharp four-point specular star glint flaring across freshly buffed aluminium.',
  params: { radius: 0.64, width: 0.11, rot: 0 },
  thin: '',
  glsl: `vec4 shape(vec2 uv) {
  float rad = clamp(p_radius, 0.0, 0.66);
  float minVis = mix(0.08, 0.02, step(0.2, EDGE));
  float alive = step(minVis, rad);
  float w = max(p_width, 0.90 * PIXEL);

  vec2 q = abs(rot2(p_rot) * uv);
  // Tapered horizontal (long) and vertical (crisp) specular star needles.
  float rx = rad;
  float ry = rad * 0.86;
  float wx = w * 0.58 * (1.0 - 0.78 * clamp(q.x / max(rx, 0.01), 0.0, 1.0));
  float wy = w * 0.58 * (1.0 - 0.78 * clamp(q.y / max(ry, 0.01), 0.0, 1.0));
  float dH = max(q.x - rx, q.y - wx);
  float dV = max(q.y - ry, q.x - wy);
  float dCore = length(q) - rad * 0.24;
  float dAll = min(min(dH, dV), dCore);

  float rN = length(q) / max(rad, 0.05);
  vec3 col = mix(c0, c1, smoothstep(0.12, 0.62, rN));
  col = mix(col, c2, 0.35 * smoothstep(0.55, 1.0, rN));

  float body = fillw(dAll, max(w * 1.8, 0.05));
  float softGlow = step(0.2, EDGE) * EDGE * 0.48 * halo(max(dAll, 0.0), 0.09);
  float a = max(body, softGlow) * alive;
  float inkD = dAll * max(1.0, 0.13 / max(w * 1.4, 1e-4));
  return vec4(inked(col, inkD), a);
}`,
});
