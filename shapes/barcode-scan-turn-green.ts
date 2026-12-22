import { defineShape } from '../core/define.ts';

/** A rounded box signed distance (negative inside), half extents `b` and corner radius `r`. */
const ROUNDED = `float sdRound(vec2 p, vec2 b, float r) {
  vec2 q = abs(p) - b + vec2(r);
  return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - r;
}`;

/**
 * A barcode label drawn as a flat silhouette: a rounded backing plate with an accent frame and a row of uneven
 * bars. Used as the flat fallback of the solid barcode plaque; the same bar widths come from the same golden-ratio
 * pattern, so the two views agree. `backing` 0 draws the bars alone.
 */
export const barcodePanel = defineShape({
  name: 'barcode-panel',
  about: 'A barcode label: a rounded backing plate, an accent frame and a row of uneven bars.',
  params: {
    hw: 1.3,
    hh: 0.9,
    base: 0.16,
    barH: 1.3,
    bars: 12,
    pitch: 0.18,
    barFill: 0.6,
    seed: 0,
    corner: 0.13,
    border: 0.05,
    backing: 1,
  },
  glsl: `${ROUNDED}

vec4 shape(vec2 uv) {
  // Work in half-height units so the quad is 2 high, like the theme's edge and ink widths expect.
  float s = 1.0 / p_hh;
  float hw = p_hw * s;
  float x = uv.x * hw;
  float y = uv.y + 1.0;
  float corner = p_corner * s;
  float border = p_border * s;
  float base = p_base * s;
  float barH = p_barH * s;
  float pitch = p_pitch * s;
  vec2 q = vec2(x, y - 1.0);
  vec2 halfP = vec2(hw - 0.035, 0.965);
  float dPlate = sdRound(q, halfP, corner);
  float inset = max(border * 1.5, 0.05);
  float dFrame = sdRound(q, max(halfP - vec2(inset), vec2(0.06)), max(corner - inset, 0.02));
  float aPlate = fillw(dPlate, 1.0) * step(0.5, p_backing);
  float aFrame = stroke(dFrame, border * 0.5) * aPlate;

  float aBar = 0.0;
  float aEdge = 0.0;
  vec3 barCol = c0;
  if (p_bars > 0.5) {
    float span = p_bars * pitch;
    float slot = floor((x + span * 0.5) / pitch);
    float i = clamp(slot, 0.0, p_bars - 1.0);
    float rnd = fract((i + 1.0) * 0.6180339887 + p_seed);
    float bw = pitch * p_barFill * (0.55 + 0.45 * rnd);
    float cx = (i + 0.5) * pitch - span * 0.5;
    float dBar = max(abs(x - cx) - bw * 0.5, max(base - y, y - (base + barH)));
    aBar = fillw(dBar, 0.16);
    barCol = mix(c0, c2, 0.68 * smoothstep(base + barH * 0.15, base + barH * 0.95, y));
    aEdge = stroke(dBar, 0.024);
  }

  vec3 plateCol = mix(c1, c2, 0.22 * smoothstep(halfP.y * 0.65, halfP.y * 2.0 - 0.05, y));
  vec3 col = inked(plateCol, dPlate);
  col = mix(col, c2, aFrame);
  col = mix(col, barCol, aBar);
  col = mix(col, c2, aEdge);
  float a = max(aPlate, aBar);
  return vec4(col, a);
}`,
});
