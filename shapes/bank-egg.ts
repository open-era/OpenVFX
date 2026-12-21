// Egg body shape for the banked-arc drop: an asymmetrical egg (pointed top, broad base) with a shaded underside,
// a pale highlight spot and two small shell freckles. squash flattens it at the landing and pick moves the freckles.
import { defineShape } from '../core/define.ts';

export const bankEgg = defineShape({
  name: 'bank-egg',
  about: 'A tilted egg with c0 shell, c1 underside shade, c2 highlight and a soft outer glow on soft themes.',
  params: { squash: 0, pick: 0.4, bloom: 0.7 },
  glsl: `vec4 shape(vec2 uv) {
  float sq = clamp(p_squash, 0.0, 1.0);
  // Widen and flatten the egg along its own axes as it lands.
  vec2 q = vec2(uv.x / mix(1.0, 1.20, sq), uv.y / mix(1.0, 0.68, sq));
  vec2 e = vec2(q.x / 0.72, q.y / 0.82);
  // Pointed at the top (+y), broad and round at the base (-y).
  float w = 1.0 - 0.34 * e.y;
  float r = length(vec2(e.x / max(w, 0.2), e.y));
  float d = (r - 1.0) * 0.76;

  // Shading from the upper left: a two-tone shade in flat styles, a soft gradient on soft themes.
  vec2 n = normalize(vec2(e.x / max(w, 0.2), e.y) + vec2(0.0001, 0.0));
  float lit = dot(n, vec2(-0.52, 0.64));
  float shadeAmt = 1.0 - smoothstep(-0.18, 0.46, lit);
  float crisp = 1.0 - smoothstep(0.15, 0.25, EDGE);
  float shade = mix(smoothstep(0.34, 0.60, shadeAmt), step(0.44, shadeAmt), crisp);
  vec3 shell = mix(c0, c1, shade * 0.94);

  // Pale highlight spot on the upper-left shoulder.
  vec2 hp = (e - vec2(-0.30, 0.36)) * vec2(1.0, 1.38);
  float spot = fillw(length(hp) - 0.13, 0.16);
  shell = mix(shell, c2, spot * 0.85);

  // Two small shell freckles whose place shifts with the play's pick.
  vec2 f1 = vec2(0.30, -0.18) + vec2(0.16, 0.14) * (p_pick - 0.5);
  vec2 f2 = vec2(-0.10, -0.44) + vec2(-0.12, 0.22) * (p_pick - 0.5);
  float freck = max(fillw(length(e - f1) - 0.045, 0.10), fillw(length(e - f2) - 0.034, 0.10));
  shell = mix(shell, c1, freck * 0.85);

  float solid = fill(d);
  vec3 solidRgb = inked(shell, d);

  // Soft outer light on soft-edged themes only.
  float edgeMask = (1.0 - smoothstep(0.78, 1.0, abs(uv.x))) * (1.0 - smoothstep(0.78, 1.0, abs(uv.y)));
  float glowA = EDGE * 0.5 * p_bloom * halo(max(d, 0.0), 0.30) * edgeMask;
  float cover = max(solid, glowA);
  vec3 glowRgb = mix(c0, c2, 0.4);
  vec3 rgb = mix(glowRgb, solidRgb, clamp(solid / max(cover, 0.0001), 0.0, 1.0));
  return vec4(rgb, cover);
}`,
});
