import { defineShape } from '../core/define.ts';

/** A hammer with a wrapped handle and a heavy block head: flat striking face on the leading side, short peen behind. */
export const swingHammer = defineShape({
  name: 'swing-hammer',
  about: 'A hammer with a wrapped grip, a long straight handle and a heavy block head with a flat striking face and a short peen, in a shallow horizontal box.',
  params: { head: 1, shaft: 1, sheen: 1 },
  glsl: `float sdRoundBox(vec2 p, vec2 b, float r) {
  vec2 d = abs(p) - b + r;
  return length(max(d, 0.0)) + min(max(d.x, d.y), 0.0) - r;
}
vec4 shape(vec2 uv) {
  float x = uv.x;
  float y = uv.y * 0.42;
  float hd = p_head;
  float hs = p_shaft;
  float sheen = p_sheen;

  // Handle: long shaft running from the wrapped grip into the head.
  float rS = 0.052 * hs;
  float dShaft = sdRoundBox(vec2(x + 0.09, y), vec2(0.70, rS), 0.026);
  float dGrip = sdRoundBox(vec2(x + 0.70, y), vec2(0.185, 0.070 * hs), 0.034);
  float dHandle = min(dShaft, dGrip);

  // Head: heavy block across the far end of the handle, flat face leading, short narrow peen trailing.
  float hx = 0.70;
  float dBlock = sdRoundBox(vec2(x - hx, y), vec2(0.145, 0.215 * hd), 0.042);
  float dFace = sdRoundBox(vec2(x - hx, y - 0.215 * hd), vec2(0.125, 0.052 * hd), 0.024);
  float dPeen = sdRoundBox(vec2(x - (hx + 0.012), y + 0.205 * hd), vec2(0.085, 0.05 * hd), 0.022);
  float dHead = min(dBlock, min(dFace, dPeen));
  float d = min(dHandle, dHead);

  // Handle paint: lit along the upper side, wrapped in the grip, with a butt ring at the end.
  float sideS = clamp(y / rS, -1.0, 1.0);
  vec3 handlePaint = mix(c1, c0, smoothstep(-0.86, -0.22, sideS));
  float shineS = (1.0 - smoothstep(0.06, 0.22, abs(sideS - 0.42)))
    * smoothstep(-0.78, -0.48, x) * (1.0 - smoothstep(0.42, 0.55, x));
  handlePaint = mix(handlePaint, c2, sheen * 0.55 * shineS);
  float wrap = smoothstep(0.28, 0.62, cos((x + 0.35 * y) * 78.0));
  vec3 gripPaint = mix(c1, c2, 0.16 + 0.68 * wrap);
  float gripMix = 1.0 - smoothstep(-0.535, -0.505, x);
  handlePaint = mix(handlePaint, gripPaint, gripMix);
  float butt = 1.0 - smoothstep(0.03, 0.05, abs(x + 0.845));
  handlePaint = mix(handlePaint, c2, butt);

  // Head paint: lit across the block, a band around the eye, bright striking face and darker peen.
  float sideH = clamp(y / (0.215 * hd), -1.0, 1.0);
  vec3 headPaint = mix(c1, c0, smoothstep(-0.82, -0.18, sideH));
  float shineH = (1.0 - smoothstep(0.05, 0.20, abs(sideH - 0.46))) * sheen;
  headPaint = mix(headPaint, c2, 0.5 * shineH);
  float band = 1.0 - smoothstep(0.035, 0.055, abs(x - hx));
  headPaint = mix(headPaint, c2, 0.72 * band);
  float face = step(0.19 * hd, y);
  vec3 facePaint = mix(c2, c0, 0.35 * smoothstep(0.238 * hd, 0.267 * hd, y));
  headPaint = mix(headPaint, facePaint, face);
  float peen = step(y, -0.17 * hd);
  headPaint = mix(headPaint, c2, 0.55 * peen);

  vec3 paint = mix(handlePaint, headPaint, step(dHead, dHandle));
  return vec4(inked(paint, d * 2.8), fillw(d, 0.13));
}`,
});
