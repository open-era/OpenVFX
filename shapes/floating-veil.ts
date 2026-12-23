import { defineShape } from '../core/index.ts';

// Three views of one floating veil, evaluated in the same moving cloth coordinates so the translucent body, its
// luminous trim and the light spilling off that trim stay locked together:
//   layer 0: the sheer cloth itself, shaded along its billowing folds,
//   layer 1: the glowing trim running around the whole edge, with travelling light pulses and an inner stitch line,
//   layer 2: the halo spilling from the trim: soft light in soft styles, a crisp band around the trim in flat ones.
export const floatingVeil = defineShape({
  name: 'floating-veil',
  about: 'A sheer billowing veil whose edges carry a luminous trim and a spill of light.',
  params: { layer: 0, folds: 4, billow: 0.16, drift: 0.07, trim: 0.06, aura: 0.55, pulse: 2, pace: 1, calm: 1 },
  glsl: `vec4 shape(vec2 uv) {
  float TAU = 6.2831853;
  float t = TAU * U * p_pace;
  float phase = TAU * PLAY;
  float gust = t + phase;
  float calm = p_calm;
  // The whole cloth floats and sways about its anchor, staying inside the quad.
  vec2 q = uv - p_drift * calm * vec2(0.92 * sin(gust), 0.34 * cos(gust + 0.9));
  // The side edges breathe a little with height and time.
  float halfSpan = 0.78 + 0.02 * sin(q.y * 3.4 + gust) * (0.4 + 0.6 * calm);
  float cx = clamp(q.x / halfSpan, -1.2, 1.2);
  float belly = max(1.0 - cx * cx, 0.0);
  float ripple = sin(cx * 3.3 - gust) + 0.45 * sin(cx * 6.1 + 2.0 * gust);
  float fold = cx * 3.14159265 * p_folds - gust + (0.65 + 2.3 * p_billow) * sin(q.y * 2.3 + cx * 1.2 + gust);
  float crest = 0.5 + 0.5 * cos(fold);
  float top = 0.84 - 0.085 * belly * (0.45 + 0.55 * calm) + 0.012 * sin(cx * 4.2 + gust) * calm;
  float hem = -0.48 + p_billow * (0.82 * cos(fold) + 0.25 * ripple * calm) - 0.03 * (1.0 - belly);
  // Signed distance to the cloth outline (negative inside), in uv units.
  float edge = max(abs(q.x) - halfSpan, max(q.y - top, hem - q.y));
  float yn = clamp((top - q.y) / max(top - hem, 0.001), 0.0, 1.0);
  // Small lights that travel around the trim.
  float run = 0.5 + 0.5 * cos(cx * 3.14159265 * p_pulse + q.y * 2.2 - 2.0 * gust);
  float hot = pow(run, 2.6);
  float low = (1.0 - smoothstep(-0.45, 0.25, q.y));
  if (p_layer < 0.5) {
    // The translucent cloth: secondary in the troughs, primary on the slopes, accent along the crests.
    float shade = clamp(0.10 + 0.68 * crest + 0.11 * sin(2.0 * fold + 0.7) + 0.07 * (1.0 - yn), 0.0, 1.0);
    float sheen = pow(crest, 5.0);
    if (EDGE < 0.2) {
      shade = floor(shade * 4.0 + 0.5) * 0.25;
      sheen = smoothstep(0.92, 0.96, crest) * 0.85;
    }
    vec3 cloth = mix(c1, c0, shade);
    cloth = mix(cloth, c2, sheen * 0.85);
    float seam = stroke(edge + p_trim * 2.9, p_trim * 0.2);
    cloth = mix(cloth, mix(c2, c0, 0.5), seam * 0.4);
    float bodyA = EDGE < 0.2 ? 1.0 : 0.32 + 0.28 * crest + 0.16 * sheen + 0.14 * (1.0 - yn);
    return vec4(inked(cloth, edge), fillw(edge, 0.22) * bodyA);
  }
  if (p_layer < 1.5) {
    // The luminous trim: a bright band along the border and a finer stitched line just inside it.
    float line = stroke(edge + p_trim * 0.5, p_trim * 0.5);
    float stitch = stroke(edge + p_trim * 2.9, p_trim * 0.28);
    float glowAmt = EDGE < 0.2 ? clamp(0.55 + 0.45 * hot + 0.2 * low, 0.0, 1.0)
      : clamp(0.12 + 0.85 * hot + 0.2 * low, 0.0, 1.0);
    vec3 trimCol = mix(c0, c1, glowAmt);
    vec3 stitchCol = mix(c0, c1, 0.35);
    return vec4(mix(stitchCol, trimCol, line), max(line, stitch * 0.82));
  }
  // The halo spilling from the trim.
  float hd = abs(edge + p_trim * 0.5);
  if (EDGE < 0.2) {
    // Flat styles have no soft light: a crisp band hugging the trim keeps the glow readable and solid.
    float w = max(min(0.07, p_trim * (0.35 + 0.55 * p_aura)), PIXEL);
    float band = max(edge - w, -(edge + p_trim * 0.5 + w));
    return vec4(mix(c0, c1, 0.3 + 0.25 * low), fillw(band, 0.2));
  }
  float reach = 0.028 + 0.085 * p_aura;
  float spill = halo(hd, reach);
  return vec4(mix(c0, c1, spill * 0.55), spill * (0.42 + 0.5 * hot + 0.16 * low));
}`,
});
