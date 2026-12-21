// A panel of fissured bark: long ridges and furrows that sway as they run up the panel, lit from one side by low sun
// that also fills the furrows. The ridges slide down the panel as the camera climbs the trunk. Everything that moves
// repeats a whole number of times per layer period (U), so a looping layer shows no jump at its seam. The panel
// narrows toward a crooked stripe by `span` going down while `bend` goes up.
import { defineShape } from '../core/define.ts';

export const barkPanel = defineShape({
  name: 'bark-panel',
  about:
    'A fissured bark face. c0 is the ridges, c1 the deep furrows, c2 the low sunlight on the ridges and in the furrows. ' +
    'span is the panel half-width and bend how crooked its centre line is; they close toward a stripe.',
  params: {
    /** Half-width of the panel in quad half-widths. The ridges stay as wide as at 0.85, the panel is cut narrower. */
    span: 0.85,
    /** Ridges across the full 0.85 span, rounded. */
    ridges: 8,
    /** Whole furrow lengths the ridges slide down per layer period, rounded. 0 holds still, negative slides up. */
    climb: 1,
    /** How crooked the centre line is, in quad half-widths. */
    bend: 0.1,
    /** Which side the low sun comes from, -1 (left) to 1 (right). The size is how strongly the ridges are lit. */
    sun: 0.7,
    /** How much of the sun fills the furrows, 0 none. */
    fill: 0.8,
    /** A constant per-play offset of the fissures, in turns. */
    phase: 0,
    /** Sway of the fissures along the ridges, 0 straight to 1 very wavy. */
    sway: 0.5,
    /** Signed side of the trunk, or zero for a whole panel. */
    flank: 0,
  },
  thin: 'span',
  glsl: `
vec4 shape(vec2 uv) {
  float cx = p_bend * (sin(uv.y * 3.1 + p_phase * 6.2832) * 0.7 + sin(uv.y * 7.3 + p_phase * 12.0) * 0.3);
  vec2 q = vec2(uv.x - cx, uv.y);
  vec2 e = abs(q) - vec2(p_span, 0.92);
  float d = length(max(e, 0.0)) + min(max(e.x, e.y), 0.0);
  // Ridge coordinate: across the full width, whatever the panel is cut to.
  float n = floor(p_ridges + 0.5);
  float sb = q.x / 0.85 * 0.5 * n;
  float v = uv.y * 1.6 + U * floor(p_climb + 0.5);
  float warp = p_sway * (0.34 * sin(6.2832 * v + 1.3 * sb + p_phase * 6.0) + 0.16 * sin(12.5664 * v + 2.1 * sb + 1.7));
  float sbw = sb + 0.3 * sin(sb * 0.7 + 2.0 + p_phase * 6.0);
  float s = sbw + warp;
  float f = fract(s);
  float id = floor(s);
  // Broad ridges with narrow furrows between them. The furrows run wider and narrower along their length.
  float m = min(f, 1.0 - f);
  float furrowW = 0.07 + 0.09 * (0.5 + 0.5 * sin(6.2832 * v + id * 2.1));
  float h = smoothstep(furrowW * 0.5, furrowW * 1.6, m);
  // The ridge's edge beside a furrow is lit when it faces the sun: left of the crest faces left.
  float faces = f < 0.5 ? 1.0 : -1.0;
  float edge = 1.0 - smoothstep(furrowW * 1.2, furrowW * 3.2, m);
  float lit = clamp(-p_sun * faces * 1.6, 0.0, 1.0) * edge * h;
  // Low sun reaching down into the furrows.
  float glowIn = p_fill * abs(p_sun) * (1.0 - smoothstep(0.0, furrowW * 1.3, m)) * (0.5 + 0.5 * sin(6.2832 * v * 2.0 + id * 1.7));
  float vary = 0.75 + 0.35 * hash21(vec2(id, 4.0));
  float shade = clamp(p_sun * faces * 1.4, 0.0, 1.0) * edge * 0.6;
  vec3 ridge = mix(c0 * vary, c1, clamp(shade * 1.6 + 0.12 * (1.0 - vary) * 4.0, 0.0, 0.75));
  vec3 base = mix(c1 * 0.7, ridge, h);
  vec3 col = mix(base, c2, clamp(lit * 0.9 + glowIn * 1.5, 0.0, 1.0));
  float halfMask = p_flank < 0.0 ? 1.0 - step(0.0, uv.x) : (p_flank > 0.0 ? step(0.0, uv.x) : 1.0);
  return vec4(inked(col, d), fill(d) * halfMask);
}`,
});
