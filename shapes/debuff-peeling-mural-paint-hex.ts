// Peeling Mural Paint Hex shape:
// - muralCurl: a Romanesque arched fresco wall panel whose top-right corner cracks and peels diagonally back into
//   a tight 3D rolled paint scroll: c0 intact mural pigment with arched fresco border & motif, c1 exposed pale lime
//   plaster undercoat with cast shadow beneath the curl, c2 curled rolled pigment scroll lip & fresco trim.
import { defineShape } from '../core/define.ts';

const MURAL_GLSL = `
float muralBox(vec2 p, vec2 b, float r) {
  vec2 q = abs(p) - b + r;
  return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - r;
}

vec4 shape(vec2 uv) {
  float S = clamp(p_solid, 0.0, 1.0);
  float lift = clamp(p_lift, 0.0, 1.6);
  float tight = clamp(p_tight, 0.35, 2.0);
  float edgeW = clamp(p_edge, 0.35, 2.0);
  float scale = clamp(p_scale, 0.0, 1.2);
  float px = max(PIXEL, 0.7071 * length(fwidth(uv)));

  if (scale < mix(0.05, 0.24, S)) {
    return vec4(0.0);
  }

  vec2 p = uv / max(scale, 0.05);

  // 1) Romanesque arched temple/crypt fresco panel silhouette (flat sill at bottom, semicircular arch crown at top).
  float dBase = muralBox(p - vec2(0.0, -0.22), vec2(0.54, 0.42), 0.045);
  float dArch = length((p - vec2(0.0, 0.16)) * vec2(1.0, 1.02)) - 0.54;
  float dWall = min(dBase, dArch);

  // Diagonal peel hinge sweeping inward from top-right corner (+x, +y).
  float diag = p.x * 0.72 + p.y * 0.69;
  float perp = -p.x * 0.69 + p.y * 0.72;
  float crackWig = 0.013 * sin(perp * 8.5 + p_phase * 6.2831853)
                 + 0.006 * sin(perp * 19.0 - p_phase * 4.1);
  float hinge = 0.62 - lift * 0.56;
  float s = (diag + crackWig) - hinge;

  // Tightened cylindrical paint scroll along the hinge, overhanging slightly past the panel edge.
  float curlW = (0.115 + 0.075 * edgeW) / (0.66 + 0.34 * tight);
  float curlCenter = -curlW * 0.30;
  float curlHalf = curlW * 0.70;
  float curlSpan = max(0.16, 0.60 - abs(hinge) * 0.36);
  vec2 qCurl = vec2(s - curlCenter, perp);
  float dCurlLip = muralBox(qCurl, vec2(curlHalf, curlSpan), min(curlHalf, 0.06));

  // Combined silhouette: arched mural panel plus overhanging rolled paint curl.
  float d = min(dWall, dCurlLip);
  float dScaled = d * scale;
  float on = step(mix(0.01, 1.5 * px, S), 0.25 * scale);
  float fillCov = fillw(dScaled, 0.22) * on;

  // Soft eerie decay halo on soft themes only, tapered cleanly before quad edge.
  float edgeFade = 1.0 - smoothstep(0.84, 1.0, length(uv));
  float bloom = (1.0 - S) * EDGE * 0.36 * halo(max(dScaled, 0.0), 0.10 * edgeW) * edgeFade * on;
  float cov = max(fillCov, bloom);

  // 2) Painted mural fresco surface (s <= 0) vs exposed bare lime plaster (s > 0).
  float peeled = mix(
    smoothstep(-0.025, 0.025, s),
    step(0.0, s),
    S
  );

  // Intact mural fresco face: arched recessed border frame + central diamond-and-halo wall motif in c0 / c2.
  float borderD = abs(dWall + 0.095);
  float borderMask = mix(1.0 - smoothstep(0.008, 0.034, borderD), step(borderD, 0.026), S);
  float diamondD = abs((abs(p.x) + abs(p.y + 0.06)) - 0.26);
  float archRingD = abs(length(p - vec2(0.0, 0.14)) - 0.22);
  float motifD = min(diamondD, archRingD);
  float motifMask = mix(1.0 - smoothstep(0.008, 0.03, motifD), step(motifD, 0.022), S);
  float frescoGrain = 0.89 + 0.11 * sin((p.x * 16.0 - p.y * 12.0) + p_phase * 6.2831853);
  vec3 muralFace = c0 * mix(frescoGrain, 1.0, S * 0.55);
  muralFace = mix(muralFace, c2 * 0.94, clamp(borderMask * 0.56 + motifMask * 0.44, 0.0, 0.72));

  // Branching hairline cracks spreading ahead of the peeling edge into the intact paint.
  float crack1 = abs(perp - 0.15 - 0.11 * sin(s * 14.0 + p_phase * 5.0));
  float crack2 = abs(perp + 0.21 + 0.10 * cos(s * 17.0 - p_phase * 3.0));
  float crackReach = (1.0 - smoothstep(0.02, 0.30 + 0.09 * edgeW, -s)) * step(s, 0.0);
  float crackLine = (1.0 - smoothstep(0.0, 0.020 * edgeW, min(crack1, crack2))) * crackReach;
  muralFace = mix(muralFace, c1 * 0.42, crackLine * 0.82);

  // Exposed pale lime plaster undercoat (c1) with organic chalky mineral mottling, lime crack, and cast curl shadow.
  float plasterNoise = 0.5 * sin(p.x * 19.0 + p.y * 7.0 + p_phase * 6.2831853)
                     + 0.35 * sin(-p.x * 11.0 + p.y * 23.0 + 1.4)
                     + 0.15 * sin(p.x * 37.0 - p.y * 29.0);
  float plasterTex = 0.93 + 0.07 * plasterNoise;
  vec3 plasterFace = c1 * mix(plasterTex, 1.0, S * 0.6);
  float limeCrack = (1.0 - smoothstep(0.0, 0.016, abs(perp + 0.06 * sin(s * 18.0)))) * step(0.05, s) * 0.24;
  plasterFace *= (1.0 - limeCrack);

  // Crisp 3D drop shadow cast by the raised rolled curl onto the exposed lime plaster beneath it.
  float shadowSpan = (0.11 + 0.08 * tight) * (0.55 + 0.45 * edgeW);
  float shadowBand = exp(-pow(max(s - curlHalf * 0.22, 0.0) / max(shadowSpan, 0.02), 1.5)) * step(-0.02, s);
  float shadowAmt = clamp(shadowBand * (0.52 + 0.20 * tight), 0.0, 0.74);
  plasterFace *= mix(1.0 - shadowAmt, 1.0 - 0.50 * step(s, shadowSpan * 1.15), S * 0.72);

  vec3 surfCol = mix(muralFace, plasterFace, peeled);

  // 3) Cylindrical rolled paint curl lip (c2) sitting right on top of the peel hinge.
  float curlMask = mix(
    fillw(dCurlLip * scale, 0.16),
    step(dCurlLip, 0.0),
    S
  ) * smoothstep(0.02, 0.16, lift);

  float uRoll = clamp((s - (curlCenter - curlHalf)) / max(curlHalf * 2.0, 0.02), 0.0, 1.0);
  float cylHi = exp(-pow(abs((uRoll - 0.34) / (0.28 / sqrt(tight))), 2.0));
  float cylShade = mix(0.58, 1.20, clamp(0.44 + 0.68 * cylHi - 0.46 * uRoll * uRoll, 0.0, 1.0));
  vec3 curlCol = mix(c2, c0, 0.22 * (1.0 - uRoll)) * mix(cylShade, 0.82 + 0.26 * step(uRoll, 0.54), S * 0.72);
  float creaseDark = (1.0 - smoothstep(0.0, 0.12, abs(uRoll - 0.78))) * 0.36 * tight;
  curlCol *= (1.0 - creaseDark);

  vec3 finalCol = mix(surfCol, curlCol, clamp(curlMask, 0.0, 1.0));
  vec3 rgb = mix(c2, inked(finalCol, dScaled), clamp(fillCov / max(cov, 1e-4), 0.0, 1.0));
  return vec4(rgb, cov);
}
`;

/** Arched painted mural panel with a cracking, tightly curling corner revealing bare lime plaster underneath. */
export const muralCurl = defineShape({
  name: 'mural-curl',
  about:
    'A Romanesque arched painted wall mural panel peeling at its top-right corner into a tight 3D paint scroll: c0 mural pigment, c1 exposed lime plaster with cast shadow, c2 rolled curl lip.',
  params: {
    lift: 0.9,
    tight: 1,
    edge: 1,
    scale: 1,
    solid: 0,
    phase: 0,
  },
  glsl: MURAL_GLSL,
});
