// Folder jostle shapes: a rounded file-folder icon with a raised tab and label, and a document sheet
// with a folded corner and text bars. WGSL-portable GLSL ES 3.00 using only the role colours c0, c1, c2.
import { defineShape } from '../core/define.ts';

/** A rounded file-folder icon: c0 front pocket, c1 back panel and raised tab, c2 rim strip, label and paper lip. */
export const folderIcon = defineShape({
  name: 'folder-icon',
  about: 'A rounded file folder with a raised left tab, shaded front pocket, accent rim strip, label pill and a paper lip peeking from the opening.',
  params: {},
  glsl: `
float sdRound2(vec2 p, vec2 halfSize, float r) {
  vec2 q = abs(p) - halfSize + vec2(r);
  return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - r;
}

vec4 shape(vec2 uv) {
  // Back panel and its raised tab on the upper left.
  float dBackPanel = sdRound2(uv - vec2(0.0, -0.08), vec2(0.86, 0.62), 0.10);
  float dTab = sdRound2(uv - vec2(-0.46, 0.68), vec2(0.39, 0.18), 0.075);
  float dBack = min(dBackPanel, dTab);

  // Front pocket covering the lower half of the folder.
  float dFront = sdRound2(uv - vec2(0.0, -0.27), vec2(0.80, 0.43), 0.095);

  // Accent rim along the mouth of the pocket, a label pill, and a paper lip above the rim.
  float dRim = sdRound2(uv - vec2(0.0, 0.075), vec2(0.70, 0.085), 0.03);
  float dLabel = sdRound2(uv - vec2(-0.16, -0.46), vec2(0.46, 0.115), 0.045);
  float dLip = sdRound2(uv - vec2(0.0, 0.205), vec2(0.58, 0.04), 0.018);

  float dSilhouette = min(dBack, dFront);
  float bodyA = fill(dSilhouette);
  float backA = fill(dBack);
  float frontA = fill(dFront);
  float rimA = fillw(dRim, 0.13) * frontA;
  float labelA = fillw(dLabel, 0.13) * frontA;
  float lipA = fillw(dLip, 0.10);

  // Gentle vertical shading keeps the flat icon readable as layered card stock.
  vec3 backCol = mix(c1 * 0.78, c1 * 1.05, smoothstep(-0.62, 0.82, uv.y));
  vec3 frontCol = mix(c0 * 0.80, c0 * 1.06, smoothstep(-0.68, 0.16, uv.y));
  vec3 col = mix(backCol, frontCol, frontA);
  col = mix(col, c2, clamp(rimA * 0.92 + labelA * 0.92 + lipA * 0.8, 0.0, 1.0));

  // Small tab highlight so the raised tab separates from the back panel.
  float dTabLine = sdRound2(uv - vec2(-0.48, 0.68), vec2(0.24, 0.034), 0.016);
  float tabLineA = fillw(dTabLine, 0.09) * backA * (1.0 - frontA);
  col = mix(col, c0, clamp(tabLineA * 0.5, 0.0, 0.6));

  // Soft outer bloom in glowing themes, capped inside the quad.
  float quadFade = (1.0 - smoothstep(0.84, 0.99, abs(uv.x))) * (1.0 - smoothstep(0.86, 0.99, abs(uv.y)));
  float bloom = EDGE * 0.34 * halo(max(dSilhouette, 0.0), 0.09) * quadFade;
  float a = max(bodyA, bloom);
  vec3 haloRgb = mix(c1, c0, 0.5);
  vec3 finalRgb = mix(haloRgb, inked(col, dSilhouette), clamp(bodyA / max(a, 0.0001), 0.0, 1.0));
  return vec4(finalRgb, a);
}`,
});

/** A document sheet: c0 paper, c1 folded corner and file-type pill, c2 text bars. */
export const fileSheet = defineShape({
  name: 'file-sheet',
  about: 'A crisp rounded document sheet with a folded top-right corner, four text bars and a small file-type pill.',
  params: {},
  glsl: `
float sdRound2(vec2 p, vec2 halfSize, float r) {
  vec2 q = abs(p) - halfSize + vec2(r);
  return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - r;
}

vec4 shape(vec2 uv) {
  // Paper body: a rounded sheet with its top-right corner clipped along a diagonal.
  float dRect = sdRound2(uv, vec2(0.68, 0.84), 0.085);
  float dCut = (uv.x + uv.y - 1.24) * 0.70710678;
  float dPaper = max(dRect, dCut);

  // Folded flap lying over the clipped corner.
  float dFlap = max(max(0.40 - uv.x, 0.56 - uv.y), dCut);
  float flapA = fillw(dFlap, 0.14);

  // Document text bars of decreasing length.
  float dLine1 = sdRound2(uv - vec2(-0.10, 0.36), vec2(0.40, 0.066), 0.03);
  float dLine2 = sdRound2(uv - vec2(-0.17, 0.11), vec2(0.33, 0.060), 0.028);
  float dLine3 = sdRound2(uv - vec2(-0.21, -0.14), vec2(0.29, 0.060), 0.028);
  float dLine4 = sdRound2(uv - vec2(-0.13, -0.39), vec2(0.37, 0.066), 0.03);
  float linesA = max(max(fillw(dLine1, 0.12), fillw(dLine2, 0.11)), max(fillw(dLine3, 0.11), fillw(dLine4, 0.12)));

  // Small file-type pill in the lower right.
  float dPill = sdRound2(uv - vec2(0.34, -0.60), vec2(0.19, 0.075), 0.035);
  float pillA = fillw(dPill, 0.10);

  // Coloured title band across the top of the sheet.
  float dHeader = sdRound2(uv - vec2(-0.10, 0.55), vec2(0.48, 0.10), 0.035);
  float headerA = fillw(dHeader, 0.13);

  float bodyA = fill(dPaper);
  vec3 col = mix(c0 * 0.86, c0 * 1.04, smoothstep(-0.84, 0.84, uv.y));
  col = mix(col, c2, clamp(linesA * 0.88 + headerA * 0.95, 0.0, 0.95));
  col = mix(col, c1, clamp(flapA * 0.95 + pillA * 0.9, 0.0, 1.0));

  float quadFade = (1.0 - smoothstep(0.82, 0.99, abs(uv.x))) * (1.0 - smoothstep(0.86, 0.99, abs(uv.y)));
  float bloom = EDGE * 0.32 * halo(max(dPaper, 0.0), 0.085) * quadFade;
  float a = max(bodyA, bloom);
  vec3 haloRgb = mix(c0, c2, 0.35);
  vec3 finalRgb = mix(haloRgb, inked(col, dPaper), clamp(bodyA / max(a, 0.0001), 0.0, 1.0));
  return vec4(finalRgb, a);
}`,
});
