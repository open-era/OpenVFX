// Architectural shapes for portal.falling-dream-endless-drop: a vertical column of floating doorframes
// topped with multi-pane transom windows that rise past the falling figure, glowing warm as each window
// passes and dimming to a muted cool tone as the next door rises into view.
//
// All three shapes share one column cell math so frames, glass panes and spill shafts stay locked together
// across every theme and seamless across the 2 s loop (cycles is a whole number, driven by U only).
import { defineShape } from '../core/define.ts';

const SHARED_PARAMS = {
  /** Vertical spacing between stacked doorways, in effect units. */
  spacing: 1.15,
  /** Whole doorways rising past per loop period (0 for calm/reduced mode). */
  cycles: 2,
  /** Per-play phase offset, 0..1. */
  phase: 0,
  /** Width of each doorway and transom window, in effect units. */
  doorW: 0.85,
  /** Vertical glass panes across each transom (rounded to 2..5). */
  panes: 3,
  /** Warmth and halo strength of the passing transom window. */
  glowAmt: 1,
  /** 1 in reduced-motion mode so the passing pane breathes gently without scrolling. */
  calm: 0,
  /** Open/close scale, 0..1: grows the doors in on open and shrinks them shut on stop without alpha ghosts. */
  open: 1,
};

// Shared GLSL: box SDF and cell placement for one stacked doorway in the rising column.
const COLUMN_GLSL = `
struct TransomCell {
  vec2 p;        // local offset from the door cell centre, in effect units
  float doorY;   // world y of this door cell centre, in effect units
  float scale;   // smooth 0..1 emergence/recession scale at the column ends and on open/close
  float warmth;  // 0 dimmed above/below .. 1 glowing warm beside the falling figure
  float hw;      // doorway half-width, in effect units
  float th;      // transom glass half-height, in effect units
  float cy;      // transom centre y inside the cell, in effect units
  float frameT;  // frame border thickness, in effect units
  float lintelH; // lintel height below transom, in effect units
  float jambH;   // door jamb leg length below lintel, in effect units
  float panesN;  // whole pane count, 2..5
};

float tdBox(vec2 p, vec2 b) {
  vec2 q = abs(p) - b;
  return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0);
}

TransomCell tdCell(vec2 worldPos, float colHalfH) {
  TransomCell c;
  float sp = max(p_spacing, 0.4);
  float cyc = floor(p_cycles + 0.5);
  float coordY = worldPos.y - cyc * U * sp + p_phase * sp;
  float idx = floor(coordY / sp + 0.5);
  float localY = coordY - idx * sp;
  c.doorY = worldPos.y - localY;
  c.p = vec2(worldPos.x, localY);

  float edgeDist = 1.0 - abs(c.doorY) / max(colHalfH, 0.1);
  float endEnv = smoothstep(0.0, 0.34, edgeDist);
  c.scale = endEnv * clamp(p_open, 0.0, 1.0);

  // Warmth: cool and dim when entering below, glowing warm beside y = 0, then dimming sharply to muted greyed
  // glass once it rises above the falling figure as the next doorway rises into view beneath it.
  float relY = c.doorY / sp;
  float riseIn = smoothstep(-1.12, -0.16, relY);
  float dimOut = 1.0 - smoothstep(0.14, 0.70, relY);
  float w = clamp(riseIn * dimOut, 0.0, 1.0);
  float breath = 0.5 - 0.5 * cos(6.2831853 * U);
  c.warmth = p_calm > 0.5 ? w * (0.42 + 0.58 * breath) : w;

  c.hw = 0.5 * p_doorW * c.scale;
  c.th = min(0.205 * sp, 0.285 * p_doorW) * c.scale;
  c.cy = 0.13 * sp * c.scale;
  float minPix = PIXEL * max(SIZE.x, SIZE.y) * 1.1;
  c.frameT = max(0.066 * p_doorW * c.scale, minPix);
  c.lintelH = max(c.th * 0.35, minPix * 1.1);
  c.jambH = min(0.32 * sp, 0.52 * p_doorW) * c.scale;
  c.panesN = clamp(floor(p_panes + 0.5), 2.0, 5.0);
  return c;
}
`;

export const transomFrames = defineShape({
  name: 'transom-frames',
  about:
    'Architectural doorframes, cornice caps, lintel bars and transom mullions rising in a vertical column. ' +
    'Body in c0, lit architectural trim in c1, warm sill highlight in c2.',
  params: { ...SHARED_PARAMS, trim: 0 },
  thin: '',
  glsl: `${COLUMN_GLSL}
vec4 shape(vec2 uv) {
  vec2 wpos = uv * SIZE;
  TransomCell c = tdCell(wpos, SIZE.y);
  float minScale = EDGE < 0.2 ? 0.22 : 0.03;
  if (c.scale < minScale) return vec4(0.0);

  vec2 tp = c.p - vec2(0.0, c.cy);
  float dOuter = tdBox(tp, vec2(c.hw, c.th));
  float corniceH = max(c.th * 0.24, c.frameT * 0.85);
  float dCornice = tdBox(tp - vec2(0.0, c.th + corniceH * 0.32), vec2(c.hw * 1.13, corniceH * 0.58));
  float dLintel = tdBox(tp - vec2(0.0, -c.th - c.lintelH * 0.38), vec2(c.hw * 1.10, c.lintelH * 0.62));

  float jambW = max(c.hw * 0.19, c.frameT * 1.25);
  float jambCenterY = c.cy - c.th - c.lintelH - c.jambH * 0.48;
  float dJamb = tdBox(vec2(abs(c.p.x) - (c.hw - jambW * 0.5), c.p.y - jambCenterY), vec2(jambW * 0.5, c.jambH * 0.52));

  // Taper the bottom tips of the jamb legs so each doorway floats gracefully in open sky.
  float jambFade = smoothstep(-c.jambH * 0.55, -c.jambH * 0.10, c.p.y - jambCenterY);

  vec2 glassHalf = max(vec2(c.hw - c.frameT, c.th - c.frameT), vec2(0.008));
  float dGlass = tdBox(tp, glassHalf);

  // Vertical mullions dividing the transom glass into panesN lites.
  float gw = 2.0 * glassHalf.x;
  float pw = gw / c.panesN;
  float gx = tp.x + 0.5 * gw;
  float mulIdx = clamp(floor(gx / max(pw, 0.001) + 0.5), 1.0, c.panesN - 1.0);
  float mulX = mulIdx * pw - 0.5 * gw;
  float mulT = max(c.frameT * 0.58, PIXEL * SIZE.x * 0.95);
  float dMullion = max(abs(tp.x - mulX) - mulT * 0.5, dGlass);

  float dRing = max(dOuter, -dGlass);
  float dAll = p_trim > 0.5 ? min(dCornice, dLintel) : min(min(dRing, dJamb), dMullion);
  float dSil = min(min(dOuter, dCornice), min(dLintel, dJamb));

  float uvScale = max(min(SIZE.x, SIZE.y), 0.001);
  float dUv = dAll / uvScale;
  float dSilUv = dSil / uvScale;

  // Trim highlight catches the passing transom glow along the lintel, cornice and inner mullions.
  float onLintel = 1.0 - smoothstep(-0.01, 0.04, dLintel / uvScale);
  float onCornice = 1.0 - smoothstep(-0.01, 0.04, dCornice / uvScale);
  float onMullion = 1.0 - smoothstep(-0.005, 0.03, dMullion / uvScale);
  float trimMix = clamp(max(onCornice * 0.68, max(onLintel * 0.88, onMullion * 0.62)) * (0.38 + 0.62 * c.warmth), 0.0, 1.0);

  // Warm rim light along the transom sill and inner frame edge when the figure passes.
  float sillHit = clamp((1.0 - smoothstep(0.0, c.frameT * 1.45, abs(dGlass))) * c.warmth * clamp(p_glowAmt, 0.3, 1.8) * 0.62, 0.0, 0.75);
  vec3 col = mix(c0, c1, trimMix);
  col = mix(col, c2, sillHit);

  // Subtle recessed doorway threshold shadow just beneath the lintel on soft themes.
  float dVoid = tdBox(vec2(c.p.x, c.p.y - (c.cy - c.th - c.lintelH - c.jambH * 0.38)), vec2(max(c.hw - jambW, 0.01), c.jambH * 0.42));
  float voidCov = EDGE > 0.2 && p_trim < 0.5 ? fillw(dVoid / uvScale, 0.45) * 0.28 * jambFade : 0.0;

  // Dim upper/lower frame slightly relative to the actively passing lit doorway so the warm pass pops.
  float frameMood = 0.72 + 0.28 * c.warmth;
  float legShade = mix(1.0, 0.72 + 0.28 * jambFade, smoothstep(0.15, 0.4, EDGE));
  col *= frameMood * legShade;

  float cov = fillw(dUv, 0.30);
  if (EDGE > 0.2) {
    float inJamb = 1.0 - smoothstep(-0.01, 0.02, dJamb / uvScale);
    cov *= mix(1.0, 0.22 + 0.78 * jambFade, inJamb * 0.78);
  }
  vec3 outCol = mix(c0 * 0.42, inked(col, dSilUv), clamp(cov / max(max(cov, voidCov), 0.001), 0.0, 1.0));
  return vec4(outCol, max(cov, voidCov));
}`,
});

export const transomPanes = defineShape({
  name: 'transom-panes',
  about:
    'Multi-pane transom window glass that glows warm (c0 to c1) as the falling figure passes and cools to muted c2 ' +
    'as the next door rises into view. Draw over transomFrames.',
  params: { ...SHARED_PARAMS },
  thin: '',
  glsl: `${COLUMN_GLSL}
vec4 shape(vec2 uv) {
  vec2 wpos = uv * SIZE;
  TransomCell c = tdCell(wpos, SIZE.y);
  float minScale = EDGE < 0.2 ? 0.22 : 0.03;
  if (c.scale < minScale) return vec4(0.0);

  vec2 tp = c.p - vec2(0.0, c.cy);
  vec2 glassHalf = max(vec2(c.hw - c.frameT, c.th - c.frameT), vec2(0.008));
  float dGlass = tdBox(tp, glassHalf);

  // Separate glass into individual panes cleanly between mullions.
  float gw = 2.0 * glassHalf.x;
  float pw = gw / c.panesN;
  float gx = tp.x + 0.5 * gw;
  float mulIdx = clamp(floor(gx / max(pw, 0.001) + 0.5), 1.0, c.panesN - 1.0);
  float mulX = mulIdx * pw - 0.5 * gw;
  float mulT = max(c.frameT * 0.58, PIXEL * SIZE.x * 0.95);
  float dMulGap = abs(tp.x - mulX) - mulT * 0.5;
  float dPane = max(dGlass, -dMulGap);

  // Per-pane luminous heart: brightest near the inner glass centre, richer along the mullions.
  float paneLocalX = fract(gx / max(pw, 0.001)) * 2.0 - 1.0;
  float paneLocalY = clamp(tp.y / max(glassHalf.y, 0.001), -1.0, 1.0);
  float paneCenter = clamp(1.0 - 0.50 * (paneLocalX * paneLocalX * 0.48 + (paneLocalY + 0.12) * (paneLocalY + 0.12)), 0.0, 1.0);

  float uvScale = max(min(SIZE.x, SIZE.y), 0.001);
  float dPaneUv = dPane / uvScale;
  float dGlassUv = dGlass / uvScale;

  float gStrength = clamp(p_glowAmt, 0.25, 2.0);
  vec3 litCol = mix(c0, c1, clamp(paneCenter * (0.56 + 0.34 * gStrength), 0.22, 0.96));

  // Dimmed upper/lower panes cool noticeably into a muted greyed shade of c2 (keeps recolour hue cleanly,
  // while making the warm-to-dim contrast unmistakably readable at a glance).
  float luma = dot(c2, VFX_LUMA);
  vec3 dimCol = mix(c2, vec3(luma * 0.65), 0.44) * (0.42 + 0.18 * paneCenter);
  vec3 paneCol = mix(dimCol, litCol, c.warmth);

  float paneFill = fillw(dPaneUv, 0.24);

  // Soft warm bloom spilling out from the passing lit window on soft themes only.
  float haloR = (0.20 + 0.22 * gStrength) * c.scale;
  float glowA = EDGE * c.warmth * min(gStrength, 1.75) * 0.82 * halo(max(dGlassUv, 0.0), max(haloR, 0.02));
  vec3 outCol = mix(mix(c0, c1, 0.48), paneCol, clamp(paneFill * 1.4, 0.0, 1.0));
  float outA = max(paneFill, glowA);
  return vec4(outCol, outA);
}`,
});

export const transomBeams = defineShape({
  name: 'transom-beams',
  about:
    'Angled warm shafts of light spilling from each lit transom window across the fall line: c1 at the window sill, ' +
    'c2 mid-shaft, c0 across the reach. Volumetric rays in soft themes, crisp parallel architectural slats in flat themes.',
  params: { ...SHARED_PARAMS },
  thin: '',
  glsl: `${COLUMN_GLSL}
vec4 shape(vec2 uv) {
  // Map uv.x with generous inset margins on both ends so no bright pixel ever touches the quad border.
  // t = 0 sits at tRaw = 0.14 (anchored behind the transom's left frame edge); t = 1 sits at tRaw = 0.88.
  float tRaw = (1.0 - uv.x) * 0.5;
  float t = (tRaw - 0.14) / 0.74;
  if (t < -0.04 || t > 1.04) return vec4(0.0);
  float tClamped = clamp(t, 0.0, 1.0);
  float sp = max(p_spacing, 0.4);
  // Architectural downward slant as light spills across the falling figure.
  float slant = 0.28 * tClamped * sp;
  vec2 wpos = vec2(0.0, uv.y * SIZE.y + slant);
  TransomCell c = tdCell(wpos, SIZE.y);
  float minScale = EDGE < 0.2 ? 0.22 : 0.03;
  if (c.scale < minScale) return vec4(0.0);

  float gStrength = clamp(p_glowAmt, 0.25, 2.0);
  float beamLen = clamp((0.08 + 0.92 * c.warmth) * (0.66 + 0.30 * gStrength), 0.0, 1.0) * c.scale;
  if (beamLen < 0.08) return vec4(0.0);

  float relY = c.p.y - c.cy;
  float uvScale = max(SIZE.y, 0.001);

  if (EDGE < 0.2) {
    // Flat themes (toon / pixel): crisp parallel slanted light slats pouring out of the transom window,
    // separated by clean mullion-shadow gaps and cut cleanly at both ends (zero quad border clipping).
    if (c.warmth < 0.22) return vec4(0.0);
    float bandHalf = c.th * (0.86 + 0.30 * tClamped);
    float normY = relY / max(bandHalf, 0.01);
    float slatA = abs(normY - 0.34) - 0.34;
    float slatB = abs(normY + 0.38) - 0.28;
    float slatD = min(slatA, slatB) * bandHalf / uvScale;

    float reachA = beamLen * (0.98 - 0.12 * clamp(normY, -1.0, 1.0));
    float reachB = beamLen * (0.78 + 0.10 * clamp(-normY, -1.0, 1.0));
    float cutLen = normY > -0.04 ? reachA : reachB;
    float dLeft = (t - cutLen) * 0.55;
    float dRight = -t * 0.55;
    float d = max(slatD, max(dLeft, dRight));
    float cov = fillw(d, 0.22);

    float uBeam = tClamped / max(cutLen, 0.01);
    vec3 flatCol = uBeam < 0.22 ? c1 : (uBeam < 0.54 ? c2 : c0);
    return vec4(flatCol, cov);
  }

  // Soft themes (neon / soft mixes): smooth volumetric light shaft melting seamlessly out of the window glass,
  // with subtle angled pane striations and a long atmospheric spill across the fall line.
  if (t <= 0.0 || t >= beamLen) return vec4(0.0);
  float halfH = c.th * (0.94 + 1.12 * tClamped);
  float vy = abs(relY) / max(halfH, 0.01);
  float vMask = 1.0 - smoothstep(0.26, 1.08, vy);
  float reach = clamp(1.0 - t / max(beamLen, 0.01), 0.0, 1.0);
  float xFade = pow(reach, 1.25) * smoothstep(0.0, 0.06, t);
  float rays = 0.80 + 0.20 * cos(relY / max(c.th, 0.05) * 4.4 + t * 1.4);
  float a = vMask * xFade * rays * (0.24 + 0.66 * c.warmth) * min(0.62 + 0.40 * gStrength, 1.0);

  vec3 col = mix(c1, c2, smoothstep(0.0, 0.32, t));
  col = mix(col, c0, smoothstep(0.22, 0.82, t));
  return vec4(col, clamp(a, 0.0, 0.94));
}`,
});
