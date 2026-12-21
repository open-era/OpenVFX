// Shapes for ambient.harpsichord-jack-plucks: a slender wooden harpsichord jack rising straight up through
// its hopper with a pale glowing tip outline, pausing at the top with a soft shimmer, and falling back.
import { defineShape } from '../core/define.ts';

/** Carved wooden hopper register rail with a central vertical guide slot and twin felt bushing collars. */
export const harpsichordHopper = defineShape({
  name: 'harpsichord-hopper',
  about:
    'A horizontal harpsichord hopper guide rail: c0 carved wood rail, c1 chamfer bevel and slot recess, ' +
    'c2 felt bushing collars flanking the central guide slot.',
  params: {
    /** Half-width of the rail in uv units. */
    halfW: 0.82,
    /** Half-height of the rail in uv units. */
    halfH: 0.36,
    /** Half-width of the central vertical jack guide slot in uv units. */
    slotW: 0.14,
    /** Reveal scale 0..1 for crisp flat-theme open/close without dithering. */
    reveal: 1,
    /** 1 for flat/solid themes, 0 for soft themes. */
    solid: 0,
  },
  glsl: `
vec4 shape(vec2 uv) {
  float S = clamp(p_solid, 0.0, 1.0);
  float rev = clamp(p_reveal, 0.0, 1.0);
  float px = max(PIXEL, 0.7071 * length(fwidth(uv)));
  float hw = p_halfW * rev;
  float hh = p_halfH * rev;
  float on = step(mix(0.004, 1.6 * px, S), min(hw, hh));

  // Main horizontal wooden hopper block with gentle rounded corners.
  vec2 qBox = abs(uv) - vec2(max(hw - 0.06, 0.001), max(hh - 0.06, 0.001));
  float dRail = length(max(qBox, 0.0)) + min(max(qBox.x, qBox.y), 0.0) - 0.06;

  // Slightly raised upper guide lip collar around the central slot.
  float lipW = min(hw * 0.65, p_slotW * 2.25 * rev);
  vec2 qLip = abs(uv - vec2(0.0, hh * 0.78)) - vec2(max(lipW, 0.001), max(hh * 0.28, 0.001));
  float dLip = length(max(qLip, 0.0)) + min(max(qLip.x, qLip.y), 0.0);

  float dBody = min(dRail, dLip);
  float bodyA = max(fill(dBody), (1.0 - S) * EDGE * 0.28 * halo(max(dBody, 0.0), 0.08)) * on;

  // Subtle horizontal wood-grain bands and top-edge highlight bevel.
  float grain = 0.5 + 0.5 * sin(uv.y * 28.0 + sin(uv.x * 7.0) * 0.8);
  float topBevel = smoothstep(hh * 0.1, hh * 0.85, uv.y);
  vec3 woodCol = mix(c0, c1, clamp(topBevel * 0.42 + grain * 0.14 * (1.0 - 0.5 * S), 0.0, 0.65));

  // Twin felt bushing pads flanking the vertical jack slot on the upper mouth.
  float sw = max(p_slotW * rev, 0.02);
  vec2 qPad = abs(vec2(abs(uv.x) - sw * 1.48, uv.y - hh * 0.55)) - vec2(sw * 0.44, hh * 0.52);
  float dPad = length(max(qPad, 0.0)) + min(max(qPad.x, qPad.y), 0.0);
  float padMask = fillw(dPad, 0.22) * on;

  // Central recessed guide slot opening (c1 shaded slightly deeper inside the mouth).
  vec2 qSlot = abs(uv - vec2(0.0, hh * 0.15)) - vec2(sw * 0.92, hh * 0.95);
  float dSlot = length(max(qSlot, 0.0)) + min(max(qSlot.x, qSlot.y), 0.0);
  float slotMask = fillw(dSlot, 0.18) * on;

  vec3 col = mix(woodCol, c2, padMask * 0.92);
  col = mix(col, c1 * 0.52, slotMask * 0.72);

  return vec4(inked(col, dBody), clamp(bodyA, 0.0, 1.0));
}`,
});

/** Taut horizontal harpsichord string wire with standing-wave pluck vibration at apex. */
export const harpsichordString = defineShape({
  name: 'harpsichord-string',
  about:
    'A taut horizontal harpsichord wire: c0 bronze string, c1 bright pluck highlight at centre, c2 warm glow. ' +
    'Vibrates gently with a standing wave when the jack plucks past.',
  params: {
    /** Half-length of the visible wire span in uv units. */
    span: 0.88,
    /** Full wire thickness in uv units (thinned to 0 cleanly in flat themes). */
    width: 0.06,
    /** Standing-wave vibration amplitude in uv units. */
    vib: 0,
    /** Vibration phase in radians. */
    phase: 0,
    /** 1 for flat/solid themes, 0 for soft themes. */
    solid: 0,
  },
  thin: 'width',
  glsl: `
vec4 shape(vec2 uv) {
  float S = clamp(p_solid, 0.0, 1.0);
  float px = max(PIXEL, 0.7071 * length(fwidth(uv)));
  float w = p_width * 0.5;
  float cutoff = mix(1.15 * px, 0.36 * PIXEL, step(0.001, PIXEL));
  float on = step(mix(1e-4, cutoff, S), w);

  float xn = clamp(uv.x / max(p_span, 0.01), -1.0, 1.0);
  // Fundamental standing-wave displacement, pinned at both ends (-span..+span).
  float env = cos(xn * 1.5707963);
  float waveY = env * env * p_vib * sin(p_phase);
  float dy = abs(uv.y - waveY);
  float endCap = abs(uv.x) - p_span;
  float drawW = max(w, 0.68 * PIXEL * S);
  float d = max(dy - drawW, endCap);

  float bodyA = fillw(d, 0.16);
  float endTaper = 1.0 - smoothstep(0.66, 1.0, abs(xn));
  float glowA = (1.0 - S) * EDGE * 0.52 * halo(max(d, 0.0), drawW * 3.2 + 0.035) * (0.35 + 0.65 * env) * endTaper;
  float a = max(bodyA * mix(endTaper * 0.85 + 0.15, 1.0, S), glowA) * on;

  // Center of the string brightens toward c1 during pluck vibration, edges hold c0/c2.
  float hot = env * env * clamp(0.35 + abs(p_vib) * 3.5, 0.0, 1.0);
  vec3 col = mix(c0, c2, 0.35 * (1.0 - env));
  col = mix(col, c1, hot * (0.72 - 0.18 * S));
  return vec4(col, clamp(a, 0.0, 1.0));
}`,
});

/** Rising slender wooden harpsichord jack with bevelled crown, pivoted plectrum tongue and felt damper pad. */
export const harpsichordJackBody = defineShape({
  name: 'harpsichord-jack-body',
  about:
    'A thin upright wooden harpsichord jack emerging through its hopper slot: c0 carved wood shaft, ' +
    'c1 woodgrain shading and tongue recess, c2 plectrum quill and upper felt damper flag.',
  params: {
    /** Half-width of the jack shaft in uv units. */
    halfW: 0.14,
    /** Y position of the jack top tip in uv units (-1..1). */
    tipY: 0.45,
    /** Full shaft length in uv units below tipY. */
    length: 1.1,
    /** Lower clip boundary in uv units (the hopper slot mouth) so the jack rises cleanly out of the hopper. */
    clipY: -0.58,
    /** 1 for flat/solid themes, 0 for soft themes. */
    solid: 0,
  },
  glsl: `
vec4 shape(vec2 uv) {
  float S = clamp(p_solid, 0.0, 1.0);
  float px = max(PIXEL, 0.7071 * length(fwidth(uv)));
  float hw = max(p_halfW, 0.01);
  float len = max(p_length, 0.05);
  float cy = p_tipY - len * 0.5;

  // Clip cleanly at the hopper mouth so the shaft rises straight out of the slot.
  float visibleH = p_tipY - p_clipY;
  float on = step(mix(0.01, 2.0 * px, S), visibleH);
  float clipMask = mix(smoothstep(p_clipY - 0.015, p_clipY + 0.015, uv.y), step(p_clipY, uv.y), S) * on;

  // Main slender wooden shaft with slightly tapered/crowned tip.
  vec2 qShaft = abs(uv - vec2(0.0, cy)) - vec2(max(hw - 0.025, 0.001), max(len * 0.5 - 0.025, 0.001));
  float dShaft = length(max(qShaft, 0.0)) + min(max(qShaft.x, qShaft.y), 0.0) - 0.025;

  // Small angled quill/leather plectrum protruding from upper-right shoulder near the tip.
  vec2 pPos = uv - vec2(hw * 1.45, p_tipY - hw * 1.15);
  vec2 pRot = rot2(0.26) * pPos;
  vec2 qPlec = abs(pRot) - vec2(hw * 0.95, hw * 0.24);
  float dPlec = length(max(qPlec, 0.0)) + min(max(qPlec.x, qPlec.y), 0.0);

  // Small felt damper flag tucked on the upper-left edge near the crown.
  vec2 dPos = uv - vec2(-hw * 1.12, p_tipY - hw * 0.95);
  vec2 qDamp = abs(dPos) - vec2(hw * 0.42, hw * 0.62);
  float dDamp = length(max(qDamp, 0.0)) + min(max(qDamp.x, qDamp.y), 0.0);

  float dAll = min(dShaft, min(dPlec, dDamp));
  float a = max(fill(dAll), (1.0 - S) * EDGE * 0.26 * halo(max(dAll, 0.0), 0.05)) * clipMask;

  // Vertical woodgrain shading and inner tongue slot mortise detail.
  float sideShade = smoothstep(-hw, hw, uv.x);
  float grain = 0.5 + 0.5 * sin(uv.x * 38.0);
  vec3 shaftCol = mix(c0, c1, clamp(sideShade * 0.45 + grain * 0.12 * (1.0 - 0.5 * S), 0.0, 0.62));

  // Inner pivoted tongue slot cutout near the upper shaft.
  vec2 qTongue = abs(uv - vec2(0.0, p_tipY - hw * 1.45)) - vec2(hw * 0.42, hw * 0.88);
  float dTongue = length(max(qTongue, 0.0)) + min(max(qTongue.x, qTongue.y), 0.0);
  float tongueMask = fillw(dTongue, 0.16);
  shaftCol = mix(shaftCol, c1, tongueMask * 0.58);

  // Highlight plectrum and damper flag in c2 so the mechanical parts read clearly.
  float trimMask = max(fillw(dPlec, 0.16), fillw(dDamp, 0.16));
  vec3 col = mix(shaftCol, c2, trimMask * 0.94);

  // Keep ink outline crisp and proportional on the slender shaft.
  float inkD = dAll * max(1.0, 0.11 / max(hw, 0.02));
  return vec4(inked(col, inkD), clamp(a, 0.0, 1.0));
}`,
});

/** Pale luminous outline tracing the tip and plectrum crown of the rising jack, fading as it falls back. */
export const harpsichordTipOutline = defineShape({
  name: 'harpsichord-tip-outline',
  about:
    'A pale luminous outline around the upper tip and plectrum of the rising harpsichord jack: ' +
    'c0 pale outline core, c1 rim halo tint, c2 plectrum edge accent. Thins cleanly away as the jack falls.',
  params: {
    /** Half-width matching the jack shaft in uv units. */
    halfW: 0.14,
    /** Y position of the jack tip in uv units. */
    tipY: 0.45,
    /** Outline stroke thickness in uv units (thinned to 0 as the jack starts to fall back). */
    width: 0.045,
    /** Lower clip boundary (hopper slot mouth). */
    clipY: -0.58,
    /** Apex shimmer pulse boost 0..1. */
    pulse: 0,
    /** 1 for flat/solid themes, 0 for soft themes. */
    solid: 0,
  },
  thin: 'width',
  glsl: `
vec4 shape(vec2 uv) {
  float S = clamp(p_solid, 0.0, 1.0);
  float px = max(PIXEL, 0.7071 * length(fwidth(uv)));
  float w = p_width * 0.5;
  float cutoff = mix(1.10 * px, 0.34 * PIXEL, step(0.001, PIXEL));
  float on = step(mix(1e-4, cutoff, S), w);

  float hw = max(p_halfW, 0.01);
  // Tip cap height covers the upper crown and tongue shoulder of the jack.
  float capH = hw * 2.55;
  float cy = p_tipY - capH * 0.5;
  vec2 qCap = abs(uv - vec2(0.0, cy)) - vec2(max(hw - 0.025, 0.001), max(capH * 0.5 - 0.025, 0.001));
  float dCap = length(max(qCap, 0.0)) + min(max(qCap.x, qCap.y), 0.0) - 0.025;

  // Include the protruding plectrum tip in the pale silhouette outline.
  vec2 pPos = uv - vec2(hw * 1.45, p_tipY - hw * 1.15);
  vec2 pRot = rot2(0.26) * pPos;
  vec2 qPlec = abs(pRot) - vec2(hw * 0.95, hw * 0.24);
  float dPlec = length(max(qPlec, 0.0)) + min(max(qPlec.x, qPlec.y), 0.0);

  float dTip = min(dCap, dPlec);
  float drawW = max(w, 0.68 * PIXEL * S);
  float dRing = abs(dTip) - drawW;

  // Fade the outline smoothly down the lower edge of the tip cap so it crowns the tip gracefully.
  float capFade = mix(smoothstep(p_tipY - capH * 1.05, p_tipY - capH * 0.35, uv.y), step(p_tipY - capH * 0.92, uv.y), S);
  float clipMask = mix(smoothstep(p_clipY - 0.015, p_clipY + 0.015, uv.y), step(p_clipY, uv.y), S);

  float strokeA = fillw(dRing, 0.16);
  float glowA = (1.0 - S) * EDGE * (0.62 + 0.35 * p_pulse) * halo(max(dRing, 0.0), drawW * 3.2 + 0.045);
  float a = max(strokeA, glowA) * capFade * clipMask * on;

  // Bright pale c0 outline on the crisp stroke, shifting to c1/c2 on the outer shimmer halo.
  vec3 col = mix(mix(c1, c2, 0.32), c0, clamp(strokeA * 0.85 + 0.22 + 0.25 * p_pulse, 0.0, 1.0));
  return vec4(col, clamp(a, 0.0, 1.0));
}`,
});

/** Soft apex shimmer halo blooming around the jack's tip as it pauses at the top of its travel. */
export const harpsichordApexShimmer = defineShape({
  name: 'harpsichord-apex-shimmer',
  about:
    'A soft luminous pause shimmer at the top of the jack travel: c0 outer warm shimmer, c1 bright centre gleam, ' +
    'c2 harmonic star rays. Draws a silky optical gleam in soft themes and crisp expanding shimmer rays in flat themes.',
  params: {
    /** Outer shimmer radius in uv units. */
    radius: 0.82,
    /** Ring/ray stroke weight in uv units (thinned to 0 cleanly in flat themes). */
    width: 0.10,
    /** Gentle shimmer oscillation 0..1 during the apex pause. */
    breath: 1,
    /** 1 for flat/solid themes, 0 for soft themes. */
    solid: 0,
  },
  thin: 'width',
  glsl: `
vec4 shape(vec2 uv) {
  float S = clamp(p_solid, 0.0, 1.0);
  float px = max(PIXEL, 0.7071 * length(fwidth(uv)));
  float w = p_width * 0.5;
  float cutoff = mix(1.25 * px, 0.42 * PIXEL, step(0.001, PIXEL));
  float on = step(mix(1e-4, cutoff, S), w);

  float R = max(p_radius, 0.05);
  float r = length(uv);
  float rn = r / R;
  float b = clamp(p_breath, 0.0, 1.4);

  // Soft 4-point harmonic star rays aligned horizontally (with the wire) and vertically (with the jack).
  vec2 aUv = abs(uv);
  float rayH = exp(-aUv.y / max(p_width * 0.85, 0.025)) * (1.0 - smoothstep(0.0, R * 0.95, aUv.x));
  float rayV = exp(-aUv.x / max(p_width * 0.75, 0.022)) * (1.0 - smoothstep(0.0, R * 0.78, aUv.y));
  float softPool = pow(clamp(1.0 - rn, 0.0, 1.0), 2.1) * 0.62;
  float ringD = abs(r - R * 0.56);
  float softRing = exp(-pow(ringD / max(p_width * 1.2, 0.04), 2.0)) * 0.52 * (1.0 - smoothstep(R * 0.75, R, r));
  float rawSoft = (softPool + softRing + (rayH * 0.58 + rayV * 0.48)) * (0.65 + 0.45 * b);
  float softA = (rawSoft / (1.0 + rawSoft * 0.82)) * step(0.002, p_width);
  vec3 softCol = mix(c0, c2, clamp((rayH + rayV) * 0.55, 0.0, 0.75));
  softCol = mix(softCol, c1, clamp(softPool * 1.15, 0.0, 0.85));

  // Flat themes: crisp 4-point graphic shimmer diamond + concentric harmonic ring that thin smoothly to 0.
  float drawW = max(w, 0.9 * PIXEL * S);
  float dRing = abs(r - R * 0.58) - drawW * 0.72;
  // Crisp diamond star centered at origin.
  float starLen = R * (0.48 + 0.22 * b);
  float starW = drawW * 1.15;
  vec2 qH = abs(uv) - vec2(starLen, starW * 0.55);
  vec2 qV = abs(uv) - vec2(starW * 0.55, starLen * 0.82);
  float dStar = min(
    length(max(qH, 0.0)) + min(max(qH.x, qH.y), 0.0),
    length(max(qV, 0.0)) + min(max(qV.x, qV.y), 0.0)
  );
  float flatRing = fill(dRing) * on;
  float flatStar = fillw(dStar, 0.16) * on;
  float flatA = max(flatRing, flatStar);
  vec3 flatCol = mix(c0, c2, flatRing * (1.0 - flatStar));
  flatCol = mix(flatCol, c1, flatStar * 0.85);

  vec3 col = mix(softCol, flatCol, S);
  float a = mix(softA, flatA, S);
  return vec4(col, clamp(a, 0.0, 1.0));
}`,
});

// ---- Solid 3D geometry for the wooden jack and hopper rail (built in space, 2D views use the drawn faces).

export interface ExtrudeSolid {
  kind: 'extrude';
  outline: readonly (readonly [number, number])[];
  depth: number;
  bevel: number;
}

const solidCache = new Map<string, ExtrudeSolid | { solid: ExtrudeSolid; bottom: number }[]>();
const r4 = (v: number): number => Math.round(v * 1e4) / 1e4;

/** Rounded rail outline with a central slot notch cut down from the top edge. Local [right, up], origin at its centre. */
export function harpsichordHopperSolid(args: {
  halfW: number; halfH: number; slotHalf: number; notchDepth: number; corner: number; depth: number;
}): ExtrudeSolid {
  const key = 'h:' + r4(args.halfW) + ':' + r4(args.halfH) + ':' + r4(args.slotHalf) + ':' + r4(args.notchDepth) + ':' + r4(args.corner) + ':' + r4(args.depth);
  const hit = solidCache.get(key);
  if (hit && !Array.isArray(hit)) return hit;
  const hw = args.halfW;
  const hh = args.halfH;
  const r = Math.max(0.001, Math.min(args.corner, hw * 0.35, hh * 0.42));
  const sw = Math.max(0.002, Math.min(args.slotHalf, hw - r - 0.005));
  const ny = Math.max(-hh + r + 0.002, hh - Math.max(0.001, args.notchDepth));
  const pts: [number, number][] = [];
  const push = (x: number, y: number): void => {
    const r = [r4(x), r4(y)] as [number, number];
    const last = pts[pts.length - 1];
    if (!last || last[0] !== r[0] || last[1] !== r[1]) pts.push(r);
  };
  const arc = (cx: number, cy: number, a0: number, a1: number): void => {
    for (let i = 0; i <= 2; i += 1) {
      const a = a0 + ((a1 - a0) * i) / 2;
      push(cx + Math.cos(a) * r, cy + Math.sin(a) * r);
    }
  };
  // Walk counterclockwise: bottom edge, right side, top with the slot notch, left side.
  arc(hw - r, -hh + r, -Math.PI / 2, 0);
  arc(hw - r, hh - r, 0, Math.PI / 2);
  push(sw, hh);
  push(sw, ny);
  push(-sw, ny);
  push(-sw, hh);
  arc(-hw + r, hh - r, Math.PI / 2, Math.PI);
  arc(-hw + r, -hh + r, Math.PI, Math.PI * 1.5);
  const bevel = Math.min(args.depth * 0.22, r * 0.45, hh * 0.18);
  const solid: ExtrudeSolid = { kind: 'extrude', outline: pts, depth: args.depth, bevel: Math.max(0, bevel) };
  solidCache.set(key, solid);
  return solid;
}

/** Corners where the angled plectrum quill protrudes past the jack's right edge, from its lower to upper crossing. */
function plectrumPath(hw: number): [number, number][] {
  const a = 0.26;
  const c = Math.cos(a);
  const s = Math.sin(a);
  const cx = 1.45 * hw;
  const cy = -1.15 * hw;
  const rx = 0.95 * hw;
  const ry = 0.24 * hw;
  const corner = (su: number, sv: number): [number, number] => [
    cx + su * rx * c - sv * ry * s,
    cy + su * rx * s + sv * ry * c,
  ];
  const poly: [number, number][] = [corner(-1, -1), corner(1, -1), corner(1, 1), corner(-1, 1)];
  // Clip the quill rectangle to the part right of the shaft edge x = hw.
  const out: [number, number][] = [];
  for (let i = 0; i < poly.length; i += 1) {
    const A = poly[i]!;
    const B = poly[(i + 1) % poly.length]!;
    const ina = A[0] >= hw;
    const inb = B[0] >= hw;
    if (ina) out.push(A);
    if (ina !== inb) {
      const t = (hw - A[0]) / (B[0] - A[0]);
      out.push([hw, A[1] + t * (B[1] - A[1])]);
    }
  }
  const onEdge = out.filter((p) => Math.abs(p[0] - hw) <= 1e-9).sort((p, q) => p[1] - q[1]);
  if (onEdge.length < 2) return [];
  const lower = onEdge[0]!;
  const upper = onEdge[onEdge.length - 1]!;
  const start = out.indexOf(lower);
  if (start < 0) return [];
  const path: [number, number][] = [];
  let stop = false;
  for (let n = 1; n < out.length && !stop; n += 1) {
    const p = out[(start + n) % out.length]!;
    if (Math.abs(p[0] - hw) <= 1e-9 && Math.abs(p[1] - upper[1]) <= 1e-9) stop = true;
    else if (p[0] > hw + 1e-9) path.push(p);
  }
  return path;
}

/**
 * Solid pieces of the wooden jack, each in the tip frame (origin at the tip centre, up 0 at the tip, down negative):
 * a crown with the angled plectrum quill and felt damper flag, then rectangular shaft sections below it. Each piece
 * records `bottom`, how far below the tip its lower end reaches, so a piece only draws once its foot is above the floor.
 */
export function harpsichordJackSolids(args: {
  halfW: number; crownLen: number; segLen: number; segCount: number; depth: number;
}): readonly { solid: ExtrudeSolid; bottom: number }[] {
  const hw = args.halfW;
  const L = args.crownLen;
  const depth = args.depth;
  const key = 'j:' + r4(hw) + ':' + r4(L) + ':' + r4(args.segLen) + ':' + args.segCount + ':' + r4(depth);
  const hit = solidCache.get(key);
  if (hit && Array.isArray(hit)) return hit;
  const r = Math.min(0.18 * hw, L * 0.3);
  const crownBevel = 0;
  const pts: [number, number][] = [];
  const push = (x: number, y: number): void => {
    const q = [r4(x), r4(y)] as [number, number];
    const last = pts[pts.length - 1];
    if (!last || last[0] !== q[0] || last[1] !== q[1]) pts.push(q);
  };
  const arc = (cx: number, cy: number, a0: number, a1: number): void => {
    for (let i = 0; i <= 2; i += 1) {
      const a = a0 + ((a1 - a0) * i) / 2;
      push(cx + Math.cos(a) * r, cy + Math.sin(a) * r);
    }
  };
  // Bottom edge, right edge up to the plectrum quill, then around the quill.
  push(-hw, -L);
  push(hw, -L);
  const quill = plectrumPath(hw);
  for (const [x, y] of quill) push(x, y);
  // Right edge up to the rounded crown, across the top, down the left side past the damper flag.
  push(hw, -r);
  arc(hw - r, -r, 0, Math.PI / 2);
  push(-hw + r, 0);
  arc(-hw + r, -r, Math.PI / 2, Math.PI);
  const damTop = -0.33 * hw;
  const damBot = -1.57 * hw;
  const damX = -1.54 * hw;
  if (damBot > -L + 0.002) {
    push(-hw, damTop);
    push(damX, damTop);
    push(damX, damBot);
    push(-hw, damBot);
  }
  push(-hw, -L);
  const crown: ExtrudeSolid = { kind: 'extrude', outline: pts, depth, bevel: Math.max(0, crownBevel) };
  const out: { solid: ExtrudeSolid; bottom: number }[] = [{ solid: crown, bottom: L }];
  const segDepth = Math.max(0.001, args.segLen);
  // Overlap neighbouring pieces so no internal cap is exposed at a joint.
  const overlap = segDepth * 0.16;
  for (let i = 0; i < args.segCount; i += 1) {
    const top = L + i * segDepth - overlap;
    const bot = L + (i + 1) * segDepth + overlap;
    const seg: ExtrudeSolid = {
      kind: 'extrude',
      outline: [[-hw, -bot], [hw, -bot], [hw, -top], [-hw, -top]].map(([x, y]) => [r4(x!), r4(y!)] as [number, number]),
      depth,
      bevel: 0,
    };
    out.push({ solid: seg, bottom: bot });
  }
  solidCache.set(key, out);
  return out;
}
