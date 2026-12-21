import { defineShape } from '../core/define.ts';

// Shared strip geometry: a ragged band across the plate, scoured from the windward (left) edge forward.
const STRIP_DIST = `
float stripFront(float y) {
  float f = mix(-1.02, 0.84 * (2.0 * p_strip - 1.0), p_erode);
  f += 0.16 * (vnoise(vec2(y * 4.6 + p_seed * 9.0, p_seed * 3.0)) - 0.5)
     + 0.07 * (vnoise(vec2(y * 12.5, p_erode * 4.0 + p_seed * 5.0)) - 0.5);
  return f;
}
float stripBand(vec2 uv) {
  float wave = 0.05 * sin(uv.x * 2.8 + p_seed * 6.3) + 0.03 * sin(uv.x * 6.3 + p_seed * 2.1);
  float halfH = p_band * (0.78 + 0.22 * sin(uv.x * 2.1 + p_seed * 4.0));
  halfH += 0.09 * (vnoise(vec2(uv.x * 3.4 + p_seed * 11.0, p_seed * 7.0)) - 0.5)
        + 0.05 * (vnoise(vec2(uv.x * 12.0, uv.y * 4.0 + p_seed * 3.0)) - 0.5);
  return abs(uv.y - wave) - halfH;
}`;

/** An upright riveted iron plate with brushed grain and a fresh scoured strip where the paint is gone. */
export const ironPlate = defineShape({
  name: 'iron-plate',
  about: 'A riveted steel plate with brushed grain, bevel rim and a fresh bright strip where the sand has scoured it bare.',
  params: { erode: 0, strip: 0.78, band: 0.34, seed: 0 },
  glsl: `${STRIP_DIST}
vec4 shape(vec2 uv) {
  vec2 q = abs(uv) - vec2(0.95, 0.91) + 0.12;
  float d = length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - 0.12;
  float brush = vnoise(vec2(uv.x * 1.8, uv.y * 42.0)) * 0.6 + vnoise(vec2(uv.x * 5.5, uv.y * 90.0)) * 0.4;
  float sheen = 0.5 + 0.5 * sin((uv.x + uv.y * 0.35) * 3.0 + 0.7);
  float tone = clamp(0.30 + 0.38 * brush + 0.18 * sheen, 0.0, 1.0);
  vec3 col = mix(c0, c1, tone * 0.7);
  // The freshly scoured strip: scrubbed bare steel with directional scratch streaks.
  float sdS = max(stripBand(uv), uv.x - stripFront(uv.y));
  float fresh = 1.0 - smoothstep(-0.03, 0.05, sdS);
  float scratch = vnoise(vec2(uv.x * 2.6 + uv.y * 7.0, uv.y * 46.0));
  float scratch2 = vnoise(vec2(uv.x * 4.0 + uv.y * 11.0, uv.y * 88.0));
  float polish = smoothstep(0.52, 0.9, scratch) * 0.62 + smoothstep(0.6, 0.95, scratch2) * 0.38;
  float sweep = 0.5 + 0.5 * sin((uv.x - stripFront(uv.y)) * 5.0 + uv.y * 2.0);
  vec3 bare = mix(c1, c2, clamp(0.52 + 0.36 * polish + 0.12 * sweep, 0.0, 1.0));
  col = mix(col, bare, fresh);
  // Bevel rim: bright on top, falling dark near the edge.
  float rim = smoothstep(-0.085, -0.03, d) * (1.0 - smoothstep(-0.02, 0.0, d));
  col = mix(col, mix(c1, c2, 0.45), rim * (0.3 + 0.36 * smoothstep(-0.4, 0.9, uv.y)));
  col *= 0.8 + 0.2 * (1.0 - smoothstep(-0.12, -0.015, d));
  // Rivets along the straight rim of the plate.
  vec2 a = abs(uv);
  float riv = length(a - vec2(0.885, 0.84));
  riv = min(riv, length(a - vec2(0.895, 0.40)));
  riv = min(riv, length(a - vec2(0.45, 0.845)));
  float dome = 1.0 - smoothstep(0.026, 0.044, riv);
  float rhl = clamp(1.0 - riv / 0.05, 0.0, 1.0);
  col = mix(col, mix(c0, c2, 0.2 + 0.8 * rhl), dome * 0.9);
  col = mix(col, c0 * 0.5, (1.0 - smoothstep(0.0, 0.014, abs(riv - 0.052))) * 0.55);
  return vec4(inked(col, d), fill(d));
}`,
});

/** A painted coat on the plate, being scoured away from the windward edge with a ragged lifted lip. */
export const scouredPaint = defineShape({
  name: 'scoured-paint',
  about: 'A brushed painted coat peeling back from the windward edge in a ragged strip, its lifted edge showing primer.',
  params: { erode: 0, strip: 0.78, band: 0.34, seed: 0 },
  glsl: `${STRIP_DIST}
vec4 shape(vec2 uv) {
  vec2 q = abs(uv) - vec2(0.82, 0.77) + 0.08;
  float dR = length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - 0.08;
  // Remaining paint: outside the scoured band, or ahead of the stripping front.
  float sdPaint = min(-stripBand(uv), stripFront(uv.y) - uv.x);
  float d = max(dR, sdPaint);
  float grain = vnoise(vec2(uv.x * 4.0, uv.y * 34.0));
  float gloss = 0.5 + 0.5 * sin((uv.x + uv.y * 0.5) * 2.2 + p_seed * 5.0);
  float tone = clamp(0.10 + 0.24 * grain + 0.14 * gloss, 0.0, 1.0);
  vec3 coat = mix(c0, c1, tone);
  // Primer and scuffed undercoat showing near the ragged boundary.
  float lip = smoothstep(-0.12, -0.03, sdPaint);
  coat = mix(coat, c1, lip * 0.85);
  // Bright curl right inside the lifted edge.
  float curl = 1.0 - smoothstep(0.0, 0.04, abs(sdPaint + 0.06));
  coat = mix(coat, c2, curl * 0.7);
  // Fine dark pitting in the coat.
  float speck = smoothstep(0.82, 0.95, vnoise(vec2(uv.x * 18.0, uv.y * 22.0 + p_seed * 3.0)));
  coat *= 1.0 - 0.22 * speck;
  return vec4(inked(coat, d), fill(d));
}`,
});
