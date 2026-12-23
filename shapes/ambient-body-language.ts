// A hand and forearm seen from the side, reaching along +x: used twice, mirrored, for a clasp. Drawn as a flat cut-out
// with the theme's edge, in three colours: the hand (c0), a highlight along its top (c1) and the sleeve (c2).
import { defineShape } from '../core/define.ts';

/**
 * A hand reaching along +x with its thumb up, wrist at x = -0.3 and a sleeve running left to x = -0.95. `flip` 1
 * mirrors it so it reaches along -x. `spread` opens the fingers, `thumb` lifts the thumb (0 lays it flat on the
 * hand), `grip` curls the fingers shorter (0 open, 1 closed).
 */
export const handSide = defineShape({
  name: 'body-language-hand',
  about: 'A hand and sleeve from the side reaching along +x (flip 1 for -x): c0 skin, c1 highlight on top, c2 sleeve; spread, thumb and grip shape it.',
  params: { flip: 0, spread: 1, thumb: 1, grip: 0.2, sleeve: 1 },
  glsl: `float hSeg(vec2 p, vec2 a, vec2 b, float r) {
  vec2 pa = p - a;
  vec2 ba = b - a;
  float t = clamp(dot(pa, ba) / dot(ba, ba), 0.0, 1.0);
  return length(pa - ba * t) - r;
}
float hMin(float a, float b, float k) {
  float m = clamp(0.5 + 0.5 * (b - a) / k, 0.0, 1.0);
  return mix(b, a, m) - k * m * (1.0 - m);
}
vec4 shape(vec2 uv) {
  vec2 p = vec2(p_flip > 0.5 ? -uv.x : uv.x, uv.y);
  float cur = 1.0 - 0.42 * clamp(p_grip, 0.0, 1.0);
  float sleeveArm = hSeg(p, vec2(-0.74, 0.0), vec2(-0.44, 0.0), 0.13);
  float wrist = hSeg(p, vec2(-0.46, 0.0), vec2(-0.24, 0.0), 0.11);
  float arm = hMin(sleeveArm, wrist, 0.035);
  vec2 q = abs(p - vec2(0.0, -0.01)) - vec2(0.18, 0.155);
  float palm = length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - 0.095;
  float fingers = 1e3;
  for (int i = 0; i < 4; i++) {
    float fi = float(i);
    float y = (1.5 - fi) * 0.112 * p_spread - 0.01;
    float len = (0.28 + 0.09 * (1.0 - abs(fi - 1.35) / 1.65)) * cur;
    fingers = min(fingers, hSeg(p, vec2(0.18, y), vec2(0.18 + len, y), 0.056));
  }
  float thumb = hSeg(p, vec2(-0.08, 0.14), vec2(0.18 + 0.07 * p_thumb, 0.19 + 0.15 * p_thumb), 0.062);
  float d = hMin(hMin(arm, palm, 0.045), min(fingers, thumb), 0.025);
  float lit = (1.0 - smoothstep(0.0, 0.07, abs(p.y - 0.13) - 0.025)) * step(-0.32, p.x) * step(p.x, 0.34);
  float cuff = (1.0 - smoothstep(0.0, 0.035, abs(p.x + 0.45))) * clamp(p_sleeve, 0.0, 1.0);
  vec3 skin = mix(c0, c1, clamp(lit * 0.72, 0.0, 1.0));
  vec3 base = mix(skin, c2, step(p.x, -0.45) * clamp(p_sleeve, 0.0, 1.0));
  vec3 col = mix(base, c1, cuff * 0.75);
  return vec4(inked(col, d), fillw(d, 0.18));
}`,
});
