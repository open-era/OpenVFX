import { defineShape } from '../core/define.ts';

/** A periscope: a capped tube with a side port at each end and two parallel 45-degree mirror plates. */
export const periscopeTube = defineShape({
  name: 'periscope-turn-tube',
  about: 'A vertical periscope tube with a top and bottom head, a side window at each head and two parallel diagonal mirror plates.',
  // cap: head half-height as a share of the quad half-height; ratio: trunk half-width as a share of the head half-width.
  params: { cap: 0.233, ratio: 0.586 },
  glsl: `float sdRoundBox(vec2 p, vec2 b, float r) {
  vec2 d = abs(p) - b + r;
  return length(max(d, 0.0)) + min(max(d.x, d.y), 0.0) - r;
}
float sdSeg(vec2 p, vec2 a, vec2 b, float r) {
  vec2 pa = p - a, ba = b - a;
  float h = clamp(dot(pa, ba) / max(dot(ba, ba), 1e-5), 0.0, 1.0);
  return length(pa - ba * h) - r;
}
vec4 shape(vec2 uv) {
  vec2 q = uv * SIZE;
  float ch = p_cap * SIZE.y;
  float hi = max(SIZE.y - ch, 0.06);
  float cw = SIZE.x;
  float w = p_ratio * cw;
  float rr = min(cw, ch) * 0.24;
  float dTrunk = sdRoundBox(q, vec2(w, hi), 0.05);
  float dTop = sdRoundBox(q - vec2(0.0, hi), vec2(cw, ch), rr);
  float dBot = sdRoundBox(q + vec2(0.0, hi), vec2(cw, ch), rr);
  float d = min(dTrunk, min(dTop, dBot));
  // Side ports where the beam enters and leaves.
  float ph = ch * 0.36;
  float pw = cw * 0.56;
  float dPort = min(sdRoundBox(q - vec2(-cw, hi), vec2(pw, ph), 0.045),
                    sdRoundBox(q - vec2(cw, -hi), vec2(pw, ph), 0.045));
  d = max(d, -dPort);
  // Accent trim bands near the outer end of each head.
  float by = ch * 0.76;
  float dBand = min(sdRoundBox(q - vec2(0.0, hi + by), vec2(cw * 0.8, ch * 0.095), 0.02),
                    sdRoundBox(q + vec2(0.0, hi + by), vec2(cw * 0.8, ch * 0.095), 0.02));
  // Collars where the trunk meets the heads.
  float cy = hi - ch * 0.96;
  float dCollar = min(sdRoundBox(q - vec2(0.0, cy), vec2(w + 0.045, ch * 0.09), 0.025),
                      sdRoundBox(q + vec2(0.0, cy), vec2(w + 0.045, ch * 0.09), 0.025));
  // Vertical highlight strip down the trunk.
  float dStrip = sdRoundBox(q - vec2(-w * 0.46, 0.0), vec2(w * 0.14, max(hi - ch * 1.08, 0.02)), w * 0.1);
  // Two parallel 45-degree mirrors, both descending left to right.
  float ms = min(cw * 0.86, ch * 0.92);
  float mw = ch * 0.145;
  float dMirror = min(sdSeg(q, vec2(-ms, hi + ms), vec2(ms, hi - ms), mw),
                      sdSeg(q, vec2(-ms, -hi + ms), vec2(ms, -hi - ms), mw));
  // Bright sheen stripe on each mirror plate.
  float sw = mw * 0.4;
  float dSheen = min(sdSeg(q, vec2(-ms + ch * 0.13, hi + ms - ch * 0.04), vec2(ms - ch * 0.04, hi - ms + ch * 0.13), sw),
                     sdSeg(q, vec2(-ms + ch * 0.13, -hi + ms - ch * 0.04), vec2(ms - ch * 0.04, -hi - ms + ch * 0.13), sw));
  // Body shading: a vertical gradient and a darker flank.
  float vy = clamp((q.y + SIZE.y) / max(2.0 * SIZE.y, 1e-4), 0.0, 1.0);
  vec3 col = mix(c1, c0, smoothstep(0.12, 0.88, vy));
  float side = smoothstep(0.3, 1.0, abs(q.x) / max(SIZE.x, 0.001));
  col = mix(col, c1, side * 0.45);
  col = mix(col, c2, fillw(dBand / SIZE.y, 0.1) * 0.9);
  col = mix(col, c2, fillw(dCollar / SIZE.y, 0.1) * 0.8);
  col = mix(col, mix(c0, c2, 0.55), fillw(dStrip / SIZE.y, 0.1) * 0.45);
  col = mix(col, mix(c2, c0, 0.5), fillw(dMirror / SIZE.y, 0.14));
  col = mix(col, mix(c2, c0, 0.96), fillw(dSheen / SIZE.y, 0.08) * 0.9);
  return vec4(inked(col, d / SIZE.y), fill(d / SIZE.y));
}`,
});

/** A four-point star glint with its long axis set by turn, seeded in length and tilt. */
export const mirrorFlash = defineShape({
  name: 'periscope-turn-glint',
  about: 'A concave four-point star glint for light catching a mirror, with a soft halo in soft themes.',
  params: { turn: 0.785398, long: 0.86, short: 0.36 },
  glsl: `vec4 shape(vec2 uv) {
  float ang = -p_turn + (PLAY - 0.5) * 0.36;
  vec2 q = vec2(cos(ang) * uv.x - sin(ang) * uv.y, sin(ang) * uv.x + cos(ang) * uv.y);
  float r = length(q);
  float c = abs(q.x);
  float s = abs(q.y);
  float lx = p_long * (0.84 + 0.16 * PLAY);
  float ly = p_short * (0.78 + 0.34 * fract(PLAY * 7.3));
  float edge = pow(pow(c / max(lx, 0.05), 0.6667) + pow(s / max(ly, 0.02), 0.6667), -1.5);
  float d = r - edge;
  float a = max(fill(d), EDGE * 0.5 * halo(max(d, 0.0), 0.34));
  vec3 col = mix(c0, c1, smoothstep(0.0, 0.8, r));
  return vec4(inked(col, d), a);
}`,
});
