// A planet seen from orbit with a band of daylight sliding across it. Everything is drawn solid: the day, the dusk
// tint at the trailing edge and the night body are colours mixed inside a disc, never see-through paint, so flat
// themes draw it cleanly too.
import { defineShape } from '../core/define.ts';

export const globe = defineShape({
  name: 'globe',
  about: 'A disc with a lit band across it: c0 is the day, c1 the dusk tint along the band\'s two edges, c2 the night body (darkened). The band lies between p_term and p_term + p_band along a direction turned by p_angle.',
  params: { radius: 0.8, term: -1, band: 1, angle: 0, soft: 0.12, ocean: 0.5 },
  glsl: `vec4 shape(vec2 uv) {
  float r = length(uv);
  float d = r - p_radius;
  float s = uv.x * cos(p_angle) + uv.y * sin(p_angle);
  float inDay = smoothstep(-p_soft, p_soft, s - p_term) * (1.0 - smoothstep(-p_soft * 0.5, p_soft * 0.5, s - (p_term + p_band)));
  // Dusk: a warm tint hugging the trailing edge; dawn: a thinner one on the leading edge.
  float dusk = exp(-pow(abs((s - p_term) / (p_soft * 2.2)), 2.0));
  float dawn = exp(-pow(abs((s - (p_term + p_band)) / (p_soft * 1.2)), 2.0)) * 0.6;
  // Slow patches of land and sea, fixed to the planet, so the day side is not a flat colour.
  float land = vnoise(uv * 3.1 + PLAY * 17.0) * 0.6 + vnoise(uv * 6.3 + 4.0) * 0.4;
  vec3 day = mix(c0, c0 * 0.62, smoothstep(p_ocean - 0.1, p_ocean + 0.1, land));
  vec3 night = c2 * 0.5;
  vec3 col = mix(night, day, inDay);
  col = mix(col, c1, clamp(dusk + dawn, 0.0, 1.0) * 0.85 * step(0.001, inDay + dusk));
  // Night side keeps a hint of the same land pattern so the body does not read as a flat disc.
  col *= 0.86 + 0.14 * land * (1.0 - inDay);
  return vec4(inked(col, d), fill(d));
}`,
});
