import { defineShape } from '../core/define.ts';

/** A crisp white ring with a hot core band, a thin inner harmonic ring and a soft halo. */
export const boneChimeRing = defineShape({
  name: 'bone-chime-ring',
  about: 'A bright ring: a white-hot main band tinted at its edges, a thinner inner harmonic ring and a soft halo.',
  params: { radius: 0.72, width: 0.085, echo: 0.5, bloom: 1 },
  glsl: `vec4 shape(vec2 uv) {
  float r = length(uv);
  float halfW = max(p_width * 0.5, PIXEL * 0.8);
  float band = abs(r - p_radius) - halfW;
  float echoR = p_radius * 0.62;
  float echoW = max(p_width * 0.46, PIXEL > 0.0 ? PIXEL * 1.6 : 0.012);
  float echo = abs(r - echoR) - echoW * 0.5;
  float aMain = fill(band);
  float aEcho = fillw(echo, 0.2) * p_echo;
  float aHalo = EDGE * 0.5 * p_bloom * halo(max(band, 0.0), p_width * 1.5 + 0.025);
  float across = clamp(1.0 - abs(r - p_radius) / max(halfW, 0.001), 0.0, 1.0);
  vec3 col = mix(c1, c0, smoothstep(0.08, 0.42, across));
  col = mix(col, c2, clamp(aEcho, 0.0, 1.0));
  float keep = max(step(band, 0.0), clamp(aEcho, 0.0, 1.0));
  col = mix(mix(c1, c0, 0.74), col, keep);
  float inkD = band * max(1.0, 0.12 / max(halfW * 2.0, 1e-4));
  return vec4(inked(col, inkD), max(max(aMain, aEcho), aHalo));
}`,
});
