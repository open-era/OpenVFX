import { defineShape } from '../core/define.ts';

/** A spreading puddle of melted foam with a warm wet sheen and frothy bubble rings. */
export const foamMelt = defineShape({
  name: 'foam-melt',
  about: 'A spreading puddle of melted foam with froth bubbles and a warm wet sheen along the channel.',
  params: { spread: 0.4, heat: 0.5, phase: 0, bubbles: 4 },
  glsl: `vec4 shape(vec2 uv) {
  float a = atan(uv.y, uv.x);
  float wob = 0.10 * sin(a * 3.0 + p_phase) + 0.06 * sin(a * 5.0 - p_phase * 1.7) + 0.035 * sin(a * 7.0 + 1.3);
  float R = 0.72 * p_spread * (1.0 + wob * 0.9);
  float r = length(uv);
  float d = (r - R) * 1.9;
  float body = fill(d);
  float wet = halo(max(d, 0.0), 0.2) * p_spread;
  // Stained outer rim through to the bright molten middle.
  vec3 col = mix(c1, c0, smoothstep(R, R * 0.2 + 0.001, r));
  // Warm sheen along the melted channel where the wire passed.
  float sheen = (1.0 - smoothstep(0.0, 0.34, abs(uv.y + 0.09 * sin(uv.x * 3.6 + p_phase))));
  col = mix(col, c2, sheen * p_heat * body * 0.75);
  // Froth bubbles: up to four little rings with a pale glint.
  float bubb = 0.0;
  for (int i = 0; i < 4; i++) {
    float fi = float(i);
    float on = step(fi, p_bubbles - 0.5);
    vec2 c = vec2(sin(fi * 2.3 + 0.6 + p_phase * 0.4) * 0.5, cos(fi * 1.7 + 0.3) * 0.32) * p_spread;
    float br = 0.065 + 0.022 * sin(fi * 3.1 + p_phase);
    float bd = (length(uv - c) - br) * 3.0;
    bubb = max(bubb, on * max(stroke(bd, 0.15), fill(bd + 0.44) * 0.5));
  }
  col = mix(col, c2, bubb * (0.55 + 0.35 * p_heat));
  float alpha = max(body, EDGE * 0.5 * wet);
  return vec4(inked(col, d), alpha);
}`,
});
