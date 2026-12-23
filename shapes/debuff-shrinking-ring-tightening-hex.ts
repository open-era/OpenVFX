// Custom shapes for debuff.shrinking-ring-tightening-hex: a beveled fantasy signet ring with an engraved
// six-sided hex bezel that visibly constricts inward, and six inward-marching hex constriction chevrons.
import { defineShape } from '../core/define.ts';

/**
 * Heavy fantasy signet ring with a circular metal shank and a raised hexagonal signet face engraved with a
 * six-sided hex sigil at the crown. As p_squeeze advances 0 -> 1, the band constricts inward while a thin line
 * of light runs symmetrically up the seam into the engraved hex mark.
 * c0 is the shaded metal shank, c1 the polished metallic sheen & bezel face, c2 the engraved hex & seam light.
 */
export const signetHexBand = defineShape({
  name: 'signet-hex-band',
  about: 'A beveled signet ring with an engraved hexagonal face that constricts inward with glowing seam lines.',
  params: { squeeze: 0.3, thick: 1, seam: 0.5, thin: 1, scale: 1 },
  glsl: `float sdHexD(vec2 p, float r) {
  vec2 k = vec2(-0.8660254, 0.5);
  vec2 q = abs(p);
  q -= 2.0 * min(dot(k.xy, q), 0.0) * k.xy;
  q -= vec2(clamp(q.x, -0.5773503 * r, 0.5773503 * r), r);
  return length(q) * sign(q.y);
}

vec4 shape(vec2 uv) {
  float px = max(PIXEL, 0.7071 * length(fwidth(uv)));
  float sc = clamp(p_scale, 0.0, 1.5);
  float th = clamp(p_thin, 0.0, 1.0);
  if (sc <= 0.001 || th <= 0.001) return vec4(0.0);

  vec2 p = uv / sc;
  float sq = clamp(p_squeeze, 0.0, 1.0);
  float tk = clamp(p_thick, 0.55, 1.75);
  float sm = clamp(p_seam, 0.0, 1.0);

  float smoothTh = smoothstep(0.0, 0.88, th);
  float pixFloor = PIXEL > 0.0 ? PIXEL * 0.85 * smoothstep(0.0, 0.25, th) : 0.0;

  // Ring radius visibly tightens inward from 0.60 down to 0.33 as sq advances 0 -> 1.
  float ringR = mix(0.60, 0.33, sq);
  // Subtle perspective oval so the signet sits gracefully on an imagined finger.
  vec2 rp = vec2(p.x, p.y * 1.08 + 0.03);
  float rLen = length(rp);
  // Band widens slightly toward the upper signet shoulders and compresses slightly thicker as it tightens.
  float shoulderFlare = smoothstep(-0.2, 0.65, rp.y / max(ringR, 0.15)) * 0.03;
  float bandW = max((0.066 + shoulderFlare) * tk * (1.0 + 0.12 * sq) * smoothTh, pixFloor);
  float dBand = abs(rLen - ringR) - bandW;

  // Raised hexagonal signet bezel cresting cleanly at the top of the band (0, ringR), scaling cleanly with smoothTh on exit.
  vec2 bp = p - vec2(0.0, (ringR - 0.03) / 1.08);
  float bezR = max((0.155 + 0.022 * tk) * smoothTh, pixFloor * 1.25);
  float dBezel = sdHexD(bp, bezR) - 0.014 * smoothTh;

  // Engraved glowing six-sided hex sigil & inner groove etched cleanly onto the signet bezel face.
  float sigilW = max(0.018 * smoothTh, pixFloor * 0.65);
  float dHexGroove = abs(sdHexD(bp, bezR * 0.56)) - sigilW;
  float dDot = length(bp) - max(0.030 * smoothTh, pixFloor * 0.7);
  float dSigil = min(dHexGroove, dDot);

  // Running thin line of light along the circular metal seam climbing from bottom (-PI/2) up toward the bezel.
  float angFromBottom = abs(atan(rp.x, -rp.y)) / 3.14159; // 0 at bottom, 1 at top bezel
  float seamLine = smoothstep(bandW * 0.42, 0.0, abs(rLen - ringR)) * smoothstep(sm + 0.14, sm - 0.08, angFromBottom);

  float dAll = min(dBand, dBezel);
  float edgeSafe = 1.0 - smoothstep(0.86, 0.96, max(abs(uv.x), abs(uv.y)));
  float soft = step(0.2, EDGE);
  float bodyA = fill(dAll);
  float glowA = soft * EDGE * (0.42 + 0.25 * sm) * halo(max(dAll, 0.0), 0.10);
  float minVis = soft > 0.5 ? 1.0 : step(0.75 * px, 0.28 * sc);
  float a = clamp(max(bodyA, glowA), 0.0, 1.0) * minVis * edgeSafe * smoothstep(0.0, 0.16, th);

  // Metallic directional sheen across the curved gold shank + bezel bevel (c0 -> c1), glowing hex & seam (c2).
  float bevel = smoothstep(bandW, -bandW * 0.3, abs(rLen - ringR)) * (0.45 + 0.55 * smoothstep(-0.5, 0.6, p.y - p.x * 0.3));
  float bezelFace = (1.0 - smoothstep(-0.02, 0.01, dBezel)) * smoothstep(bezR, 0.0, length(bp));
  vec3 col = mix(c0, c1, clamp(max(bevel * 0.85, bezelFace * 0.75), 0.0, 1.0));
  float sigilSel = (1.0 - smoothstep(-0.012, 0.014, dSigil)) * (1.0 - smoothstep(-0.02, 0.02, dBezel));
  float glowMask = clamp(max(sigilSel * (0.55 + 0.45 * sm), seamLine * 0.92), 0.0, 1.0);
  col = mix(col, c2, glowMask);

  float inkD = dAll * max(1.0, 0.11 / max(bandW, 1e-4));
  return vec4(inked(col, inkD), a);
}`,
});

/**
 * Six sharp inward-pointing hexagonal constriction chevrons arranged in 6-fold hex symmetry around the ring,
 * marching inward as the hex tightens to telegraph the clamping squeeze.
 * c0 is the hex chevron body, c1 the inner pinch edge, c2 the locked glowing apex ticks.
 */
export const constrictGlyph = defineShape({
  name: 'constrict-glyph',
  about: 'Six inward-pointing hexagonal constriction chevrons that march inward around a tightening ring.',
  params: { squeeze: 0.3, reach: 1, thin: 1, scale: 1 },
  glsl: `float sdSegH(vec2 p, vec2 a, vec2 b) {
  vec2 pa = p - a;
  vec2 ba = b - a;
  float h = clamp(dot(pa, ba) / max(dot(ba, ba), 1e-4), 0.0, 1.0);
  return length(pa - ba * h);
}

vec4 shape(vec2 uv) {
  float px = max(PIXEL, 0.7071 * length(fwidth(uv)));
  float sc = clamp(p_scale, 0.0, 1.5);
  float th = clamp(p_thin, 0.0, 1.0);
  if (sc <= 0.001 || th <= 0.001) return vec4(0.0);

  vec2 p = uv / sc;
  float sq = clamp(p_squeeze, 0.0, 1.0);
  float rc = clamp(p_reach, 0.45, 1.65);

  // Fold into 6-fold hexagonal sector symmetry (each sector spans PI/3 radians, centered on +x).
  float ang = atan(p.y, p.x);
  float sec = 1.0471975;
  float aFold = mod(ang + 0.5 * sec, sec) - 0.5 * sec;
  vec2 q = vec2(cos(aFold), abs(sin(aFold))) * length(p);

  float smoothTh = smoothstep(0.0, 0.88, th);
  float pixFloor = PIXEL > 0.0 ? PIXEL * 0.85 * smoothstep(0.0, 0.25, th) : 0.0;
  float chevW = max(0.022 * (0.72 + 0.28 * min(rc, 1.4)) * smoothTh, pixFloor);
  // Crisp detached inward-pointing V-chevron marching inward from r = 0.76 -> 0.50 outside the ring.
  float tipR = mix(0.76, 0.50, sq);
  float wingLen = 0.14 * (0.65 + 0.35 * min(rc, 1.5)) * (0.35 + 0.65 * smoothTh);
  vec2 tip = vec2(tipR, 0.0);
  vec2 wing = vec2(min(0.87, tipR + wingLen * 0.94), wingLen * 0.74);
  float dChev = sdSegH(q, tip, wing) - chevW;
  // Sharp glowing apex point right at the inward tip.
  float dTip = length(q - tip) - max(chevW * 1.12, pixFloor);

  float dAll = min(dChev, dTip);
  float edgeSafe = 1.0 - smoothstep(0.88, 0.97, max(abs(uv.x), abs(uv.y)));
  float soft = step(0.2, EDGE);
  float bodyA = fill(dAll);
  float glowA = soft * EDGE * 0.48 * halo(max(dAll, 0.0), 0.055);
  float minVis = soft > 0.5 ? 1.0 : step(0.75 * px, 0.24 * sc);
  float a = clamp(max(bodyA, glowA), 0.0, 1.0) * minVis * edgeSafe * smoothstep(0.0, 0.16, th);

  float tipT = smoothstep(tipR + wingLen, tipR - 0.02, q.x);
  vec3 col = mix(c0, c1, clamp(tipT * 0.78, 0.0, 1.0));
  col = mix(col, c2, clamp((1.0 - smoothstep(-0.014, 0.014, dTip)) * 0.92, 0.0, 1.0));

  float inkD = dAll * max(1.0, 0.12 / max(chevW, 1e-4));
  return vec4(inked(col, inkD), a);
}`,
});
