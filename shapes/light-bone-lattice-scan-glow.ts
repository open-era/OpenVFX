// Shapes for light.bone-lattice-scan-glow: a clinical framed pale lattice grid with trabecular cross-accents,
// illuminated intersection nodes, and a seamlessly wrapping cool-white scanning bar with afterglow wake.
import { defineShape } from '../core/define.ts';

/**
 * Architectural scanner frame with corner registration brackets, fine ruler calibration ticks along top and bottom
 * rails, and an active scanning caret that tracks the gliding bar seamlessly across the frame.
 * c0 paints the corner brackets, c1 the main frame border & ticks, and c2 the active scan-tracking carets.
 */
export const latticeFrame = defineShape({
  name: 'lattice-frame',
  about: 'A clinical scanner frame with corner brackets, calibrated ruler ticks and a sweep-tracking caret.',
  params: { sweeps: 2, phase: 0, tail: 0.34, open: 1 },
  thin: '',
  glsl: `float lfBox(vec2 q, vec2 b, float r) {
  vec2 d = abs(q) - max(b - r, vec2(0.001));
  return length(max(d, 0.0)) + min(max(d.x, d.y), 0.0) - r;
}

vec4 shape(vec2 uv) {
  float op = clamp(p_open, 0.0, 1.0);
  if (op < 0.05) return vec4(0.0);

  vec2 boxB = vec2(0.82, 0.72) * op;
  float px = max(PIXEL, 0.7071 * length(fwidth(uv)));
  float flatW = mix(2.0, 1.0, smoothstep(0.05, 0.3, EDGE));
  float borderW = max(0.025 * flatW * op, 0.75 * px);

  // Outer sleek scanner rail.
  float dOuter = lfBox(uv, boxB, 0.045 * op);
  float dRail = abs(dOuter) - borderW * 0.5;

  // Bold corner L-brackets framing the lattice panel.
  float dCornerBox = lfBox(uv, boxB + vec2(0.032 * op), 0.05 * op);
  float cornerCut = max(abs(uv.x) - boxB.x * 0.68, abs(uv.y) - boxB.y * 0.58);
  float dBracket = max(abs(dCornerBox) - max(0.036 * flatW * op, 0.82 * px) * 0.5, -cornerCut);

  // Calibrated ruler ticks along the top and bottom outer rails.
  float gx = clamp((uv.x / max(boxB.x, 0.05)) * 0.5 + 0.5, 0.0, 1.0);
  float tickCell = abs(fract(gx * 12.0 + 0.5) - 0.5) / 12.0 * (2.0 * boxB.x);
  float dTickX = tickCell - max(0.012 * flatW * op, 0.58 * px);
  float dTickY = abs(abs(uv.y) - (boxB.y + 0.054 * op)) - max(0.028 * op, 0.68 * px);
  float dTicks = max(max(dTickX, dTickY), abs(uv.x) - boxB.x * 0.94);

  float d = min(min(dRail, dBracket), dTicks);

  // Seamless periodic scan position along x in [0, 1) to light up the frame carets and crossed ticks.
  float scanPos = fract(U * p_sweeps + p_phase);
  float behind = fract(scanPos - gx);
  float inWake = smoothstep(p_tail, 0.0, behind) * smoothstep(0.0, 0.02, behind);
  float atBar = (1.0 - smoothstep(0.0, 0.09, min(abs(gx - scanPos), 1.0 - abs(gx - scanPos))));
  float lit = clamp(max(atBar, inWake * 0.75), 0.0, 1.0);

  float isBracket = (1.0 - smoothstep(-0.01, 0.01, dBracket));
  vec3 baseCol = mix(c1, c0, isBracket);
  vec3 col = mix(baseCol, c2, lit * 0.92);

  float keep = PIXEL > 1e-4 ? step(0.65 * px, borderW) : smoothstep(0.4 * px, 1.1 * px, borderW);
  float cov = fillw(d, 0.35) * keep;
  float inkD = d * max(1.0, 0.16 / max(borderW, 1e-3));
  vec3 bodyRgb = inked(col, inkD);
  float glowA = EDGE * (0.34 + 0.45 * lit) * halo(max(d, 0.0), 0.085) * keep;
  float a = max(cov, glowA);
  return vec4(mix(col, bodyRgb, smoothstep(0.0, 0.35, cov)), a);
}`,
});

/**
 * The pale clinical bone-lattice grid: crisp orthogonal grid lines plus subtle diagonal bone-trabecular facets.
 * Each line crossed by the sweeping scan bar brightens in c2 and decays smoothly over p_tail with seamless wrapping.
 * c0 paints the resting pale lattice lines, c1 the subtle trabecular cross-strands, and c2 the scan-excited wake.
 */
export const boneLatticeGrid = defineShape({
  name: 'bone-lattice-grid',
  about: 'A pale clinical lattice grid whose crossed lines brighten behind a seamlessly wrapping scan sweep.',
  params: { cells: 6, sweeps: 2, phase: 0, tail: 0.34, open: 1 },
  thin: '',
  glsl: `float blgBox(vec2 q, vec2 b, float r) {
  vec2 d = abs(q) - max(b - r, vec2(0.001));
  return length(max(d, 0.0)) + min(max(d.x, d.y), 0.0) - r;
}

vec4 shape(vec2 uv) {
  float op = clamp(p_open, 0.0, 1.0);
  if (op < 0.05) return vec4(0.0);

  vec2 boxB = vec2(0.79, 0.69) * op;
  float dClip = blgBox(uv, boxB, 0.03 * op);
  if (dClip > 0.12) return vec4(0.0);

  float px = max(PIXEL, 0.7071 * length(fwidth(uv)));
  float flatW = mix(2.15, 1.0, smoothstep(0.05, 0.3, EDGE));
  float cols = max(3.0, floor(p_cells + 0.5));
  float rows = max(2.0, floor(cols * 0.72 + 0.5));

  vec2 g = (uv / max(boxB, vec2(0.05))) * 0.5 + 0.5;
  float cellW = (2.0 * boxB.x) / cols;
  float cellH = (2.0 * boxB.y) / rows;

  float distV = abs(fract(g.x * cols + 0.5) - 0.5) * cellW;
  float distH = abs(fract(g.y * rows + 0.5) - 0.5) * cellH;

  // Subtle diagonal trabecular cross-strands inside alternating bone cells for organic clinical lattice character.
  vec2 cellF = fract(vec2(g.x * cols, g.y * rows)) - 0.5;
  vec2 cellId = floor(vec2(g.x * cols, g.y * rows));
  float flip = mod(cellId.x + cellId.y, 2.0) < 0.5 ? 1.0 : -1.0;
  float diagDist = abs(cellF.x * cellW + flip * cellF.y * cellH) * 0.7071;

  // Periodic distance behind the scan bar so the wake wraps across the right->left edge with zero jump.
  float scanPos = fract(U * p_sweeps + p_phase);
  float behind = fract(scanPos - clamp(g.x, 0.0, 0.9999));
  float wake = smoothstep(max(p_tail, 0.05), 0.0, behind);
  float atBar = (1.0 - smoothstep(0.0, 0.08, min(abs(g.x - scanPos), 1.0 - abs(g.x - scanPos))));
  float excite = clamp(max(atBar, wake), 0.0, 1.0);
  float exciteLook = EDGE < 0.2 ? smoothstep(0.22, 0.62, excite) : excite;

  float mainW = max((0.017 + 0.014 * exciteLook) * flatW * op, 0.72 * px);
  float diagW = max((0.010 + 0.007 * exciteLook) * flatW * op, 0.58 * px);

  float dMain = min(distV, distH) - mainW * 0.5;
  float dDiag = diagDist - diagW * 0.5;
  float dGrid = max(min(dMain, dDiag), dClip);

  // Vertical columns paint c0 (primary), horizontal rows & trabecular cross-strands paint c1 (secondary),
  // and crossed lines behind the scan bar flare into c2 (accent).
  float isDiag = step(dDiag, dMain);
  float isHoriz = step(distH, distV);
  vec3 restCol = mix(c0, c1, max(isDiag, isHoriz * 0.85));
  vec3 col = mix(restCol, c2, exciteLook * (isDiag > 0.5 ? 0.55 : 0.90));

  float keep = PIXEL > 1e-4 ? step(0.55 * px, mainW) : smoothstep(0.35 * px, 1.05 * px, mainW);
  float cov = fillw(dGrid, 0.28) * keep;
  float glowA = EDGE * (0.32 + 0.52 * excite) * halo(max(dGrid, 0.0), 0.072) * keep;
  float a = max(cov, glowA);
  // Soft themes keep unlit lines calm so the brightened wake stands out; flat themes stay solid 1.0.
  float toneA = EDGE < 0.2 ? 1.0 : (0.76 + 0.24 * excite);
  return vec4(col, a * toneA);
}`,
});

/**
 * Illuminated diamond/cross joint nodes at every lattice intersection. Nodes flare bright and swell slightly when
 * crossed by the sweeping bar, then settle smoothly over the afterglow tail.
 * c0 paints the resting joints, c1 their outer collar, and c2 the bright scan-excited joint flash.
 */
export const boneLatticeNodes = defineShape({
  name: 'bone-lattice-nodes',
  about: 'Diamond lattice intersection nodes that brighten and swell as the scan bar passes across each column.',
  params: { cells: 6, sweeps: 2, phase: 0, tail: 0.34, nodeSize: 1, open: 1 },
  thin: '',
  glsl: `float blnBox(vec2 q, vec2 b, float r) {
  vec2 d = abs(q) - max(b - r, vec2(0.001));
  return length(max(d, 0.0)) + min(max(d.x, d.y), 0.0) - r;
}

vec4 shape(vec2 uv) {
  float op = clamp(p_open, 0.0, 1.0);
  if (op < 0.05) return vec4(0.0);

  vec2 boxB = vec2(0.79, 0.69) * op;
  float dClip = blnBox(uv, boxB, 0.025 * op);
  if (dClip > 0.1) return vec4(0.0);

  float px = max(PIXEL, 0.7071 * length(fwidth(uv)));
  float flatW = mix(1.55, 1.0, smoothstep(0.05, 0.3, EDGE));
  float cols = max(3.0, floor(p_cells + 0.5));
  float rows = max(2.0, floor(cols * 0.72 + 0.5));
  float cellW = (2.0 * boxB.x) / cols;
  float cellH = (2.0 * boxB.y) / rows;

  vec2 g = (uv / max(boxB, vec2(0.05))) * 0.5 + 0.5;
  vec2 local = vec2(
    (fract(g.x * cols + 0.5) - 0.5) * cellW,
    (fract(g.y * rows + 0.5) - 0.5) * cellH
  );
  // Snap node's column center to its exact lattice x so the entire node lights evenly.
  float nodeGx = clamp(floor(g.x * cols + 0.5) / cols, 0.0, 0.9999);
  float scanPos = fract(U * p_sweeps + p_phase);
  float behind = fract(scanPos - nodeGx);
  float wake = smoothstep(max(p_tail, 0.05), 0.0, behind);
  float atBar = (1.0 - smoothstep(0.0, 0.09, min(abs(nodeGx - scanPos), 1.0 - abs(nodeGx - scanPos))));
  float excite = clamp(max(atBar, wake), 0.0, 1.0);

  float r = max((0.026 + 0.026 * excite) * flatW * p_nodeSize * op, 0.76 * px);
  // Diamond node SDF.
  float dNode = (abs(local.x) + abs(local.y)) * 0.7071 - r;
  float d = max(dNode, dClip);

  vec3 col = mix(mix(c1, c0, 0.62), c2, excite * 0.95);
  float keep = PIXEL > 1e-4 ? step(0.65 * px, r) : smoothstep(0.35 * px, 1.1 * px, r);
  float cov = fillw(d, 0.30) * keep;
  float inkD = d * max(1.0, 0.16 / max(r, 1e-3));
  vec3 bodyRgb = inked(col, inkD);
  float glowA = EDGE * (0.24 + 0.68 * excite) * halo(max(d, 0.0), 0.075) * keep;
  float a = max(cov, glowA);
  return vec4(mix(col, bodyRgb, smoothstep(0.0, 0.35, cov)), a);
}`,
});

/**
 * The narrow cool-white vertical scan bar gliding left-to-right across the lattice and wrapping cleanly at the edge.
 * Soft themes draw a luminous sweeping beam with a smooth trailing light wash; flat themes draw a crisp solid scan
 * blade followed by stepped solid echo strips so toon and pixel stay 100% crisp with zero alpha dither.
 */
export const latticeScanBar = defineShape({
  name: 'lattice-scan-bar',
  about: 'A vertical cool scan bar gliding seamlessly across the lattice with an afterglow wake behind it.',
  params: { sweeps: 2, phase: 0, width: 1, tail: 0.34, open: 1 },
  thin: '',
  glsl: `float lsbBox(vec2 q, vec2 b, float r) {
  vec2 d = abs(q) - max(b - r, vec2(0.001));
  return length(max(d, 0.0)) + min(max(d.x, d.y), 0.0) - r;
}

vec4 shape(vec2 uv) {
  float op = clamp(p_open, 0.0, 1.0);
  if (op < 0.05 || p_width < 0.03) return vec4(0.0);

  vec2 boxB = vec2(0.80, 0.70) * op;
  float dClip = lsbBox(uv, boxB, 0.03 * op);
  if (dClip > 0.12) return vec4(0.0);

  float px = max(PIXEL, 0.7071 * length(fwidth(uv)));
  float flatW = mix(1.85, 1.0, smoothstep(0.05, 0.3, EDGE));
  float gx = clamp((uv.x / max(boxB.x, 0.05)) * 0.5 + 0.5, 0.0, 0.9999);
  float scanPos = fract(U * p_sweeps + p_phase);

  // Wrapped periodic distance to the leading scan bar and distance behind it along the sweep direction.
  float barDx = min(abs(gx - scanPos), 1.0 - abs(gx - scanPos)) * (2.0 * boxB.x);
  float behind = fract(scanPos - gx);
  float tailSpan = clamp(p_tail, 0.08, 0.75);

  float barHalfW = max(0.028 * flatW * p_width * op, 0.80 * px);
  float dBar = max(barDx - barHalfW, dClip);
  float insideMask = fillw(dClip, 0.25);

  if (EDGE < 0.2) {
    // Flat themes (toon/pixel): bold solid leading blade + two stepped solid afterglow echo strips behind it.
    float echo1Pos = fract(scanPos - tailSpan * 0.28);
    float echo2Pos = fract(scanPos - tailSpan * 0.62);
    float e1Dx = min(abs(gx - echo1Pos), 1.0 - abs(gx - echo1Pos)) * (2.0 * boxB.x);
    float e2Dx = min(abs(gx - echo2Pos), 1.0 - abs(gx - echo2Pos)) * (2.0 * boxB.x);
    float dE1 = max(e1Dx - max(barHalfW * 0.62, 0.70 * px), dClip + 0.02 * op);
    float dE2 = max(e2Dx - max(barHalfW * 0.38, 0.62 * px), dClip + 0.04 * op);
    float dAll = min(dBar, min(dE1, dE2));

    float isLead = step(dBar, min(dE1, dE2));
    float isE1 = step(dE1, dE2) * (1.0 - isLead);
    vec3 col = isLead > 0.5 ? mix(c1, c2, 0.72) : (isE1 > 0.5 ? c0 : c1);
    float keep = PIXEL > 1e-4 ? step(0.65 * px, barHalfW) : smoothstep(0.35 * px, 1.0 * px, barHalfW);
    float cov = fillw(dAll, 0.28) * keep;
    float inkD = dAll * max(1.0, 0.16 / max(barHalfW, 1e-3));
    return vec4(inked(col, inkD), cov);
  }

  // Soft themes (neon, mixed soft): razor-sharp luminous cool-white bar + smooth trailing afterglow wash.
  float barCov = fillw(dBar, 0.25);
  float barHalo = halo(max(dBar, 0.0), 0.08 * p_width + 0.05) * insideMask;
  float wakeAmt = pow(smoothstep(tailSpan, 0.0, behind), 1.7) * smoothstep(0.0, 0.015, behind) * insideMask;
  float vProfile = 1.0 - 0.16 * pow(abs(uv.y) / max(boxB.y, 0.05), 2.0);
  float wakeA = wakeAmt * 0.58 * vProfile;
  float a = clamp(max(barCov, max(barHalo * 0.78, wakeA)), 0.0, 1.0);
  vec3 wakeCol = mix(c0, c1, smoothstep(0.0, tailSpan, behind));
  vec3 col = mix(wakeCol, c2, clamp(barCov + barHalo * 0.65, 0.0, 1.0));
  return vec4(col, a);
}`,
});
