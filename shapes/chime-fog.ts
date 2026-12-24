// Shapes for nature.wind-chime-reveal: a billowing fog bank that lifts, parts and thins around a hanging chime set.
import { defineShape } from '../core/define.ts';

export const fogBank = defineShape({
  name: 'chime-fog-bank',
  about: 'A rolling fog bank of lumpy lobes, its billows climbing as it lifts and dissolves.',
  params: {
    /** Relief of the rolling lumps (0.25 to 2). */
    billow: 1,
    /** Per-play phase offset (0..1). */
    phase: 0,
    /** Dissolution: 1 intact, 0 dissolved. */
    thin: 1,
    /** Fullness of the body (0.3 to 2). */
    density: 1,
    /** How far the lumps climb through the bank across the layer (0 to 3). */
    drift: 1,
  },
  glsl: `vec4 shape(vec2 uv) {
  float hard = EDGE < 0.2 ? 1.0 : 0.0;
  float billow = clamp(p_billow, 0.25, 2.0);
  float thin = clamp(p_thin, 0.0, 1.0);
  float dens = clamp(p_density, 0.3, 2.0);
  float ph = p_phase * 6.2831853;

  vec2 p = uv;
  p.x += 0.035 * sin(ph + p.y * 2.2 + U * 2.0) * smoothstep(0.0, 0.7, p.y);

  // Billows of two sizes climbing through the bank as it lifts.
  float climb = p_drift * U;
  vec2 q1 = p * vec2(2.1, 2.4) + vec2(ph * 0.7, -0.9 * climb + ph * 0.3);
  vec2 q2 = p * vec2(4.6, 5.2) + vec2(3.1 - ph * 0.4, -1.8 * climb + 1.3);
  float n1 = fbm(q1);
  float n2 = fbm(q2);
  float lump = (n1 - 0.5) * 0.72 + (n2 - 0.5) * 0.28;

  // Union of rolling lobes: a broad low belly with a lumpy crown, filling about 70% of the quad.
  float d = length(vec2(p.x / 0.78, (p.y + 0.06) / 0.50));
  d = min(d, length(vec2((p.x + 0.38) / 0.40, (p.y - 0.06) / 0.44)));
  d = min(d, length(vec2((p.x - 0.36) / 0.42, (p.y - 0.02) / 0.46)));
  d = min(d, length(vec2((p.x - 0.02) / 0.48, (p.y - 0.22) / 0.42)));
  d += lump * 0.48 * billow;
  float edge = (d - (0.86 + 0.07 * dens)) * 0.98;
  edge += (1.0 - smoothstep(0.0, 0.38, thin)) * 0.46;
  float corner = smoothstep(0.86, 1.0, max(abs(uv.x), abs(uv.y)));
  edge += corner * 0.4;

  // The underside stays heavy and dark; the body is lit, with pale crests on the upper billows.
  float shade = smoothstep(-0.48, 0.16, p.y + (n1 - 0.5) * 0.34);
  float crest = smoothstep(0.46, 0.78, n1) * smoothstep(-0.18, 0.42, p.y);

  if (hard > 0.5) {
    // Flat themes: opaque cel-shaded vapour with an ink rim, no ghost of see-through paint.
    float cover = fillw(edge, 0.22);
    vec3 col = mix(c0, c1, shade);
    col = mix(col, c2, crest * 0.72);
    return vec4(inked(col, edge), cover);
  }

  // Soft themes: translucent billowing vapour with a heavier underside and pale crests.
  float body = 1.0 - smoothstep(-0.12, 0.22, edge);
  float a = clamp(body * 0.9 + halo(max(edge, 0.0), 0.26) * 0.18, 0.0, 1.0);
  a *= (1.0 - corner * 0.7) * smoothstep(0.0, 0.2, thin);
  vec3 col = mix(c0, c1, shade);
  col = mix(col, c2, crest * 0.65);
  return vec4(col, a);
}`,
});
