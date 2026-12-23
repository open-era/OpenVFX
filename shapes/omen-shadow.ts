// Shapes for `signature.shadow-lands-first`:
// - `omenShadow`: a sharp, dark ground shadow that appears immediately at the landing spot, waits unmoving while
//   the object flies overhead, ripples slightly as the object sinks into it, and shrinks away cleanly.
// - `thrownStone`: a solid faceted tumbling stone/relic that flies the arc and smoothly sinks straight down into
//   the floor shadow plane on arrival without a splash.
import { defineShape } from '../core/define.ts';

export const omenShadow = defineShape({
  name: 'omen-shadow',
  about:
    'A sharp, dark waiting floor shadow with a subtle omen edge: c1 darkened forms the deep umbra body, ' +
    'c0 the inner shadow ring, c2 the razor-sharp omen rim. Scale smoothly to 0 to end cleanly in every theme.',
  params: {
    /** Current shadow radius as a share of the quad half-size, 0..0.66 (safe margin inside quad border). */
    radius: 0.55,
    /** Strength of the omen edge rim, 0.2..1.8. */
    omen: 1,
    /** Subtle surface-tension pulse as the thrown object sinks in, 0..1. */
    sink: 0,
    /** Per-play seed 0..1 for organic stone-shadow asymmetry. */
    seed: 0.42,
  },
  glsl: `vec4 shape(vec2 uv) {
  float rad = clamp(p_radius, 0.0, 0.66);
  float sd = fract(p_seed);
  // Organic stone-like oval silhouette that varies with seed (bounded so asym <= 1.15, never clips quad edge).
  float ang = atan(uv.y, uv.x);
  float asym = 1.0
    + 0.08 * sin(ang * 2.0 + sd * 6.2831853)
    + 0.05 * cos(ang * 3.0 - sd * 12.56637)
    + 0.02 * sin(ang * 5.0 + sd * 18.85);
  // Slight elliptical ground shadow cast by a low sun, pulsing subtly once as the object sinks in.
  vec2 q = uv * vec2(0.92, 1.14);
  float rippleWarp = 1.0 + 0.055 * p_sink * sin(length(q) * 18.0 - p_sink * 6.2831853);
  float d = length(q) - rad * asym * rippleWarp;

  float show = step(0.014, rad);
  // Sharp, crisp shadow boundary even in soft-light themes so it reads as an unmistakable solid omen.
  float bodyA = fillw(d, 0.18) * show;

  // Deep umbra built strictly from c1 (secondary) so every game recolour reaches the shadow clearly over dark & light.
  float depth = clamp(-d / max(rad * 0.72, 0.045), 0.0, 1.0);
  vec3 umbra = c1 * mix(0.68, 0.34, smoothstep(0.0, 0.85, depth));
  // Subtle eerie inner eclipse contour catching c0 (primary) inside the waiting shadow.
  float innerRing = mix(
    step(abs(depth - 0.34), 0.09) * 0.44,
    exp(-pow(abs((depth - 0.34) * 7.5), 2.0)) * 0.48,
    EDGE
  );
  vec3 col = mix(umbra, c0 * 0.82, innerRing);

  // Razor-sharp omen rim right along the shadow edge in c2 (accent), making it legible on dark and light alike.
  float rimW = clamp(0.06 + 0.028 * p_omen, 0.038, 0.11) * clamp(rad / 0.45, 0.35, 1.0);
  float rimHard = step(-rimW, d) * step(d, 0.0);
  float rimSoft = smoothstep(-rimW * 1.45, -rimW * 0.22, d) * (1.0 - smoothstep(-0.01, 0.012, d));
  float rimMask = mix(rimHard, rimSoft, EDGE) * clamp(0.6 + 0.35 * p_omen, 0.4, 1.0);
  col = mix(col, c2, rimMask * mix(0.90, 0.96, EDGE));

  // Bright concentric ripple seam where the sinking stone enters the shadow surface.
  float sinkCore = exp(-pow(abs((length(q) - rad * (0.24 + 0.5 * p_sink)) * 12.0), 2.0)) * p_sink;
  col = mix(col, c2, clamp(sinkCore * 0.9, 0.0, 1.0));

  // Tight luminous outer omen halo on soft themes only, strictly tapered before the quad edge.
  float edgeFade = 1.0 - smoothstep(0.84, 0.96, length(uv));
  float glowA = EDGE * (0.24 + 0.18 * p_omen) * halo(max(d, 0.0), 0.11) * edgeFade * show;
  float cover = max(bodyA, glowA);
  // Thin ink as the shadow shrinks to its last moment so toon never lingers as a dark ink speck.
  float inkD = d * (1.0 + 2.4 * (1.0 - smoothstep(0.07, 0.24, rad)));
  vec3 finalRgb = mix(c2, inked(col, inkD), clamp(bodyA / max(cover, 1e-4), 0.0, 1.0));
  return vec4(finalRgb, cover);
}`,
});

export const thrownStone = defineShape({
  name: 'thrown-stone',
  about:
    'A faceted thrown stone or relic that tumbles through its arc and sinks cleanly through a horizontal plane ' +
    'into its shadow on arrival: c0 top facet glint, c1 stone body, c2 shaded facet edge and waterline seam.',
  params: {
    /** Radius of the stone in quad uv units, 0..0.72. */
    radius: 0.60,
    /** Tumble angle in radians (rotates the stone facets, not the horizontal sink cut). */
    spin: 0,
    /** How far the stone has sunk into the floor shadow plane, 0 (whole) to 1 (submerged). */
    sink: 0,
    /** Per-play seed 0..1 for faceted stone silhouette variation. */
    seed: 0.42,
  },
  glsl: `vec4 shape(vec2 uv) {
  float rad = clamp(p_radius, 0.0, 0.72);
  float sd = fract(p_seed);
  // Horizontal sink plane stays level in world space while the stone tumbles around its centre.
  float sinkCut = mix(-1.2, rad * 1.12, clamp(p_sink, 0.0, 1.0));
  vec2 shifted = uv + vec2(0.0, clamp(p_sink, 0.0, 1.0) * rad * 0.62);

  vec2 q = rot2(p_spin) * shifted;
  float rLen = length(q);
  float ang = atan(q.y, q.x);
  // Organic asymmetric faceted rock silhouette, varied clearly by seed (bounded safely inside quad).
  float facet = 1.0
    + 0.095 * cos(ang * 3.0 + sd * 6.2831853)
    + 0.065 * sin(ang * 5.0 - sd * 11.3)
    + 0.045 * cos(ang * 2.0 + sd * 4.7);
  float dStone = rLen - rad * facet;
  float dPlane = sinkCut - uv.y;
  float d = max(dStone, dPlane);

  float show = step(0.01, rad) * step(p_sink, 0.98);
  float bodyA = fillw(d, 0.26) * show;

  // Smooth 3D-like faceted rock shading with zero centre polar singularity: smooth noise planes rotating with q
  // combined with top-left key illumination so the stone looks solid and sculptural in every theme.
  vec2 nrm = shifted / max(rad, 0.05);
  vec2 qn = q / max(rad, 0.05);
  float bevel = 0.5 + 0.5 * (0.55 * dot(qn, vec2(0.6, 0.8)) + 0.45 * (vnoise(qn * 2.4 + vec2(sd * 13.0, 2.7)) * 2.0 - 1.0));
  float keyLight = clamp(0.48 + 0.54 * (-nrm.x * 0.5 + nrm.y * 0.82), 0.0, 1.0);
  float shade = clamp(keyLight * 0.74 + bevel * 0.34, 0.0, 1.0);

  // Predominantly c1 (primary) stone body, crisp angled highlight facet (c0) and rich shaded lower facet (c2).
  float hiMask = mix(step(0.78, shade) * step(rLen, rad * 0.88), smoothstep(0.64, 0.94, shade), EDGE);
  float loMask = mix(step(shade, 0.44), 1.0 - smoothstep(0.22, 0.60, shade), EDGE);
  vec3 col = mix(c1, c2 * 0.86, loMask * 0.92);
  col = mix(col, c0, hiMask * mix(0.92, 0.88, EDGE));

  // Crisp luminous waterline seam right where the stone slices silently into its shadow.
  float seam = exp(-pow(abs(uv.y - sinkCut) * 15.0, 2.0)) * step(0.02, p_sink);
  col = mix(col, c0, clamp(seam * 0.95, 0.0, 1.0));

  // Tight soft aura around the flying stone on glowing themes only.
  float edgeFade = 1.0 - smoothstep(0.84, 0.96, length(uv));
  float glowA = EDGE * 0.36 * halo(max(d, 0.0), 0.14) * edgeFade * show;
  float cover = max(bodyA, glowA);
  // Ink only the outer stone contour (not the horizontal sink cut), so the stone glides cleanly into the floor.
  float inkD = dStone;
  vec3 finalRgb = mix(c1, inked(col, inkD), clamp(bodyA / max(cover, 1e-4), 0.0, 1.0));
  return vec4(finalRgb, cover);
}`,
});
