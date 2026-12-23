// Screen shapes for the camera frame (ambient.esports): a thin rim, corner brackets and the glow that runs inward from
// the frame's edge. uv is -1..1 across the whole screen (fx.post), so the screen is 2 high; every distance and width
// here is in those units, which is twice a share of the screen's height.
import { defineShape } from '../core/define.ts';

/**
 * Signed distance to the frame's line, negative inside it: a rounded rectangle inset from the screen's edge. The
 * screen is ASPECT x 1 around its centre, so a distance is the same along both axes.
 */
const FRAME = `
float camFrame(vec2 uv, float inset, float rad) {
  vec2 hs = vec2(ASPECT, 1.0) - inset;
  vec2 p = abs(vec2(uv.x * ASPECT, uv.y));
  float r = min(rad, min(hs.x, hs.y));
  vec2 q = p - (hs - r);
  return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - r;
}
`;

/**
 * The thin rim along the frame. c0 is its colour, c1 the colour it flares to as a pulse lands (`lit` 0..1). `width` is
 * its half-width in screen units. A glow of its own colour hugs it in soft themes.
 */
export const camRim = defineShape({
  name: 'cam-rim',
  about: 'A thin line round the screen, a rounded frame inset from the edge: c0 its colour, c1 what it flares to when lit.',
  params: { inset: 0.03, round: 0.12, width: 0.008, lit: 0, units: 4 },
  thin: '',
  glsl: `${FRAME}
vec4 shape(vec2 uv) {
  float su = UNIT > 0.0 ? UNIT * p_units : 1.0;
  float w = max(p_width * su, 0.6 * PIXEL);
  float d = camFrame(uv, p_inset, p_round);
  float line = stroke(d, w);
  float glow = EDGE * 0.5 * halo(abs(d), w * 6.0 + 0.02);
  vec3 rgb = mix(c0, c1, clamp(p_lit, 0.0, 1.0));
  return vec4(rgb, max(line, glow));
}`,
});

/**
 * Four L-shaped brackets at the frame's corners, in c0, each arm `len` long (screen units) and as thick as
 * `width`. The corners are sharp: the rim runs through them.
 */
export const camCorners = defineShape({
  name: 'cam-corners',
  about: 'Four corner brackets of a camera frame, in c0: arms `len` long and `width` thick, drawn at the frame\'s inset.',
  params: { inset: 0.03, len: 0.3, width: 0.016, units: 4 },
  thin: '',
  glsl: `vec4 shape(vec2 uv) {
  float su = UNIT > 0.0 ? UNIT * p_units : 1.0;
  float w = max(p_width * su, 0.8 * PIXEL);
  vec2 hs = vec2(ASPECT, 1.0) - p_inset;
  vec2 p = abs(vec2(uv.x * ASPECT, uv.y));
  // q: how far inside the frame's line, from the corner along each axis.
  vec2 q = hs - p;
  float len = p_len * su;
  float dh = max(abs(q.y) - w, max(q.x - len, -w - q.x));
  float dv = max(abs(q.x) - w, max(q.y - len, -w - q.y));
  float d = min(dh, dv);
  float body = fillw(d, 0.08);
  float glow = EDGE * 0.45 * halo(max(d, 0.0), w * 5.0 + 0.02);
  return vec4(c0, max(body, glow));
}`,
});

/**
 * The glow that runs inward from the frame. `front` is how far in the crest of the pulse has run (screen units);
 * `reach` is how far the soft body behind it extends past the crest at the edge; `fall` is how fast that body dies
 * away with distance (1 is gentle, 4 hugs the edge). `amp` 0..1 is the pulse's strength. c0 is the body, c1 the hot
 * crest, c2 the deeper colour the body takes toward the edge. Flat themes draw the body as two solid steps and the
 * crest as a solid band.
 */
export const edgePulse = defineShape({
  name: 'edge-pulse',
  about: 'A glow along the screen\'s edge that runs inward as `front` grows: c0 body, c1 crest, c2 deeper colour at the edge. `amp` is its strength.',
  params: { inset: 0.03, round: 0.12, front: 0, width: 0.06, reach: 0.12, fall: 1.6, amp: 0 },
  thin: '',
  glsl: `${FRAME}
vec4 shape(vec2 uv) {
  float d = camFrame(uv, p_inset, p_round);
  float e = max(-d, 0.0);
  float span = max(p_front + p_width * 1.5 + p_reach, 0.001);
  float body = pow(1.0 - smoothstep(0.0, span, e), p_fall);
  float w = max(p_width, 0.6 * PIXEL);
  float crest = exp(-pow(abs((e - p_front) / w), 2.0));
  float cel = max(step(0.5, PIXEL), 1.0 - smoothstep(0.1, 0.4, EDGE));
  float bandSolid = step(abs(e - p_front), w * 0.8);
  float bodySolid = step(0.45, body) * 0.4 + step(0.12, body) * 0.2;
  float soft = 0.55 * body + 0.5 * crest;
  float hard = max(bodySolid, 0.7 * bandSolid * step(0.02, p_amp));
  float a = clamp(mix(soft, hard, cel) * p_amp, 0.0, 1.0);
  float hot = mix(crest, bandSolid, cel);
  vec3 rgb = mix(mix(c0, c2, mix(0.85 * body, step(0.3, body), cel)), c1, clamp(hot * 0.7, 0.0, 1.0));
  return vec4(rgb, a);
}`,
});
