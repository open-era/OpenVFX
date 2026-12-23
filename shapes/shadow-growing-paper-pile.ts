import { defineShape } from '../core/define.ts';

/**
 * Contact shadow pool anchored directly under the growing paper pile on the desk surface.
 * Uses solid two-tone bands in flat themes (EDGE < 0.2) and soft penumbra blur in soft themes.
 */
export const pileGroundShadow = defineShape({
  name: 'pile-ground-shadow',
  about:
    'A ground-plane contact shadow pool beneath a growing paper pile, extending toward the cast shadow. ' +
    'c0 umbra, c1 penumbra, c2 outer contrast rim.',
  params: { grow: 1, softness: 0.32, shift: 0.22 },
  glsl: `
float pileRoundBox(vec2 p, vec2 b, float r) {
  vec2 q = abs(p) - b + vec2(r);
  return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - r;
}
vec4 shape(vec2 uv) {
  float g = clamp(p_grow, 0.0, 1.0);
  if (g <= 0.035) return vec4(0.0);
  float sc = 0.28 + 0.72 * pow(g, 0.55);
  vec2 p = uv - vec2(p_shift * g, 0.0);
  vec2 halfSize = vec2(0.54, 0.34) * sc;
  float rad = 0.22 * sc;
  float d = pileRoundBox(p, halfSize, rad);
  vec3 deep = c0 * 0.65;
  if (EDGE < 0.2) {
    float penW = (0.05 + 0.14 * p_softness) * sc;
    float dOuter = d - penW;
    float aOuter = fillw(dOuter, 0.16);
    float aInner = fillw(d, 0.16);
    vec3 rgb = mix(c1 * 0.82, deep, aInner);
    return vec4(inked(rgb, dOuter), aOuter);
  }
  float pen = (0.08 + 0.32 * p_softness) * sc;
  float coreMask = fillw(d, 0.22);
  float midMask = halo(max(d, 0.0), pen);
  vec3 rgb = mix(c1 * 0.85, deep, coreMask);
  rgb = mix(rgb, c2 * 0.9, (1.0 - coreMask) * midMask * 0.28);
  float a = clamp(max(coreMask * 0.92, midMask * 0.72), 0.0, 1.0) * smoothstep(0.0, 0.06, g);
  return vec4(rgb, a);
}`,
});

/**
 * Dramatic foreshortened cast shadow of an accumulating paper pile stretching across the desk surface.
 * Each of the 8 tiers appears in order as the stack grows, casting a stepped, skewed paper-stack silhouette
 * that lies flat in perspective along the desk plane and lengthens continuously as the pile climbs.
 */
export const pileCastShadow = defineShape({
  name: 'pile-cast-shadow',
  about:
    'A foreshortened lengthening cast shadow of eight stacked paper tiers projected across a desk from (0, 0). ' +
    'c0 deep umbra, c1 mid penumbra, c2 subtle outer rim.',
  params: {
    cx: 0.7,
    cy: 0.1,
    w: 0.92,
    h: 1.45,
    len: 1.85,
    ang: 0.84,
    grow: 1,
    exit: 1,
    softness: 0.32,
    skew: 0.38,
    sway: 0,
  },
  glsl: `
vec2 csRot(vec2 p, float a) {
  float c = cos(a);
  float s = sin(a);
  return vec2(c * p.x - s * p.y, s * p.x + c * p.y);
}
float csBox(vec2 p, vec2 b, float r) {
  vec2 d = abs(p) - b + vec2(r);
  return length(max(d, 0.0)) + min(max(d.x, d.y), 0.0) - r;
}
vec4 shape(vec2 uv) {
  float g = clamp(p_grow, 0.0, 1.0);
  float ex = clamp(p_exit, 0.0, 1.0);
  if (g <= 0.035 || ex <= 0.005) return vec4(0.0);
  vec2 q = uv * SIZE + vec2(p_cx, p_cy);
  float invS = 1.0 / max(SIZE.x, SIZE.y);

  // Oblique desk-plane projection: shadow roots at stack base (0, 0) and stretches out along +x,
  // angled slightly down-right at low sun angles and steeper back-right at overhead angles.
  float sAng = sin(p_ang);
  float cAng = cos(p_ang);
  vec2 castDir = normalize(vec2(0.32 + 0.95 * sAng, 0.34 * cAng - 0.24 * sAng));
  float castAngle = atan(castDir.y, castDir.x);
  vec2 perpDir = vec2(-castDir.y, castDir.x);

  // True stack-driven length: grows linearly with active tier height.
  float fullLen = p_len * (0.68 + 0.32 * (p_h / 1.45)) * ex;
  float tierStep = fullLen / 8.0;
  // Foreshortened shadow width across the desk so it reads as a flat cast silhouette, not a chunky block.
  float baseHalfW = 0.36 * p_w * ex;

  float dMin = 99.0;
  float topFrac = 0.0;
  float activeMax = 0.0;
  for (int i = 0; i < 8; i++) {
    float fi = float(i);
    float tk = (fi + 0.5) / 8.0;
    float tStart = fi / 8.0;
    float tEnd = (fi + 0.95) / 8.0;
    float tIn = smoothstep(tStart, tEnd, g);
    float vis = step(0.005, tIn);
    activeMax = max(activeMax, tk * vis);

    // Shadow tier slides outward into its true cast position as that sheaf lands on the pile.
    float along = (fi * tierStep) + tierStep * 0.55 * tIn;
    float stag = sin(fi * 2.4 + PLAY * 6.283) * p_skew * 0.2 * p_w * ex;
    float swayOff = p_sway * tk * 0.14 * ex;
    vec2 center = castDir * along + perpDir * (stag + swayOff);
    vec2 rel = q - center;
    float tilt = cos(fi * 3.1 + PLAY * 4.5) * p_skew * 0.09;
    vec2 lp = csRot(rel, -castAngle + tilt);

    // Slight perspective fan-out and notched page-edge silhouette along the cast length.
    float fan = 1.0 + (0.16 + 0.3 * p_softness) * tk;
    float notch = 0.9 + 0.16 * sin(fi * 3.7 + PLAY * 5.0);
    float halfAlong = max(0.08 * ex, tierStep * 0.64) * (0.45 + 0.55 * tIn);
    float halfAcross = baseHalfW * fan * notch * (0.55 + 0.45 * tIn);
    float d = mix(99.0, csBox(lp, vec2(halfAlong, halfAcross), 0.028 * ex) * invS, vis);
    if (d < dMin) {
      dMin = d;
      topFrac = tk;
    }
  }
  if (dMin > 1.5) return vec4(0.0);

  // Deep umbra near the pile base, gradually softening/lightening along the cast length.
  vec3 umbra = mix(c0 * 0.52, c0 * 0.78, topFrac);
  vec3 penCol = mix(c1 * 0.78, c1 * 0.96, topFrac);

  if (EDGE < 0.2) {
    float penW = (0.012 + 0.052 * p_softness) * ex;
    float rimW = 0.016 * ex;
    float dPen = dMin - penW;
    float dRim = dPen - rimW;
    float aRim = fillw(dRim, 0.14);
    float aPen = fillw(dPen, 0.14);
    float aUmbra = fillw(dMin, 0.14);
    vec3 rgb = mix(c2 * 0.9, penCol, aPen);
    rgb = mix(rgb, umbra, aUmbra);
    return vec4(inked(rgb, dRim), aRim);
  }

  float pen = (0.02 + 0.11 * p_softness) * ex;
  float aUmbra = fillw(dMin, 0.16);
  float aPen = halo(max(dMin, 0.0), pen);
  float rimMask = smoothstep(pen * 1.1, pen * 0.15, max(dMin, 0.0)) * (1.0 - aUmbra * 0.85);
  vec3 rgb = mix(penCol, umbra, aUmbra);
  rgb = mix(rgb, c2, rimMask * 0.58);
  float fadeTip = 1.0 - 0.18 * topFrac;
  float a = clamp(max(aUmbra * fadeTip, aPen * 0.82), 0.0, 1.0) * smoothstep(0.0, 0.05, g) * ex;
  return vec4(rgb, a);
}`,
});

/**
 * The accumulating stack of paper sheets rising upward from y = 0.
 * Bottom tiers stay planted on the desk as new sheaves drop and stack sequentially on top,
 * with a visible 3/4 oblique top page cap, crisp sheet striations, memo bands, and accent sticky tabs.
 */
export const growingPaperPile = defineShape({
  name: 'growing-paper-pile',
  about:
    'A growing stack of paper in eight staggered tiers that stack upward from y = 0 with a 3/4 top page face, page striations and accent sticky tabs. ' +
    'c0 crisp paper, c1 memo sheets and shaded face, c2 sticky-note tabs and accent highlights.',
  params: { cx: 0, cy: 0.85, w: 0.92, h: 1.45, grow: 1, exit: 1, skew: 0.38 },
  glsl: `
vec2 ppRot(vec2 p, float a) {
  float c = cos(a);
  float s = sin(a);
  return vec2(c * p.x - s * p.y, s * p.x + c * p.y);
}
float ppBox(vec2 p, vec2 b, float r) {
  vec2 d = abs(p) - b + vec2(r);
  return length(max(d, 0.0)) + min(max(d.x, d.y), 0.0) - r;
}
vec4 shape(vec2 uv) {
  float g = clamp(p_grow, 0.0, 1.0);
  float ex = clamp(p_exit, 0.0, 1.0);
  if (g <= 0.035 || ex <= 0.005) return vec4(0.0);
  vec2 q = uv * SIZE + vec2(p_cx, p_cy);
  float invS = 1.0 / max(SIZE.x, SIZE.y);
  float tierH = (p_h / 8.0) * ex;
  float curW = p_w * ex;

  // Determine the highest currently visible tier index so we draw a crisp 3/4 top sheet cap on it.
  float topIdx = floor(clamp(g * 8.0 - 0.001, 0.0, 7.0));

  vec3 rgb = c0;
  float a = 0.0;
  for (int i = 0; i < 8; i++) {
    float fi = float(i);
    float tStart = fi / 8.0;
    float tEnd = (fi + 0.85) / 8.0;
    float tIn = smoothstep(tStart, tEnd, g);
    float vis = step(0.14, tIn);

    // Each tier stays planted at its true stack height once landed; new tiers drop gently from slightly above.
    float drop = (1.0 - tIn) * (1.0 - tIn) * 0.11 * p_h * ex;
    float dx = sin(fi * 2.4 + PLAY * 6.283) * p_skew * 0.14 * curW;
    float tilt = cos(fi * 3.1 + PLAY * 4.5) * p_skew * 0.075;
    float cy = (fi + 0.5) * tierH + drop;
    vec2 pc = ppRot(q - vec2(dx, cy), tilt);

    float wScale = (0.94 + 0.08 * sin(fi * 1.9 + PLAY * 3.0)) * (0.65 + 0.35 * tIn);
    vec2 hb = vec2(0.5 * curW * wScale, max(0.036 * ex, 0.52 * tierH * (0.68 + 0.32 * tIn)));
    float d = ppBox(pc, hb, 0.015 * ex) * invS;
    float cover = fillw(d, 0.11) * vis;

    // Role colour assignment across tiers: crisp paper (c0), memo sheaves (c1), accent tinted sheaves (c2).
    float band = mod(fi, 3.0);
    vec3 sheetCol = band < 0.5 ? c0 : (band < 1.5 ? mix(c0, c1, 0.72) : mix(c0, c2, 0.52));
    // Crisp horizontal sheet-edge lines + directional lighting (left lit, right shaded into shadow).
    float lines = 0.5 + 0.5 * sin((pc.y / max(hb.y, 0.01)) * 12.0 + fi * 1.5);
    float lightSide = smoothstep(hb.x * 0.85, -hb.x * 0.55, pc.x);
    vec3 shaded = mix(mix(sheetCol, c1 * 0.78, 0.45), sheetCol, lightSide);
    shaded = mix(shaded, mix(shaded, c0, 0.35), lines * 0.28);

    // Protruding accent sticky-note tab on tiers 1, 4, and 6.
    float tabSide = mod(fi, 2.0) < 0.5 ? 1.0 : -1.0;
    float hasTab = (i == 1 || i == 4 || i == 6) ? 1.0 : 0.0;
    float dTab = 99.0;
    if (hasTab > 0.5) {
      vec2 tp = pc - vec2(tabSide * (hb.x * 0.94), 0.0);
      dTab = ppBox(tp, vec2(0.14 * curW * tIn, hb.y * 0.65), 0.01 * ex) * invS;
    }
    float tabCover = fillw(dTab, 0.11) * vis;

    if (tabCover > 0.35) {
      rgb = inked(c2, dTab);
      a = max(a, tabCover);
    }
    if (cover > 0.35) {
      float topLip = smoothstep(hb.y * 0.35, hb.y * 0.95, pc.y);
      vec3 finalCol = mix(shaded, c0, topLip * 0.38);
      rgb = inked(finalCol, d);
      a = max(a, cover);
    }

    // 3/4 perspective top sheet cap on the topmost active tier so the stack reads clearly as 3D paper sheets.
    if (abs(fi - topIdx) < 0.5 && vis > 0.5) {
      vec2 topP = pc - vec2(0.0, hb.y + 0.06 * curW);
      topP.x -= topP.y * 0.45;
      float dTop = ppBox(topP, vec2(hb.x * 0.94, 0.095 * curW * tIn), 0.014 * ex) * invS;
      float topCover = fillw(dTop, 0.11);
      if (topCover > 0.35) {
        vec3 capCol = mix(c0, c2, 0.16 * smoothstep(-hb.x, hb.x, topP.x));
        rgb = inked(capCol, dTop);
        a = max(a, topCover);
      }
    }
  }
  return vec4(rgb, a);
}`,
});

/**
 * Overhead/angled desk-lamp light cone illuminating the windward crown of the growing paper pile,
 * explaining the virtual light direction that projects the cast shadow.
 */
export const deskLightRim = defineShape({
  name: 'desk-light-rim',
  about:
    'A tapered directional lamp beam shining from upper-left onto the growing paper pile opposite its cast shadow. ' +
    'c0 accent beam, c1 hot core ray, c2 primary outer shaft.',
  params: { ang: 0.84, grow: 1, softness: 0.32 },
  glsl: `
vec2 lrRot(vec2 p, float a) {
  float c = cos(a);
  float s = sin(a);
  return vec2(c * p.x - s * p.y, s * p.x + c * p.y);
}
vec4 shape(vec2 uv) {
  float g = clamp(p_grow, 0.0, 1.0);
  if (g <= 0.035) return vec4(0.0);
  float beamAng = 0.55 * p_ang + 0.18;
  vec2 p = lrRot(uv, beamAng);
  float sc = 0.35 + 0.65 * g;
  // Tapered cone: narrow at lamp source (top, p.y > 0), fanning wider toward the paper pile (p.y < 0).
  float tY = clamp(0.5 - p.y * 0.55, 0.0, 1.0);
  float halfW = mix(0.08, 0.38 + 0.14 * p_softness, tY) * sc;
  float dCone = max(abs(p.x) - halfW, abs(p.y) - 0.76 * sc);
  // Subtle inner bright ray.
  float dRay = max(abs(p.x + 0.04 * sc) - halfW * 0.4, abs(p.y) - 0.7 * sc);

  if (EDGE < 0.2) {
    // Crisp flat light rays: two slim tapered wedges with true signed distance (negative inside).
    float dSlit1 = max(abs(p.x + 0.1 * sc) - max(0.045, halfW * 0.32), abs(p.y) - 0.7 * sc);
    float dSlit2 = max(abs(p.x - 0.16 * sc) - max(0.035, halfW * 0.2), abs(p.y + 0.06) - 0.54 * sc);
    float d = min(dSlit1, dSlit2);
    float aMain = fillw(d, 0.16);
    vec3 rgb = mix(c0, c1, fillw(dSlit1, 0.16));
    rgb = mix(c2, rgb, smoothstep(-0.7, 0.5, p.y));
    return vec4(inked(rgb, d), aMain);
  }

  float blur = 0.12 + 0.24 * p_softness;
  float coneM = halo(max(dCone, 0.0), blur);
  float rayM = halo(max(dRay, 0.0), blur * 0.6);
  float endFade = smoothstep(-0.92, -0.25, p.y) * (1.0 - smoothstep(0.35, 0.92, p.y));
  float a = clamp(max(coneM * 0.56, rayM * 0.78), 0.0, 1.0) * endFade * smoothstep(0.0, 0.08, g);
  vec3 rgb = mix(c2, c0, clamp(coneM, 0.0, 1.0));
  rgb = mix(rgb, c1, rayM * 0.7);
  return vec4(rgb, a);
}`,
});
