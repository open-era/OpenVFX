// Shape for the hanging lantern lowering on a rope effect: a paper-and-wood festival lantern with
// wooden collars, a top bail loop, curved bamboo ribs, a short tail and a warm candle heart.
import { defineShape } from '../core/define.ts';

/** Hanging paper lantern: c0 paper body, c1 wooden collars/bail/ribs/tail, c2 warm candle heart. */
export const hangingLantern = defineShape({
  name: 'hanging-lantern-shape',
  about: 'A hanging paper lantern with wooden collars, a bail loop, bamboo ribs and a warm heart glow.',
  params: {
    /** Candle heart brightness: 0 for a dim paper lantern, 1.4 for a bright flame. */
    swell: 0.6,
    /** 1 in flat themes for crisp window panes, 0 for smooth glow. */
    solid: 0,
  },
  glsl: `float rbox(vec2 p, vec2 b, float r) {
  vec2 q = abs(p) - b + r;
  return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - r;
}
vec4 shape(vec2 uv) {
  float S = clamp(p_solid, 0.0, 1.0);
  float heat = clamp(p_swell, 0.0, 1.6);

  // Bulging paper barrel, half height 0.58, narrowing toward its top and bottom collars.
  float yn = clamp(uv.y / 0.58, -1.0, 1.0);
  float halfW = 0.60 - 0.12 * yn * yn;
  vec2 bp = vec2(uv.x / max(halfW, 0.04), uv.y / 0.58);
  float dBody = (length(bp) - 1.0) * 0.5;

  // Top and bottom wooden collars, a tapered tail below and a hanging bail loop above.
  float dTop = rbox(uv - vec2(0.0, 0.58), vec2(0.30, 0.055), 0.03);
  float dBot = rbox(uv - vec2(0.0, -0.58), vec2(0.28, 0.05), 0.03);
  float tailT = clamp((-0.62 - uv.y) / 0.30, 0.0, 1.0);
  float tailW = mix(0.085, 0.022, tailT);
  float dTail = max(abs(uv.x) - tailW, max(uv.y + 0.62, -0.92 - uv.y));
  float dBail = abs(length(uv - vec2(0.0, 0.79)) - 0.15) - max(0.042, 0.7 * PIXEL);

  float dAll = min(min(dBody, dTop), min(min(dBot, dTail), dBail));

  // Candle heart in the middle of the paper body: a soft warm bloom, or a crisp window pane in flat themes.
  float br = length(bp);
  float softHeart = clamp(1.0 - smoothstep(0.0, 1.0, br / 0.72), 0.0, 1.0);
  float hardHeart = fillw(rbox(uv, vec2(0.22, 0.3), 0.09), 0.14);
  float heart = mix(softHeart, hardHeart, S);
  float pane = clamp(heart * (0.42 + 0.58 * heat), 0.0, 0.92);

  float shade = 0.80 + 0.26 * (1.0 - clamp(br, 0.0, 1.0));
  vec3 paper = c0 * (shade + 0.10 * heat);
  vec3 bodyCol = mix(paper, c2 * (0.86 + 0.25 * heat), clamp(heart * (0.34 + 0.56 * heat), 0.0, 0.9));

  // Curved bamboo ribs and two horizontal hoops around the lit window.
  float nx = uv.x / max(halfW, 0.04);
  float ribW = max(0.020, 0.65 * PIXEL);
  float ribD = min(abs(abs(nx) - 0.58), abs(abs(nx) - 0.88)) * halfW;
  float onRib = fillw(ribD - ribW, 0.05) * fillw(dBody, halfW * 0.6);
  float hoopD = abs(abs(uv.y) - 0.35) - max(0.017, 0.6 * PIXEL);
  float onHoop = fillw(hoopD, 0.045) * fillw(dBody, halfW * 0.6);

  vec3 wood = c1 * (0.78 + 0.26 * smoothstep(-0.5, 0.5, uv.y));
  vec3 col = bodyCol;
  col = mix(col, c1 * (0.92 + 0.12 * (1.0 - br)), max(onRib, onHoop));
  float onWood = max(fillw(dTop, 0.06), max(fillw(dBot, 0.06), max(fillw(dTail, 0.05), fillw(dBail, 0.045))));
  col = mix(col, wood, onWood);

  float bodyA = fill(dAll);
  float haloA = (1.0 - S) * smoothstep(0.15, 0.3, EDGE) * (0.20 + 0.26 * heat) * halo(max(dBody, 0.0), 0.28 + 0.10 * heat);
  float edgeMask = 1.0 - smoothstep(0.84, 0.995, max(abs(uv.x), abs(uv.y)));
  float a = max(bodyA, haloA * edgeMask);
  vec3 outCol = mix(c0, inked(col, dAll), clamp(bodyA / max(a, 1e-4), 0.0, 1.0));
  return vec4(outCol, clamp(a, 0.0, 1.0));
}`,
});

/** Warm pool or halo of lantern light: c0 rim, c1 hot centre, a crisp filled disc in flat themes. */
export const lanternLight = defineShape({
  name: 'hanging-lantern-light',
  about: 'A warm pool of light with a hot centre and feathered rim; a crisp two-tone disc in flat themes.',
  params: {
    /** Filled disc radius in quad units. */
    radius: 0.74,
    /** Outer bloom reach as a share of the radius (drawn in soft themes only). */
    soft: 0.45,
    /** Falloff exponent of the hot centre. */
    power: 1.8,
    /** 1 in flat themes for a crisp two-tone pool, 0 for a smooth falloff. */
    flat: 0,
  },
  glsl: `vec4 shape(vec2 uv) {
  float r = length(uv);
  float d = r - p_radius;
  float x = clamp(1.0 - r / max(p_radius, 0.001), 0.0, 1.0);
  float a = max(fill(d), EDGE * p_soft * halo(max(d, 0.0), 0.45 * p_radius));
  a *= 1.0 - smoothstep(0.86, 0.992, r);
  float g = mix(pow(x, p_power), step(0.36, x), clamp(p_flat, 0.0, 1.0));
  return vec4(mix(c0, c1, g), clamp(a, 0.0, 1.0));
}`,
});
