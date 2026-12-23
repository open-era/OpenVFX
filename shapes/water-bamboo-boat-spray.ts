// Shapes for water.bamboo-boat-spray: a curved bundled bamboo raft prow with internode rings and twine lashings,
// and an asymmetric foaming bow-wave crest with concentric water ripples.
import { defineShape } from '../core/define.ts';

const BAMBOO_HELPERS = `
vec4 overCol(vec4 top, vec4 under) {
  float a = top.a + under.a * (1.0 - top.a);
  vec3 c = (top.rgb * top.a + under.rgb * under.a * (1.0 - top.a)) / max(a, 1e-4);
  return vec4(c, a);
}
`;

/** Curved bundled bamboo raft prow pointing toward +x, upturned at the bow. */
export const bambooProw = defineShape({
  name: 'bamboo-prow',
  about:
    'A curved upturned bamboo raft prow of lashed bamboo culms with internode rings: c0 bamboo stalks, c1 twine lashings and node bands, c2 wet bow highlight.',
  params: {
    poles: 4,
    solid: 0,
    phase: 0,
  },
  thin: '',
  glsl: `${BAMBOO_HELPERS}
vec4 shape(vec2 uv) {
  float S = clamp(p_solid, 0.0, 1.0);
  float px = max(PIXEL, 0.7071 * length(fwidth(uv)));
  float edgeGuard = 1.0 - smoothstep(0.90, 0.99, max(abs(uv.x), abs(uv.y)));
  float nPoles = clamp(floor(p_poles + 0.5), 3.0, 6.0);

  // Smooth upturned prow curve from stern (x = -0.82) to curved bow tip (x = 0.80).
  float tx = clamp((uv.x + 0.82) / 1.62, 0.0, 1.0);
  float liftT = max(0.0, (tx - 0.30) / 0.70);
  float cy = -0.26 + 0.74 * pow(liftT, 2.05);
  float slope = (0.74 * 2.05 / (0.70 * 1.62)) * pow(max(liftT, 1e-4), 1.05) * step(0.30, tx);
  float invLen = 1.0 / sqrt(1.0 + slope * slope);

  // Perpendicular distance from the curved centerline and slight taper toward the upturned tip.
  float perp = (uv.y - cy) * invLen;
  float halfH = mix(0.28, 0.16, pow(tx, 1.35));

  // Rounded ends: slightly angled stern on the left, rounded bamboo tips at the right bow.
  float dX = max(-0.82 - uv.x, uv.x - 0.80);
  float dY = abs(perp) - halfH;
  float dHull = length(max(vec2(dX, dY), 0.0)) + min(max(dX, dY), 0.0) - 0.032;

  float hullA = fill(dHull) * edgeGuard;

  // Stacked cylindrical bamboo culms across the bundle height.
  float v = clamp((perp / max(halfH, 0.02)) * 0.5 + 0.5, 0.0, 0.999);
  float poleIdx = floor(v * nPoles);
  float poleF = fract(v * nPoles);
  float cyl = sin(poleF * 3.14159265);
  // Crisp dark crease between adjacent bamboo stalks.
  float seamW = max(0.08, px * nPoles * 1.1);
  float seam = smoothstep(0.0, seamW, poleF) * smoothstep(0.0, seamW, 1.0 - poleF);

  // Staggered bamboo internode joint rings along each culm.
  float nodePhase = fract(tx * 4.2 + poleIdx * 0.29 + p_phase * 0.25);
  float nodeW = max(0.055, px * 2.4);
  float nodeBand = 1.0 - smoothstep(nodeW * 0.5, nodeW * 1.25, abs(nodePhase - 0.5));

  // Two cross-twine lashings binding the bamboo bundle tightly near mid-prow and bow curve.
  float lashW = max(0.036, px * 1.5);
  float lash1 = 1.0 - smoothstep(lashW * 0.6, lashW * 1.2, abs(tx - 0.30));
  float lash2 = 1.0 - smoothstep(lashW * 0.6, lashW * 1.2, abs(tx - 0.72));
  float lashing = clamp(lash1 + lash2, 0.0, 1.0);

  // Wet water-spray sheen catching the upturned bow and top culm ridge.
  float sheen = smoothstep(0.45, 0.92, tx) * smoothstep(0.35, 0.95, v) * (0.45 + 0.55 * cyl);

  // Colour strictly from roles: c0 bamboo culms, c1 lashings/nodes, c2 wet spray sheen.
  vec3 stalkRgb = mix(c0 * 0.64, c0 * 1.12, 0.25 + 0.75 * cyl);
  stalkRgb = mix(stalkRgb * 0.72, stalkRgb, seam);
  stalkRgb = mix(stalkRgb, c1, clamp(nodeBand * 0.55 + lashing * 0.92, 0.0, 1.0));
  stalkRgb = mix(stalkRgb, c2, sheen * 0.72);

  // Soft outer water-bounce aura in soft themes only; crisp inked silhouette in flat themes.
  float haloA = (1.0 - S) * smoothstep(0.18, 0.55, EDGE) * 0.22 * halo(max(dHull, 0.0), 0.09) * edgeGuard;
  vec4 outCol = vec4(c2, haloA);
  outCol = overCol(vec4(inked(stalkRgb, dHull), hullA), outCol);
  return vec4(outCol.rgb, clamp(outCol.a, 0.0, 1.0));
}`,
});

/** Foaming bow-wave crest and rippling water trough under the bamboo prow. */
export const waterCrest = defineShape({
  name: 'water-crest',
  about:
    'A curling foaming bow-wave crest over a sleek waterline trough: c0 wave body, c1 frothy crest foam, c2 deep water trough.',
  params: {
    open: 1,
    surge: 0,
    solid: 0,
    phase: 0,
  },
  thin: '',
  glsl: `${BAMBOO_HELPERS}
vec4 shape(vec2 uv) {
  float S = clamp(p_solid, 0.0, 1.0);
  float openK = clamp(p_open, 0.0, 1.0);
  if (openK <= 0.02) {
    return vec4(0.0);
  }
  float edgeGuard = 1.0 - smoothstep(0.88, 0.99, max(abs(uv.x), abs(uv.y)));

  // Scale uv inversely by openK so the whole crest grows and shrinks cleanly to zero.
  vec2 q = uv / max(openK, 0.06);

  // 1. Sleek flat waterline wake band along the bottom (c2 deeper water shaded into c0).
  vec2 tr = vec2((q.x + 0.08) / 0.86, (q.y + 0.50) / 0.19);
  float rippleWarp = 0.035 * sin(q.x * 13.0 - p_surge * 6.2831853 + p_phase * 5.0);
  float dTrough = (length(tr) - 0.88 + rippleWarp) * 0.22;
  float troughA = fill(dTrough) * edgeGuard;
  float troughGrad = (1.0 - smoothstep(0.12, 0.92, length(tr)));
  vec3 troughRgb = mix(c2, c0, 0.32 + 0.45 * troughGrad);

  // 2. Forward-curling bow-wave crest peaking ahead of the slicing prow (wx > 0.5).
  float wx = clamp((q.x + 0.54) / 1.38, 0.0, 1.0);
  float peakCurve = pow(wx, 1.35) * sin(wx * 3.14159265);
  float crestArch = -0.44 + 0.86 * peakCurve;
  float foamScallop = 0.058 * sin(wx * 21.0 - p_surge * 6.2831853 + p_phase * 7.0)
                    + 0.032 * cos(wx * 35.0 + p_surge * 4.0);
  float bandHalf = mix(0.045, 0.19, sin(wx * 3.14159265)) * (0.45 + 0.65 * wx);
  float dWaveX = max(-0.54 - q.x, q.x - 0.84);
  float dWaveY = abs(q.y - (crestArch + foamScallop * 0.45)) - (bandHalf + foamScallop * 0.32);
  float dWave = length(max(vec2(dWaveX, dWaveY), 0.0)) + min(max(dWaveX, dWaveY), 0.0) - 0.025;
  float waveA = fill(dWave) * edgeGuard;

  // Frothy bright foam cap along the upper curling lip of the wave crest.
  float topLip = smoothstep(-bandHalf * 0.25, bandHalf * 0.6, q.y - crestArch);
  vec3 waveRgb = mix(c0, c1, topLip * 0.88);

  // Soft glow behind the crest in soft themes only; crisp inked flat layers in toon/pixel.
  float softHalo = (1.0 - S) * smoothstep(0.18, 0.55, EDGE) * 0.34 * halo(max(min(dWave, dTrough), 0.0), 0.14) * edgeGuard;
  vec4 col = vec4(mix(c0, c1, 0.5), softHalo);
  col = overCol(vec4(inked(troughRgb, dTrough), troughA * mix(0.84, 1.0, S)), col);
  col = overCol(vec4(inked(waveRgb, dWave), waveA), col);
  return vec4(col.rgb, clamp(col.a, 0.0, 1.0));
}`,
});
