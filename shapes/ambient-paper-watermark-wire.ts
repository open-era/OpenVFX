// Shapes for ambient.paper-watermark-wire: shaped artisan wooden peg bench with turned pegs,
// backlit three-leaf watermark halo, and concave four-point metallic wire-bend gleams.
import { defineShape } from '../core/define.ts';

/** Artisan's horizontal hardwood peg workbench with breadboard cleats, brass inlay rim, and turned wooden pegs. */
export const woodPegBench = defineShape({
  name: 'wood-peg-bench',
  about: 'A horizontal hardwood workbench jig with breadboard end cleats, inlaid brass rim, and turned wooden pegs aligned to the three-leaf sprig.',
  params: {
    open: 1,
    pegR: 0.085,
    tight: 1,
    progress: 0.5,
    gleam: 1,
    dim: 1,
    lightBg: 0,
  },
  glsl: `float sdBenchPlank(vec2 p, vec2 b, float r) {
  vec2 d = abs(p) - b + vec2(r);
  return length(max(d, 0.0)) + min(max(d.x, d.y), 0.0) - r;
}
vec4 shape(vec2 uv) {
  if (p_open < 0.10) return vec4(0.0);
  float sc = 0.24 + 0.76 * p_open;
  vec2 q = uv / max(sc, 0.24);

  // Wide horizontal hardwood workbench plank (wider than tall, reading unmistakably as a craft bench).
  float bw = 0.82;
  float bh = 0.68;
  float dBoard = sdBenchPlank(q - vec2(0.0, 0.01), vec2(bw, bh), 0.075);
  float boardCov = fillw(dBoard, 0.24);
  if (boardCov < 0.002) return vec4(0.0);

  // Subtle horizontal plank grain across center boards + vertical grain on left/right breadboard end-cleats.
  float isPix = step(0.001, PIXEL);
  float lamp = 0.74 + 0.26 * clamp(p_dim, 0.0, 1.2);
  float isCleat = smoothstep(0.61, 0.635, abs(q.x));
  float gCenter = 0.5 + 0.5 * sin(q.y * 22.0 + sin(q.x * 3.4 + PLAY * 6.28) * 0.65);
  float gCleat = 0.5 + 0.5 * sin(q.x * 26.0 + sin(q.y * 3.8 + PLAY * 6.28) * 0.5);
  float grainWave = mix(gCenter, gCleat, isCleat);
  float grainAmt = (0.14 - 0.05 * isPix);
  vec3 woodDark = c0 * ((0.62 + 0.14 * p_lightBg) * lamp);
  vec3 woodMid = c0 * ((0.84 + 0.12 * p_lightBg) * lamp);
  vec3 woodCol = mix(woodDark, woodMid, 0.5 + (grainWave - 0.5) * grainAmt * 4.2);

  // Subtle breadboard cleat shading + fine joinery plank seams.
  woodCol = mix(woodCol, woodDark * 0.90, isCleat * 0.34);
  float seamW = max(0.014, PIXEL * 0.55);
  float cleatSeam = stroke(abs(q.x) - 0.62, seamW) * boardCov;
  float plankSeam = max(stroke(q.y + 0.22, seamW * 0.85), stroke(q.y - 0.23, seamW * 0.85)) * (1.0 - isCleat) * boardCov;
  woodCol = mix(woodCol, woodDark * 0.62, clamp(cleatSeam * 0.72 + plankSeam * 0.42, 0.0, 0.8));

  // Crisp metallic brass inlay border strip + four corner cleat pins (strong accent c2).
  float rimW = max(0.042, PIXEL * 0.82);
  float rimCov = stroke(dBoard + 0.056, rimW * 0.55) * boardCov;
  vec2 pinPos = abs(q - vec2(0.0, 0.01)) - vec2(0.71, 0.54);
  float dCornerPin = length(pinPos) - max(0.036, PIXEL * 0.68);
  float cornerPinCov = fillw(dCornerPin, 0.18) * boardCov;
  vec3 brassRim = mix(c2, c1, 0.16) * (0.82 + 0.22 * clamp(p_dim, 0.0, 1.2));
  woodCol = mix(woodCol, brassRim, clamp(rimCov * 0.92 + cornerPinCov * 0.90, 0.0, 1.0));

  // Six turned wooden bending pegs placed at exact analytical wire bend points (matching sprigPoint / 1.22):
  // Left leaf peg, crown leaf peg, right leaf peg, central knot peg, twin stem guide pegs, and base anchor peg.
  float tn = clamp((p_tight - 0.45) / 1.3, 0.0, 1.0);
  float leafLen = mix(0.66, 0.74, tn);
  float knotY = -0.14 / 1.22;
  float pr = max(p_pegR, PIXEL * 0.92);

  float rSide = (0.64 * leafLen * 0.94) / 1.22;
  float rTop = (0.66 * leafLen * 1.12) / 1.22;
  float angL = 2.450442; // 0.78 * PI
  float angR = 0.691150; // 0.22 * PI

  vec2 pBase = vec2(0.0, -0.66 / 1.22);
  vec2 pGuideL = vec2(-0.17 / 1.22, -0.34 / 1.22);
  vec2 pGuideR = vec2(0.17 / 1.22, -0.34 / 1.22);
  vec2 pKnot = vec2(0.0, knotY);
  vec2 pLeft = vec2(cos(angL) * rSide, knotY + sin(angL) * rSide);
  vec2 pCrown = vec2(0.0, knotY + rTop);
  vec2 pRight = vec2(cos(angR) * rSide, knotY + sin(angR) * rSide);

  float dBase = length(q - pBase) - pr * 0.86;
  float dGuide = min(length(q - pGuideL), length(q - pGuideR)) - pr * 0.72;
  float dKnot = length(q - pKnot) - pr * 1.04;
  float dLeft = length(q - pLeft) - pr * 0.96;
  float dCrown = length(q - pCrown) - pr * 1.00;
  float dRight = length(q - pRight) - pr * 0.96;

  float dPegs = min(min(min(dBase, dGuide), dKnot), min(dLeft, min(dCrown, dRight)));

  // Soft cast shadow shifted slightly down-right beneath each turned wooden peg.
  vec2 shOff = vec2(0.022, -0.026);
  float dSh = min(
    min(min(length(q - pBase - shOff) - pr * 0.88, min(length(q - pGuideL - shOff), length(q - pGuideR - shOff)) - pr * 0.74),
        length(q - pKnot - shOff) - pr * 1.06),
    min(length(q - pLeft - shOff) - pr * 0.98, min(length(q - pCrown - shOff) - pr * 1.02, length(q - pRight - shOff) - pr * 0.98))
  );
  float shCov = fillw(dSh, 0.28) * boardCov;
  woodCol = mix(woodCol, woodDark * 0.48, shCov * (0.46 - 0.16 * p_lightBg));

  // Turned wooden peg body + bright brass ferrule rim + specular end-grain crown.
  float pegCov = fillw(dPegs, 0.16);
  float crownCov = fillw(dPegs + pr * 0.34, 0.18);
  float ferruleCov = stroke(dPegs + pr * 0.14, max(pr * 0.20, PIXEL * 0.55)) * pegCov;

  // Each leaf peg catches a subtle metallic glint as the wire bends around it, then dims with the lamp.
  float litL = smoothstep(0.18, 0.34, p_progress) * clamp(p_dim, 0.25, 1.2);
  float litT = smoothstep(0.46, 0.62, p_progress) * clamp(p_dim, 0.25, 1.2);
  float litR = smoothstep(0.72, 0.88, p_progress) * clamp(p_dim, 0.25, 1.2);
  float pegLit = clamp(
    fillw(dLeft - pr * 0.15, 0.20) * litL +
    fillw(dCrown - pr * 0.15, 0.20) * litT +
    fillw(dRight - pr * 0.15, 0.20) * litR,
    0.0, 1.0
  );

  vec3 pegBody = mix(c0 * 0.82, c2, 0.42);
  vec3 pegCap = mix(c2, c1, 0.28 + 0.22 * pegLit * clamp(p_gleam, 0.3, 1.8));
  vec3 pegCol = mix(pegBody, pegCap, clamp(crownCov * 0.85 + ferruleCov * 0.65, 0.0, 1.0));

  vec3 col = mix(woodCol, pegCol, clamp(pegCov, 0.0, 1.0));
  float inkD = dBoard * max(1.0, 0.14 / 0.60);
  vec3 finalCol = inked(col, inkD);

  if (EDGE > 0.2) {
    float edgeGuard = (1.0 - smoothstep(0.82, 1.0, max(abs(uv.x), abs(uv.y))));
    return vec4(finalCol, clamp(boardCov * edgeGuard, 0.0, 1.0));
  }
  return vec4(finalCol, boardCov);
}`,
});

/** Backlit three-leaf watermark radiance glowing behind the wire on the bench, dimming as the lamp fades. */
export const sprigHalo = defineShape({
  name: 'sprig-halo',
  about: 'A three-leaf backlit watermark radiance glowing beneath the tinned wire sprig as it forms and dimming as the light fades.',
  params: {
    open: 1,
    tight: 1,
    gleam: 1,
    glowPhase: 0.5,
    progress: 0.5,
    pegR: 0.085,
  },
  glsl: `float sdLeafDisc(vec2 p, vec2 c, float r) {
  return length(p - c) - r;
}
vec4 shape(vec2 uv) {
  if (p_open < 0.08) return vec4(0.0);
  float sc = 0.24 + 0.76 * p_open;
  vec2 q = uv / max(sc, 0.24);
  float edgeGuard = (1.0 - smoothstep(0.74, 1.0, max(abs(uv.x), abs(uv.y))));

  // Three-lobe botanical watermark silhouette aligned directly with the three wire leaves.
  float tn = clamp((p_tight - 0.45) / 1.3, 0.0, 1.0);
  float leafLen = mix(0.66, 0.74, tn);
  float knotY = -0.14 / 1.22;
  float rSide = (0.56 * leafLen * 0.94) / 1.22;
  float rTop = (0.58 * leafLen * 1.12) / 1.22;
  float lobeR = mix(0.26, 0.20, tn);

  vec2 cL = vec2(-0.7705 * rSide, knotY + 0.6374 * rSide);
  vec2 cT = vec2(0.0, knotY + rTop);
  vec2 cR = vec2(0.7705 * rSide, knotY + 0.6374 * rSide);

  float dL = sdLeafDisc(q, cL, lobeR * smoothstep(0.14, 0.40, p_progress));
  float dT = sdLeafDisc(q, cT, lobeR * 1.06 * smoothstep(0.42, 0.68, p_progress));
  float dR = sdLeafDisc(q, cR, lobeR * smoothstep(0.70, 0.94, p_progress));
  float dStem = length(vec2(q.x, clamp(q.y, -0.50, knotY) - q.y)) - 0.08 * smoothstep(0.02, 0.16, p_progress);
  float dAll = min(min(dL, dT), min(dR, dStem));

  if (EDGE > 0.2) {
    float spread = 0.24 + 0.12 * clamp(p_gleam, 0.25, 2.2);
    float h = halo(max(dAll, 0.0), spread) * edgeGuard;
    float fill = (1.0 - smoothstep(-0.06, 0.08, dAll)) * 0.30;
    float strength = (0.30 + 0.44 * clamp(p_glowPhase, 0.0, 1.2) * clamp(p_gleam, 0.25, 1.85)) * p_open;
    vec3 col = mix(c0, c2, clamp(p_glowPhase * 0.42, 0.0, 0.45));
    return vec4(col, clamp((h + fill) * strength, 0.0, 0.78));
  }

  // Flat themes (toon / pixel): crisp backlit watermark imprint beneath the forming wire leaves,
  // punched cleanly around the turned wooden pegs so every peg protrudes above the glow.
  float dimSc = 0.56 + 0.44 * clamp(p_glowPhase, 0.0, 1.2);
  float flatR = lobeR * (0.78 + 0.16 * clamp(p_gleam, 0.25, 2.0)) * dimSc;
  float fL = sdLeafDisc(q, cL, flatR * smoothstep(0.16, 0.36, p_progress));
  float fT = sdLeafDisc(q, cT, flatR * 1.06 * smoothstep(0.44, 0.64, p_progress));
  float fR = sdLeafDisc(q, cR, flatR * smoothstep(0.72, 0.92, p_progress));
  float fStem = length(vec2(q.x, clamp(q.y, -0.46, knotY) - q.y)) - (0.068 * dimSc) * smoothstep(0.02, 0.16, p_progress);
  float dFlat = min(min(fL, fT), min(fR, fStem));

  // Cut holes for the wooden pegs so they sit cleanly above the backlit glow.
  float pr = max(p_pegR, PIXEL * 0.92) * 1.15;
  float pSide = (0.64 * leafLen * 0.94) / 1.22;
  float pTop = (0.66 * leafLen * 1.12) / 1.22;
  float dPegHole = min(
    min(length(q - vec2(-0.7705 * pSide, knotY + 0.6374 * pSide)) - pr,
        length(q - vec2(0.0, knotY + pTop)) - pr * 1.04),
    min(length(q - vec2(0.7705 * pSide, knotY + 0.6374 * pSide)) - pr,
        min(length(q - vec2(0.0, knotY)) - pr * 1.08, length(q - vec2(0.0, -0.66 / 1.22)) - pr * 0.92))
  );
  dFlat = max(dFlat, -dPegHole);

  float cov = fillw(dFlat, 0.18);
  vec3 flatCol = mix(c0, c2, 0.20 * clamp(p_glowPhase, 0.0, 1.0));
  return vec4(flatCol, cov);
}`,
});

/** Delicate concave four-point metallic diamond star gleam and fine expanding glint ring at each wire bend. */
export const wireBendGleam = defineShape({
  name: 'wire-bend-gleam',
  about: 'A sharp concave four-point metallic star gleam and fine glint ring landing when a wire bend seats.',
  params: {
    open: 1,
    gleam: 1,
    ringR: 0.42,
    lightBg: 0,
  },
  glsl: `vec4 shape(vec2 uv) {
  if (p_open < 0.06) return vec4(0.0);
  float r = length(uv);
  float edgeGuard = (1.0 - smoothstep(0.72, 1.0, r));
  float sc = clamp(p_open, 0.0, 1.15);

  // Sharp concave 4-point diamond twinkle (WGSL-safe sqrt formulation).
  vec2 q = abs(uv);
  float armL = (0.48 + 0.14 * clamp(p_gleam, 0.25, 2.0)) * sc;
  float invArm = 1.0 / max(armL, 1e-4);
  float dConcave = (sqrt(q.x * invArm) + sqrt(q.y * invArm) - 1.0) * armL * 0.48;
  float dCenter = (q.x + q.y) - max(0.11 * sc, PIXEL * 0.78);
  float dStar = min(dConcave, dCenter);

  // Delicate expanding specular ring.
  float rr = clamp(p_ringR, 0.12, 0.64);
  float rw = max(0.036 * sc, PIXEL * 0.56);
  float dRing = abs(r - rr) - rw * 0.5;

  float starCov = fillw(dStar, 0.18);
  float ringCov = fillw(dRing, 0.18);

  vec3 hotCol = mix(c1, vec3(1.0), 0.52 * (1.0 - p_lightBg));
  vec3 col = mix(c0, hotCol, clamp(starCov * 0.78 + (1.0 - smoothstep(0.0, 0.20 * sc, r)) * 0.55, 0.0, 1.0));

  if (EDGE > 0.2) {
    float haloA = EDGE * 0.64 * clamp(p_gleam, 0.25, 2.2) * sc * halo(max(dStar, 0.0), 0.24) * edgeGuard;
    float outA = max(max(starCov, ringCov * 0.68), haloA);
    return vec4(col, clamp(outA * edgeGuard, 0.0, 1.0));
  }

  // Flat themes: keep the metallic gleam crisp and bright without dark ink smothering the star arms.
  float outFlat = clamp(max(starCov, ringCov * (1.0 - step(0.001, PIXEL) * 0.45)), 0.0, 1.0);
  vec3 flatCol = mix(c0, c1, clamp(starCov * 0.65, 0.0, 1.0));
  return vec4(flatCol, outFlat);
}`,
});
