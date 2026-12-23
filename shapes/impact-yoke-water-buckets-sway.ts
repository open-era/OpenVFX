// Custom WGSL-portable shapes for impact.yoke-water-buckets-sway:
// 1. ashLogHalf: one half of a straight-grained ash log billet with bark flank, carved grain and fresh sap sheen on its cut face.
// 2. ironSplitWedge: a tapered bevelled iron splitting wedge driven down into the grain with a struck top poll.
import { defineShape } from '../core/define.ts';

export const ashLogHalf = defineShape({
  name: 'yoke-ash-log-half',
  about: 'One half of a split straight-grained ash log showing rugged bark outside, vertical grain lines and glistening fresh sap along the cut.',
  thin: '',
  params: {
    side: -1,
    grain: 1,
    sap: 0.85,
    split: 0,
    scale: 1,
  },
  glsl: `float sdRoundRect(vec2 p, vec2 b, float r) {
  vec2 q = abs(p) - b;
  return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - r;
}

vec4 shape(vec2 uv) {
  if (p_scale < 0.02) return vec4(c0, 0.0);
  float sc = max(p_scale, 0.02);
  vec2 p = uv / sc;
  float s = p_side;

  // Inner cleaved face sits along p.x = 0 (slightly sinuous along the grain); outer bark flank sits at p.x = s * 0.54.
  float grainWobble = (vnoise(vec2(p.y * 5.2 + 2.1, fract(PLAY * 17.3) * 11.0)) - 0.5) * 0.05 * p_split;
  float innerX = grainWobble;
  float barkTapering = 0.54 + 0.05 * (1.0 - smoothstep(-0.64, -0.2, p.y));
  float outerX = s * barkTapering + (vnoise(vec2(p.y * 8.5, s * 4.7)) - 0.5) * 0.038 * p_grain;

  // Center and half-width of this log half at height p.y.
  float midX = 0.5 * (innerX + outerX);
  float halfW = max(0.08, 0.5 * abs(outerX - innerX));
  float d = sdRoundRect(p - vec2(midX, 0.0), vec2(halfW, 0.64), 0.045);

  float aa = EDGE > 0.2 ? 0.018 : max(0.008, PIXEL * 0.85);
  // Distance inward from the freshly split cut edge (0 at cut face, 1 at outer bark).
  float fromCut = clamp(abs(p.x - innerX) / max(0.36, 2.0 * halfW), 0.0, 1.0);

  // Straight vertical ash wood-grain fibres with subtle organic wave.
  float fibreWave = sin((fromCut * 22.0 + vnoise(vec2(p.x * 6.0, p.y * 2.8)) * 2.2) * 1.15);
  float grainStripes = smoothstep(-0.3, 0.65, fibreWave) * clamp(p_grain * 0.48, 0.1, 0.72);
  vec3 woodCol = mix(c0, mix(c0, c2, 0.65), grainStripes);

  // Rugged dark outer bark strip on the outside edge (fromCut > 0.72).
  float barkEdge = 0.72 + (vnoise(vec2(p.y * 12.0, s * 3.1)) - 0.5) * 0.08;
  float onBark = smoothstep(barkEdge - aa, barkEdge + aa, fromCut);
  float barkRidge = 0.65 + 0.35 * vnoise(vec2(p.y * 18.0, p.x * 8.0));
  vec3 barkCol = c2 * (0.62 + 0.3 * barkRidge);
  vec3 col = mix(woodCol, barkCol, onBark);

  // Faint sheen of fresh pale sap revealed along the newly split inner heartwood face as the halves fall open.
  float cutW = mix(0.08, 0.44, clamp(p_split, 0.0, 1.0)) * clamp(0.45 + 0.55 * p_sap, 0.25, 1.35);
  float onCutFace = 1.0 - smoothstep(cutW * 0.42, cutW + aa, fromCut);
  float sapTravel = exp(-pow(abs((p.y + 0.65 - U * 1.6) * 3.4), 2.0));
  float sapGlint = clamp(0.52 + 0.32 * sin(p.y * 7.5 - U * 5.0 + s) + 0.36 * sapTravel, 0.0, 1.0);
  float sapAmt = onCutFace * clamp(p_split * 1.15, 0.0, 1.0) * clamp(0.35 + 0.58 * p_sap, 0.2, 0.96);
  col = mix(col, c1, sapAmt * (0.56 + 0.44 * sapGlint));

  // Clean subtle end-grain ring trim at top and bottom cuts of the billet.
  float endCap = smoothstep(0.55, 0.66, abs(p.y));
  col = mix(col, mix(c2, c0, 0.35), endCap * 0.45);

  float a = fill(d * sc);
  return vec4(inked(col, d * sc), a);
}`,
});

export const ironSplitWedge = defineShape({
  name: 'yoke-split-wedge',
  about: 'A bevelled steel splitting wedge with a flat struck top poll and sharp downward cutting edge.',
  thin: '',
  params: {
    scale: 1,
    glow: 0,
  },
  glsl: `vec4 shape(vec2 uv) {
  if (p_scale < 0.02) return vec4(c0, 0.0);
  float sc = max(p_scale, 0.02);
  vec2 p = uv / sc;

  // Tapered iron wedge: wide struck poll at top (p.y = +0.52), sharp splitting edge at bottom (p.y = -0.52).
  float t = clamp((p.y + 0.52) / 1.04, 0.0, 1.0);
  float w = mix(0.04, 0.34, t);
  vec2 q = vec2(abs(p.x) - w, abs(p.y) - 0.52);
  float d = length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - 0.035;

  float aa = EDGE > 0.2 ? 0.02 : max(0.009, PIXEL * 0.85);
  // Central forged bevel ridge catching light on the left cheek (c0), shaded cheek on right (c2).
  float sideFacet = smoothstep(-aa, aa, p.x);
  vec3 col = mix(c0, c2 * 0.84, sideFacet * 0.65);

  // Hot metallic strike poll highlight at top and keen cutting glint at the lower tip.
  float pollMask = smoothstep(0.34 - aa, 0.34 + aa, p.y);
  float tipMask = 1.0 - smoothstep(-0.28 - aa, -0.28 + aa, p.y);
  col = mix(col, c1, pollMask * (0.45 + 0.5 * p_glow));
  col = mix(col, c1, tipMask * (0.4 + 0.45 * p_glow));

  float bodyA = fill(d * sc);
  if (EDGE > 0.2) {
    float g = halo(max(d * sc, 0.0), 0.12) * EDGE * (0.15 + 0.5 * p_glow);
    return vec4(mix(c1, col, clamp(bodyA * 1.2, 0.0, 1.0)), clamp(max(bodyA, g), 0.0, 1.0));
  }
  return vec4(inked(col, d * sc), bodyA);
}`,
});
