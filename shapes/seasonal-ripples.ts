// Seasonal water surface shapes: expanding ripple crests and the specular arcs and small beads that crown them.
// Both shapes lie flat on the water floor (space: 'ground'), share the same seeded drop spots and ring birth
// schedule, and blend their colour and motion across four season phases driven by the same `season` input, so
// the surface visibly turns from spring through summer and autumn into winter and back again.
import { defineShape } from '../core/define.ts';

const SHARED = {
  /** Number of ripple slots in rotation (up to 8). */
  count: 7,
  /** Radius of the scattered pool of drop spots in quad uv units. */
  area: 0.6,
  /** Largest ring radius in quad uv units. */
  ring: 0.27,
  /** Crest half-width in quad uv units. */
  width: 0.028,
  /** Share of one 2 s ring turn each ripple stays visible, 0.3..0.95. */
  life: 0.72,
  /** 1 while looping; eased to 0 over the release so no new ring appears and the surface clears. */
  open: 1,
  /** 1 in flat themes (opaque bands that thin away), 0 in soft themes (glowing fades). */
  solid: 0,
  /** Season phase in turns: 0 spring, 1 summer, 2 autumn, 3 winter (wraps around). */
  season: 0,
  /** Soft halo strength around each crest in soft themes. */
  bloom: 0.78,
};

const CORE_GLSL = `
struct DropSpot {
  vec2 d;
  float dist;
  float age;
  float alive;
  float h;
};

// Four blend weights (spring, summer, autumn, winter) from one season phase in turns.
vec4 seasonW(float phase) {
  float p = mod(phase, 4.0);
  float a = 1.0 - smoothstep(0.30, 0.62, abs(mod(p + 2.0, 4.0) - 2.0));
  float b = 1.0 - smoothstep(0.30, 0.62, abs(mod(p - 1.0 + 6.0, 4.0) - 2.0));
  float c = 1.0 - smoothstep(0.30, 0.62, abs(mod(p - 2.0 + 6.0, 4.0) - 2.0));
  float d = 1.0 - smoothstep(0.30, 0.62, abs(mod(p - 3.0 + 6.0, 4.0) - 2.0));
  return vec4(a, b, c, d) / max(a + b + c + d, 1e-4);
}

float seasonSpread(float age, float expo) {
  return 1.0 - pow(max(1.0 - age, 1e-4), expo);
}

float spreadSize(float age, float sizeVar, float expo) {
  return p_ring * sizeVar * (0.08 + 0.92 * seasonSpread(age, expo));
}

DropSpot dropSpot(vec2 uv, int idx) {
  DropSpot s;
  float id = float(idx);
  float used = step(id, p_count - 0.5);
  float play = fract(PLAY);
  float k = mod(id, 32.0);
  float h0 = hash21(vec2(k * 0.73 + 0.11, play * 13.17 + 0.23));
  float h1 = hash21(vec2(k * 1.29 + 0.37, play * 19.71 + 0.41));
  float h2 = hash21(vec2(k * 1.91 + 0.61, play * 7.47 + 0.79));
  float scatter = clamp(p_area * 4.0, 0.0, 1.0);
  float jitter = (h0 - 0.5) * (0.65 / max(p_count, 1.0)) * scatter;
  float birth = fract((id + 0.5) / max(p_count, 1.0) + jitter + play);
  float cyc = fract(U * 4.0 - birth);
  s.alive = used * step(cyc, p_life) * step(0.001, p_open);
  s.age = clamp(cyc / max(p_life, 0.01), 0.0, 1.0);
  float ang = id * 2.3999632 + play * 6.2831853 + (h1 - 0.5) * 1.25;
  float uRad = clamp(fract(id * 0.618034 + play * 0.73) * 0.6 + h2 * 0.4, 0.06, 0.98);
  float rad = sqrt(uRad) * p_area;
  vec2 center = vec2(cos(ang), sin(ang)) * rad;
  s.d = uv - center;
  s.dist = length(s.d);
  s.h = h2;
  return s;
}

// Flat themes: half-width of a crisp band that grows in, then thins out with age and closes with the release.
float flatHalf(float baseW, float age, float px) {
  float isPix = step(0.0001, PIXEL);
  float startW = mix(max(baseW * 1.3, px * 2.4), max(baseW * 0.72, PIXEL * 0.85), isPix);
  float grow = 0.55 + 0.45 * smoothstep(0.0, 0.08, age);
  float decay = pow(max(1.0 - age, 1e-4), 0.72);
  return startW * grow * decay * p_open;
}

float flatCut(float px) {
  return mix(px * 0.8, PIXEL * 0.28, step(0.0001, PIXEL));
}

float ringSizeVar(float h) {
  float scatter = clamp(p_area * 4.0, 0.0, 1.0);
  return mix(1.0, 0.78 + 0.22 * h, scatter);
}

// Seasonal ring dynamics shared by both shapes: spread exponent, crest width and echo strength.
vec4 seasonDyn(vec4 W) {
  float expo = W.x * 1.55 + W.y * 1.30 + W.z * 1.85 + W.w * 2.05;
  float wid = W.x * 0.95 + W.y * 1.18 + W.z * 1.30 + W.w * 0.72;
  float echo = W.x * 0.55 + W.y * 0.32 + W.z * 0.95 + W.w * 0.62;
  return vec4(expo, wid, echo, 0.0);
}
`;

export const seasonPool = defineShape({
  name: 'season-pool',
  about: 'A softly wobbling water pool on the ground whose sheen shifts tint and ripples with the seasons.',
  params: {
    /** Pool radius in quad uv units. */
    reach: 0.85,
    /** 1 while looping; eases to 0 over the release so the pool draws shut. */
    open: 1,
    /** 1 in flat themes (opaque flat pool with bands), 0 in soft themes (translucent sheen). */
    solid: 0,
    /** Season phase in turns: 0 spring, 1 summer, 2 autumn, 3 winter. */
    season: 0,
    /** Number of soft sheen bands running across the pool. */
    bands: 3,
    /** Strength of the moving sheen and bright rim in soft themes. */
    sheen: 0.6,
  },
  glsl: `
vec4 seasonW(float phase) {
  float p = mod(phase, 4.0);
  float a = 1.0 - smoothstep(0.30, 0.62, abs(mod(p + 2.0, 4.0) - 2.0));
  float b = 1.0 - smoothstep(0.30, 0.62, abs(mod(p - 1.0 + 6.0, 4.0) - 2.0));
  float c = 1.0 - smoothstep(0.30, 0.62, abs(mod(p - 2.0 + 6.0, 4.0) - 2.0));
  float d = 1.0 - smoothstep(0.30, 0.62, abs(mod(p - 3.0 + 6.0, 4.0) - 2.0));
  return vec4(a, b, c, d) / max(a + b + c + d, 1e-4);
}
vec4 shape(vec2 uv) {
  vec4 W = seasonW(p_season);
  vec3 poolCol = mix(c0, c1, 0.10 + 0.08 * W.x + 0.14 * W.y);
  poolCol = mix(poolCol, c2, 0.10 * W.z + 0.20 * W.w);
  float ang = atan(uv.y, uv.x + 1e-6);
  float wob = 1.0 + 0.035 * sin(ang * 3.0 + PLAY * 6.2831853 + U * 4.0 * 6.2831853)
    + 0.02 * sin(ang * 5.0 - PLAY * 4.0 - U * 4.0 * 6.2831853);
  float reach = p_reach * wob * p_open;
  float r = length(uv);
  float d = r - reach;
  float sheen = 0.5 + 0.5 * cos(r / max(reach, 0.05) * p_bands * 6.2831853 - U * 4.0 * 6.2831853 + PLAY * 6.2831853);

  if (p_solid >= 0.5) {
    // Flat themes: a deep base pool so bright crests and arcs stand out, with a seasonal lean and soft bands.
    vec3 flatCol = mix(c0, c1, 0.10 + 0.10 * W.x + 0.08 * W.y);
    flatCol = mix(flatCol, c2, 0.08 * W.z + 0.16 * W.w);
    vec3 rgb = mix(flatCol, c2, 0.20 * step(0.72, sheen));
    rgb = mix(rgb, c1, 0.16 * step(0.45, sheen) * (1.0 - step(0.72, sheen)));
    return vec4(inked(rgb, d), fill(d) * step(0.02, p_open));
  }

  float inside = fill(d);
  float rim = halo(abs(d), 0.05);
  float veil = inside * (0.24 + 0.17 * sheen * p_sheen);
  float edge = rim * 0.42 * p_sheen;
  float alpha = clamp(max(veil, edge), 0.0, 1.0) * p_open * 0.82;
  vec3 rgb = mix(poolCol, c0, 0.30 * rim + 0.15 * sheen * p_sheen);
  return vec4(rgb, alpha);
}`,
});

export const seasonRipples = defineShape({
  name: 'season-ripples',
  about: 'Expanding water ripple crests on the ground that shift character through spring, summer, autumn and winter.',
  params: {
    ...SHARED,
    /** Strength of the trailing concentric echo ring inside each crest. */
    echo: 0.55,
  },
  glsl: `${CORE_GLSL}
vec4 shape(vec2 uv) {
  float px = max(PIXEL, 0.7071 * length(fwidth(uv)));
  float border = 1.0 - smoothstep(0.9, 0.99, max(abs(uv.x), abs(uv.y)));
  vec4 W = seasonW(p_season);
  vec4 dyn = seasonDyn(W);
  float expo = dyn.x;
  float wid = dyn.y;
  float echoAmt = clamp(p_echo * dyn.z, 0.0, 1.25);

  // Seasonal ring colour built only from the layer's three roles: primary-heavy in spring and summer,
  // accent-heavy in autumn and winter, so the crests always stand out over the deeper pool.
  vec3 ringCol = mix(c0, c1, 0.20) * W.x + mix(c0, c1, 0.55) * W.y
    + mix(c1, c2, 0.55) * W.z + mix(c2, c0, 0.20) * W.w;

  float sumA = 0.0;
  float maxA = 0.0;
  float hot = 0.0;
  float flatCover = 0.0;
  float minInkD = 1.0;
  float innerShade = 0.0;

  for (int i = 0; i < 8; i++) {
    DropSpot s = dropSpot(uv, i);
    float sizeVar = ringSizeVar(s.h);
    float rMain = spreadSize(s.age, sizeVar, expo);
    float dr = s.dist - rMain;

    // Trailing concentric echo ring that starts a beat after the leading crest.
    float eAge = clamp((s.age - 0.12) / 0.88, 0.0, 1.0);
    float eOn = s.alive * step(0.12, s.age);
    float rEcho = spreadSize(eAge, sizeVar, expo) * 0.69;
    float drE = s.dist - rEcho;

    if (p_solid >= 0.5) {
      float hw = flatHalf(p_width * wid, s.age, px);
      float show = s.alive * step(flatCut(px), hw);
      float effW = max(hw, 0.52 * PIXEL);
      float band = stroke(dr, effW) * show;
      float inkD = mix(1.0, (abs(dr) - hw) * max(1.0, 0.16 / max(hw, 1e-4)), show);
      minInkD = min(minInkD, inkD);
      flatCover = max(flatCover, band);
      innerShade = max(innerShade, band * (1.0 - step(0.0, dr)));

      float hwE = flatHalf(p_width * wid * 0.72, eAge, px);
      float showE = eOn * step(flatCut(px), hwE) * step(0.01, echoAmt);
      float bandE = stroke(drE, max(hwE, 0.52 * PIXEL)) * showE;
      float inkDE = mix(1.0, (abs(drE) - hwE) * max(1.0, 0.16 / max(hwE, 1e-4)), showE);
      minInkD = min(minInkD, inkDE);
      flatCover = max(flatCover, bandE);
    } else {
      float fadeIn = smoothstep(0.0, 0.09, s.age);
      float fadeOut = pow(max(1.0 - s.age, 1e-4), 1.18);
      float env = s.alive * fadeIn * fadeOut * p_open;
      float hw = p_width * wid * mix(1.15, 0.5, s.age) * mix(0.45, 1.0, p_open);
      float crest = stroke(dr, hw);
      float sheen = EDGE * 0.52 * p_bloom * halo(abs(dr), hw * 2.8 + 0.022);
      float ca = max(crest, sheen) * env;
      sumA += ca;
      maxA = max(maxA, ca);
      hot = max(hot, crest * env);

      float envE = eOn * smoothstep(0.0, 0.10, eAge) * pow(max(1.0 - eAge, 1e-4), 1.25) * p_open * echoAmt;
      float hwE = p_width * wid * 0.72 * mix(1.0, 0.45, eAge) * mix(0.45, 1.0, p_open);
      float caE = max(stroke(drE, hwE), EDGE * 0.42 * p_bloom * halo(abs(drE), hwE * 2.6 + 0.016)) * envE;
      sumA += caE;
      maxA = max(maxA, caE);
    }
  }

  if (p_solid >= 0.5) {
    return vec4(inked(mix(ringCol, c1, 0.12 * innerShade), minInkD), flatCover * step(0.05, border));
  }

  float crossBoost = clamp((sumA - maxA) * 0.9, 0.0, 1.0);
  float alpha = clamp(sumA, 0.0, 1.0) * border;
  vec3 rgb = mix(ringCol, c0, clamp(hot * 0.25 + crossBoost * 0.32, 0.0, 0.6));
  return vec4(rgb, alpha);
}`,
});

export const seasonGlints = defineShape({
  name: 'season-glints',
  about: 'Specular arcs, newborn drop beads and winter frost lines crowning seasonal water ripple crests.',
  params: {
    ...SHARED,
    /** Direction of the light catching the crest arcs, in radians. */
    lightAngle: 2.25,
    /** Length and prominence of the crest highlight arcs. */
    strength: 1,
  },
  glsl: `${CORE_GLSL}
vec4 shape(vec2 uv) {
  float px = max(PIXEL, 0.7071 * length(fwidth(uv)));
  float border = 1.0 - smoothstep(0.9, 0.99, max(abs(uv.x), abs(uv.y)));
  vec4 W = seasonW(p_season);
  vec4 dyn = seasonDyn(W);
  float expo = dyn.x;
  float wid = dyn.y;
  float arcLen = (W.x * 0.85 + W.y * 1.22 + W.z * 0.92 + W.w * 0.72) * p_strength;
  float beadAmt = (W.x * 0.75 + W.y * 1.10 + W.z * 0.65 + W.w * 0.95) * p_strength;
  float frost = W.w * 0.55 * p_strength;
  vec3 gCol = mix(c0, c1, 0.55) * W.x + mix(c1, c0, 0.25) * W.y
    + mix(c0, c2, 0.40) * W.z + mix(c1, c0, 0.45) * W.w;

  float sumA = 0.0;
  float corePeak = 0.0;
  float flatCover = 0.0;
  float minInkD = 1.0;

  for (int i = 0; i < 8; i++) {
    DropSpot s = dropSpot(uv, i);
    float sizeVar = ringSizeVar(s.h);
    float r0 = spreadSize(s.age, sizeVar, expo);
    float ang = atan(s.d.y, s.d.x + 1e-6);
    float dAng = abs(atan(sin(ang - p_lightAngle), cos(ang - p_lightAngle)));
    float dBack = abs(atan(sin(ang - p_lightAngle - 3.14159265), cos(ang - p_lightAngle - 3.14159265)));
    float arcSpan = clamp(arcLen * (1.0 - 0.2 * s.age), 0.15, 1.65);
    float dr = s.dist - (r0 + p_width * wid * 0.16);
    float drF = s.dist - r0 * 0.93;

    float beadOn = s.alive * step(s.age, 0.16) * beadAmt;
    float beadLife = 1.0 - clamp(s.age / 0.16, 0.0, 1.0);

    if (p_solid >= 0.5) {
      float hw = flatHalf(p_width * wid * 0.96, s.age, px);
      float show = s.alive * step(flatCut(px), hw) * step(0.01, p_strength);
      float effW = max(hw, 0.52 * PIXEL);
      float radialD = abs(dr) - effW;
      float arcFade = 0.45 + 0.55 * (1.0 - s.age) * p_open;
      float mainArcD = (dAng - arcSpan * arcFade) * max(r0, 0.06);
      float backArcD = (dBack - arcSpan * 0.5 * arcFade) * max(r0, 0.06);
      float dArc = min(max(radialD, mainArcD), max(radialD, backArcD));
      float aa = fwidth(dArc) * 0.75 + 0.0005;
      float mask = (PIXEL > 0.0 ? step(dArc, 0.0) : (1.0 - smoothstep(-2.0 * aa, 0.0, dArc))) * show;
      float inkD = mix(1.0, dArc * max(1.0, 0.16 / max(hw, 1e-4)), show);
      minInkD = min(minInkD, inkD);
      flatCover = max(flatCover, mask);

      // Winter frost hairline inside the crest.
      float hwF = flatHalf(p_width * wid * 0.42, s.age, px);
      float showF = s.alive * step(flatCut(px), hwF) * step(0.02, frost);
      float bandF = stroke(drF, max(hwF, 0.5 * PIXEL)) * showF;
      float inkDF = mix(1.0, (abs(drF) - hwF) * max(1.0, 0.16 / max(hwF, 1e-4)), showF);
      minInkD = min(minInkD, inkDF);
      flatCover = max(flatCover, bandF);

      // Newborn drop bead.
      float bRad = max(p_width * 0.95, PIXEL * 0.65) * beadLife * p_open;
      float bShow = beadOn * step(max(px * 0.75, PIXEL * 0.45), bRad);
      float bMask = (PIXEL > 0.0 ? step(s.dist, bRad) : fillw(s.dist - bRad, 0.15)) * bShow;
      flatCover = max(flatCover, bMask);
    } else {
      float fadeIn = smoothstep(0.0, 0.07, s.age);
      float fadeOut = pow(max(1.0 - s.age, 1e-4), 1.1);
      float env = s.alive * fadeIn * fadeOut * p_open * clamp(0.5 + 0.5 * p_strength, 0.0, 1.0);
      float mainArc = pow(clamp(1.0 - dAng / max(arcSpan, 0.05), 0.0, 1.0), 1.25);
      float backArc = 0.65 * pow(clamp(1.0 - dBack / max(arcSpan * 0.5, 0.05), 0.0, 1.0), 1.4);
      float angMask = max(mainArc, backArc);
      float hw = p_width * wid * mix(1.08, 0.48, s.age) * mix(0.45, 1.0, p_open);
      float line = stroke(dr, hw);
      float sheen = EDGE * 0.58 * p_bloom * halo(abs(dr), hw * 2.6 + 0.02);
      float ca = max(line, sheen) * angMask * env;
      sumA += ca;
      corePeak = max(corePeak, line * mainArc * env);

      // Winter frost hairline inside the crest.
      float fHw = hw * 0.42;
      float frostLine = stroke(drF, fHw);
      float caF = max(frostLine, EDGE * 0.25 * p_bloom * halo(abs(drF), fHw * 2.2 + 0.012))
        * env * frost * step(0.05, s.age);
      sumA += caF;
      corePeak = max(corePeak, frostLine * env * frost * step(0.05, s.age));

      // Newborn drop contact bead at the ring centre.
      float bRad = p_width * 1.5 * beadLife * p_open;
      float bGlow = beadOn * beadLife * p_open
        * max(fillw(s.dist - bRad, 0.12), EDGE * 0.5 * halo(max(s.dist - bRad, 0.0), p_width * 2.5));
      sumA += bGlow * 0.85;
      corePeak = max(corePeak, bGlow * 0.7);
    }
  }

  if (p_solid >= 0.5) {
    return vec4(inked(gCol, minInkD), flatCover * step(0.05, border));
  }

  float alpha = clamp(sumA, 0.0, 1.0) * border;
  vec3 rgb = mix(gCol, c1, clamp(corePeak * 0.45, 0.0, 0.45));
  return vec4(rgb, alpha);
}`,
});
