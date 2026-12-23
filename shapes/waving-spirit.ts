import { defineShape } from '../core/define.ts';

// A floating spirit in three-quarter view: round head, flared robe with a swaying scalloped hem, one arm hanging
// at its side and a second arm that lifts and waves an open hand. The same silhouette drives the soft veil, the
// amber outline and the motion arcs, so every layer stays registered while the arm moves.
const SPIRIT = `
const float WS_FS = 0.58;
vec2 wsFig(vec2 uv) { return uv / WS_FS; }
float wsSeg(vec2 p, vec2 a, vec2 b, float r0, float r1) {
  vec2 pa = p - a, ba = b - a;
  float h = clamp(dot(pa, ba) / max(dot(ba, ba), 1e-5), 0.0, 1.0);
  return length(pa - ba * h) - mix(r0, r1, h);
}
float wsSmin(float a, float b, float k) {
  float h = clamp(0.5 + 0.5 * (b - a) / k, 0.0, 1.0);
  return mix(b, a, h) - k * h * (1.0 - h);
}
vec2 wsDir(float a) { return vec2(cos(a), sin(a)); }
vec2 wsSway(float t) { return vec2(0.028 * sin(t * 1.55 + 0.5), 0.014 * sin(t * 2.1 + 1.2)); }
vec2 wsElbow(float arm) { return vec2(0.28, 0.20) + 0.31 * wsDir(mix(-1.0, 0.32, arm)); }
vec2 wsWrist(float arm, float wave) {
  float b = mix(-1.35, 1.18, arm) + 0.16 * wave * arm;
  return wsElbow(arm) + 0.36 * wsDir(b);
}
float wsHandAng(float arm, float wave) { return mix(-1.35, 1.18, arm) + 0.16 * wave * arm + 0.12 + 0.70 * wave * arm; }
vec2 wsPalm(float arm, float wave) { return wsWrist(arm, wave) + 0.105 * wsDir(wsHandAng(arm, wave)); }
float wsArm(vec2 q, float arm, float wave) {
  vec2 s = vec2(0.28, 0.20);
  vec2 e = wsElbow(arm);
  vec2 w = wsWrist(arm, wave);
  float g = wsHandAng(arm, wave);
  vec2 h = w + 0.105 * wsDir(g);
  float d = wsSeg(q, s, e, 0.105, 0.08);
  d = wsSmin(d, wsSeg(q, e, w, 0.08, 0.06), 0.05);
  d = wsSmin(d, length(q - h) - 0.092, 0.035);
  for (int i = 0; i < 4; i++) {
    float a = g + (-0.78 + 0.52 * float(i));
    d = wsSmin(d, wsSeg(q, h + 0.075 * wsDir(a), h + 0.215 * wsDir(a), 0.034, 0.022), 0.014);
  }
  float ta = g - 1.25;
  d = wsSmin(d, wsSeg(q, h + 0.01 * wsDir(ta), h + 0.15 * wsDir(ta), 0.04, 0.026), 0.02);
  return d;
}
float wsFigure(vec2 q, float arm, float wave, float girth, float t) {
  q.x /= max(girth, 0.4);
  q -= wsSway(t);
  // Head, neck and shoulders.
  float d = length(q - vec2(-0.025, 0.52)) - 0.205;
  d = wsSmin(d, wsSeg(q, vec2(-0.02, 0.37), vec2(-0.01, 0.27), 0.075, 0.14), 0.09);
  d = wsSmin(d, wsSeg(q, vec2(0.0, 0.26), vec2(0.0, -0.10), 0.205, 0.25), 0.05);
  d = wsSmin(d, wsSeg(q, vec2(-0.25, 0.20), vec2(0.25, 0.20), 0.13, 0.13), 0.07);
  // Flaring robe.
  d = wsSmin(d, wsSeg(q, vec2(0.0, -0.06), vec2(0.0, -0.52), 0.245, 0.30), 0.07);
  // Three scalloped hem lobes that sway like trailing cloth.
  float dr = 0.06 * max(girth, 0.4);
  vec2 l0 = vec2(-0.22, -0.53), l1 = vec2(-0.245 + dr * sin(t * 2.2), -0.66 + 0.03 * sin(t * 2.2 + 0.8));
  vec2 m0 = vec2(0.0, -0.55), m1 = vec2(0.02 + dr * sin(t * 2.2 + 1.9), -0.70 + 0.035 * sin(t * 2.2 + 1.1));
  vec2 r0 = vec2(0.22, -0.53), r1 = vec2(0.245 + dr * sin(t * 2.2 + 2.8), -0.66 + 0.03 * sin(t * 2.2 + 2.3));
  d = wsSmin(d, wsSeg(q, l0, l1, 0.135, 0.15), 0.1);
  d = wsSmin(d, wsSeg(q, m0, m1, 0.145, 0.16), 0.1);
  d = wsSmin(d, wsSeg(q, r0, r1, 0.135, 0.15), 0.1);
  // Hanging left arm.
  vec2 la0 = vec2(-0.285, 0.19), la1 = vec2(-0.45 + 0.02 * sin(t * 1.8), -0.03), la2 = vec2(-0.43 + 0.03 * sin(t * 1.8 + 0.6), -0.29);
  float ld = wsSeg(q, la0, la1, 0.106, 0.084);
  ld = wsSmin(ld, wsSeg(q, la1, la2, 0.084, 0.07), 0.045);
  ld = wsSmin(ld, length(q - (la2 + vec2(0.0, -0.03))) - 0.08, 0.03);
  d = wsSmin(d, ld, 0.055);
  // Waving right arm.
  d = wsSmin(d, wsArm(q, arm, wave), 0.055);
  return d;
}
float wsProgress(vec2 uv) {
  return 0.05 + 0.48 * (uv.y + 1.0);
}
`;

/**
 * The ghost body of the spirit: a soft misty silhouette shaded from the dense hem up to a glowing chest, with a
 * bottom-up reveal. Meant as the ordinary fallback of a volume layer and as a shape layer.
 */
export const spiritVeil = defineShape({
  name: 'waving-spirit-veil',
  about: 'A soft floating spirit silhouette filled with lifting mist and a glowing chest, revealed upward from the hem.',
  params: { arm: 1, wave: 0, girth: 1, trace: 1.1, heart: 0.7, mist: 0.55 },
  thin: '',
  glsl: `${SPIRIT}vec4 shape(vec2 uv) {
  vec2 q = wsFig(uv);
  float d = wsFigure(q, p_arm, p_wave, p_girth, T);
  float cut = p_trace - wsProgress(q);
  float show = EDGE > 0.2 ? smoothstep(-0.06, 0.06, cut) : step(0.0, cut);
  if (show <= 0.001) return vec4(0.0);
  float fillMask = fillw(d, 0.85);
  // c2 is the dense lower robe colour, c1 the body tone and c0 the bright chest and crown.
  vec3 col = mix(c2, c1, smoothstep(-0.85, -0.25, q.y));
  col = mix(col, c0, 0.68 * smoothstep(0.12, 0.72, q.y));
  float streak = 0.5 + 0.5 * sin(q.x * 17.0 + sin(q.y * 5.0 - T * 1.9) * 1.5 + T * 1.4);
  col = mix(col, c1, 0.2 * streak);
  vec2 chest = vec2(-0.01, 0.20);
  float hglow = exp(-dot(q - chest, q - chest) * 9.0) * p_heart;
  col = mix(col, c0, clamp(0.55 * hglow, 0.0, 1.0));
  float body;
  if (EDGE > 0.2) {
    float core = smoothstep(0.0, 0.14, -d);
    body = p_mist * (0.42 + 0.58 * core) * (0.75 + 0.5 * hglow) * fillMask;
  } else {
    body = fillMask;
  }
  return vec4(col, body * show);
}`,
});

/**
 * The amber outline of the spirit. `layer` picks what it returns: 0 a soft glow hugging the silhouette, 1 the amber
 * rim line, 2 the hot core line inside it. `trace` reveals the outline upward from the hem; lowering it unrolls the
 * outline away again. The palm lights up so the waving hand reads.
 */
export const spiritOutline = defineShape({
  name: 'waving-spirit-outline',
  about: 'A floating spirit drawn as an amber outline: glowing halo, rim and hot core lines tracing a round head, flaring robe and an arm raising and waving an open hand.',
  params: { arm: 1, wave: 0, girth: 1, width: 0.065, bloom: 0.16, trace: 1.1, layer: 1 },
  thin: '',
  glsl: `${SPIRIT}vec4 shape(vec2 uv) {
  vec2 q = wsFig(uv);
  float d = wsFigure(q, p_arm, p_wave, p_girth, T);
  float cut = p_trace - wsProgress(q);
  float show = EDGE > 0.2 ? smoothstep(-0.045, 0.045, cut) : step(0.0, cut);
  if (show <= 0.001) return vec4(0.0);
  vec2 palm = wsPalm(p_arm, p_wave) * vec2(p_girth, 1.0) + wsSway(T);
  float hand = exp(-dot(q - palm, q - palm) * 26.0);
  float front = smoothstep(-0.02, 0.03, cut) * (1.0 - smoothstep(0.03, 0.10, cut));
  float w = max(p_width, 0.004);
  float bloom = max(p_bloom, 0.02);
  if (p_layer < 0.5) {
    float e = abs(d);
    float hz = EDGE > 0.2 ? halo(e, bloom + w * 1.1) : fillw(e - w * 1.05, 0.12);
    float far = clamp(e / max(bloom + w * 1.1, 1e-3), 0.0, 1.0);
    vec3 col = mix(c0, c1, 0.42 * smoothstep(0.35, 0.95, far) + 0.18 * (1.0 - smoothstep(-0.7, 0.4, q.y)));
    col = mix(col, c2, clamp(0.35 * hand + 0.4 * front, 0.0, 1.0));
    return vec4(col, hz * show);
  }
  if (p_layer < 1.5) {
    float line = stroke(d, w * (1.0 + 0.2 * hand));
    vec3 col = mix(c0, c1, 0.22 * (1.0 - smoothstep(-0.6, 0.55, q.y)) + 0.12 * hand);
    col = mix(col, c2, clamp(0.7 * front + 0.25 * hand, 0.0, 1.0));
    return vec4(col, line * show);
  }
  float roomy = PIXEL > 0.0 ? step(2.6, 2.4 * w / PIXEL) : 1.0;
  float coreLine = stroke(d, w * 0.42) * mix(smoothstep(0.35, 0.8, hand + front), 1.0, roomy);
  vec3 col = mix(c1, c0, 0.3 + 0.7 * clamp(hand + front, 0.0, 1.0));
  return vec4(col, coreLine * show);
}`,
});

/**
 * Motion arcs swept out beside the waving hand: three short concentric arcs that follow the palm and swing with it.
 * `fan` opens the arcs and hides them when it reaches zero, so they come and go without an alpha fade.
 */
export const spiritRipple = defineShape({
  name: 'waving-spirit-ripple',
  about: 'Three warm arcs fanning from a waving palm, following the hand as it swings.',
  params: { arm: 1, wave: 0, girth: 1, reach: 0.44, width: 0.05, fan: 1, zoom: 1.2 },
  thin: '',
  glsl: `${SPIRIT}vec4 shape(vec2 uv) {
  vec2 uvF = uv * max(p_zoom, 1.0) / WS_FS;
  vec2 palm = wsPalm(p_arm, p_wave) * vec2(p_girth, 1.0) + wsSway(T);
  float g = wsHandAng(p_arm, p_wave);
  vec2 v = uvF - palm;
  float r = length(v);
  float a = atan(v.y, v.x) - g;
  a = atan(sin(a), cos(a));
  float span = 0.92 * clamp(p_fan, 0.0, 1.0);
  float fan = (1.0 - smoothstep(span * 0.68, span, abs(a))) * smoothstep(0.05, 0.2, p_fan);
  if (fan <= 0.001) return vec4(0.0);
  float w = max(p_width, 0.004);
  float reach = max(p_reach, 0.02);
  float line = max(stroke(r - reach * 0.86, w * 1.0),
    max(stroke(r - reach * 1.26, w * 0.8), stroke(r - reach * 1.66, w * 0.62)));
  vec3 col = mix(c0, c2, 0.35 * smoothstep(0.5, 0.9, r / reach));
  col = mix(col, c1, 0.5 * smoothstep(0.95, 1.4, r / reach));
  return vec4(col, line * fan);
}`,
});
