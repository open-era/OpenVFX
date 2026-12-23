// Shapes for ambient markers: small signs that hover over a person or a place.
import { defineShape } from '../core/define.ts';

/**
 * An exclamation mark: a bar that is wide at the top and narrow at the bottom, and a round dot under it. c0 is the
 * body, c1 the hot highlight on its lit side, c2 the shade on the other. `gap` opens the space between bar and dot (for pixel art). `tone` pours the highlight over the whole
 * mark (0 none, 1 mostly). Everything is measured in the quad's half-size, y up, the bar from -0.3 to 0.62 and the
 * dot's centre at -0.68; the mark is drawn upright, so a layer's own `rot` leans it.
 */
export const exclamation = defineShape({
  name: 'exclamation',
  about: 'An exclamation mark with a tapering bar and a round dot, lit from the left; tone brightens it.',
  params: { width: 0.26, taper: 0.55, dot: 1, tone: 0, bloom: 1, gap: 0 },
  glsl: `vec4 shape(vec2 uv) {
  // The bar: a segment whose radius grows from the bottom (taper x width) to the top (width).
  vec2 a = vec2(0.0, -0.28 + 0.1 * p_gap);
  vec2 b = vec2(0.0, 0.62 - 0.0);
  vec2 pa = uv - a;
  vec2 ba = b - a;
  float t = clamp(dot(pa, ba) / dot(ba, ba), 0.0, 1.0);
  float rad = mix(p_width * p_taper, p_width, t);
  float dBar = length(pa - ba * t) - rad;
  // The dot, a little wider than the bottom of the bar.
  float rDot = p_width * 0.78 * p_dot;
  float dDot = length(uv - vec2(0.0, -0.68 - 0.06 * p_gap)) - rDot;
  float d = min(dBar, dDot);
  float local = dBar < dDot ? uv.x / max(rad, 0.001) : uv.x / max(rDot, 0.001);
  // Shade falls on the right, a highlight stripe runs down the left, tone floods the whole mark with it.
  float shade = smoothstep(0.1, 1.0, local);
  float lit = max((1.0 - smoothstep(-0.65, -0.1, local)) * (1.0 - smoothstep(-1.0, -0.7, local)), p_tone);
  vec3 body = mix(c0, c2, shade * 0.8);
  body = mix(body, c1, clamp(lit, 0.0, 1.0) * 0.85);
  float a0 = max(fill(d), EDGE * 0.5 * p_bloom * halo(max(d, 0.0), 0.14));
  return vec4(inked(body, d), a0);
}`,
});
