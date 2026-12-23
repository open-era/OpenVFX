// Shapes for buff.telescope-swell-body:
// 1. telescopeSegment: one cylindrical brass telescopic draw-tube ring with flared collar lips, metallic specular shading and rivet pips.
// 2. telescopeSheen: rising growth-buff aura beam and upward chevrons sweeping up the telescoping column.
import { defineShape } from '../core/define.ts';

const SHARED_GLSL = `
vec4 tbOver(vec4 top, vec4 under) {
  float a = top.a + under.a * (1.0 - top.a);
  vec3 c = (top.rgb * top.a + under.rgb * under.a * (1.0 - top.a)) / max(a, 1e-4);
  return vec4(c, a);
}
float tbRoundBox(vec2 p, vec2 b, float r) {
  vec2 q = abs(p) - b + vec2(r);
  return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - r;
}
`;

export const telescopeSegment = defineShape({
  name: 'telescope-segment',
  about:
    'One nested cylindrical brass telescopic ring with beveled collar lips, cylindrical metallic reflection and engraved rivets: c0 shaded brass cylinder, c1 bright polished highlight and collar rims, c2 accent filigree band and rivets.',
  params: {
    /** Half-width of the tube body inside its quad, 0..0.85. */
    halfW: 0.68,
    /** Half-height of the tube body inside its quad, 0..0.85. */
    halfH: 0.65,
    /** Sweeping specular gleam position across the brass cylinder, 0..1. */
    gleam: 0.5,
    /** Lock-in flash pulse brightness at the collar rim, 0..1. */
    locked: 0,
    /** 1 for crisp opaque cel-shaded brass (flat themes), 0 for smooth metallic cylindrical sheen. */
    solid: 0,
  },
  glsl: `${SHARED_GLSL}
vec4 shape(vec2 uv) {
  float S = clamp(p_solid, 0.0, 1.0);
  float hw = p_halfW;
  float hh = p_halfH;
  if (hw < 0.04 || hh < 0.04) return vec4(0.0);

  // Subtle curved cylindrical perspective: slightly bowed bottom and top ellipses for 3D tube feel.
  float xNorm = clamp(uv.x / max(hw, 1e-4), -1.2, 1.2);
  float bow = 0.09 * hh * (1.0 - min(xNorm * xNorm, 1.0));
  vec2 pBody = vec2(uv.x, uv.y + bow * 0.45);
  float dBody = tbRoundBox(pBody, vec2(hw, hh), 0.1 * min(hw, hh));

  // Raised flared top and bottom brass locking collar flanges (wider than cylinder body).
  float collarH = max(0.16 * hh, 0.065);
  float collarW = hw * 1.1;
  float dTopCollar = tbRoundBox(vec2(uv.x, uv.y - (hh - collarH * 0.55) + bow * 0.35), vec2(collarW, collarH), 0.045);
  float dBotCollar = tbRoundBox(vec2(uv.x, uv.y + (hh - collarH * 0.55) + bow * 0.55), vec2(collarW * 1.03, collarH * 0.92), 0.045);
  float dAll = min(dBody, min(dTopCollar, dBotCollar));

  float bodyA = max(fillw(dAll, 0.4), (1.0 - S) * EDGE * 0.42 * halo(max(dAll, 0.0), 0.07));
  if (bodyA < 0.002) return vec4(0.0);

  // Cylindrical metallic shading: dark curved edges, bright vertical specular reflection stripe at x ~ -0.28 + gleam shift.
  float cylCurve = sqrt(max(0.0, 1.0 - min(xNorm * xNorm, 1.0)));
  float specPos = mix(-0.55, 0.45, p_gleam);
  float specMain = exp(-pow(abs((xNorm - (-0.28)) * 3.4), 2.0));
  float specSweep = exp(-pow(abs((xNorm - specPos) * 4.5), 2.0));
  float specSoft = clamp(0.18 + 0.42 * cylCurve + 0.52 * specMain + 0.35 * specSweep + 0.3 * p_locked, 0.0, 1.0);
  float specFlat = step(0.42, specMain) * 0.72 + step(0.55, specSweep) * 0.38 + step(0.5, cylCurve) * 0.2;

  vec3 cylSoft = mix(c0 * 0.62, c1, specSoft);
  vec3 cylFlat = mix(c0 * 0.68, c0, step(0.45, cylCurve));
  cylFlat = mix(cylFlat, c1, clamp(specFlat, 0.0, 1.0));
  vec4 col = vec4(mix(cylSoft, cylFlat, S), bodyA);

  // Decorative engraved accent filigree band across the mid-cylinder (strong accent colour share).
  float dStripe = abs(uv.y + bow * 0.45) - max(0.17 * hh, 0.055);
  float stripeA = fillw(max(dStripe, dBody), 0.32);
  col = tbOver(vec4(mix(c2, c1, 0.22 * specMain), stripeA * mix(0.88, 1.0, S)), col);

  // Bright beveled top & bottom locking collars trimmed with accent c2 and flashing bright on lock-in.
  float collarMask = fillw(min(dTopCollar, dBotCollar), 0.32);
  vec3 collarCol = mix(c2, c1, clamp(0.32 + 0.32 * specMain + 0.35 * p_locked, 0.0, 1.0));
  col = tbOver(vec4(collarCol, collarMask * mix(0.92, 1.0, S)), col);

  // Three tiny metallic rivet pips spaced across the upper collar.
  float rSpacing = hw * 0.56;
  float rx = mod(uv.x + rSpacing * 0.5, rSpacing) - rSpacing * 0.5;
  float inRivSpan = step(abs(uv.x), hw * 0.85);
  float dRivet = length(vec2(rx, uv.y - (hh - collarH * 0.55) + bow * 0.35)) - max(0.036, 1.05 * PIXEL * S);
  float rivA = fillw(dRivet, 0.28) * inRivSpan;
  col = tbOver(vec4(c2, rivA), col);

  float inkD = dAll * max(1.0, 0.085 / max(collarH, 0.04));
  return vec4(inked(col.rgb, inkD), col.a);
}`,
});

export const telescopeSheen = defineShape({
  name: 'telescope-sheen',
  about:
    'A rising growth-buff aura beam and upward chevrons sweeping up the telescoping brass column: c0 luminous aura, c1 hot upward chevrons, c2 accent energy shimmer.',
  params: {
    /** Aura strength multiplier, 0..1.8. */
    strength: 1,
    /** Upward chevron scroll progression, 0..1. */
    scroll: 0.5,
    /** 1 for animated chevron rise, 0 for calm reduced motion. */
    drift: 1,
    /** 1 for crisp flat-theme rising chevrons, 0 for soft luminous buff column. */
    solid: 0,
  },
  glsl: `${SHARED_GLSL}
vec4 shape(vec2 uv) {
  float S = clamp(p_solid, 0.0, 1.0);
  float str = clamp(p_strength, 0.0, 2.0);
  if (str < 0.02) return vec4(0.0);

  float y01 = clamp(uv.y * 0.5 + 0.5, 0.0, 1.0);
  float env = smoothstep(0.0, 0.22, y01) * (1.0 - smoothstep(0.75, 1.0, y01));
  float ax = abs(uv.x);
  float halfW = 0.68 * (0.65 + 0.35 * env);

  // Upward-pointing chevron wave (y + 0.55 * |x| creates crisp '^' arrows climbing upward!).
  float chevCoord = (uv.y + 0.52 * ax) * 7.5 - p_drift * p_scroll * 15.708;
  float chevWave = 0.5 + 0.5 * sin(chevCoord);

  // Soft mode: soft luminous upward buff aura + bright glowing '^' growth chevrons.
  float colSoft = smoothstep(halfW, 0.0, ax) * env * (0.24 + 0.38 * pow(chevWave, 3.0)) * clamp(str, 0.35, 1.4);
  vec3 softRgb = mix(c0, c2, 0.35 + 0.4 * pow(chevWave, 2.0));
  softRgb = mix(softRgb, c1, clamp(pow(chevWave, 5.0) * 0.85, 0.0, 1.0));

  // Flat mode: crisp floating upward '^' growth chevrons flanking and rising over the tower!
  float inWidth = step(ax, halfW * 0.82) * step(0.22, env);
  float chevFlat = step(0.76 - 0.08 * min(str, 1.5), chevWave) * inWidth;
  vec3 flatRgb = mix(c2, c1, step(0.86, chevWave));

  return vec4(mix(softRgb, flatRgb, S), clamp(mix(colSoft, chevFlat, S), 0.0, 1.0));
}`,
});
