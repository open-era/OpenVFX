// A scaled sea-folk tail that parts into two legs: the body of ambient.merfolk.
import { defineShape } from '../core/define.ts';

/**
 * A silver fish tail seen from the side, hip at the top and flukes at the bottom, drawn from two tapered legs that
 * lie on one another until they are told to part. `openL` and `openR` (0..1) move each foot out sideways by `spread`,
 * `liftL` and `liftR` raise it, so one leg can step before the other; the legs join smoothly at the hip, so the tail
 * seems to split down its middle. `fin` (0..1) is the fan of the flukes, which folds up as the legs part. The skin is
 * rows of fish scales (`rows` over the quad's height) in c0, their edges in c1 and a sheen band in c2; `sheen` (0..1)
 * moves the band along the body. `bloom` scales the soft light round the outline in soft themes. The quad is square;
 * feet rest at y = -0.55 and the hip is at y = 0.58, so place it with its centre 0.55 half-sizes above the feet.
 */
export const merTail = defineShape({
  name: 'mer-tail',
  about: 'A scaled tail that parts into two legs, each foot opened and lifted on its own; flukes fold away as it parts.',
  thin: '',
  params: { openL: 0, openR: 0, liftL: 0, liftR: 0, spread: 0.55, fin: 1, rows: 9, sheen: 0.5, bloom: 1 },
  glsl: `float merSeg(vec2 p, vec2 a, vec2 b, float ra, float rb) {
  vec2 pa = p - a, ba = b - a;
  float h = clamp(dot(pa, ba) / max(dot(ba, ba), 1e-6), 0.0, 1.0);
  return length(pa - ba * h) - mix(ra, rb, h);
}
// One leg: hip to knee to foot, thick at the hip and narrow at the foot; the knee bows out as the foot goes out.
float merLeg(vec2 p, vec2 hip, vec2 foot, float side, float open) {
  vec2 knee = mix(hip, foot, 0.5) + vec2(side * 0.1 * open, 0.0);
  float a = merSeg(p, hip, knee, 0.28, 0.19);
  float b = merSeg(p, knee, foot, 0.19, 0.085);
  return min(a, b);
}
float merLobe(vec2 p, vec2 at, float ang, vec2 r) {
  float c = cos(ang), s = sin(ang);
  vec2 q = p - at;
  q = vec2(c * q.x + s * q.y, -s * q.x + c * q.y);
  return (length(q / r) - 1.0) * min(r.x, r.y);
}
float merSmin(float a, float b, float k) {
  float h = clamp(0.5 + 0.5 * (b - a) / k, 0.0, 1.0);
  return mix(b, a, h) - k * h * (1.0 - h);
}
vec4 shape(vec2 uv) {
  vec2 hip = vec2(0.0, 0.58);
  vec2 fa = vec2(-p_spread * p_openL, -0.55 + p_liftL);
  vec2 fb = vec2(p_spread * p_openR, -0.55 + p_liftR);
  float dA = merLeg(uv, hip, fa, -1.0, p_openL);
  float dB = merLeg(uv, hip, fb, 1.0, p_openR);
  float body = merSmin(dA, dB, 0.1);
  // The flukes: two lobes fanning out from the tail's tip, folded up as the legs part.
  vec2 tip = (fa + fb) * 0.5 + vec2(0.0, -0.02);
  float f = clamp(p_fin, 0.0, 1.0);
  float fl = min(merLobe(uv, tip + vec2(-0.14, -0.13) * f, 0.6, vec2(0.28, 0.08) * f + 0.001),
                 merLobe(uv, tip + vec2(0.14, -0.13) * f, -0.6, vec2(0.28, 0.08) * f + 0.001));
  float d = merSmin(body, fl, 0.05);
  d = mix(d, body, step(f, 0.01));

  // Scales: rows of arcs hanging down, every other row shifted by half a scale.
  vec2 g = uv * p_rows;
  float row = floor(g.y);
  vec2 cell = vec2(fract(g.x + 0.5 * mod(row, 2.0)) - 0.5, fract(g.y) - 0.5);
  float arc = abs(length(cell - vec2(0.0, 0.5)) - 0.58) / p_rows;
  float lw = max(0.13 / p_rows, PIXEL > 0.0 ? PIXEL * 0.8 : 0.0);
  float edge = fillw(arc - lw, 0.02);
  float tone = hash21(vec2(floor(g.x + 0.5 * mod(row, 2.0)), row));
  // Sheen: a diagonal band of light that slides down the body.
  float band = 1.0 - smoothstep(0.0, 0.34, abs(uv.y * 0.7 + uv.x * 0.45 - (0.9 - 1.8 * p_sheen)));
  vec3 skin = mix(c0, c1, 0.7 * (1.0 - smoothstep(-0.45, 0.45, uv.y)) + tone * 0.2);
  skin = mix(skin, c2, clamp(band * 0.9, 0.0, 1.0));
  skin = mix(skin, mix(c1, INK, 0.35), edge * 0.85);
  float a = max(fill(d), EDGE * 0.4 * p_bloom * halo(max(d, 0.0), 0.1));
  return vec4(inked(skin, d), a);
}`,
});
