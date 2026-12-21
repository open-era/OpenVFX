// Shape for text.letter-swarm-labels: two framed exhibit placards drawn in one quad, so the pair costs a
// single draw item. Each placard has a primary rim around a recessed secondary panel, an accent border, two
// caption bars, four corner rivets, its own gloss sheen and a soft halo. Everything is an analytical SDF kept
// inside the quad; flat themes draw it solid with the theme's ink outline.
import { defineShape } from '../core/define.ts';

export const exhibitLabel = defineShape({
  name: 'exhibit-label',
  about: 'Two framed exhibit placards side by side: a primary rim around a recessed secondary panel each, with accent borders, caption bars, corner rivets and a gloss sheen.',
  thin: '',
  params: { gap: 3.9, cardW: 1.9, cardH: 1.25, sheenL: 0, gleamL: 0, sheenR: 0, gleamR: 0 },
  glsl: `float sdRoundBox(vec2 p, vec2 b, float r) {
  vec2 d = abs(p) - b + r;
  return length(max(d, 0.0)) + min(max(d.x, d.y), 0.0) - r;
}
vec4 placard(vec2 q, vec2 c, float sheen, float gleam) {
  vec2 p = q - c;
  float bx = 0.80 * p_cardW / max(p_cardH, 0.01);
  float soft = smoothstep(0.2, 0.4, EDGE);
  float dCard = sdRoundBox(p, vec2(bx, 0.80), 0.16);
  float dPanel = dCard + 0.16;
  float grad = smoothstep(-0.8, 0.8, p.y);
  vec3 plate = mix(c0, mix(c0, c1, 0.16 + 0.14 * grad), soft);
  vec3 panel = mix(c2, mix(c2, c0, 0.14 + 0.12 * (1.0 - grad)), soft);
  vec3 col = mix(plate, panel, fillw(dPanel, 0.45));
  float border = stroke(dPanel, 0.05);
  col = mix(col, c1, border * 0.95);
  float pxt = 0.72 * PIXEL;
  float halfT = max(0.055, pxt);
  float dBar1 = sdRoundBox(p - vec2(0.0, -0.40), vec2(0.33 * bx, halfT), halfT);
  float dBar2 = sdRoundBox(p - vec2(0.0, -0.555), vec2(0.22 * bx, halfT), halfT);
  float bars = max(fillw(dBar1, 0.2), fillw(dBar2, 0.2));
  col = mix(col, c1, bars);
  float sx = (p.x / max(bx, 0.01)) * 0.5 + 0.5;
  float dxs = sx - sheen;
  float sheenBand = exp(-dxs * dxs * 24.0) * gleam;
  col = mix(col, c1, sheenBand * 0.34);
  float rv = max(0.05, pxt);
  vec2 rq = abs(p) - vec2(bx - 0.09, 0.80 - 0.09);
  float dR = length(rq) - rv;
  col = mix(col, c1, fillw(dR, 0.06));
  col = mix(col, c0, fillw(dR + rv * 0.5, 0.035) * 0.9);
  float cardCov = fill(dCard);
  float glowA = soft * 0.30 * halo(max(dCard, 0.0), 0.155);
  vec3 cardCol = inked(col, dCard);
  return vec4(mix(c1, cardCol, cardCov), max(cardCov, glowA));
}
vec4 shape(vec2 uv) {
  vec2 q = uv * vec2(ASPECT, 1.0);
  float uq = max(p_cardH, 0.01) / 1.6;
  float cx = (p_gap * 0.5) / uq;
  vec4 left = placard(q, vec2(-cx, 0.0), p_sheenL, p_gleamL);
  vec4 right = placard(q, vec2(cx, 0.0), p_sheenR, p_gleamR);
  float a = left.a + right.a * (1.0 - left.a);
  vec3 rgb = (left.rgb * left.a + right.rgb * right.a * (1.0 - left.a)) / max(a, 0.0001);
  return vec4(rgb, a);
}`,
});
