// Shapes for shadow.swinging-hammock-planks: the timber deck laid on the floor, the cast shadow of
// the hammock swinging across it, and the upright anchor post silhouette (2D fallback of the columns).
import { defineShape } from '../core/define.ts';

/**
 * A sawn timber deck lying on the ground: boards run along x with staggered butt joints, long grain
 * curling around a knot, and pairs of nails near each end. c0 lit wood, c1 shaded wood, c2 cut edge.
 */
export const hammockPlanks = defineShape({
  name: 'hammock-planks',
  about: 'A timber deck of staggered planks with long grain, knots, nails and dark seams. c0 lit wood, c1 shaded wood, c2 edge highlight.',
  params: { rows: 6, grain: 0.55, cut: 2 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 q = uv;
  float halfW = 0.93;
  float halfH = 0.61;
  vec2 rc = abs(q) - vec2(halfW - 0.04, halfH - 0.04);
  float dDeck = length(max(rc, 0.0)) + min(max(rc.x, rc.y), 0.0) - 0.04;
  float rowSpan = 2.0 * halfH / max(p_rows, 1.0);
  float rf = (q.y + halfH) / rowSpan;
  float board = floor(rf);
  float fy = fract(rf);
  float seed = hash21(vec2(board + 2.0, p_cut));
  float seed2 = hash21(vec2(board * 3.0 + 8.0, p_cut + 7.0));
  float py = fy * rowSpan;
  float topD = rowSpan - py;
  float jointX = (seed - 0.5) * 1.12;
  float joint = abs(q.x - jointX + 0.02 * (seed2 - 0.5));
  float groove = max(1.0 - smoothstep(0.0, 0.014, py), 1.0 - smoothstep(0.0, 0.014, topD));
  groove = max(groove, 1.0 - smoothstep(0.0, 0.012, joint));
  float dy = (fy - 0.5) * rowSpan;
  float knotX = (seed2 - 0.5) * 1.05;
  float kq = length(vec2((q.x - knotX) * 3.0, dy * 10.0));
  float kink = exp(-kq * 1.4);
  float wave = dy * 27.0 + 0.9 * sin(q.x * 3.4 + seed * 19.0) + 0.6 * sin(q.x * 7.1 + seed2 * 13.0) + 3.2 * kink * sign(seed2 - 0.5);
  float grain = 0.5 + 0.5 * sin(wave);
  float ring = 1.0 - smoothstep(0.0, 0.07, abs(kq - 0.42));
  vec3 wood = mix(c0, c1, 0.18 + 0.58 * seed);
  wood = mix(wood, c2, 0.12 + 0.12 * cos(q.x * 2.8 + seed * 6.0));
  float contrast = mix(0.34, 0.14, smoothstep(0.01, 0.045, PIXEL));
  float stripe = smoothstep(0.55, 0.97, grain) * 0.85 + ring * 0.9;
  wood *= 1.0 - p_grain * contrast * stripe;
  wood *= 0.93 + 0.14 * seed2;
  float sun = 1.0 - 0.15 * (q.x * q.x / (halfW * halfW) + q.y * q.y / (halfH * halfH));
  wood *= 0.88 + 0.18 * sun;
  wood *= 1.0 + 0.17 * (1.0 - groove) * (1.0 - smoothstep(0.016, 0.055, topD));
  wood *= 1.0 - 0.24 * (1.0 - groove) * (1.0 - smoothstep(0.016, 0.06, py));
  float ny = (fy - 0.5) * rowSpan;
  vec2 nq = vec2(abs(q.x) - (halfW - 0.085), abs(abs(ny) - rowSpan * 0.28));
  float nail = fillw(length(nq) - 0.012, 0.017);
  wood = mix(wood, c1 * 0.24, nail);
  wood = mix(wood, c1 * 0.22, groove * 0.94);
  return vec4(inked(wood, dDeck * 2.0), fillw(dDeck, 0.18));
}`,
});

/**
 * The cast shadow of a sagging hammock on the deck: a sling band gathered at two knots, fringe
 * tassels along the lower hem, and the two anchor post shadows, swaying as the hammock swings.
 * c0 deep shadow, c1 softer body, c2 edge tint.
 */
export const hammockPlankShadow = defineShape({
  name: 'hammock-plank-shadow',
  about: 'A swinging hammock shadow with sagging sling, fringe tassels and anchor post shadows across planks. c0 deep shadow, c1 body, c2 edge.',
  params: {
    tie: 0.62, tieY: 0.05, sag: 0.29, half: 0.12, swing: 0.15, rock: 0.06, bob: 0.03,
    fringe: 0.065, phase: 0, flex: 1, soft: 0.04, tint: 0.115, spacing: 0.076, tw: 0.013,
    knotR: 0.046, postLen: 0.17,
  },
  glsl: `float hammockSeg(vec2 p, vec2 a, vec2 b) {
  vec2 v = b - a;
  return length(p - a - v * clamp(dot(p - a, v) / dot(v, v), 0.0, 1.0));
}
float hammockS(float x, float sw, float tie) {
  float s0 = clamp(x / tie, -1.0, 1.0);
  return clamp(s0 - (sw / tie) * (1.0 - s0 * s0), -1.0, 1.0);
}
vec4 shape(vec2 uv) {
  float loop = 6.2831853 * U;
  float ph = p_phase;
  float tie = max(p_tie, 0.08);
  float sw = p_swing * sin(loop + ph);
  float rk = p_rock * sin(loop + ph + 0.5);
  float lift = p_bob * sin(2.0 * (loop + ph) - 0.55);
  float sag = max(p_sag - lift, 0.02);
  // The sling rocks gently about the tie line; the knots and post shadows stay on the posts.
  vec2 q = uv - vec2(0.0, p_tieY);
  q = rot2(-rk) * q;
  q += vec2(0.0, p_tieY);
  float s = hammockS(q.x, sw, tie);
  float arch = max(1.0 - s * s, 0.0);
  vec2 c = vec2(tie * s + sw * arch, p_tieY - sag * arch);
  vec2 tan = vec2(tie - 2.0 * sw * s, 2.0 * sag * s);
  tan /= max(length(tan), 0.0001);
  vec2 nrm = vec2(-tan.y, tan.x);
  float across = dot(q - c, nrm);
  float hw = p_half * (0.16 + 0.84 * pow(arch, 0.55));
  float flutter = p_flex * 0.026 * arch * sin(q.x * 12.0 + loop * 2.0 + ph);
  float dBand = max(abs(across - flutter) - hw, abs(q.x) - tie);
  float dKnot = length(vec2(abs(uv.x) - tie, uv.y - p_tieY)) - p_knotR;
  // Gathered ropes fanning from each knot into the cloth ends.
  float side = q.x >= 0.0 ? 1.0 : -1.0;
  vec2 kq = vec2(side * tie, p_tieY) - vec2(0.0, p_tieY);
  kq = rot2(rk) * kq + vec2(0.0, p_tieY);
  float sf = 0.84;
  float af = max(1.0 - sf * sf, 0.0);
  vec2 cf = vec2(tie * side * sf + sw * af, p_tieY - sag * af);
  vec2 tfn = vec2(tie - 2.0 * sw * side * sf, 2.0 * sag * side * sf);
  tfn /= max(length(tfn), 0.0001);
  vec2 nfn = vec2(-tfn.y, tfn.x);
  float hwf = p_half * (0.16 + 0.84 * pow(af, 0.55));
  float dFan = min(hammockSeg(q, kq, cf + nfn * hwf), hammockSeg(q, kq, cf - nfn * hwf)) - 0.017;
  // Fringe tassels hanging from the lower hem, each following the hem at its own x.
  float stepX = max(p_spacing, 0.012);
  float gi = floor(q.x / stepX);
  float tseed = hash21(vec2(gi, 3.0 + floor(ph * 20.0)));
  float sway = p_flex * 0.024 * sin(loop * 2.0 + gi * 1.4 + ph);
  float tx = (gi + 0.5) * stepX;
  float st = hammockS(tx, sw, tie);
  float at = max(1.0 - st * st, 0.0);
  vec2 ct = vec2(tie * st + sw * at, p_tieY - sag * at);
  vec2 tt = vec2(tie - 2.0 * sw * st, 2.0 * sag * st);
  tt /= max(length(tt), 0.0001);
  vec2 nt = vec2(-tt.y, tt.x);
  float hwt = p_half * (0.16 + 0.84 * pow(at, 0.55));
  float flt = p_flex * 0.026 * at * sin(tx * 12.0 + loop * 2.0 + ph);
  vec2 hem = ct + vec2(0.0, flt) - nt * hwt;
  float len = p_fringe * (0.55 + 0.45 * tseed) * (0.38 + 0.62 * sqrt(at));
  float dTassel = max(abs(q.x - (hem.x + sway)) - p_tw, max((hem.y - len) - q.y, q.y - (hem.y + 0.05)));
  dTassel = max(dTassel, abs(q.x) - tie * 0.95);
  // Anchor post shadows: fixed on the deck at each post base, stretched away from the light.
  vec2 pq = vec2(abs(uv.x) - tie, uv.y - p_tieY);
  float dPost = min(hammockSeg(pq, vec2(0.0, 0.0), vec2(0.48, -0.88) * p_postLen) - 0.035,
                    length(vec2(pq.x * 0.72, pq.y)) - 0.062);
  float dShadow = min(min(dBand, min(dKnot, dFan)), min(dTassel, dPost));
  // Keep the cast shadow on the timber deck.
  vec2 rc = abs(uv) - vec2(0.93 - 0.04, 0.61 - 0.04);
  float dDeck = length(max(rc, 0.0)) + min(max(rc.x, rc.y), 0.0) - 0.04;
  float edge = max(dShadow, dDeck + 0.004);
  float softW = 0.03 + 0.07 * abs(sw) / tie;
  float umbra = fillw(edge, 0.09);
  float penumbra = halo(max(edge, 0.0), softW) * (0.3 + 0.7 * EDGE) * 0.6;
  vec3 shade = mix(c0, c1, 0.16 + 0.12 * sin(uv.x * 3.4 + uv.y * 1.8)) * p_tint;
  shade = mix(shade, c2 * p_tint, 0.34 * smoothstep(-0.045, 0.015, edge));
  return vec4(shade, max(umbra, penumbra));
}`,
});

/**
 * One timber anchor post standing upright, with a rounded crown and a twisted rope wrap near the
 * top. c0 lit wood, c1 shaded wood, c2 rope wrap.
 */
export const hammockPlankPost = defineShape({
  name: 'hammock-plank-post',
  about: 'A tapered wooden anchor post with a capped crown and a twisted rope wrap near its top. c0 lit wood, c1 shaded wood, c2 rope wrap.',
  params: { side: 1, band: 0.64 },
  glsl: `vec4 shape(vec2 uv) {
  float hw = 0.44 - 0.07 * uv.y;
  vec2 q = vec2(abs(uv.x) - (hw - 0.16), abs(uv.y + 0.04) - 0.74);
  float shaft = length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - 0.16;
  float cap = length(vec2(uv.x * 1.05, (uv.y - 0.62) * 1.4)) - 0.48;
  float d = min(shaft, cap);
  float inner = clamp(0.5 + 0.5 * uv.x * p_side, 0.0, 1.0);
  float grain = 0.5 + 0.5 * sin(uv.x * 8.0 + 0.8 * sin(uv.y * 4.0 + p_side));
  vec3 wood = mix(c1 * 0.78, c0, 0.2 + 0.7 * inner) * (0.9 + 0.14 * grain);
  float bandY = p_band * 2.0 - 1.0;
  float wrap = 1.0 - smoothstep(0.10, 0.16, abs(uv.y - bandY));
  float twist = 0.5 + 0.5 * sin((uv.x * 4.0 + uv.y * 2.4 + p_side) * 6.2831853);
  wood = mix(wood, c2 * (0.76 + 0.24 * twist), wrap * 0.9);
  return vec4(inked(wood, d), fill(d));
}`,
});
