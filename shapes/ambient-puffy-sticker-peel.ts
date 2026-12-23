// Custom WGSL-portable shapes for ambient.puffy-sticker-peel:
// 1. waxyBackingSheet: glossy waxy release-paper backing sheet with subtle release grid, die-cut ghost and sliding lamp sheen.
// 2. puffyVinylSticker: plump puffy star-badge vinyl sticker with raised glossy dome, peeling corner curl flap and cast shadow.
import { defineShape } from '../core/define.ts';

export const waxyBackingSheet = defineShape({
  name: 'puffy-wax-backing-sheet',
  about: 'A glossy waxy release-paper backing sheet with diagonal lamp sheen, die-cut recess and clean sliding strip edge.',
  thin: '',
  params: {
    scale: 1,
    sheen: 1,
    slide: 0,
    curl: 0,
  },
  glsl: `float sdBoxR(vec2 p, vec2 b, float r) {
  vec2 q = abs(p) - b;
  return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - r;
}

vec4 shape(vec2 uv) {
  if (p_scale < 0.02) return vec4(c0, 0.0);
  float sc = max(p_scale, 0.02);
  vec2 p = uv / sc;

  // Waxy backing liner card smoothly narrows slightly as its strip slides away to the left.
  float sl = clamp(p_slide, 0.0, 1.0);
  float halfW = mix(0.68, 0.36, sl);
  float centerX = -sl * 0.24;
  // Gentle bow along the right release edge as the paper strip slides out under tension.
  float edgeBend = sl * 0.05 * (1.0 - p.y * p.y * 2.4);
  vec2 bp = p - vec2(centerX - edgeBend, 0.0);
  float d = sdBoxR(bp, vec2(halfW - 0.03, 0.57), 0.09);

  float aa = EDGE > 0.2 ? 0.02 : max(0.009, PIXEL * 0.85);

  // Glossy waxy release paper in c0 (wired to secondary) with soft top-to-bottom sheen gradient.
  float topGrad = clamp((bp.y + 0.6) / 1.2, 0.0, 1.0);
  vec3 col = mix(c0 * 0.82, c0, 0.35 + 0.65 * topGrad);

  // Subtle back-slit release line and faint diagonal wax-paper cross-hatching.
  float slitD = abs(bp.x + 0.14);
  float slitMask = 1.0 - smoothstep(0.012, 0.012 + aa, slitD);
  col = mix(col, c2 * 0.72, slitMask * 0.42);

  float diag1 = abs(fract((bp.x + bp.y) * 2.8) - 0.5);
  float gridLine = 1.0 - smoothstep(0.43, 0.475, diag1);
  col = mix(col, c2, (1.0 - gridLine) * 0.14);

  // Recessed rounded-square die-cut ghost mark left on the waxy sheet where the puffy sticker sat.
  float ghostBox = abs(sdBoxR(bp - vec2(0.05, 0.0), vec2(0.35, 0.35), 0.12));
  float ghostMask = 1.0 - smoothstep(0.016, 0.016 + aa, ghostBox);
  col = mix(col, c2, ghostMask * 0.55);

  // Sweeping diagonal glossy wax lamp-sheen band across the sheet (c1 accent).
  float sheenPos = (bp.x * 0.82 + bp.y * 0.57) - mix(-0.75, 0.82, clamp(U * 1.15, 0.0, 1.0));
  float sheenBand = EDGE > 0.2
    ? exp(-pow(abs(sheenPos * 3.4), 2.0))
    : step(abs(sheenPos), 0.15);
  float sheenStr = clamp(0.24 + 0.44 * p_sheen, 0.12, 0.88);
  col = mix(col, c1, sheenBand * sheenStr);

  // Bright curled release rim along the right edge where the backing pulls away from the vinyl.
  float rightDist = (centerX + halfW) - p.x;
  float stripRim = 1.0 - smoothstep(0.0, 0.09 + 0.05 * p_curl, rightDist);
  col = mix(col, mix(c1, c2, 0.35), stripRim * clamp(0.25 + sl * 0.9, 0.0, 0.85));

  if (EDGE > 0.2) {
    float bodyA = (1.0 - smoothstep(-0.026, 0.026, d * sc));
    float g = halo(max(d * sc, 0.0), 0.075) * EDGE * clamp(0.14 + 0.14 * p_sheen, 0.1, 0.32);
    return vec4(mix(c1, col, clamp(bodyA * 1.1, 0.0, 1.0)), clamp(max(bodyA, g), 0.0, 1.0));
  }
  float a = fill(d * sc);
  return vec4(inked(col, d * sc), a);
}`,
});

export const puffyVinylSticker = defineShape({
  name: 'puffy-vinyl-sticker',
  about: 'A glossy raised puffy vinyl star-badge sticker with a domed specular rim and peeling corner curl flap.',
  thin: '',
  params: {
    scale: 1,
    curl: 0,
    dome: 1,
    lift: 0,
  },
  glsl: `float sdRoundedStar(vec2 p, float r) {
  // Plump 5-point puffy star emblem (zero loops, WGSL-portable).
  float ang = atan(p.y, p.x);
  float starWave = pow(max(0.0, 0.5 + 0.5 * cos(ang * 5.0 - 1.570796)), 1.45);
  float lobe = 0.62 + 0.38 * starWave;
  return length(p) - r * lobe;
}

float sdStickerBadge(vec2 p) {
  vec2 q = abs(p) - vec2(0.36, 0.36);
  return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - 0.15;
}

vec4 shape(vec2 uv) {
  if (p_scale < 0.02) return vec4(c0, 0.0);
  float sc = max(p_scale, 0.02);
  vec2 p = uv / sc;

  float badgeD = sdStickerBadge(p);

  // Diagonal peel fold across the bottom-right corner (+x, -y) folding INWARD over the sticker face!
  float curlAmt = clamp(p_curl, 0.0, 1.4);
  float peelOffset = mix(0.66, 0.16, clamp(curlAmt * 0.62, 0.0, 1.0));
  vec2 peelN = vec2(0.7071, -0.7071);
  // Subtle organic curve along the fold crease so the lifted vinyl feels supple and puffy.
  float along = dot(p, vec2(0.7071, 0.7071));
  float peelPlane = dot(p, peelN) - (peelOffset - along * along * 0.1 * clamp(curlAmt, 0.0, 1.0));

  // Unpeeled sticker face lives where peelPlane <= 0 (bottom-right corner cleanly peeled away).
  float mainD = curlAmt > 0.03 ? max(badgeD, peelPlane) : badgeD;

  // Curled corner folded INWARD across the fold line (also on the peelPlane <= 0 side!).
  vec2 mirrorP = p - 2.0 * peelN * peelPlane;
  float flapBadge = sdStickerBadge(mirrorP);
  float flapD = max(flapBadge, peelPlane);

  float d = mainD;
  float aa = EDGE > 0.2 ? 0.02 : max(0.009, PIXEL * 0.85);
  float onFlap = curlAmt > 0.03 ? (1.0 - smoothstep(-aa, aa, flapD)) : 0.0;

  // Raised puffy PVC pillow shading: plump bright c0 dome, soft curved pillow bevel toward rim.
  float domeAmt = clamp(0.4 + 0.42 * p_dome, 0.25, 0.96);
  float edgePillowy = smoothstep(-0.32, -0.01, badgeD);
  float lightDot = clamp(dot(normalize(p + vec2(0.0001)), vec2(-0.62, 0.78)), -1.0, 1.0);
  vec3 vinylCol = mix(c0, c2, edgePillowy * (0.24 + 0.3 * (1.0 - (lightDot * 0.5 + 0.5))) * domeAmt);

  // Crisp glossy outer vinyl cushion lip highlight on upper-left rim.
  float rimGlow = (1.0 - smoothstep(0.0, 0.055, abs(badgeD + 0.055))) * smoothstep(-0.2, 0.8, lightDot);
  vinylCol = mix(vinylCol, mix(c1, c0, 0.35), rimGlow * 0.58 * domeAmt);

  // Plump puffy central 5-point star emblem in vivid c1 (accent) with raised cushion shading.
  float starD = sdRoundedStar(p, 0.35);
  float onStar = 1.0 - smoothstep(-aa, aa, starD);
  float starShade = smoothstep(-0.18, 0.0, starD);
  vec3 starCol = mix(c1, mix(c1, c2, 0.34), starShade * 0.38 * domeAmt);
  vinylCol = mix(vinylCol, starCol, onStar * 0.96);

  // Glossy curved vinyl specular crescent gliding across upper-left pillow crown + mini star glint.
  float specShift = p_lift * 0.06;
  vec2 sp = p - vec2(-0.17 + specShift, 0.21 + specShift);
  vec2 spRot = vec2(sp.x * 0.78 + sp.y * 0.62, -sp.x * 0.62 + sp.y * 0.78);
  float specD = length(spRot * vec2(0.75, 1.9)) - (0.09 + 0.03 * p_dome);
  float onSpec = 1.0 - smoothstep(-aa, aa + 0.025 * EDGE, specD);
  float dotSpec = 1.0 - smoothstep(-aa, aa + 0.015 * EDGE, length(p - vec2(-0.04 + specShift, 0.09 + specShift)) - 0.045);
  float glossMask = max(onSpec, dotSpec * 0.8);
  vinylCol = mix(vinylCol, mix(c1, c0, 0.18), glossMask * clamp(0.45 + 0.38 * p_dome, 0.3, 0.92));

  // Cast shadow on the sticker face just behind the inward-curled corner flap for crisp 3D depth.
  float flapEdgeShadow = (1.0 - smoothstep(0.0, 0.14 + 0.06 * curlAmt, max(flapD, 0.0))) * smoothstep(0.03, 0.22, curlAmt);
  vinylCol = mix(vinylCol, c2 * 0.48, flapEdgeShadow * 0.65 * (1.0 - onFlap));

  // Curled adhesive vinyl underside (c2 shaded + glossy highlight along the rounded bend crease).
  float bendRidge = 1.0 - smoothstep(0.0, 0.085, abs(peelPlane));
  float flapTip = smoothstep(0.02, 0.24, -peelPlane);
  vec3 flapCol = mix(mix(c2, c0, 0.32), c2 * 0.85, flapTip * 0.4);
  flapCol = mix(flapCol, c1, bendRidge * 0.72);
  // Crisp thin outline separating the folded corner flap from the sticker face underneath.
  float flapBorder = 1.0 - smoothstep(0.0, 0.022 + aa, abs(flapD));
  vec3 col = mix(vinylCol, flapCol, onFlap);
  col = mix(col, c2 * 0.45, flapBorder * smoothstep(0.03, 0.2, curlAmt) * 0.7);

  if (EDGE > 0.2) {
    float bodyA = (1.0 - smoothstep(-0.024, 0.024, d * sc));
    float g = halo(max(d * sc, 0.0), 0.085) * EDGE * clamp(0.16 + 0.22 * p_lift, 0.1, 0.4);
    return vec4(mix(c1, col, clamp(bodyA * 1.15, 0.0, 1.0)), clamp(max(bodyA, g), 0.0, 1.0));
  }
  float bodyA = fill(d * sc);
  return vec4(inked(col, d * sc), bodyA);
}`,
});
