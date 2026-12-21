// Shape for arcane.waving-hands-sparks: a single stylized open hand, palm facing the viewer, drawn about its wrist
// so the layer can rock it from side to side while it waves.
import { defineShape } from '../core/define.ts';

/**
 * An open hand with the wrist at the centre of the quad (uv 0, 0), the palm above it and four fanned fingers with
 * the thumb on the +x side; `flip` mirrors it for the other hand. `fan` opens and closes the fingers as it waves.
 * c0: hand body (gold), c1: cuff and wrist band (secondary), c2: glowing palm centre and fingertips (core).
 */
export const wavingHand = defineShape({
  name: 'waving-hand',
  about: 'An open hand pivoting at its wrist with fanned fingers and a warm palm glow: c0 hand, c1 cuff, c2 palm and tips.',
  params: { flip: 0, fan: 0.5, glowAmt: 1 },
  thin: '',
  glsl: `float whSeg(vec2 p, vec2 a, vec2 b, float r) {
  vec2 pa = p - a;
  vec2 ba = b - a;
  float h = clamp(dot(pa, ba) / max(dot(ba, ba), 1e-5), 0.0, 1.0);
  return length(pa - ba * h) - r;
}
float whSmin(float a, float b, float k) {
  float h = clamp(0.5 + 0.5 * (b - a) / k, 0.0, 1.0);
  return mix(b, a, h) - k * h * (1.0 - h);
}
vec4 shape(vec2 uv) {
  vec2 p = vec2(p_flip > 0.5 ? -uv.x : uv.x, uv.y);
  float fan = clamp(p_fan, 0.0, 1.0);
  float px = max(PIXEL, 0.026);

  // Narrow cuff below the wrist, then the open palm above it.
  vec2 qc = abs(p - vec2(0.0, -0.17)) - vec2(0.19, 0.155);
  float cuff = length(max(qc, 0.0)) + min(max(qc.x, qc.y), 0.0) - 0.055;
  vec2 qp = abs(p - vec2(0.0, 0.23)) - vec2(0.18, 0.15);
  float palm = length(max(qp, 0.0)) + min(max(qp.x, qp.y), 0.0) - 0.10;
  float base = whSmin(cuff, palm, 0.05);

  // Four long fingers fanning upward with clear gaps: pinky on -x, middle tallest, index near the thumb on +x.
  float fingerR = max(0.057, px * 1.1);
  float dFingers = 1e3;
  for (int i = 0; i < 4; i++) {
    float fi = float(i);
    float bx = mix(-0.165, 0.165, fi / 3.0);
    float by = 0.33 + 0.025 * sin(3.14159265 * (fi + 0.5) / 4.0);
    float ang = (fi - 1.35) * (0.16 + 0.26 * fan);
    float len = 0.35 + 0.13 * (1.0 - pow(abs(fi - 1.8) / 2.0, 1.4));
    vec2 a = vec2(bx, by);
    vec2 b = a + vec2(sin(ang), cos(ang)) * len;
    dFingers = min(dFingers, whSeg(p, a, b, fingerR));
  }

  // Thumb angled outward on the +x side of the palm.
  float thumb = whSeg(p, vec2(0.15, 0.17), vec2(0.35 + 0.06 * fan, 0.32 + 0.07 * fan), max(0.062, px * 1.15));

  float hand = whSmin(base, min(dFingers, thumb), 0.045);

  // Colour zones: c0 body, c1 cuff and wrist band, c2 warm palm centre and fingertips.
  float cuffMask = 1.0 - smoothstep(-0.08, -0.02, p.y);
  float trim = 1.0 - smoothstep(0.0, 0.03, abs(p.y + 0.04));
  float coreSpot = 1.0 - smoothstep(0.02, 0.22, length(p - vec2(0.0, 0.27)));
  float tipHeat = smoothstep(0.38, 0.78, p.y) * 0.70;
  vec3 col = mix(c0, c2, clamp(coreSpot * 0.80 + tipHeat, 0.0, 0.86));
  col = mix(col, c1, clamp(cuffMask + trim * 0.5, 0.0, 1.0));

  float bodyA = fillw(hand, 0.18);
  float softHalo = EDGE * 0.50 * p_glowAmt * halo(max(hand, 0.0), 0.16);
  return vec4(inked(col, hand), max(bodyA, softHalo));
}`,
});
