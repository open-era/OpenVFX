// Custom shapes for vehicle.bus-rollsign-name-blend: the front face of a bus destination sign housing, the printed
// scrolling destination blind inside its window, and the luminous dissolve band that blends one name into the next.
import { defineShape } from '../core/define.ts';

const RS_ROUND = `
float rsRoundBox(vec2 p, vec2 b, float r) {
  vec2 k = abs(p) - b + r;
  return length(max(k, 0.0)) + min(max(k.x, k.y), 0.0) - r;
}`;

export const signFace = defineShape({
  name: 'rollsign-name-face',
  about:
    'The front of a bus destination sign housing: c0 metal bezel, c1 deep backlit window recess, c2 top lamp bar ' +
    'and corner screws.',
  params: {
    /** Outer bezel border thickness in vertical uv units. */
    border: 0.12,
    /** Brightness of the interior lamp bar under the top lip, 0..1. */
    lamp: 0.6,
  },
  glsl: `${RS_ROUND}
vec4 shape(vec2 uv) {
  float asp = max(ASPECT, 0.7);
  vec2 q = vec2(uv.x * asp, uv.y);
  vec2 halfBox = vec2(asp - 0.26, 0.72);
  float d = rsRoundBox(q, halfBox, 0.12);
  float body = fill(d);
  float borderW = max(p_border, 0.9 * PIXEL);
  float inside = fillw(d + borderW, 0.28);
  float gradY = smoothstep(-halfBox.y, halfBox.y, q.y);
  vec3 bezel = mix(c0 * mix(0.76, 1.14, gradY), c1 * mix(0.66, 1.0, gradY), 0.4);
  vec3 recess = c1 * mix(0.36, 0.62, gradY);
  vec3 rgb = mix(bezel, recess, inside);
  // Luminous lamp bar under the upper bezel lip.
  vec2 lp = q - vec2(0.0, halfBox.y - borderW - 0.055);
  float dLamp = rsRoundBox(lp, vec2(halfBox.x - borderW - 0.16, max(0.03, 0.72 * PIXEL)), 0.016);
  rgb = mix(rgb, c2 * 1.12, fillw(dLamp, 0.22) * clamp(p_lamp, 0.0, 1.0) * inside);
  // Corner screws holding the bezel.
  vec2 sc = vec2(halfBox.x - borderW * 0.55, halfBox.y - borderW * 0.55);
  float dScrew = min(length(q - sc), length(q + sc)) - max(0.028, 0.55 * PIXEL);
  rgb = mix(rgb, c2 * 0.92, fillw(dScrew, 0.18) * 0.85);
  return vec4(inked(rgb, d), body);
}`,
});

export const signBlind = defineShape({
  name: 'rollsign-name-blind',
  about:
    'The printed destination blind cloth inside the sign window: c1 woven canvas, c0 printed side pinstripes, ' +
    'c2 scrolling divider rules and glass sheen.',
  params: {
    /** Window border inset in vertical uv units, matching the housing face. */
    border: 0.12,
    /** Fractional cloth roll position, 0..1: the printed rules scroll up by one name row per 1. */
    scroll: 0,
    /** Height of one destination row in vertical uv units, so the rules line up with the names. */
    slot: 0.6,
    /** Strength of the printed divider rules, 0..1. */
    seam: 1,
  },
  glsl: `${RS_ROUND}
vec4 shape(vec2 uv) {
  float asp = max(ASPECT, 0.7);
  vec2 q = vec2(uv.x * asp, uv.y);
  vec2 halfBox = vec2(asp - 0.26, 0.72);
  float borderW = max(p_border, 0.9 * PIXEL);
  float dWin = rsRoundBox(q, halfBox - vec2(borderW), 0.055);
  float body = fillw(dWin, 0.26);
  float gradY = smoothstep(-halfBox.y + borderW, halfBox.y - borderW, q.y);
  float weave = 0.94 + 0.06 * sin(q.x * 46.0) * sin(q.y * 42.0 + p_scroll * 6.2831853);
  vec3 col = c1 * mix(0.82, 1.08, gradY) * weave;
  // Roller shadow falling from the top lip, soft shade toward the lower hem.
  float topShade = smoothstep(halfBox.y - borderW - 0.17, halfBox.y - borderW, q.y);
  float botShade = smoothstep(-halfBox.y + borderW, -halfBox.y + borderW + 0.10, q.y);
  col *= (1.0 - 0.42 * topShade) * mix(0.82, 1.0, botShade);
  // Printed side pinstripes.
  float sideX = halfBox.x - borderW - 0.06;
  float dStripe = abs(abs(q.x) - sideX) - max(0.011, 0.42 * PIXEL);
  col = mix(col, c0 * 1.06, fillw(dStripe, 0.2) * 0.85);
  // Printed accent route bands along the top and bottom edges of the blind.
  float bandH = max(0.11, 1.8 * PIXEL);
  float bandY = halfBox.y - borderW - bandH * 0.5;
  float dBand = min(abs(q.y - bandY), abs(q.y + bandY)) - bandH * 0.5;
  col = mix(col, c2 * 0.92, fillw(dBand, 0.16) * 0.92);
  // One printed divider rule per destination row, scrolling up with the cloth.
  float slotW = max(p_slot, 0.05);
  float rel = q.y / slotW - p_scroll;
  float rule = abs(fract(rel) - 0.5) * slotW;
  float dRule = rule - max(0.011, 0.42 * PIXEL);
  col = mix(col, c2 * 0.95, fillw(dRule, 0.18) * 0.55 * clamp(p_seam, 0.0, 1.0));
  // Soft diagonal sheen band across the glass.
  float sheenPos = abs(q.x * 0.6 + q.y * 0.35 + 0.42);
  col = mix(col, c2 * 1.08, (1.0 - smoothstep(0.0, 0.22, sheenPos)) * 0.10);
  return vec4(col, body);
}`,
});

export const blendWave = defineShape({
  name: 'rollsign-name-blend-wave',
  about:
    'A luminous dissolve band sweeping up the sign window, blending one destination name into the next: c0 hot ' +
    'core, c1 accent rim, c2 highlight.',
  params: {
    /** Window border inset in vertical uv units, matching the housing face. */
    border: 0.12,
    /** Centre of the band in vertical uv units. */
    band: 0,
    /** Half thickness of the band in vertical uv units; 0 draws nothing. */
    width: 0,
  },
  glsl: `${RS_ROUND}
vec4 shape(vec2 uv) {
  float asp = max(ASPECT, 0.7);
  vec2 q = vec2(uv.x * asp, uv.y);
  vec2 halfBox = vec2(asp - 0.26, 0.72);
  float borderW = max(p_border, 0.9 * PIXEL);
  float dWin = rsRoundBox(q, halfBox - vec2(borderW), 0.055);
  float halfW = max(p_width, 0.0001);
  float wobble = 0.012 * sin(q.x * 5.0 + p_band * 9.0) + 0.007 * sin(q.x * 11.0 - p_band * 7.0);
  float dy = abs(q.y - p_band - wobble);
  float d = max(dy - halfW, dWin);
  float softK = smoothstep(0.2, 0.6, EDGE);
  float solid = fillw(d, 0.2) * (1.0 - 0.35 * softK);
  float glowA = softK * clamp(EDGE, 0.0, 1.0) * halo(max(d, 0.0), halfW * 1.7 + 0.055);
  float a = clamp(max(solid, glowA), 0.0, 1.0) * step(0.0008, p_width);
  float k = clamp(1.0 - dy / halfW, 0.0, 1.0);
  vec3 rgb = mix(c1, c0, smoothstep(0.0, 0.8, k));
  rgb = mix(rgb, c2, smoothstep(0.8, 1.0, k) * 0.5);
  return vec4(rgb, a);
}`,
});
