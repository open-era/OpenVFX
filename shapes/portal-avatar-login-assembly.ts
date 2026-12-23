// Shapes for portal.avatar-login-assembly (Login gate frame rise):
// 1. loginPortalField: luminous inner doorway veil with vertical scanlines & lock-in top-down illumination sweep.
// 2. waitingAvatarSilhouette: heroic standing avatar silhouette built from vertical wireframe pixel columns behind the gate.
// 3. loginGateFrame: tall rectangular lobby gate frame drawing up from the floor with bold stiles, glowing inner edge & locking top bar.
//
// All shapes keep generous inner margin inside [-1, 1] with soft border guards so halos never clip against quad edges.
import { defineShape } from '../core/define.ts';

/**
 * Luminous inner doorway field inside the login gate frame, turning softly bright once the top bar locks into place.
 * c0 = glowing vertical scanline veil (primary), c1 = deep lobby portal backing (secondary), c2 = top-bar lock wash & edge sheen (accent).
 */
export const loginPortalField = defineShape({
  name: 'login-portal-field',
  about:
    'The rectangular inner portal field of a login gate that illuminates from the top bar downward with soft vertical digital scanlines.',
  params: {
    /** Inner doorway half-width in uv space. */
    halfW: 0.56,
    /** Inner doorway half-height in uv space. */
    halfH: 0.70,
    /** Top-to-bottom illumination reveal progress (0..1). */
    lit: 0,
    /** Brightness & scanline contrast multiplier. */
    strength: 1,
    /** Glowing edge intensity multiplier. */
    glow: 1,
    /** Closing/opening scale envelope 0..1. */
    open: 1,
    /** 1 for flat/opaque styles (fx.look.solid > 0), 0 for soft styles. */
    solid: 0,
  },
  thin: '',
  glsl: `
float lgBox(vec2 p, vec2 b, float r) {
  vec2 q = abs(p) - b + vec2(r);
  return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - r;
}

vec4 shape(vec2 uv) {
  float open = clamp(p_open, 0.0, 1.0);
  float lit = clamp(p_lit, 0.0, 1.0);
  if (open <= 0.02 || lit <= 0.015) return vec4(0.0);

  float S = clamp(p_solid, 0.0, 1.0);
  float str = clamp(p_strength, 0.25, 1.8);
  float gMul = clamp(p_glow, 0.2, 2.0);

  float hw = max(0.06, p_halfW * open);
  float hh = max(0.08, p_halfH * open);

  // Reveal downward from the top lintel bar as soon as the frame locks into place!
  float topY = hh;
  float revealBot = mix(topY - 0.04, -hh, lit);
  float midY = (topY + revealBot) * 0.5;
  float curHH = max(0.02, (topY - revealBot) * 0.5);

  float dField = lgBox(vec2(uv.x, uv.y - midY), vec2(hw, curHH), 0.018 * open);
  if (dField > 0.20) return vec4(0.0);

  float mask = fill(dField) * smoothstep(0.02, 0.14, open) * smoothstep(0.015, 0.14, lit);

  // Subtle vertical scanline & horizontal data-grid shimmer across the inner doorway veil.
  float vScan = 0.5 + 0.5 * sin(uv.x * 42.0);
  float hScan = 0.5 + 0.5 * sin(uv.y * 28.0 - U * 6.2831853);
  float ny = clamp((uv.y + hh) / max(2.0 * hh, 0.08), 0.0, 1.0);
  float sweepWave = exp(-pow(abs((uv.y - revealBot) * 7.0), 2.0)) * (1.0 - smoothstep(0.85, 1.0, lit));
  float rimDist = max(0.0, -dField);
  float innerRim = exp(-rimDist * 9.5) * (0.45 + 0.35 * gMul);

  // Soft translucent veil in soft themes; clean stepped doorway gradient in flat themes so the avatar pops crisply.
  vec3 softCol = mix(c1, c0, clamp(0.28 + 0.44 * ny + 0.18 * vScan * str, 0.0, 0.92));
  softCol = mix(softCol, c2, clamp(innerRim * 0.55 + sweepWave * 0.85 + hScan * 0.14 * str, 0.0, 0.95));

  vec3 flatCol = mix(c1, c0, clamp(0.22 + 0.42 * smoothstep(0.18, 0.86, ny), 0.0, 0.72));
  flatCol = mix(flatCol, c2, clamp(0.32 * smoothstep(0.42, 0.92, ny) + sweepWave * 0.85 + (1.0 - smoothstep(0.0, 0.11, rimDist)) * 0.58, 0.0, 0.90));

  float edgeGuard = (1.0 - smoothstep(0.72, 0.96, abs(uv.x))) * (1.0 - smoothstep(0.76, 0.96, abs(uv.y)));
  float softAlpha = mask * clamp((0.36 + 0.28 * str) * (0.72 + 0.28 * vScan) + innerRim * 0.35, 0.18, 0.86) * edgeGuard;

  vec3 finalRgb = mix(softCol, flatCol, S);
  float finalAlpha = mix(softAlpha, mask, S);
  return vec4(finalRgb, clamp(finalAlpha, 0.0, 1.0));
}
`,
});

/**
 * Heroic standing avatar silhouette composed of vertical pixel-column wireframe bars waiting behind the login gate.
 * c0 = illuminated avatar wireframe columns (primary), c1 = inner shadow core (secondary), c2 = rim-lit shoulders, visor & head highlight (accent).
 */
export const waitingAvatarSilhouette = defineShape({
  name: 'waiting-avatar-silhouette',
  about:
    'A poised standing avatar silhouette sliced into vertical wireframe data columns waiting calmly behind the login gate.',
  params: {
    /** Figure horizontal scale factor inside uv space. */
    width: 0.46,
    /** Figure vertical scale factor inside uv space. */
    height: 0.66,
    /** Number of vertical wireframe pixel columns across the figure (4..11). */
    columns: 7,
    /** Materialisation & exit envelope 0..1. */
    open: 1,
    /** Glow intensity on rim & column tops. */
    glow: 1,
    /** 1 for flat/opaque styles (fx.look.solid > 0), 0 for soft styles. */
    solid: 0,
  },
  thin: '',
  glsl: `
float avCap(vec2 p, vec2 a, vec2 b, float r) {
  vec2 pa = p - a;
  vec2 ba = b - a;
  float h = clamp(dot(pa, ba) / max(dot(ba, ba), 1e-4), 0.0, 1.0);
  return length(pa - ba * h) - r;
}

float avBox(vec2 p, vec2 b, float r) {
  vec2 q = abs(p) - b + vec2(r);
  return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - r;
}

vec4 shape(vec2 uv) {
  float open = clamp(p_open, 0.0, 1.0);
  if (open <= 0.025) return vec4(0.0);

  float S = clamp(p_solid, 0.0, 1.0);
  float w = max(0.14, p_width);
  float h = max(0.22, p_height);
  float cols = clamp(floor(p_columns + 0.5), 4.0, 11.0);
  float gMul = clamp(p_glow, 0.2, 2.0);

  // Place feet firmly at the gate sill (uv.y = -h) and normalise figure coords to fy in [-1, 1], fx in [-1, 1].
  float botY = -h;
  float curH = h * (0.28 + 0.72 * open);
  vec2 q = vec2(uv.x / w, (uv.y - (botY + curH)) / max(curH, 0.05));

  // Heroic poised standing humanoid avatar silhouette:
  float dHead = length(vec2(q.x * 1.08, (q.y - 0.68) * 1.0)) - 0.24;
  float dNeck = avBox(vec2(q.x, q.y - 0.43), vec2(0.11, 0.08), 0.02);
  // Broad athletic shoulders tapering cleanly to waist.
  float torsoW = mix(0.26, 0.48, clamp((q.y + 0.12) / 0.48, 0.0, 1.0));
  float dTorso = avBox(vec2(q.x, q.y - 0.14), vec2(torsoW, 0.28), 0.08);
  // Poised arms at sides.
  float dArms = avCap(vec2(abs(q.x), q.y), vec2(0.46, 0.30), vec2(0.54, -0.22), 0.105);
  // Solid twin standing legs anchored to threshold floor.
  float dLegs = avCap(vec2(abs(q.x), q.y), vec2(0.17, -0.08), vec2(0.20, -0.92), 0.125);

  float dFig = min(min(min(dHead, dNeck), dTorso), min(dArms, dLegs));
  float dUv = dFig * min(w, h);
  if (dUv > 0.20) return vec4(0.0);

  // Vertical wireframe pixel columns slicing across the standing figure!
  float colCoord = (q.x + 1.0) * 0.5 * cols;
  float colFract = fract(colCoord);
  float colCell = floor(colCoord);
  float colTone = 0.65 + 0.35 * hash21(vec2(colCell + 3.1, 7.4));
  float colBar = smoothstep(0.10, 0.24, colFract) * (1.0 - smoothstep(0.76, 0.90, colFract));
  float segBand = 0.78 + 0.22 * smoothstep(0.15, 0.35, fract((q.y + 1.0) * 5.0 - U * 0.8));

  // Sleek glowing visor band across the avatar head & chest core node.
  float dVisor = avBox(vec2(q.x, q.y - 0.70), vec2(0.18, 0.042), 0.015);
  float visorFill = fillw(dVisor * min(w, h), 0.12);
  float dCore = avBox(vec2(q.x, q.y - 0.20), vec2(0.12, 0.055), 0.015);
  float coreFill = fillw(dCore * min(w, h), 0.12);

  float figMask = fillw(dUv, 0.14) * smoothstep(0.025, 0.18, open);
  float rim = stroke(dUv, 0.020) * smoothstep(-0.2, 0.75, q.y);

  // Colour composition: vivid wireframe columns + glowing visor/shoulders in accent (c2) so avatar pops over portalField!
  vec3 baseCol = mix(c1, c0, clamp(0.36 + 0.60 * colBar * colTone * segBand, 0.0, 0.95));
  baseCol = mix(baseCol, c2, clamp(rim * (0.65 + 0.35 * gMul) + visorFill * 0.92 + coreFill * 0.78 + smoothstep(0.55, 0.95, q.y) * 0.24 * colBar, 0.0, 0.98));

  float edgeGuard = (1.0 - smoothstep(0.72, 0.96, abs(uv.x))) * (1.0 - smoothstep(0.74, 0.96, abs(uv.y)));
  float softHalo = (1.0 - S) * EDGE * 0.38 * gMul * halo(max(dUv, 0.0), 0.10) * edgeGuard * open;

  // Light-weight crisp ink outline in flat themes so limbs & wireframe stay bright and legible.
  vec3 flatCol = inked(baseCol, dUv * 1.45);
  vec3 finalRgb = mix(mix(c2, baseCol, clamp(figMask * 1.1, 0.0, 1.0)), flatCol, S);
  float softAlpha = max(figMask * (0.62 + 0.36 * colBar) * open, softHalo);
  float flatAlpha = figMask;

  return vec4(finalRgb, clamp(mix(softAlpha, flatAlpha, S), 0.0, 1.0));
}
`,
});

/**
 * Tall rectangular lobby gate frame drawing up from the floor with a thin glowing inner line & locking top bar.
 * c0 = architectural gate chassis (secondary), c1 = thin luminous inner edge line (primary), c2 = top-bar lock flash & corner latches (core / accent).
 */
export const loginGateFrame = defineShape({
  name: 'login-gate-frame',
  about:
    'A tall rectangular doorway frame that draws upward from the floor, locks its top lintel bar into place, and glows along a thin inner edge line.',
  params: {
    /** Outer frame half-width in uv space. */
    halfW: 0.64,
    /** Outer frame half-height in uv space. */
    halfH: 0.74,
    /** Frame stile thickness in uv units. */
    thick: 0.082,
    /** Rising stiles progress from floor to top (0..1). */
    rise: 1,
    /** Top horizontal bar lock-in progress from outer corners to centre (0..1). */
    topLock: 1,
    /** Brief lock flash intensity when the top bar snaps shut (0..1). */
    lockFlash: 0,
    /** Luminous edge glow strength. */
    glow: 1,
    /** Closing scale envelope 0..1. */
    open: 1,
    /** 1 for flat/opaque styles (fx.look.solid > 0), 0 for soft styles. */
    solid: 0,
  },
  thin: 'thick',
  glsl: `
float gfBox(vec2 p, vec2 b, float r) {
  vec2 q = abs(p) - b + vec2(r);
  return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - r;
}

vec4 shape(vec2 uv) {
  float open = clamp(p_open, 0.0, 1.0);
  float rise = clamp(p_rise, 0.0, 1.0);
  if (open <= 0.025 || rise <= 0.01) return vec4(0.0);

  float S = clamp(p_solid, 0.0, 1.0);
  float topLock = clamp(p_topLock, 0.0, 1.0);
  float lFlash = clamp(p_lockFlash, 0.0, 1.0);
  float gMul = clamp(p_glow, 0.2, 2.0);

  float hw = max(0.14, p_halfW * mix(0.45, 1.0, open));
  float hh = max(0.18, p_halfH * open);
  float th = clamp(p_thick, 0.036, 0.16) * open;
  float botY = -hh;
  float curTop = mix(botY + th, hh, rise);

  // 1. Bottom lobby threshold sill bar anchored at y = -hh.
  float dSill = gfBox(vec2(uv.x, uv.y - (botY + th * 0.5)), vec2(hw + th * 0.65, th * 0.54), 0.014 * open);

  // 2. Twin vertical left & right gate stiles drawing cleanly upward from botY to curTop!
  float stileMidY = (botY + curTop) * 0.5;
  float stileHH = max(0.01, (curTop - botY) * 0.5);
  float stileX = hw - th * 0.5;
  float dStiles = gfBox(vec2(abs(uv.x) - stileX, uv.y - stileMidY), vec2(th * 0.56, stileHH), 0.012 * open);

  // 3. Top lintel header bar closing symmetrically inward from both top corners to lock dead-centre!
  float dTop = 10.0;
  if (topLock > 0.01) {
    float segLen = hw * topLock;
    float segCenter = hw - segLen * 0.5;
    dTop = gfBox(vec2(abs(uv.x) - segCenter, uv.y - (hh - th * 0.52)), vec2(segLen * 0.52, th * 0.60), 0.012 * open);
  }

  // 4. Crisp upper corner latch brackets once stiles reach the top.
  float dCorners = 10.0;
  if (rise > 0.85) {
    float cVis = smoothstep(0.85, 1.0, rise);
    dCorners = gfBox(vec2(abs(uv.x) - (hw - th * 0.35), uv.y - (hh - th * 0.45)), vec2(th * 0.84 * cVis, th * 0.84 * cVis), 0.014 * open);
  }

  float dFrame = min(min(dSill, dStiles), min(dTop, dCorners));
  if (dFrame > 0.24) return vec4(0.0);

  float body = fillw(dFrame, 0.14) * smoothstep(0.025, 0.12, open);

  // Thin luminous cyan/primary inner edge line running crisply along the inner perimeter of the rising frame!
  float innerX = hw - th * 0.96;
  float dInnerStile = gfBox(vec2(abs(uv.x) - innerX, uv.y - stileMidY), vec2(th * 0.28, stileHH), 0.006);
  float dInnerTop = topLock > 0.01
    ? gfBox(vec2(abs(uv.x) - (hw - hw * topLock * 0.5), uv.y - (hh - th * 0.96)), vec2(hw * topLock * 0.5, th * 0.28), 0.006)
    : 10.0;
  float dInnerSill = gfBox(vec2(uv.x, uv.y - (botY + th * 0.92)), vec2(innerX, th * 0.22), 0.006);
  float dEdgeLine = min(min(dInnerStile, dInnerTop), dInnerSill);
  float edgeLineFill = fillw(dEdgeLine, 0.12);

  // Centre top-bar lock flash spark when both halves snap shut at (0, hh - th * 0.5).
  float dLockPoint = length(vec2(uv.x * 0.7, uv.y - (hh - th * 0.55)));
  float lockBloom = lFlash * exp(-dLockPoint * 6.5);

  vec3 col = c0;
  col = mix(col, c1, clamp(edgeLineFill * 0.94 + 0.22 * step(dCorners, 0.01), 0.0, 0.96));
  col = mix(col, c2, clamp(lockBloom * 1.2 + edgeLineFill * (0.30 + 0.45 * lFlash), 0.0, 0.98));

  float edgeGuard = (1.0 - smoothstep(0.72, 0.96, abs(uv.x))) * (1.0 - smoothstep(0.76, 0.96, abs(uv.y)));
  float lineHalo = (1.0 - S) * EDGE * clamp(0.48 + 0.42 * gMul, 0.2, 1.0) * halo(max(dEdgeLine, 0.0), 0.13) * edgeGuard;
  float lockHalo = (1.0 - S) * EDGE * lFlash * 0.95 * halo(max(dLockPoint - 0.03, 0.0), 0.22) * edgeGuard;

  // Light-weight outline scaling keeps tall stiles bright and legible in toon without turning solid black.
  vec3 flatCol = inked(col, dFrame * 1.35);
  vec3 finalRgb = mix(mix(c1, col, clamp(body * 1.1, 0.0, 1.0)), flatCol, S);
  float finalAlpha = mix(max(body, max(lineHalo, lockHalo)), body, S);

  return vec4(finalRgb, clamp(finalAlpha, 0.0, 1.0));
}
`,
});
