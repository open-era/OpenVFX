import { defineShape } from '../core/define.ts';

/**
 * The woven rug as three passes:
 *   pass 0: the flat rug on the floor, with its border, diamond field and loose fringe;
 *   pass 1: the tightly wound roll seen from above: the same woven field wrapped around the cylinder, shaded round;
 *   pass 2: the contact shadow the rug and the roll cast on the floor (soft, or a crisp flat strip in flat themes).
 * Lengths are in effect units, already scaled by the play's intensity. Every pass keeps a margin inside its quad.
 */
export const wovenRug = defineShape({
  name: 'woven-rug',
  about: 'A woven rug on the ground with its border, diamonds and fringe; the wound roll seen from above; and its floor shadow.',
  params: { pass: 0, cx: 0, roll: 0, rad: 0.48, L: 1.65, xr: 1.65, W: 0.72, cell: 0.44, fringe: 0.2, tassels: 24, soft: 0.2, sharp: 0 },
  glsl: `
// The woven field, tiled along x every p_cell units so the roll can sample it past the rug's ends.
vec3 rugField(vec2 p, float W) {
  float P = max(p_cell, 0.06);
  float fx = fract(p.x / P);
  float n = clamp(p.y / max(W, 0.001), -1.0, 1.0);
  float an = abs(n);
  // Fine tabby weave: alternating cells with thin weft grooves.
  vec2 wc = p / (P * 0.25);
  float parity = mod(floor(wc.x) + floor(wc.y), 2.0);
  vec2 wf = abs(fract(wc) - 0.5);
  float groove = smoothstep(0.40, 0.5, max(wf.x, wf.y));
  vec3 col = c0 * (0.90 + 0.10 * parity) * (1.0 - 0.16 * groove);
  // A transverse band across the width each period, with a pin stripe at its shoulder.
  float band = min(fx, 1.0 - fx) / 0.085;
  col = mix(col, c1, fillw(band - 1.0, 0.35) * 0.96);
  col = mix(col, c2, fillw(abs(fx - 0.13) - 0.014, 0.3) * 0.8);
  // Central diamond: accent rim and a deep heart.
  float dd = abs(fx - 0.5) / 0.40 + an / 0.60;
  col = mix(col, c2, fillw(dd - 1.0, 0.32));
  col = mix(col, c1, fillw(dd - 0.56, 0.32));
  // A chevron stitch runs along both long sides.
  float zig = 0.76 + 0.045 * (abs(fract(fx * 2.0) - 0.5) * 2.0 - 0.5);
  col = mix(col, c1, fillw(abs(an - zig) - 0.032, 0.28));
  // Small accent seeds between diamonds.
  float seed = length(vec2((fx - 0.5) * P / 0.42, (an - 0.32) * W / 0.42));
  col = mix(col, c2, fillw(seed - 0.30, 0.28) * 0.92);
  return col;
}
vec4 shape(vec2 uv) {
  if (p_pass < 0.5) {
    // Flat rug on the floor. uv.x runs along the visible length, uv.y across the full width.
    vec2 p = vec2(p_cx + uv.x * SIZE.x, uv.y * SIZE.y);
    float W = p_W;
    float xr = p_xr;
    float x0 = p_L;
    float fl = clamp(p_fringe, 0.0, 0.45);
    float xb = x0 + fl;
    vec3 col = rugField(p, W);
    float bw = 0.17 * W;
    float dB = min(W - abs(p.y), p.x - xb);
    // Border frame with two accent lines.
    col = mix(col, c1 * 0.92, fillw(dB - bw, 0.4));
    col = mix(col, c2, fillw(abs(dB - bw * 0.36) - bw * 0.13, 0.28));
    col = mix(col, c2, fillw(abs(dB - bw * 0.78) - bw * 0.09, 0.28));
    // Shadow tucked under the roll at the right cut.
    float tuck = smoothstep(xr - 2.35 * max(p_rad, 0.05), xr - 0.55 * max(p_rad, 0.05), p.x);
    col *= 1.0 - 0.62 * tuck;
    // Loose fringe threads on the near end.
    float tas = max(p_tassels, 1.0);
    float ts = (p.y / (2.0 * max(W, 0.001)) + 0.5) * tas;
    float ci = floor(ts);
    float h = hash21(vec2(ci, 3.7));
    float strand = abs(fract(ts) - 0.5);
    float reach = fl * (0.68 + 0.32 * h);
    float dfr = p.x - xb;
    float fringeD = max(strand - 0.26, max(dfr, -reach - dfr));
    float fringeA = fillw(fringeD, 0.5) * step(0.001, fl) * step(dfr, 0.0);
    vec3 fringeCol = mix(c2, c0, 0.24 + 0.5 * h) * (0.70 + 0.30 * clamp(1.0 + dfr / max(reach, 1e-3), 0.0, 1.0));
    fringeCol *= 0.92 + 0.08 * strand;
    float bodyIn = fillw(xb - p.x + 0.003, 0.5);
    vec3 outCol = mix(fringeCol, col, bodyIn);
    // Clip to the rug's own rectangle, which sits inside the quad with a clear margin.
    float dRect = max(abs(p.y) - W, max(x0 - p.x, p.x - xr)) + 0.004;
    float a = fillw(dRect, 0.14) * max(bodyIn, fringeA);
    return vec4(outCol, a);
  }
  if (p_pass < 1.5) {
    // The wound roll from above: the quad reaches 7% past the cylinder so its outline stays inside the quad.
    vec2 n = uv * 1.07;
    float q = clamp(n.x, -1.0, 1.0);
    float sq = sqrt(max(1.0 - q * q, 0.0));
    float ang = acos(q);
    float xo = p_roll + p_rad * (1.5707963 + ang);
    vec3 base = rugField(vec2(xo, n.y * p_W), p_W);
    // Key light from the upper left, matching the solid roll's own key.
    float key = clamp(0.24 + 0.76 * (0.702 * sq - 0.468 * q), 0.0, 1.0);
    vec3 lit = mix(base * 0.20, base * 1.12, key);
    // Cylindrical falloff toward both tangents.
    lit *= 0.36 + 0.64 * pow(sq, 0.5);
    // A crisp rim of light just inside the right tangent, where a round edge catches the key light.
    float rimR = exp(-pow(abs((q - 0.84) / 0.09), 2.0));
    lit = mix(lit, mix(base, c0, 0.6) * 1.5 + 0.2, rimR * 0.55);
    lit *= 0.52 + 0.48 * smoothstep(-1.0, -0.55, q);
    // Soft gloss across the upper-left shoulder.
    float spec = exp(-pow(abs((ang - 1.90) / 0.26), 2.0));
    lit = mix(lit, mix(base, c0, 0.5) * 1.25 + 0.18 * c0, spec * 0.62);
    // Dark seams at both tangents and slightly darker wound ends.
    lit *= 1.0 - 0.5 * smoothstep(0.82, 1.0, abs(q));
    lit *= 1.0 - 0.26 * smoothstep(0.82, 1.0, abs(n.y));
    float d = max(abs(n.x), abs(n.y)) - 1.0 + 0.01;
    return vec4(lit, fillw(d, 0.5));
  }
  // Contact shadow under the rug and the roll.
  vec2 p = vec2(p_cx + uv.x * SIZE.x, uv.y * SIZE.y);
  float dx = max(max(p_L - p.x, p.x - p_xr), 0.0);
  float dy = max(abs(p.y) - p_W, 0.0);
  float dRug = length(vec2(dx, dy));
  float rx = max(abs(p.x - p_roll) - p_rad, 0.0);
  float ry = max(abs(p.y) - p_W, 0.0);
  float dRoll = length(vec2(rx, ry));
  float soft = max(p_soft, 0.001);
  float aRug = (1.0 - smoothstep(0.0, soft, dRug)) * 0.40;
  float aRoll = (1.0 - smoothstep(0.0, soft * 0.75, dRoll)) * 0.56;
  float a = max(aRug, aRoll);
  if (p_sharp > 0.5) {
    // Flat themes have no see-through paint: the shadow is a crisp opaque strip.
    a = max(fillw(dRug - 0.02, 0.12), fillw(dRoll - 0.015, 0.12));
  }
  vec3 sc = mix(c0, c1, 0.3) * 0.5;
  float dQuad = max(abs(uv.x), abs(uv.y)) - 1.0 + 0.004;
  return vec4(sc, a * fillw(dQuad, 0.5));
}
`,
});
