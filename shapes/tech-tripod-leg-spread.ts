// Custom shape for tech.tripod-leg-spread: an unfolding 3-legged mechanical tripod with clamp catches and running glint.
import { defineShape } from '../core/define.ts';

/**
 * A stylized 3-legged tripod whose telescoping legs swing outward from a central crown hub to a splayed locked stance,
 * with mid-leg clamp collars (c1), metallic legs (c0), and a bright catch glint (c2) racing down the locked rails.
 */
export const tripodRig = defineShape({
  name: 'tripod-rig',
  about:
    'An unfolding mechanical tripod: c0 metallic legs and feet, c1 crown hub and clamp collars, c2 running lock-click glint.',
  params: {
    /** Opening progress 0..1 (may slightly overshoot > 1 for mechanical lock snap). */
    open: 1,
    /** Maximum splay half-angle of the outer legs in radians (0.3..0.85). */
    spread: 0.58,
    /** Normalized position 0..1 of the running metallic catch glint down the legs. */
    glint: 0.5,
    /** Width and intensity of the catch glint and clamp flash (0.35..2). */
    glintSize: 1,
    /** Soft glow strength on soft themes (0..1). */
    bloom: 1,
  },
  glsl: `float sdSeg(vec2 p, vec2 a, vec2 b, float r) {
  vec2 pa = p - a, ba = b - a;
  float h = clamp(dot(pa, ba) / max(dot(ba, ba), 1e-4), 0.0, 1.0);
  return length(pa - ba * h) - r;
}
float sdBox(vec2 p, vec2 b) {
  vec2 d = abs(p) - b;
  return length(max(d, 0.0)) + min(max(d.x, d.y), 0.0);
}
vec4 shape(vec2 uv) {
  float minR = max(PIXEL * 0.85, 0.036);
  float legR = max(0.044, minR);
  float openAmt = clamp(p_open, 0.0, 1.18);
  float ang = 0.06 + openAmt * clamp(p_spread, 0.25, 0.92);

  // Hub rises slightly as legs fold, settles cleanly as legs splay open.
  vec2 hub = vec2(0.0, 0.44 - 0.06 * openAmt);
  float legLen = 0.96 + 0.14 * openAmt;
  vec2 dirL = vec2(-sin(ang), -cos(ang));
  vec2 dirR = vec2(sin(ang), -cos(ang));
  vec2 dirM = vec2(0.0, -1.0);

  vec2 footL = hub + dirL * legLen;
  vec2 footR = hub + dirR * legLen;
  vec2 footM = hub + dirM * (legLen * 0.88);

  // Outer splayed legs + rear central stabiliser leg.
  float dLegL = sdSeg(uv, hub, footL, legR);
  float dLegR = sdSeg(uv, hub, footR, legR);
  float dLegM = sdSeg(uv, hub, footM, legR * 0.82);

  // Rubber/metal foot pads at the three tips.
  float footRSize = max(0.072, minR * 1.45);
  float dFeet = min(length(uv - footL) - footRSize, min(length(uv - footR) - footRSize, length(uv - footM) - footRSize * 0.85));

  // Mid-leg locking clamp collars & horizontal spreader brace bars.
  vec2 clampL = mix(hub, footL, 0.46);
  vec2 clampR = mix(hub, footR, 0.46);
  vec2 clampM = mix(hub, footM, 0.48);
  float clampRad = max(0.078, minR * 1.55);
  float dClamps = min(length(uv - clampL) - clampRad, min(length(uv - clampR) - clampRad, length(uv - clampM) - clampRad * 0.9));

  // Spreader struts connecting centre column to outer clamps.
  vec2 braceMid = hub + vec2(0.0, -0.44 * legLen);
  float dBrace = min(sdSeg(uv, braceMid, clampL, max(0.026, minR * 0.65)), sdSeg(uv, braceMid, clampR, max(0.026, minR * 0.65)));

  // Crown head, pan-tilt camera mount block & knurled lock collar at top.
  float dCrown = sdBox(uv - (hub + vec2(0.0, 0.06)), vec2(0.18, 0.075)) - 0.025;
  float dHead = sdBox(uv - (hub + vec2(0.0, 0.21)), vec2(0.13, 0.075)) - 0.02;
  float dStem = sdSeg(uv, hub, hub + vec2(0.0, 0.22), max(0.048, minR));
  float dHub = min(dCrown, min(dHead, dStem));

  float dLegs = min(min(dLegL, dLegR), min(dLegM, dBrace));
  float dAccentParts = min(dHub, min(dClamps, dFeet));
  float dAll = min(dLegs, dAccentParts);

  // Crisp edge coverage across neon/soft (via fillw) and flat themes (toon/pixel).
  float coverLegs = fillw(dLegs, max(0.16, PIXEL * 1.4));
  float coverParts = fillw(dAccentParts, max(0.20, PIXEL * 1.4));
  float cover = max(coverLegs, coverParts);

  // Running metallic glint along the legs & clamps right after the lock click.
  float gW = clamp(p_glintSize, 0.3, 2.2);
  float along = clamp((hub.y - uv.y) / max(legLen, 0.3), 0.0, 1.0);
  float glintBand = exp(-pow(abs((along - p_glint) / (0.11 + 0.08 * gW)), 2.0));
  // Extra flash right at the clamp catches and crown collar when glint sweeps across them.
  float catchFlash = (exp(-pow(length(uv - clampL) / (0.11 * gW), 2.0))
                    + exp(-pow(length(uv - clampR) / (0.11 * gW), 2.0))
                    + exp(-pow(length(uv - hub) / (0.13 * gW), 2.0))) * smoothstep(0.0, 0.22, p_glint) * (1.0 - smoothstep(0.75, 1.0, p_glint));
  float sheen = clamp((glintBand * 0.92 + catchFlash * 0.75) * (0.45 + 0.45 * gW), 0.0, 1.0);

  // Colouring: c0 metallic tubes, c1 hub/clamps/feet, c2 bright running catch glint.
  float tubeShade = 0.88 + 0.22 * (1.0 - along);
  vec3 legCol = mix(c0 * tubeShade, c2, sheen * 0.9);
  vec3 partCol = mix(c1 * 1.05, c2, sheen * 0.55);
  vec3 col = mix(legCol, partCol, smoothstep(-0.015, 0.015, dLegs - dAccentParts));

  // Keep ink outline proportional to leg thickness so tubes stay coloured in toon themes.
  float inkD = dAll * max(1.0, 0.08 / max(legR, 0.01));
  vec3 inkedCol = inked(col, inkD);

  // Soft metallic aura on soft themes (tapered well before quad edge).
  float haloA = EDGE * p_bloom * (0.32 + 0.16 * min(gW, 1.8)) * halo(max(dAll, 0.0), 0.15)
              * (1.0 - smoothstep(0.84, 1.0, max(abs(uv.x), abs(uv.y))));
  float a = max(cover, haloA);
  vec3 outRgb = mix(mix(c0, c2, 0.5), inkedCol, clamp(cover / max(a, 1e-4), 0.0, 1.0));
  return vec4(outRgb, a);
}`,
});
