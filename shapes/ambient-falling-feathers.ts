// A contour feather with a gently arched shaft, bare quill base, swept barb striations, V-notched vanes and an
// angle-shifting sheen band. All colour comes from c0 (main vane), c1 (tip/edge banding & shadow) and c2 (rachis,
// base down & iridescent sheen); zero hardcoded colours.
import { defineShape } from '../core/define.ts';

export const fallingFeather = defineShape({
  name: 'falling-feather',
  about:
    'A single contour feather along a gently arched horizontal shaft. c0 main vane, c1 tip and outer-edge banding, ' +
    'c2 central shaft, base down and angle-shifting sheen. Leaves margin inside the quad so the arch never clips.',
  thin: '',
  params: {
    /** Gentle arch curvature of the shaft in uv units; positive bends the tips slightly upward. */
    curl: 0.16,
    /** Half-width of the feather vane in uv units before roll foreshortening. */
    vane: 0.34,
    /** Foreshortening multiplier on the vane width (0.45..1.0) as the feather rolls slightly while swaying. */
    roll: 0.92,
    /** Depth of the slanted V-notches along the vane edges (0 smooth plume, 1 classic contour feather, 1.6 deep splits). */
    notches: 1.0,
    /** Strength of the sweeping sheen / iridescence highlight band across the barbs (0 matte, 2 vivid). */
    sheen: 0.45,
    /** Phase 0..1 driving the sweep position of the sheen band as the feather rocks through the light. */
    phase: 0.25,
    /** Per-feather seed 0..1 shifting notch placement and barb grain so neighbouring feathers differ. */
    salt: 0.3,
  },
  glsl: `
float featherWedge(vec2 q, float xN, float side, float innerY, float depth) {
  if (depth <= 0.02) return 1.0;
  vec2 dir = vec2(0.52, 0.854);
  vec2 rel = vec2(q.x - xN, q.y * side - innerY);
  float along = dot(rel, dir);
  float across = abs(rel.x * dir.y - rel.y * dir.x);
  float halfW = max(0.0, along) * 0.22 * depth;
  return max(-along, across - halfW);
}

vec4 shape(vec2 uv) {
  float arch = p_curl * (uv.x * uv.x - 0.22);
  vec2 q = vec2(uv.x, uv.y - arch);

  // Contour vane envelope running from x = -0.36 (fluffy base) to x = +0.72 (softly tapered tip),
  // leaving generous margin to the +-1 quad edge so soft halos and ink outlines never clip.
  float t = clamp((q.x + 0.36) / 1.08, 0.0, 1.0);
  float asym = q.y >= 0.0 ? 1.12 : 0.88;
  float vaneScale = clamp(p_vane * clamp(p_roll, 0.48, 1.0), 0.14, 0.48);
  float env = vaneScale * asym * pow(4.0 * t * (1.0 - t) + 0.0005, 0.56) * (1.06 - 0.24 * t);
  float endCap = max(q.x - 0.72, -0.36 - q.x);
  float dVane = max(abs(q.y) - env, endCap);

  // Characteristic slanted V-notches along the barb direction so the silhouette reads unmistakably as a feather.
  // In coarse pixel styles, soften the cut slightly so the feather stays a unified readable silhouette.
  float nDepth = clamp(p_notches, 0.0, 1.8) * (PIXEL > 0.0 ? 0.52 : 1.0);
  if (nDepth > 0.02) {
    float sOff = (p_salt - 0.5) * 0.08;
    float inner = vaneScale * clamp(0.48 - 0.14 * nDepth, 0.16, 0.50);
    float w1 = featherWedge(q, 0.04 + sOff, 1.0, inner * 0.95, nDepth);
    float w2 = featherWedge(q, 0.38 - sOff * 0.6, 1.0, inner * 1.08, nDepth * 0.88);
    float w3 = featherWedge(q, 0.20 - sOff * 0.8, -1.0, inner * 0.88, nDepth * 0.92);
    float w4 = featherWedge(q, 0.48 + sOff * 0.5, -1.0, inner * 1.02, nDepth * 0.72);
    float dCut = min(min(w1, w2), min(w3, w4));
    dVane = max(dVane, -dCut);
  }

  // Central rachis (shaft) extending into a bare tapered quill at the base (-0.74 to +0.65).
  float qt = clamp((q.x + 0.74) / 1.39, 0.0, 1.0);
  float shaftW = mix(0.038, 0.018, qt) + 0.015 * (1.0 - smoothstep(-0.74, -0.42, q.x));
  shaftW = max(shaftW, 0.65 * PIXEL);
  float dShaft = max(abs(q.y) - shaftW, max(q.x - 0.65, -0.74 - q.x));

  float d = min(dVane, dShaft);

  // Fine swept barb striations and natural plumage banding from c0, c1, c2.
  float barbCoord = q.x * 0.854 - abs(q.y) * 0.52;
  float stria = 0.5 + 0.5 * sin(barbCoord * 46.0 + p_salt * 6.2831853);
  float acrossV = clamp(abs(q.y) / max(env, 0.04), 0.0, 1.0);

  // Outer edge and tip band shift into c1 (secondary); fluffy base and central zone warm into c0 (primary).
  float tipEdge = smoothstep(0.36, 0.92, t * 0.62 + acrossV * 0.52);
  vec3 vaneCol = mix(c0, c1, clamp(tipEdge * (0.78 + 0.22 * stria), 0.0, 1.0));

  // Fluffy base down highlight in c2 (accent) near the quill root.
  float baseDown = (1.0 - smoothstep(0.0, 0.28, t)) * (1.0 - 0.35 * acrossV);
  vaneCol = mix(vaneCol, c2, baseDown * 0.72);

  // Angle-shifting sheen / iridescence band sweeping smoothly along the barbs as the feather rocks.
  float sheenAmt = clamp(p_sheen, 0.0, 2.0);
  float bandCenter = 0.48 + 0.36 * sin(p_phase * 6.2831853 + p_salt * 6.2831853);
  float band = exp(-pow(abs((t - bandCenter) / 0.22), 2.0));
  float iridesce = band * (0.35 + 0.65 * stria) * clamp(sheenAmt * 0.52, 0.0, 0.95);
  vaneCol = mix(vaneCol, c2, iridesce);

  // Subtle rim shimmer on high sheen (iridescent look) while keeping matte plumage natural at low sheen.
  float rimShift = smoothstep(0.62, 0.98, acrossV) * clamp((sheenAmt - 0.5) * 0.45, 0.0, 0.55);
  vaneCol = mix(vaneCol, c2, rimShift * (0.5 + 0.5 * sin(barbCoord * 16.0 + p_phase * 6.2831853)));

  // Central shaft stands out cleanly in c2 slightly warmed by c0.
  vec3 shaftCol = mix(c2, c0, 0.22);
  vec3 col = dShaft <= dVane + 0.006 ? shaftCol : vaneCol;

  // Crisp filled silhouette in every theme, plus a soft edge halo only in soft themes (EDGE > 0).
  float body = fillw(d, 0.14);
  float softGlow = EDGE * (0.22 + 0.16 * min(sheenAmt, 1.6)) * halo(max(d, 0.0), 0.10);
  float a = max(body, softGlow);
  return vec4(inked(col, d), a);
}`,
});
