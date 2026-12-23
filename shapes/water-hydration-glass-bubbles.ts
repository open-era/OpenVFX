// Custom shapes for water.hydration-glass-bubbles: a pale dawn light wash crossing a kitchen counter,
// and a plain tapered glass tumbler filling with water, curved meniscus, clinging wall bubbles and morning sheen.
import { defineShape } from '../core/define.ts';

const HGB_HELPERS = `
float hgbSegment(vec2 p, vec2 a, vec2 b) {
  vec2 pa = p - a;
  vec2 ba = b - a;
  float h = clamp(dot(pa, ba) / max(dot(ba, ba), 1e-5), 0.0, 1.0);
  return length(pa - ba * h);
}

float hgbCross(vec2 a, vec2 b) {
  return a.x * b.y - a.y * b.x;
}

float hgbQuad(vec2 p, vec2 v0, vec2 v1, vec2 v2, vec2 v3) {
  float d0 = hgbSegment(p, v0, v1);
  float d1 = hgbSegment(p, v1, v2);
  float d2 = hgbSegment(p, v2, v3);
  float d3 = hgbSegment(p, v3, v0);
  float d = min(min(d0, d1), min(d2, d3));
  float k0 = hgbCross(v1 - v0, p - v0);
  float k1 = hgbCross(v2 - v1, p - v1);
  float k2 = hgbCross(v3 - v2, p - v2);
  float k3 = hgbCross(v0 - v3, p - v3);
  bool pos = (k0 >= 0.0) && (k1 >= 0.0) && (k2 >= 0.0) && (k3 >= 0.0);
  bool neg = (k0 <= 0.0) && (k1 <= 0.0) && (k2 <= 0.0) && (k3 <= 0.0);
  return (pos || neg) ? -d : d;
}

float hgbEllipse(vec2 p, vec2 r) {
  float k0 = length(p / r);
  float k1 = length(p / (r * r));
  return k0 * (k0 - 1.0) / max(k1, 1e-4);
}

vec4 hgbOver(vec4 top, vec4 under) {
  float a = top.a + under.a * (1.0 - top.a);
  vec3 c = (top.rgb * top.a + under.rgb * under.a * (1.0 - top.a)) / max(a, 1e-4);
  return vec4(c, a);
}
`;

/** A pale dawn light wash crossing a kitchen counter with a refracted sunlit caustic patch beside the tumbler. */
export const dawnCounter = defineShape({
  name: 'hgb-dawn-counter',
  about:
    'A kitchen counter top crossed by pale morning window light: c0 counter surface, c1 bright dawn highlight, c2 sunlit caustic pool and window wash.',
  params: {
    /** Strength and breadth of the pale dawn light wash and caustic pool. */
    glow: 1.0,
    /** Width scaling of the morning light wash (0 collapses cleanly on exit). */
    width: 0.48,
    /** Fill progress 0..1: refracted caustic brightens gently as water climbs the glass. */
    fill: 0.6,
    /** 1 for flat themes (clean sunlit counter patch & broad window pane, no thin straw-like sticks), 0 for soft wash. */
    solid: 0,
  },
  thin: 'width',
  glsl: `${HGB_HELPERS}
vec4 shape(vec2 uv) {
  float S = clamp(p_solid, 0.0, 1.0);
  float px = max(PIXEL, 0.7071 * length(fwidth(uv)));
  float edgeFade = (1.0 - smoothstep(0.80, 0.98, max(abs(uv.x), abs(uv.y))));
  float glowAmt = clamp(p_glow, 0.2, 2.0);
  float w = max(p_width, 0.0);
  float on = step(mix(0.005, 1.4 * px, S), w);

  // Soft slanted pale dawn window light crossing behind the tumbler from upper-left to lower-right.
  vec2 q = rot2(-0.56) * (uv - vec2(-0.08, 0.06));
  float hw = w * (0.78 + 0.34 * clamp(glowAmt, 0.3, 1.8));
  float lenMask = smoothstep(-0.82, -0.30, q.y) * (1.0 - smoothstep(0.26, 0.84, q.y));
  float pane = 1.0 - smoothstep(hw * 0.22, hw * 1.18, abs(q.x));
  float softCore = 1.0 - smoothstep(0.0, hw * 0.55, abs(q.x));
  float softBeamA = pane * lenMask * (0.20 + 0.32 * softCore * glowAmt) * edgeFade;
  vec3 softBeamCol = mix(c2, c1, clamp(softCore * 0.55, 0.0, 1.0));

  // In flat themes draw ONE clean broad angled window-light backdrop ribbon stopping cleanly at the counter surface.
  float flatW = max(hw * 0.66, 2.0 * PIXEL);
  float dFlatBeam = max(max(abs(q.x) - flatW, abs(q.y) - 0.62), -0.42 - uv.y);
  // Subtle inner bright window mullion highlight inside the broad flat light patch.
  float flatCore = step(abs(q.x + flatW * 0.18), flatW * 0.34);
  float flatBeamA = fill(dFlatBeam) * step(0.10, w);
  vec3 flatBeamCol = mix(c2, c1, flatCore * (0.28 + 0.24 * clamp(glowAmt * 0.6, 0.0, 1.0)));

  vec4 outCol = vec4(mix(softBeamCol, flatBeamCol, S), clamp(mix(softBeamA, flatBeamA, S) * on, 0.0, 1.0));

  // Kitchen counter slab resting cleanly beneath the tumbler base (y = -0.68 .. -0.40).
  vec2 c0p = vec2(-0.84, -0.68);
  vec2 c1p = vec2(0.84, -0.68);
  vec2 c2p = vec2(0.76, -0.40);
  vec2 c3p = vec2(-0.76, -0.40);
  float dCounter = hgbQuad(uv, c0p, c1p, c2p, c3p) - 0.024;
  float counterA = fillw(dCounter, 0.16) * step(0.04, w);

  // Subtle counter texture + bright diagonal sunlit patch & refracted glass caustic across the counter.
  float grain = vnoise(uv * vec2(5.5, 16.0) + 1.9);
  vec3 counterCol = mix(c0, c2, 0.12 + 0.10 * grain * (1.0 - 0.5 * S));

  // Sunlit window trapezoid landing across the right half of the kitchen counter.
  vec2 s0 = vec2(-0.18, -0.66);
  vec2 s1 = vec2(0.74, -0.66);
  vec2 s2 = vec2(0.56, -0.42);
  vec2 s3 = vec2(-0.32, -0.42);
  float dSunPatch = hgbQuad(uv, s0, s1, s2, s3);
  float sunPatchA = fillw(dSunPatch, mix(0.28, 0.12, S)) * counterA;
  counterCol = mix(counterCol, mix(c2, c1, 0.45), sunPatchA * clamp(0.32 + 0.26 * glowAmt, 0.2, 0.72));

  // Focused elliptical water-caustic gleam just right of the tumbler base, brightening as the glass fills.
  float causticD = hgbEllipse(uv - vec2(0.34, -0.54), vec2(0.28, 0.072));
  float causticA = max(fillw(causticD, 0.16), (1.0 - S) * EDGE * 0.52 * halo(max(causticD, 0.0), 0.10)) * counterA;
  counterCol = mix(counterCol, c1, causticA * clamp(0.25 + 0.48 * p_fill, 0.0, 0.85) * clamp(glowAmt * 0.7, 0.2, 1.0));

  outCol = hgbOver(vec4(inked(counterCol, dCounter), counterA * mix(0.92, 1.0, S)), outCol);

  // Crisp front bevel along the kitchen counter edge catching morning light.
  float dBevel = hgbSegment(uv, vec2(-0.80, -0.67), vec2(0.80, -0.67));
  float bevelA = stroke(dBevel, max(0.018, 0.85 * PIXEL)) * counterA;
  outCol = hgbOver(vec4(mix(c2, c1, 0.52), bevelA * mix(0.70, 0.90, S)), outCol);

  return outCol;
}`,
});

/** A plain tapered drinking tumbler with climbing water column, glowing meniscus, clinging wall bubbles and glass gleam. */
export const tumblerGlass = defineShape({
  name: 'hgb-tumbler-glass',
  about:
    'A tapered glass tumbler filling with water: c0 water column, c1 meniscus rim, glass reflection and clinging bubbles, c2 refracted glass base and dawn tint.',
  params: {
    /** Water level inside the tumbler, 0 empty to 0.96 brimming. */
    fill: 0.72,
    /** Meniscus surface ripple lively amplitude, 0 calm to 1.8 brisk. */
    ripple: 0.8,
    /** Strength of the vertical glass dawn reflection and refracted base glow. */
    glow: 1.0,
    /** Clinging inner-wall bubble visibility, 0 none to 1 full. */
    bubbles: 1.0,
    /** 1 for flat themes (crystal-clear empty upper glass, solid water, zero pixel checkerboard), 0 for translucent glass. */
    solid: 0,
  },
  glsl: `${HGB_HELPERS}
vec4 shape(vec2 uv) {
  float S = clamp(p_solid, 0.0, 1.0);
  float px = max(PIXEL, 0.7071 * length(fwidth(uv)));
  float edgeFade = (1.0 - smoothstep(0.78, 0.98, max(abs(uv.x), abs(uv.y))));

  // Tapered tumbler outer silhouette: bottom y=-0.58 (halfW 0.36) to rim y=+0.58 (halfW 0.47).
  vec2 g0 = vec2(-0.36, -0.58);
  vec2 g1 = vec2(0.36, -0.58);
  vec2 g2 = vec2(0.47, 0.58);
  vec2 g3 = vec2(-0.47, 0.58);
  float dOuter = hgbQuad(uv, g0, g1, g2, g3) - 0.025;
  float outerFill = fillw(dOuter, 0.16);

  // Inner water cavity inset cleanly inside the glass walls & above the thick glass base.
  vec2 i0 = vec2(-0.31, -0.44);
  vec2 i1 = vec2(0.31, -0.44);
  vec2 i2 = vec2(0.41, 0.54);
  vec2 i3 = vec2(-0.41, 0.54);
  float dInner = hgbQuad(uv, i0, i1, i2, i3) - 0.015;
  float innerMask = fillw(dInner, 0.12);

  // Translucent glass backing in soft themes only; completely clear in flat themes so pixel never dithers a checkerboard!
  float glassTintA = outerFill * (1.0 - S) * 0.24;
  vec3 glassBaseCol = mix(c2, c1, 0.28 + 0.25 * smoothstep(-0.58, -0.40, uv.y));
  vec4 acc = vec4(glassBaseCol, glassTintA);

  // Heavy solid glass base at the bottom of the tumbler catching refracted dawn light.
  float baseZone = outerFill * (1.0 - smoothstep(-0.46, -0.41, uv.y));
  vec3 thickBaseCol = mix(c2, c1, 0.36 + 0.30 * clamp(p_glow * 0.65, 0.0, 1.0));
  acc = hgbOver(vec4(thickBaseCol, baseZone * mix(0.72, 1.0, S)), acc);

  // Rising water column inside the inner cavity.
  float fillAmt = clamp(p_fill, 0.0, 0.96);
  float waterY = mix(-0.44, 0.48, fillAmt);
  float hwAtWater = mix(0.315, 0.415, clamp((waterY + 0.44) / 0.98, 0.0, 1.0));
  float rippleY = 0.016 * clamp(p_ripple, 0.0, 2.0) * sin(uv.x * 13.0 + U * 18.85);
  float dWaterTop = (uv.y - (waterY + rippleY));
  float belowSurface = 1.0 - smoothstep(-0.018, 0.012, dWaterTop);
  float waterA = innerMask * belowSurface * step(0.02, fillAmt);

  // Luminous depth gradient inside the water column + vertical dawn caustic shimmer.
  float depthT = clamp((waterY - uv.y) / max(waterY + 0.44, 0.08), 0.0, 1.0);
  float caustic = exp(-pow(abs((uv.x - 0.09 + 0.05 * sin(uv.y * 5.0 + U * 6.283))), 2.0) / 0.026) * (0.28 + 0.35 * clamp(p_glow, 0.2, 1.8));
  vec3 waterCol = mix(c0, mix(c0, c2, 0.44), depthT * 0.72);
  waterCol = mix(waterCol, c1, clamp(caustic * (1.0 - 0.35 * S), 0.0, 0.65));
  acc = hgbOver(vec4(waterCol, waterA * mix(0.86, 1.0, S)), acc);

  // Curved elliptical 3D meniscus rim gleaming at the top of the climbing water column (solid in flat themes!).
  float dMeniscus = hgbEllipse(uv - vec2(0.0, waterY), vec2(hwAtWater, 0.055));
  float menW = max(0.016, 0.90 * PIXEL);
  float menRim = max(stroke(dMeniscus, menW), (1.0 - S) * EDGE * 0.55 * halo(abs(dMeniscus), 0.045));
  float menFill = fillw(dMeniscus, 0.14) * mix(0.40, 0.95, S);
  float menOn = step(0.03, fillAmt) * outerFill;
  vec3 menCol = mix(c0, c1, mix(0.72, 0.62, S));
  acc = hgbOver(vec4(menCol, clamp(max(menRim * 0.95, menFill) * menOn, 0.0, 1.0)), acc);

  // Tiny bubbles clinging along the inner glass walls inside the filled water column.
  float bVis = clamp(p_bubbles, 0.0, 1.0) * waterA;
  float bMask = 0.0;
  for (int i = 0; i < 6; i += 1) {
    float fi = float(i);
    float side = mod(fi, 2.0) < 0.5 ? -1.0 : 1.0;
    float by = mix(-0.38, 0.34, (fi + 0.45) / 6.2) + 0.022 * sin(U * 6.283 + fi * 1.7);
    float bhw = mix(0.28, 0.37, clamp((by + 0.44) / 0.98, 0.0, 1.0));
    float bx = side * (bhw - 0.035 - 0.04 * fract(fi * 0.37));
    float br = max(0.022 + 0.008 * fract(fi * 0.61), 1.0 * px);
    float db = length(uv - vec2(bx, by)) - br;
    bMask = max(bMask, fillw(db, 0.12) * step(by + 0.03, waterY));
  }
  acc = hgbOver(vec4(c1, clamp(bMask * bVis * mix(0.84, 1.0, S), 0.0, 1.0)), acc);

  // Sleek vertical dawn light reflection bar running down the left glass wall.
  float dRefl = hgbSegment(uv, vec2(-0.27, -0.38), vec2(-0.36, 0.46)) - max(0.024, 1.0 * PIXEL);
  float reflA = max(fillw(dRefl, 0.14), (1.0 - S) * EDGE * 0.52 * halo(max(dRefl, 0.0), 0.055)) * clamp(0.45 + 0.42 * p_glow, 0.25, 1.0);
  acc = hgbOver(vec4(c1, clamp(reflA * mix(0.78, 1.0, S), 0.0, 1.0)), acc);

  // Subtle right glass rim catch-light (soft themes only so pixel never dithers a thin hairline).
  float dRight = hgbSegment(uv, vec2(0.30, -0.32), vec2(0.38, 0.40)) - 0.011;
  float rightA = (1.0 - S) * fillw(dRight, 0.14) * 0.45 * clamp(p_glow, 0.25, 1.5);
  acc = hgbOver(vec4(c2, clamp(rightA, 0.0, 1.0)), acc);

  // Crisp elliptical top glass rim & outer glass outline wall.
  float dTopRim = hgbEllipse(uv - vec2(0.0, 0.58), vec2(0.47, 0.058));
  float wallW = max(0.020, 1.0 * PIXEL);
  float wallLine = max(stroke(dOuter, wallW), stroke(dTopRim, wallW * 0.90));
  float wallGlow = (1.0 - S) * EDGE * 0.44 * clamp(p_glow * 0.7, 0.2, 1.2) * halo(min(abs(dOuter), abs(dTopRim)), 0.06) * edgeFade;
  vec3 wallCol = mix(c2, c1, 0.62);
  acc = hgbOver(vec4(wallCol, clamp(max(wallLine * mix(0.84, 1.0, S), wallGlow), 0.0, 1.0)), acc);

  // Ink outer glass wall & base contour on flat themes (not across transparent interior air!).
  float inkMask = max(wallLine, max(waterA, baseZone));
  vec3 finalRgb = inkMask > 0.05 ? inked(acc.rgb, dOuter) : acc.rgb;
  return vec4(finalRgb, clamp(acc.a * edgeFade, 0.0, 1.0));
}`,
});
