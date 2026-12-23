// Custom shape for screen.film-grain-boil: a magnified silver-halide emulsion plate where scattered grains
// boil frame-to-frame and clump into bold diagonal hatched knots as an exposure light sweep crosses the plate.
import { defineShape } from '../core/define.ts';

/**
 * Magnified cinema emulsion glass plate with boiling silver halide crystals, an advancing diagonal exposure sweep,
 * and bold clustered diagonal hatch knots forming behind the sweep front.
 * - c0: loose silver halide crystals and unexposed plate surface (primary)
 * - c1: diagonal exposure light wavefront, crystal facet glints and film-gate sprocket ticks (accent)
 * - c2: clumped dark hatched knots, deep developed emulsion and frame bezel (secondary)
 * Clean on flat themes (EDGE < 0.2): crisp inked plate edge, high-contrast stepped grain knots, clean close cutoff.
 */
export const halidePlate = defineShape({
  name: 'halide-plate',
  about: 'A magnified film emulsion plate with boiling silver halide grains, a diagonal light sweep and clumped hatched knots.',
  params: {
    sweep: 0.0,
    cluster: 1.0,
    boil: 12.0,
    sweepW: 0.28,
    aspect: 1.45,
    open: 1.0,
    bloom: 1.0,
    phase: 0.0,
  },
  glsl: `vec4 shape(vec2 uv) {
  float px = max(PIXEL, 0.7071 * length(fwidth(uv)));
  float aspect = max(p_aspect, 1.0);
  float scale = clamp(p_open, 0.0, 1.2);
  float halfW = 0.86 * scale;
  float halfH = 0.82 * scale;

  // Rounded darkroom film-gate frame SDF in isotropic coordinates.
  vec2 iso = vec2(uv.x * aspect, uv.y);
  vec2 box = vec2(halfW * aspect, halfH);
  float cornerR = min(halfH * 0.13, 0.11);
  vec2 q = abs(iso) - max(box - vec2(cornerR), vec2(0.0));
  float dOuter = (length(max(q, vec2(0.0))) + min(max(q.x, q.y), 0.0) - cornerR) / aspect;

  // Inner emulsion window inset inside the cinema film-gate bezel.
  float border = 0.075;
  vec2 innerBox = max(box - vec2(border * aspect * 0.85, border * 1.15), vec2(0.02));
  vec2 qi = abs(iso) - max(innerBox - vec2(cornerR * 0.55), vec2(0.0));
  float dInner = (length(max(qi, vec2(0.0))) + min(max(qi.x, qi.y), 0.0) - cornerR * 0.55) / aspect;

  // Clean cutoff on flat themes once the plate closes past ~1.5 pixels so no ghost sliver remains.
  float flatAlive = step(max(0.75 * px, 0.08), halfH);
  float alive = mix(flatAlive, 1.0, step(0.2, EDGE));
  float bodyCov = fill(dOuter) * alive;

  // Diagonal exposure sweep coordinate matching the ribbon path: runs bottom-left (-1.28) to top-right (+1.28).
  float diag = uv.x * 0.72 + uv.y * 0.56;
  float behind = smoothstep(p_sweep + p_sweepW * 0.45, p_sweep - p_sweepW * 0.35, diag);
  float beam = exp(-pow(abs((diag - p_sweep) / max(p_sweepW * 0.55, 0.06)), 2.0) * 2.2);

  // Soft outer enlarger light glow on soft themes only, peaking along the diagonal sweep front.
  float outerFade = (1.0 - smoothstep(0.9, 1.0, abs(uv.x))) * (1.0 - smoothstep(0.88, 1.0, abs(uv.y)));
  float haloAmt = EDGE * p_bloom * (0.22 + 0.48 * beam) * halo(max(dOuter, 0.0), 0.18) * outerFade * step(0.04, halfH);
  float cover = max(bodyCov, haloAmt);

  // Stepped film-grain boil clock (wrapped cleanly into bounded hash inputs).
  float stepT = floor(T * max(p_boil, 1.0));
  vec2 boilOff = vec2(fract(stepT * 0.317 + p_phase) * 17.3, fract(stepT * 0.713 + p_phase * 2.1) * 19.1);
  float cFreq = clamp(8.0 / max(p_cluster, 0.35), 3.6, 18.0);

  // Loose scattered silver halide grains ahead of the sweep: high-contrast bright crystals on a mid bed.
  vec2 gCoord = uv * vec2(aspect, 1.0) * cFreq * 1.35 + boilOff;
  float looseGrain = vnoise(gCoord) * 0.62 + vnoise(gCoord * 2.1 - boilOff * 0.5) * 0.38;
  float looseSpeck = smoothstep(0.52, 0.72, looseGrain);

  // Clumped silver knots & bold short diagonal hatch strokes that develop behind the light sweep.
  vec2 knotCoord = uv * vec2(aspect, 1.0) * (cFreq * 0.48) + boilOff * 0.14;
  float clumpField = fbm(knotCoord);
  float knotMask = smoothstep(0.38, 0.62, clumpField);

  // Crisp short 45-degree diagonal hatching strokes clustered inside each knot.
  vec2 rotUv = vec2(uv.x * aspect + uv.y, uv.y - uv.x * aspect);
  float hatchWave = 0.5 + 0.5 * sin(rotUv.x * (cFreq * 3.4) + clumpField * 3.8);
  float strokeBreak = smoothstep(0.26, 0.64, vnoise(rotUv * vec2(cFreq * 0.85, cFreq * 1.55) + boilOff * 0.22));
  float hatchStroke = smoothstep(0.46, 0.68, hatchWave) * strokeBreak * knotMask;

  // Bold cinema film-gate sprocket perforations along the top and bottom margins.
  float sprockCell = fract((uv.x + 1.0) * 4.5);
  float sprock = (1.0 - smoothstep(0.18, 0.26, abs(sprockCell - 0.5))) * smoothstep(halfH * 0.8, halfH * 0.88, abs(uv.y));

  float inside = (1.0 - smoothstep(-0.012, 0.012, dInner));

  // High-contrast emulsion palette:
  // - Unexposed: crisp pale c0 grains over a deeper c0 bed with subtle c1 facet sparkles
  // - Developed: rich c2 clumped knots carved by bold dark hatched strokes against c0 emulsion highlights
  vec3 unexposed = mix(c0 * 0.62, c0, 0.25 + 0.75 * looseSpeck);
  unexposed = mix(unexposed, c1, smoothstep(0.76, 0.9, looseGrain) * 0.45);

  vec3 developedBg = mix(c0 * 0.82, c2 * 0.88, 0.35 + 0.45 * knotMask);
  vec3 developed = mix(developedBg, c2 * 0.38, clamp(hatchStroke * 0.96, 0.0, 1.0));
  vec3 emulsion = mix(unexposed, developed, behind);

  // Diagonal exposure sweep lights up crystals and emerging hatch strokes strongly in c1 (accent).
  float crystalGlint = looseSpeck * beam;
  emulsion = mix(emulsion, c1, clamp(beam * 0.72 + crystalGlint * 0.28, 0.0, 1.0));

  // Outer film-gate bezel in deep c2 with bright c1 sprocket holes.
  vec3 bezelCol = mix(c2 * 0.68, c1, sprock * 0.92);
  vec3 bodyRgb = mix(bezelCol, emulsion, inside);

  float inkScale = max(1.0, 0.08 / max(halfH, 1e-4));
  vec3 inkedRgb = inked(bodyRgb, dOuter * inkScale);

  vec3 haloCol = mix(c0, c1, 0.35 + 0.65 * beam);
  vec3 finalRgb = mix(haloCol, inkedRgb, clamp(bodyCov / max(cover, 1e-4), 0.0, 1.0));
  return vec4(finalRgb, cover);
}`,
});
