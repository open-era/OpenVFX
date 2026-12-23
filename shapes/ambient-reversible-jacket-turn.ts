// Reversible Jacket Turn shape:
// - reversibleFold: a hooded traveller's jacket/cloak silhouette (broad draped shoulders, open front jacket tails,
//   arched hemp hood) turning inside out along a sweeping curved page-turn crease: outer woven cloth (c0) rolls away
//   as a bright dyed inner lining (c1) settles into place with a curled fold seam (c2).
import { defineShape } from '../core/define.ts';

const FOLD_GLSL = `
float cloakBox(vec2 p, vec2 b, float r) {
  vec2 q = abs(p) - b + r;
  return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - r;
}

float cloakSmin(float a, float b, float k) {
  float h = clamp(0.5 + 0.5 * (b - a) / max(k, 1e-4), 0.0, 1.0);
  return mix(b, a, h) - k * h * (1.0 - h);
}

vec4 shape(vec2 uv) {
  float S = clamp(p_solid, 0.0, 1.0);
  float turn = clamp(p_turn, -1.2, 1.2);
  float foldD = clamp(p_fold, 0.3, 2.0);
  float scale = clamp(p_scale, 0.0, 1.2);
  float px = max(PIXEL, 0.7071 * length(fwidth(uv)));

  if (scale < mix(0.05, 0.24, S)) {
    return vec4(0.0);
  }

  vec2 p = uv / max(scale, 0.05);

  // Subtle physical billow as the garment swings through the mid-turn (turn near 0).
  float midTurn = exp(-turn * turn * 2.2);
  p.x /= (1.0 + 0.12 * midTurn);

  // 1) Broad jacket shoulders & draped outward sleeves with a tailored coat hem.
  float hemWave = 0.028 * sin(p.x * 7.5 + turn * 2.6 + p_phase * 6.2831853);
  float dTorso = cloakBox(p - vec2(0.0, -0.13 + hemWave * 0.35), vec2(0.44, 0.44), 0.13);
  // Outward-draping shoulders and sleeves (sL flares left as y descends, sR flares right).
  vec2 sL = rot2(-0.20) * (p - vec2(-0.44, -0.10));
  vec2 sR = rot2(0.20) * (p - vec2(0.44, -0.10));
  float dSleeveL = cloakBox(sL, vec2(0.15, 0.37), 0.11);
  float dSleeveR = cloakBox(sR, vec2(0.15, 0.37), 0.11);
  float dBody = cloakSmin(dTorso, min(dSleeveL, dSleeveR), 0.13);

  // 2) Broad draped traveler's hood cowl rising cleanly above the shoulders.
  vec2 hoodC = vec2(-0.05 * sin(turn * 1.5), 0.44);
  float dHood = length((p - hoodC) * vec2(0.84, 1.02)) - 0.265;
  float d = cloakSmin(dBody, dHood, 0.12);

  // 3) Tailored open-front jacket hem split at the bottom centre (positive inside notch to carve it open).
  float seamX = 0.025 * sin(turn * 1.4);
  float notchW = max(0.0, (-p.y - 0.35) * 0.38);
  float dNotch = min(notchW - abs(p.x - seamX), -0.35 - p.y);
  d = max(d, dNotch);

  float dScaled = d * scale;
  float on = step(mix(0.01, 1.5 * px, S), 0.25 * scale);
  float fillCov = fillw(dScaled, 0.24) * on;

  // Soft outer rim glow on soft themes only, tapered cleanly before quad edge.
  float edgeFade = 1.0 - smoothstep(0.84, 1.0, length(uv));
  float bloom = (1.0 - S) * EDGE * 0.38 * halo(max(dScaled, 0.0), 0.11 * foldD) * edgeFade * on;
  float cov = max(fillCov, bloom);

  // Curved diagonal page-turn fold line sweeping left-to-right across the jacket and hood.
  float creaseX = turn * 0.92 + 0.14 * sin(p.y * 2.6 + p_phase * 3.0);
  float distCrease = (p.x * 0.86 - p.y * 0.28) - creaseX;
  float creaseW = (0.095 + 0.068 * foldD);

  // Side < 0 (behind the sweeping fold): newly revealed bright dyed inner lining (c1).
  // Side > 0 (ahead of the fold): rough woven outer hemp cloth (c0) rolling away.
  float revealed = mix(
    1.0 - smoothstep(-0.04, 0.04, distCrease),
    step(distCrease, 0.0),
    S
  );

  // Subtle woven hemp twill texture on the outer cloth vs smooth glowing dyed lining.
  float weave = 0.5 + 0.5 * sin((p.x + p.y) * 26.0) * sin((p.x - p.y) * 26.0);
  vec3 outerCloth = c0 * (0.85 + 0.15 * mix(weave, 0.55 + 0.25 * step(0.5, weave), S * 0.5));
  float drapeShade = 0.88 + 0.15 * sin(p.x * 8.5 - turn * 2.0);
  vec3 innerLining = c1 * mix(drapeShade, 1.0, S * 0.65);

  vec3 clothCol = mix(outerCloth, innerLining, revealed);

  // Contrasting accent-dyed collar lapel & inner hood-cowl piping on the revealed lining,
  // plus subtle collar drape and open-front center placket seam for unmistakable jacket readability.
  float collarD = abs(length((p - vec2(0.0, 0.27)) * vec2(0.82, 1.42)) - 0.27);
  float collarBand = (1.0 - smoothstep(0.015, 0.065, collarD)) * step(p.y, 0.31);
  float hemTrim = (1.0 - smoothstep(0.02, 0.095, abs(d + 0.045))) * step(p.y, -0.34);
  float trimMask = clamp(collarBand * 0.82 + hemTrim * 0.72, 0.0, 0.9) * mix(0.25, 0.88, revealed);
  clothCol = mix(clothCol, c2, trimMask);

  // Darkened collar crease, front placket line, and soft inner hood shadow for 3D garment depth.
  float collarShadow = (1.0 - smoothstep(0.0, 0.036, collarD)) * step(p.y, 0.28) * 0.26;
  float placket = (1.0 - smoothstep(0.0, 0.032, abs(p.x - seamX))) * step(-0.36, p.y) * step(p.y, 0.16) * 0.24;
  float hoodCowl = (1.0 - smoothstep(0.0, 0.12, length((p - (hoodC + vec2(0.0, -0.02))) * vec2(1.15, 1.05)) - 0.10)) * 0.22;
  clothCol *= (1.0 - max(max(collarShadow, placket), hoodCowl));

  // Shadow tuck ahead of the fold (3D page-turn depth) + bright c2 curled hem lip right on the crease.
  float tuckShadow = exp(-pow(abs((distCrease - creaseW * 0.65) / max(creaseW * 0.55, 0.02)), 2.0)) * (0.36 * foldD);
  clothCol *= clamp(1.0 - tuckShadow, 0.52, 1.0);

  float dLip = abs(distCrease) - creaseW * 0.44;
  float lipSoft = exp(-pow(abs(distCrease / max(creaseW * 0.55, 0.02)), 2.0));
  float lipFlat = fillw(dLip * scale, 0.14);
  float lipMask = mix(lipSoft, lipFlat, S);
  float foldActive = 1.0 - smoothstep(0.76, 1.02, abs(turn));
  clothCol = mix(clothCol, c2, clamp(lipMask * (0.88 + 0.14 * foldD) * foldActive, 0.0, 0.96));

  vec3 rgb = mix(c1, inked(clothCol, dScaled), clamp(fillCov / max(cov, 1e-4), 0.0, 1.0));
  return vec4(rgb, cov);
}
`;

/** Hooded jacket / cloak turning inside-out along a sweeping curved page-turn fold crease. */
export const reversibleFold = defineShape({
  name: 'reversible-fold',
  about:
    'A turning hooded jacket silhouette: c0 outer woven cloth rolling away, c1 revealed dyed lining, c2 curled fold-crease seam.',
  params: {
    turn: 0,
    fold: 1,
    scale: 1,
    solid: 0,
    phase: 0,
  },
  glsl: FOLD_GLSL,
});
