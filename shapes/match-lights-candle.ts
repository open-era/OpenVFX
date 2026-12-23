// Props and matter for a burning match lighting a single candle: the wax column, its wick, the matchstick and the
// curling smoke wisp that rises when a flame goes out. Each shape paints with its three colour slots only.
import { defineShape } from '../core/define.ts';

/** An upright wax candle: tapered body, melted top rim and pool, and a wax drip down one flank. */
export const candleWax = defineShape({
  name: 'candle-wax',
  about: 'An upright wax candle with a melted rim, a small pool round the wick and a drip down one flank. c0 is the wax, c1 the highlight on the top and lip, c2 the deeper shade and the hollow pool.',
  params: { melt: 0.5 },
  glsl: `float waxBox(vec2 p, vec2 b, float r) {
  vec2 q = abs(p) - b + r;
  return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - r;
}
vec4 shape(vec2 uv) {
  float top = 0.72;
  float y01 = clamp((uv.y + 1.0) / (top + 1.0), 0.0, 1.0);
  float halfW = mix(0.58, 0.50, y01);
  float dBody = waxBox(vec2(uv.x, uv.y + 0.21), vec2(halfW, 0.81), 0.08);
  vec2 ep = (uv - vec2(0.0, top - 0.135)) / vec2(halfW + 0.012, 0.135);
  float dRim = (length(ep) - 1.0) * 0.135;
  vec2 tp = (uv - vec2(0.0, top - 0.135)) / vec2(halfW - 0.055, 0.095);
  float dTop = (length(tp) - 1.0) * 0.095;
  vec2 pp = (uv - vec2(0.0, top - 0.12)) / vec2(halfW - 0.16, 0.056);
  float dPool = (length(pp) - 1.0) * 0.056;
  float drip = 0.16 + 0.56 * clamp(p_melt, 0.0, 1.0);
  float tipY = top - 0.24 - drip;
  float dy = clamp(uv.y, tipY, top - 0.16);
  float dDrip = length(vec2((uv.x - 0.41) / 0.86, uv.y - dy)) - 0.055;
  float d = min(min(dBody, dRim), dDrip);

  vec3 col = mix(c2, c0, smoothstep(-1.0, 0.12, uv.y));
  float face = 1.0 - smoothstep(-0.012, 0.012, dTop);
  col = mix(col, mix(c0, c1, smoothstep(top - 0.22, top - 0.06, uv.y)), face);
  float pool = 1.0 - smoothstep(-0.012, 0.012, dPool);
  col = mix(col, mix(c2, c0, 0.35), pool * 0.8);
  float lip = (1.0 - smoothstep(0.0, 0.035, abs(dRim)));
  col = mix(col, c1, lip * 0.55);
  float bead = 1.0 - smoothstep(0.02, 0.055, length(vec2((uv.x - 0.41) / 0.86, uv.y - tipY)));
  col = mix(col, c1, bead * (1.0 - smoothstep(-0.02, 0.01, dDrip)) * 0.5);
  return vec4(inked(col, d), fill(d));
}`,
});

/** A burning matchstick held at an angle: the head sits at uv x = -0.70, the far end at uv x = 0.96. */
export const matchStick = defineShape({
  name: 'match-stick',
  about: 'A thin matchstick with a rounded head at its left end that chars and glows. c0 is the wood shaft, c1 the charred head and neck, c2 the glowing ember.',
  params: { burn: 0.6, ember: 1 },
  glsl: `float stickBox(vec2 p, vec2 b, float r) {
  vec2 q = abs(p) - b + r;
  return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - r;
}
vec4 shape(vec2 uv) {
  float x01 = clamp((uv.x + 0.36) / 1.33, 0.0, 1.0);
  float halfT = mix(0.30, 0.24, x01);
  float dShaft = stickBox(uv - vec2(0.305, 0.0), vec2(0.665, halfT), 0.12);
  vec2 hq = (uv - vec2(-0.48, 0.0)) / vec2(0.40, 0.34);
  float dHead = (length(hq) - 1.0) * 0.34;
  float d = min(dShaft, dHead);
  float headMask = 1.0 - smoothstep(-0.05, 0.03, dHead);
  float edgeX = -0.1 - 0.35 * clamp(p_burn, 0.0, 1.0);
  float charT = 1.0 - smoothstep(edgeX, edgeX + 0.22, uv.x);
  vec3 col = mix(c0, c1, max(headMask, charT * 0.9));
  col = mix(col, c1, (1.0 - smoothstep(0.0, 0.06, abs(uv.y - 0.06))) * 0.12 * (1.0 - charT));
  float er = length(uv - vec2(-0.50, 0.03)) - 0.23;
  float emb = clamp(p_ember, 0.0, 1.0) * max(fillw(er, 0.3), EDGE * 0.55 * halo(max(er, 0.0), 0.3));
  col = mix(col, c2, emb);
  return vec4(inked(col, d), max(fill(d), emb));
}`,
});

/** The candle's wick: a short, slightly bent cord with a glowing ember at its tip once it catches. */
export const wick = defineShape({
  name: 'candle-wick',
  about: 'A short bent candle wick that warms toward a glowing ember tip. c0 is the cold cord, c1 the warm upper part, c2 the ember at the tip.',
  params: { ember: 0 },
  glsl: `vec4 shape(vec2 uv) {
  float y = uv.y;
  float cx = 0.20 * sin((y + 1.0) * 1.05);
  float w = mix(0.26, 0.12, smoothstep(-1.0, 1.0, y));
  float d = abs(uv.x - cx) - w;
  float cxT = 0.20 * sin(2.10);
  vec2 tp = vec2(uv.x - cxT, uv.y - 0.66);
  float td = length(tp) - 0.34;
  float emb = clamp(p_ember, 0.0, 1.0) * max(fillw(td, 0.34), EDGE * 0.6 * halo(max(td, 0.0), 0.38));
  vec3 col = mix(c0, c1, smoothstep(-0.2, 0.8, y) * 0.8);
  col = mix(col, c2, emb);
  return vec4(inked(col, d), max(fill(d), emb));
}`,
});

/** A curling plume of smoke that starts thin, swells, bends and tapers to a point. */
export const smokeWisp = defineShape({
  name: 'smoke-wisp',
  about: 'A single curling wisp of smoke that swells from its base and tapers to a point at the top. c0 is the main smoke, c1 the warm lit base, c2 the deeper shade along one side.',
  params: { curl: 0.9, thick: 0.32 },
  glsl: `vec4 shape(vec2 uv) {
  float y = clamp(uv.y * 0.5 + 0.5, 0.0, 1.0);
  float env = smoothstep(0.0, 0.12, y) * (1.0 - smoothstep(0.58, 0.98, y));
  float bend = (0.42 * sin(y * 4.6 + 0.4) + 0.12 * sin(y * 8.7 + 1.9)) * smoothstep(0.04, 0.72, y);
  float cx = bend * p_curl;
  float w = p_thick * (0.14 + 0.86 * y) * env;
  float d = abs(uv.x - cx) - w;
  float a = max(fill(d), EDGE * 0.5 * halo(max(d, 0.0), w * 1.6 + 0.03));
  vec3 col = mix(c2, c0, smoothstep(-w, w, uv.x - cx));
  col = mix(col, c1, (1.0 - smoothstep(0.0, 0.45, y)) * 0.6);
  return vec4(inked(col, d), a);
}`,
});
