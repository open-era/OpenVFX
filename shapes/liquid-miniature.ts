// The doorway shrink pull (liquid.miniature-worlds): `doorCasing` is the front face of the doorway frame, holding its
// outline and a hot inner line and (in soft styles) the translucent wash filling the opening up to the contracting
// window; `roomTunnel` is the lit window the room behind the doorway is pulled down to, sized to the current window
// share of the doorway. Both read the doorway's half-size (hw, hh) as shares of the quad's half-size, and its corner radius.
import { defineShape } from '../core/define.ts';

const RRECT = `
float rr(vec2 q, vec2 h, float r) {
  vec2 d = abs(q) - h + r;
  return length(max(d, vec2(0.0))) + min(max(d.x, d.y), 0.0) - r;
}
`;

export const doorCasing = defineShape({
  name: 'door-casing',
  about:
    'A doorway frame that holds its outline: a band of c0 just inside the edge of a rounded rectangle, a hot c1 line on ' +
    'its inner side, a soft halo outside in soft styles, and (in soft styles) a faint c2 wash filling the opening outside ' +
    'the window of share s, whose edge ripples with wobble x agit. hw, hh and round are shares of the quad half-size; width is the band.',
  params: { hw: 0.5, hh: 0.8, round: 0.08, width: 0.09, s: 1, wobble: 0.5, agit: 0 },
  thin: 'width',
  glsl: `${RRECT}
vec4 shape(vec2 uv) {
  float cel = 1.0 - smoothstep(0.1, 0.4, EDGE);
  vec2 H = vec2(p_hw, p_hh);
  float d = rr(uv, H, p_round);
  float w = max(p_width, 1e-4);
  float band = fillw(abs(d + w * 0.5) - w * 0.5, 0.3);
  float hot = stroke(d + w * 0.86, w * 0.1);
  float out_ = halo(max(d, 0.0), 0.22) * 0.45 * (1.0 - cel) * step(0.002, p_width);
  float inside = fill(d + w * 0.9);
  float wav = p_wobble * p_agit * 0.03 * sin(length(uv) * 16.0 - T * 9.0 + atan(uv.y, uv.x) * 3.0);
  float dWin = rr(uv, H * p_s, p_round * p_s) + wav * p_s;
  float vis = (1.0 - smoothstep(0.85, 0.995, p_s)) * step(0.004, p_s);
  float wash = inside * (1.0 - fill(dWin) * vis) * 0.5 * (1.0 - cel);
  float tot = max(out_ + wash, 1e-4);
  vec3 haloCol = tot > 0.0005 ? (c0 * out_ + c2 * wash) / tot : c0;
  vec3 col = mix(haloCol, mix(c0, c1, hot), clamp(band, 0.0, 1.0));
  return vec4(inked(col, d + w * 0.1), max(band, min(1.0, tot)));
}`,
});

export const roomTunnel = defineShape({
  name: 'room-tunnel',
  about:
    'The lit window the room behind a doorway contracts to: a rounded rectangle of c1 lit toward c2 at its middle, with ' +
    'an inked rim whose edge ripples with wobble x agit. It fills the quad it is drawn on; the quad is sized to the ' +
    'window share so the same shader matches the contracting opening in both views.',
  params: { hw: 0.5, hh: 0.8, round: 0.08, s: 1, wobble: 0.5, agit: 0, lit: 0.7 },
  thin: '',
  glsl: `${RRECT}
vec4 shape(vec2 uv) {
  vec2 H = vec2(p_hw, p_hh);
  vec2 uvD = uv * p_s;
  float w = p_wobble * p_agit * 0.03 * sin(length(uvD) * 16.0 - T * 9.0 + atan(uvD.y, uvD.x) * 3.0);
  float d = rr(uv, H, p_round) + w;
  float dWin = d * p_s;
  float win = fill(dWin);
  float x = clamp(-d / (min(H.x, H.y) + 1e-4), 0.0, 1.0);
  vec3 wcol = mix(c1, c2, p_lit * smoothstep(0.1, 0.65, x) * (1.0 - 0.85 * p_s));
  return vec4(inked(wcol, dWin), win);
}`,
});
