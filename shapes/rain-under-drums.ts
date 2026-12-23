import { defineShape } from '../core/define.ts';

// A wet puddle lying on the ground: its pool contracts as the rain ducks on a drum hit (p_gain 0) and swells
// back to full as the rain recovers (p_gain 1), while small rain-impact rings keep opening across its surface.
export const rainPuddle = defineShape({
  name: 'rain-puddle',
  about: 'A wet puddle on the ground with scattered rain-impact rings and a sheen that swells as the rain recovers.',
  params: { radius: 0.84, gain: 1, ripple: 1, seed: 0.37 },
  glsl: `vec4 shape(vec2 uv) {
  float r = length(uv);
  float ang = atan(uv.y, uv.x);
  // An organic, slightly lopsided pool outline that holds still between plays.
  float wob = 0.06 * sin(2.0 * ang + p_seed * 6.2832) + 0.035 * sin(3.0 * ang - p_seed * 9.4248 + 1.4);
  // The pool contracts as the rain ducks (p_gain 0 at a hit) and swells back out between hits.
  float rad = p_radius * (1.0 + wob) * mix(0.86, 1.0, p_gain);
  float d = r - rad;
  float body = fill(d);
  // Deep centre of the pool shading out to its shallower rim.
  float shallow = smoothstep(0.16, 0.98, r / max(rad, 0.001));
  vec3 col = mix(c1, c0, 0.12 + 0.84 * shallow);
  // Wet sheen on the upper left, dimmed while the rain is ducked.
  vec2 gl = uv - vec2(-0.2, 0.24);
  float sheen = (1.0 - smoothstep(0.05, 0.44, length(gl * vec2(1.0, 1.35)))) * (0.28 + 0.6 * p_gain);
  col = mix(col, c2, sheen * 0.58);
  // Rain impacts: five rings opening at their own pace across the surface, each thinning as it spreads.
  float rings = 0.0;
  for (int i = 0; i < 5; i++) {
    float fi = float(i);
    float h = hash21(vec2(fi * 1.7 + 0.3, p_seed * 37.0 + 2.1));
    vec2 c = (vec2(hash21(vec2(h * 91.0, 1.7)), hash21(vec2(h * 57.0, 9.3))) - 0.5) * 1.0;
    float cyc = fract(T * (0.72 + 0.42 * h) + h * 5.0);
    float rr = length(uv - c);
    float rw = 0.012 + 0.03 * (1.0 - cyc);
    float fadeRing = (1.0 - cyc) * (1.0 - cyc);
    rings += stroke(rr - (0.06 + 0.34 * cyc), rw) * fadeRing;
  }
  col = mix(col, c2, clamp(rings, 0.0, 1.0) * body * 0.86 * p_ripple);
  return vec4(inked(col, d), body);
}`,
});
