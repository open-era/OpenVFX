// Shapes for energy.pitch-bands: a rounded coloured pitch bar and a small bright diamond pitch pip.
import { defineShape } from '../core/define.ts';

/**
 * One horizontal rounded pitch band. c0 is the band's body colour, c1 the inner stripe highlight and c2 the
 * travelling glint. `aspect` is the quad's half-width over half-height so the rounded ends stay round while the
 * band's size animates; `hot` brightens the played band; `sheen` slides the glint along the band.
 */
export const pitchBand = defineShape({
  name: 'pitch-band',
  about: 'A rounded horizontal pitch band with a bright inner stripe and a travelling glint.',
  thin: '',
  params: { aspect: 6, hot: 0, sheen: 0.5 },
  glsl: `float bandSd(vec2 p, float halfLen, float r) {
  vec2 q = vec2(max(abs(p.x) - (halfLen - r), 0.0), p.y);
  return length(q) - r;
}
vec4 shape(vec2 uv) {
  float asp = max(p_aspect, 1.0);
  // Work in units of half the quad's height: y spans -1..1, x spans -asp..asp.
  vec2 q = vec2(uv.x * asp, uv.y);
  float halfW = 0.88 * asp;
  float d = bandSd(q, halfW, 0.78);
  float a = fill(d);
  if (a < 0.002) return vec4(0.0);
  float hot = clamp(p_hot, 0.0, 1.0);
  float vy = clamp(uv.y * 0.5 + 0.5, 0.0, 1.0);
  vec3 body = mix(c0 * 0.72, c0, smoothstep(0.0, 0.92, vy));
  // A thin bright stripe along the upper edge of the band, gently wavering with the sheen.
  float stripeY = uv.y - 0.34 + 0.05 * sin(uv.x * 3.4 + p_sheen * 6.2831853);
  float stripe = exp(-stripeY * stripeY * 30.0);
  body = mix(body, c1, stripe * (0.3 + 0.34 * hot));
  // A bright glint slides along the band.
  float gx = uv.x - (p_sheen * 2.6 - 1.3);
  float glint = exp(-gx * gx * 10.0) * (0.42 + 0.58 * hot);
  body = mix(body, c2, glint * 0.55);
  return vec4(inked(body, d * 0.34), a);
}`,
});

/** A small solid diamond that marks the played pitch band's ends. c0 is the rim, c1 the hot centre. */
export const pitchPip = defineShape({
  name: 'pitch-pip',
  about: 'A small bright diamond marker for the selected pitch band.',
  thin: '',
  params: { radius: 0.92 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 q = abs(uv);
  float s = q.x + q.y;
  float d = s - clamp(p_radius, 0.2, 0.98);
  float a = fill(d);
  if (a < 0.002) return vec4(0.0);
  float core = smoothstep(0.18, 0.85, 1.0 - clamp(s / max(p_radius, 0.2), 0.0, 1.0));
  vec3 col = mix(c0, c1, core * 0.6);
  return vec4(inked(col, d * 0.5), a);
}`,
});
