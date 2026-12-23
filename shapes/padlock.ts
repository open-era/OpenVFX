// Shapes for ui.unlock: the padlock shackle arch, the banded padlock body with keyhole, and the diagonal shine sweep.
// All SDFs stay well inside [-0.78, +0.78] with bounded halos so nothing clips against the quad border.
import { defineShape } from '../core/define.ts';

/**
 * The U-shaped metallic padlock shackle. `c0` is accent (the metal arch), `c1` core (metallic ridge), `c2` secondary.
 * Raising `open` shortens the right latching leg so the opened gap reads unmistakably when the shackle springs up.
 */
export const padlockShackle = defineShape({
  name: 'padlock-shackle',
  about: 'A U-shaped padlock shackle arch whose right latching leg clears the body as open rises.',
  params: { width: 0.27, leg: 0.34, thick: 0.145, open: 0 },
  glsl: `vec4 shape(vec2 uv) {
  float ay = 0.14;
  float r = p_width;
  vec2 dTop = uv - vec2(0.0, ay);
  float dArc = abs(length(dTop) - r);
  float lBot = ay - p_leg;
  float rBot = ay - p_leg * (1.0 - 0.56 * clamp(p_open, 0.0, 1.0));
  float dL = length(uv - vec2(-r, clamp(uv.y, lBot, ay)));
  float dR = length(uv - vec2(r, clamp(uv.y, rBot, ay)));
  float dLine = uv.y >= ay ? min(dArc, min(dL, dR)) : min(dL, dR);
  float halfT = max(p_thick * 0.5, 0.55 * PIXEL);
  float d = dLine - halfT;
  float body = fillw(d, 0.28);
  float soft = smoothstep(0.2, 0.7, EDGE);
  float a = max(body, soft * 0.42 * halo(max(d, 0.0), 0.14));
  float brightCore = step(dot(c0, VFX_LUMA), dot(c1, VFX_LUMA));
  float ridge = smoothstep(halfT, 0.0, abs(dLine - halfT * 0.22)) * smoothstep(-0.35, 0.45, uv.y - uv.x * 0.45);
  float shade = smoothstep(0.02, 0.38, uv.x - uv.y * 0.25);
  vec3 rgb = mix(c0, c1, ridge * 0.52 * brightCore);
  rgb = mix(rgb, c2, shade * 0.22);
  return vec4(inked(rgb, d), a);
}`,
});

/**
 * The rounded-rectangle padlock body with a bold lower collar band, top chamfer highlight, and iconic keyhole cutout.
 * `c0` is gold (main body face), `c1` secondary (lower collar and right bevel), `c2` core (highlight and keyhole flare).
 */
export const padlockBody = defineShape({
  name: 'padlock-body',
  about: 'A banded rounded padlock body with a keyhole cutout that flares bright at the moment of unlock.',
  params: { flash: 0 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 b = vec2(0.55, 0.45);
  float rad = 0.11;
  vec2 q = abs(uv) - (b - vec2(rad));
  float dBox = length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - rad;
  float body = fillw(dBox, 0.28);
  float soft = smoothstep(0.2, 0.7, EDGE);
  float a = max(body, soft * 0.4 * halo(max(dBox, 0.0), 0.14));

  // Classic keyhole: circular top + tapered vertical slot below.
  float dHoleTop = length(uv - vec2(0.0, 0.075)) - 0.115;
  float ky = clamp(uv.y, -0.195, 0.055);
  float kw = mix(0.084, 0.052, (ky + 0.195) / 0.25);
  float dHoleBot = max(abs(uv.x) - kw, max(uv.y - 0.055, -0.195 - uv.y));
  float dKey = min(dHoleTop, dHoleBot);
  float keyMask = fillw(dKey, 0.22);

  // Two-tone banded lock face: gold front, bold secondary lower band & right bevel, bright top chamfer on dark.
  float brightCore = step(dot(c0, VFX_LUMA), dot(c2, VFX_LUMA));
  float lowerBand = step(uv.y, -0.15);
  float sideBevel = step(0.32, uv.x);
  float topLight = step(0.28, uv.y) * (1.0 - sideBevel) * brightCore;
  vec3 face = mix(c0, c1, max(lowerBand, sideBevel * 0.85));
  face = mix(face, c2, topLight * 0.4 + p_flash * 0.28 * brightCore);
  vec3 keyCol = mix(INK, mix(c0, c2, brightCore), clamp(p_flash * 1.15, 0.0, 1.0));
  vec3 rgb = mix(face, keyCol, keyMask);
  return vec4(inked(rgb, dBox), a);
}`,
});

/**
 * Diagonal tapered double-shine sweep + central 4-point star glint across the spot where the lock was.
 * `c0` is core (bright gleam), `c1` accent (outer tint), `c2` gold. Tapered to pointed diamond tips so ends never look boxy.
 */
export const unlockShine = defineShape({
  name: 'unlock-shine',
  about: 'A pointed diagonal double-bar shine and 4-point star glint sweeping across an unlocked spot.',
  params: { pos: -1, width: 0.24, star: 0, bars: 1 },
  glsl: `vec4 shape(vec2 uv) {
  float diag = (uv.x - uv.y) * 0.7071;
  float perp = (uv.x + uv.y) * 0.7071;
  float sweepX = p_pos * 0.7;
  float reach = max(0.02, 0.7 - 0.52 * abs(p_pos));
  float tPerp = clamp(abs(perp) / reach, 0.0, 1.0);
  float taper = max(0.0, 1.0 - tPerp * tPerp);
  float w1 = max(p_width * 0.5 * taper, 0.0);
  float w2 = max(p_width * 0.2 * taper, 0.0);
  float dBar1 = p_bars > 0.5 && w1 > 0.002 ? max(abs(diag - sweepX) - w1, abs(perp) - reach) : 10.0;
  float dBar2 = p_bars > 0.5 && w2 > 0.002 ? max(abs(diag - (sweepX - p_width * 0.92)) - w2, abs(perp) - reach * 0.85) : 10.0;
  float dBars = min(dBar1, dBar2);

  // Central 4-point jewel star flare peaking as the shine crosses the origin.
  vec2 aq = abs(uv);
  float s = pow(aq.x + 1e-4, 0.44) + pow(aq.y + 1e-4, 0.44);
  float dStar = p_star > 0.01 ? (pow(s, 2.27) * 0.46 - 0.36 * p_star) : 10.0;
  float d = min(dBars, dStar);

  float soft = smoothstep(0.2, 0.7, EDGE);
  float flatA = fillw(d, 0.22);
  float softBar = p_bars > 0.5 ? (halo(max(dBar1, 0.0), 0.11) + 0.65 * halo(max(dBar2, 0.0), 0.08)) * taper : 0.0;
  float softStar = p_star > 0.01 ? halo(max(dStar, 0.0), 0.18) : 0.0;
  float softA = clamp(max(softBar, softStar), 0.0, 1.0) * (1.0 - smoothstep(0.72, 0.95, length(uv)));
  float a = mix(flatA, max(flatA * 0.95, softA), soft);
  float coreMix = (1.0 - smoothstep(0.0, 0.14, abs(diag - sweepX)));
  vec3 rgb = mix(c1, c0, clamp(max(coreMix * p_bars, p_star * (1.0 - smoothstep(0.0, 0.34, length(uv)))), 0.0, 1.0));
  rgb = mix(rgb, c2, (1.0 - coreMix) * 0.22);
  return vec4(rgb, a);
}`,
});
