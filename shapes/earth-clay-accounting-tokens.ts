// Custom shapes for earth.clay-accounting-tokens: a merchant's dusty counting plinth, hand-molded 3/4-view clay
// accounting discs with incised tally impressions, and delicate ceramic rim-click rings.
import { defineShape } from '../core/define.ts';

export const clayCounterPlinth = defineShape({
  name: 'clay-counter-plinth',
  about:
    'A dusty merchant stone counter pool beneath a growing stack of clay accounting tokens, with a cast column ' +
    'shadow and warm lamplit rim. Painted with c0 deep counter shadow, c1 dusty stone top, c2 warm rim edge.',
  thin: '',
  params: {
    /** Outer counter pool radius in uv units. */
    radius: 0.78,
    /** Cast shadow radius growing slightly as the clay stack rises (0.2..0.55). */
    shadow: 0.38,
    /** Warm merchant-lamp highlight contrast 0.25..1.6. */
    lamp: 0.9,
  },
  glsl: `vec4 shape(vec2 uv) {
  float rad = length(uv);
  float r = max(p_radius, 0.1);
  float dPool = rad - r;

  // Subtle carved stone grain across the merchant counter surface.
  float grain = vnoise(uv * 8.5 + vec2(PLAY * 7.0, 2.3));
  float ringGroove = (1.0 - smoothstep(0.0, 0.05, abs(rad - r * 0.84)));
  float shadowDist = length(uv - vec2(0.06, -0.04)) - clamp(p_shadow, 0.15, 0.65);
  float castShadow = 1.0 - smoothstep(-0.08, 0.16, shadowDist);

  float edgeGuard = 1.0 - smoothstep(0.82, 0.98, max(abs(uv.x), abs(uv.y)));
  float bodyA = mix(fill(dPool), max(fill(dPool) * 0.78, halo(max(dPool, 0.0), 0.14) * 0.5), EDGE) * edgeGuard;

  // Subdued counter surface so bright terracotta tokens & dust pop cleanly on top.
  vec3 stoneCol = mix(c0 * 0.68, c1 * 0.86, 0.35 + 0.45 * grain);
  stoneCol = mix(stoneCol, c2 * 0.92, ringGroove * 0.45 * min(p_lamp, 1.3));
  stoneCol = mix(stoneCol, c0 * 0.34, castShadow * 0.68);

  if (EDGE < 0.2) {
    vec3 flatCol = mix(c0 * 0.66, c1 * 0.78, step(0.5, grain));
    flatCol = mix(flatCol, c2, step(0.45, ringGroove));
    flatCol = mix(flatCol, c0 * 0.36, step(0.5, castShadow));
    return vec4(inked(flatCol, dPool), fill(dPool));
  }

  return vec4(inked(stoneCol, dPool), clamp(bodyA, 0.0, 1.0));
}`,
});

export const clayAccountingToken = defineShape({
  name: 'clay-accounting-token',
  about:
    'A single hand-molded clay counting disc seen from a 3/4 counter angle: curved baked-clay cylinder side wall, ' +
    'elliptical top face with incised Mesopotamian tally crescent/notches, and warm rim highlight. Painted with ' +
    'c0 baked clay top face, c1 deeper cylinder side rim, c2 lamplit bevel & tally edge.',
  thin: '',
  params: {
    /** Horizontal radius of the clay disc inside its quad (uv units). */
    radius: 0.72,
    /** Cylinder side wall thickness in uv units. */
    thick: 0.28,
    /** Subtle squash on landing (0 = normal, 0.15 = brief landing squash). */
    squash: 0,
    /** Variant index per disc so each token has its own slightly handmade tally mark & grain. */
    tokenId: 0,
    /** Highlight contrast on the stamped mark and bevel lip (0.25..1.6). */
    stampGlow: 0.9,
  },
  glsl: `vec4 shape(vec2 uv) {
  float rx = max(p_radius * (1.0 + 0.45 * p_squash), 0.15);
  float ry = rx * 0.44;
  float th = max(p_thick * (1.0 - 0.55 * p_squash), 0.08);

  // Subtle organic hand-pressed wobble around the rim so the clay feels hand-molded.
  float ang = atan(uv.y, uv.x);
  float hand = 0.018 * sin(ang * 3.0 + p_tokenId * 2.1 + PLAY * 6.283) +
               0.011 * cos(ang * 5.0 - p_tokenId * 1.7);
  float rxe = rx + hand;
  float rye = ry + hand * 0.44;

  // Top elliptical face centred at y = +th * 0.5; bottom ellipse at y = -th * 0.5.
  vec2 topP = vec2(uv.x / rxe, (uv.y - th * 0.5) / rye);
  float dTop = (length(topP) - 1.0) * rye;

  vec2 botP = vec2(uv.x / rxe, (uv.y + th * 0.5) / rye);
  float dBot = (length(botP) - 1.0) * rye;

  // Cylinder side band connecting top and bottom ellipses.
  float dBand = max(abs(uv.x) - rxe, abs(uv.y) - th * 0.5);
  float dBody = min(dTop, min(dBot, dBand));
  float bodyA = fill(dBody);
  float topMask = fillw(dTop, 0.24);

  // Fine baked-clay surface speckle & finger-smoothed texture.
  float clayGrain = vnoise(uv * 11.0 + vec2(p_tokenId * 3.7 + PLAY * 5.0, 1.9));

  // Incised ancient accounting impression on the top face: a crisp crescent arc + 1..3 tally dashes.
  vec2 tp = rot2(0.25 * sin(p_tokenId * 1.9 + PLAY * 4.0)) * topP;
  float cresOut = length(tp - vec2(-0.14, 0.02)) - 0.36;
  float cresIn = length(tp - vec2(-0.02, 0.06)) - 0.30;
  float dCres = max(cresOut, -cresIn);
  float nDash = 1.0 + mod(floor(p_tokenId + 0.5), 3.0);
  float dDash = 1.0;
  for (int i = 0; i < 3; i++) {
    float fi = float(i);
    if (fi < nDash) {
      float dx = 0.22 + fi * 0.16;
      float seg = max(abs(tp.x - dx) - 0.045, abs(tp.y) - 0.22);
      dDash = min(dDash, seg);
    }
  }
  float dMark = min(dCres, dDash) * rye;
  float markFill = fillw(dMark, 0.16) * topMask;
  // Bright clay lip pushed up along the lower-right edge of the incised mark catching the counter lamp.
  float markLip = fillw(dMark - 0.025, 0.16) * (1.0 - markFill) * topMask * step(-0.2, tp.x - tp.y);

  // Cylindrical side-wall shading: lit softly on the upper-left, deeper clay shadow on the right & base.
  float sideLight = clamp(0.55 - 0.48 * (uv.x / max(rxe, 0.1)), 0.0, 1.0);
  float rimRidge = (1.0 - smoothstep(0.0, 0.055, abs(dTop))) * bodyA;
  float glowK = clamp(p_stampGlow, 0.25, 1.6);

  vec3 sideCol = mix(c1 * 0.52, mix(c1, c0, 0.32), sideLight * (0.75 + 0.25 * clayGrain));
  vec3 topCol = mix(c0 * 0.84, mix(c0, c2, 0.24 * min(glowK, 1.3)), 0.45 + 0.45 * (0.5 - topP.x * 0.4 + clayGrain * 0.3));
  // Incised mark sits dark in baked clay shadow, framed by a warm lamplit rim highlight.
  topCol = mix(topCol, c1 * 0.44, markFill * 0.85);
  topCol = mix(topCol, c2, markLip * 0.72 * min(glowK, 1.3));

  vec3 col = mix(sideCol, topCol, topMask);
  col = mix(col, c2, rimRidge * 0.65 * min(glowK, 1.35));

  if (EDGE < 0.2) {
    vec3 flatSide = mix(c1 * 0.56, c1 * 0.92, step(0.45, sideLight));
    vec3 flatTop = mix(c0, c1 * 0.44, step(0.48, markFill));
    flatTop = mix(flatTop, c2, step(0.42, markLip));
    vec3 flatCol = mix(flatSide, flatTop, step(0.5, topMask));
    flatCol = mix(flatCol, c2, step(0.52, rimRidge));
    col = flatCol;
  }

  float edgeGuard = 1.0 - smoothstep(0.84, 0.98, max(abs(uv.x), abs(uv.y)));
  float softHalo = EDGE * 0.16 * halo(max(dBody, 0.0), 0.10) * edgeGuard;
  return vec4(inked(col, dBody), max(bodyA, softHalo));
}`,
});

export const clayClickRim = defineShape({
  name: 'clay-click-rim',
  about:
    'A crisp thin ring of dusty lamplight expanding softly from a clay token rim at the moment it clicks into place. ' +
    'Painted with c0 warm rim accent, c1 bright ceramic click core, c2 trailing dust tint.',
  thin: 'width',
  params: {
    /** Ring radius in quad uv units (<= 0.74 so halo never clips quad edge). */
    radius: 0.5,
    /** Ring width in quad uv units (tapers cleanly to 0). */
    width: 0.06,
  },
  glsl: `vec4 shape(vec2 uv) {
  float rad = length(uv);
  float w = max(p_width, 0.0);
  float alive = smoothstep(0.003, 0.016, w);
  float d = abs(rad - p_radius) - w * 0.5;

  float edgeGuard = 1.0 - smoothstep(0.78, 0.97, max(abs(uv.x), abs(uv.y)));
  float coreBand = fillw(d, 0.26);
  float softHalo = EDGE * 0.65 * halo(max(d, 0.0), max(w * 2.2 + 0.02, 0.035));
  float a = max(coreBand, softHalo) * alive * edgeGuard;

  float innerHot = 1.0 - clamp(abs(rad - p_radius) / max(w * 0.5, 0.018), 0.0, 1.0);
  vec3 col = mix(c2, c0, 0.45 + 0.55 * coreBand);
  col = mix(col, c1, innerHot * innerHot * 0.76);

  if (EDGE < 0.2) {
    float flatW = max(w, 0.55 * PIXEL);
    float dFlat = abs(rad - p_radius) - flatW * 0.5;
    float flatBand = fillw(dFlat, 0.20) * smoothstep(0.015, 0.032, w);
    return vec4(mix(c0, c1, step(0.48, innerHot)), flatBand);
  }

  return vec4(col, clamp(a, 0.0, 1.0));
}`,
});
