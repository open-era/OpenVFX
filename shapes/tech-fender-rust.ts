// Shapes for rust creeping around a wheel-arch (fender) lip.
// All coordinates are in the arch's local frame: a circular band centred on (0, cy) with inner/outer radii and a
// start/end angle, so the solid mesh and both shapes share the same outline.
import { defineShape } from '../core/define.ts';

/** The clean painted metal arch. Its quad matches the extruded solid's front face and is the flat-host fallback. */
export const fenderArch = defineShape({
  name: 'fender-arch',
  about: 'A painted metal wheel-arch lip band: c0 the painted body, c1 its shaded side, c2 the rolled lip sheen.',
  params: { cy: -0.3, rIn: 0.82, rOut: 1.05, a0: -0.45, a1: 3.59 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 q = uv * 1.15 - vec2(0.0, p_cy);
  float r = length(q);
  float ang = atan(q.y, q.x);
  if (ang < p_a0) ang += 6.2831853;
  float span = max(p_rOut - p_rIn, 1e-4);
  float t = clamp((r - p_rIn) / span, 0.0, 1.0);
  float d = max(r - p_rOut, p_rIn - r);
  d = max(d, max(p_a0 - ang, ang - p_a1) * r);
  float z = (t - 0.42) / 0.16;
  float sheen = exp(-z * z);
  vec3 col = mix(c0 * 0.55, c0, 0.25 + 0.55 * t);
  col = mix(col, c1 * 0.7, (1.0 - t) * 0.45);
  col = mix(col, c2, 0.3 * sheen + 0.3 * smoothstep(0.82, 1.0, t));
  float grain = fbm(q * 5.0 + vec2(2.0, 9.0)) - 0.5;
  col *= 1.0 + 0.14 * grain;
  return vec4(inked(col, d * 1.8), fillw(d, 0.22));
}`,
});

/**
 * The rust film that creeps along the arch from a contact patch. `frontA` (counter-clockwise) and `frontB`
 * (clockwise) are the two advancing front angles in radians; the band between them is rust, bounded by the arch ends
 * and a ragged, scalloped lip. `patch`/`patchHalf` mark the chipped contact patch the creep starts from.
 */
export const fenderRust = defineShape({
  name: 'fender-rust',
  about:
    'Ragged rust creeping along a curved metal lip between two front angles: c0 fresh oxide, c1 deep dark scab, ' +
    'c2 bright flaking edge and chipped contact rim. Drive frontA/frontB outward from the patch and fade jag to 0 to close it.',
  params: {
    cy: -0.3, rIn: 0.82, rOut: 1.05, a0: -0.45, a1: 3.59,
    patch: 0.5, patchHalf: 0.14, frontA: 0.64, frontB: 0.36,
    jag: 0.75, lump: 0.55, detail: 1,
  },
  glsl: `vec4 shape(vec2 uv) {
  vec2 q = uv * 1.15 - vec2(0.0, p_cy);
  float r = length(q);
  float ang = atan(q.y, q.x);
  if (ang < p_a0) ang += 6.2831853;
  float sd = PLAY * 41.0 + 5.0;
  float span = max(p_rOut - p_rIn, 1e-4);
  float t = clamp((r - p_rIn) / span, 0.0, 1.0);
  float arc = ang * r;

  // Advancing fronts: noise along the band breaks the creeping front into lobes that run ahead and lag behind.
  float nA = fbm(vec2(arc * 2.4 + sd, t * 3.4 + 1.7)) - 0.5;
  float nB = fbm(vec2(arc * 5.6 - sd, t * 6.4 + 8.2)) - 0.5;
  float rag = (nA * 1.1 + nB * 0.55) * p_jag;
  float dA = (p_frontA - ang) * r + rag * 0.24;
  float dB = (ang - p_frontB) * r + rag * 0.24;
  float dEnds = min((ang - p_a0) * r, (p_a1 - ang) * r) - 0.015;

  // Scalloped band edges: the film bites in and out along the lip instead of following the radius exactly.
  float edgeN = fbm(q * 5.2 + vec2(sd, 4.0)) - 0.5;
  float dBand = min(r - (p_rIn + 0.02), (p_rOut - 0.015) - r) + edgeN * 0.07 * p_lump;

  // Oxide blotches, grain and streaks running along the arch.
  float n1 = fbm(q * 3.6 + vec2(sd, sd * 0.7));
  float n2 = vnoise(q * 11.0 * p_detail + vec2(sd * 1.7, 2.0));
  float n3 = fbm(vec2(arc * 2.4 + sd * 0.5, t * 8.5));

  float m = min(min(dA, dB), min(dEnds, dBand));
  // Bubbled, not-yet-taken islands eat into the band near its edges.
  float nearEdge = 1.0 - smoothstep(0.0, 0.42, min(t, 1.0 - t));
  float island = smoothstep(0.52, 0.72, n1 * 0.6 + n3 * 0.4);
  m -= nearEdge * island * 0.20 * p_lump;
  float d = -m;

  // --- colour: c0 the oxide body, c1 the bright fresh flaking edge and specks, c2 the hottest glints.
  vec3 rust = c0 * (0.88 + 0.32 * smoothstep(0.2, 0.8, n1 * 0.6 + n3 * 0.4 + (t - 0.5) * 0.25));
  // darker pitted scabs and grain
  rust = mix(rust, c0 * 0.55, smoothstep(0.62, 0.84, n2) * 0.65);
  // scattered bright oxide specks all over the film
  float speck = smoothstep(0.72, 0.9, vnoise(q * 17.0 + vec2(sd * 0.7, 5.0)));
  rust = mix(rust, c1, speck * 0.6);
  // Fresh bright flaking oxide at the creeping fronts and around the contact patch.
  float fresh = clamp(max(1.0 - dA / 0.13, 1.0 - dB / 0.13), 0.0, 1.0);
  fresh *= smoothstep(0.2, 0.7, 0.42 + n2 * 0.58 + n3 * 0.3);
  float pd = (p_patchHalf - abs(ang - p_patch)) * r;
  float pRim = smoothstep(0.0, 0.05, pd) * (1.0 - smoothstep(0.06, 0.13, pd));
  float core = smoothstep(-0.01, 0.07, pd);
  // Bright fringes along the scalloped lip edges.
  float fringe = smoothstep(0.62, 0.92, abs(t - 0.5) * 2.0) * smoothstep(0.3, 0.7, n2 * 0.6 + n1 * 0.4);
  rust = mix(rust, c1, clamp(fresh + pRim * 0.85 * (0.4 + 0.6 * n2) + fringe * 0.4, 0.0, 1.0));
  rust = mix(rust, c2, fresh * smoothstep(0.45, 0.8, n2) * 0.8);
  // The contact patch: a dark pitted scab ringed by its chipped paint rim.
  rust = mix(rust, c0 * 0.5, core * (0.6 + 0.3 * smoothstep(0.4, 0.8, n1)));
  // Dark crusted edge along the whole film.
  rust = mix(rust, c0 * 0.62, 0.4 * smoothstep(-0.07, -0.01, d));

  return vec4(inked(rust, d * 1.8), fillw(d, 0.25));
}`,
});
