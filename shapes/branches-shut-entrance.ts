import { defineShape } from '../core/index.ts';

// The rooted archway that frames the entrance: an irregular woody inverted-U with a clear doorway.
export const rootArch = defineShape({
  name: 'root-arch',
  about: 'A gnarly rooted archway frame with a clear open doorway, bark streaks and a sap-lit inner rim.',
  params: { rise: 1.15, open: 0.68, knot: 0 },
  glsl: `float doorSDF(vec2 p, float R, float spring) {
  vec2 q = vec2(abs(p.x), p.y);
  float rect = max(q.x - R, q.y - spring);
  float cap = length(vec2(q.x, q.y - spring)) - R;
  return min(rect, cap);
}
vec4 shape(vec2 uv) {
  vec2 P = vec2(uv.x * 1.32, mix(-0.12, p_rise + 1.1, uv.y * 0.5 + 0.5));
  // Outer silhouette: knobbly, flaring into root toes at the feet.
  float skew = P.x / (1.0 + abs(P.x));
  float flare = (0.13 + 0.04 * skew * sin(p_knot * 5.0)) * (1.0 - smoothstep(0.0, p_rise * 0.7, P.y));
  float knob = 0.06 * (vnoise(P * 2.4 + vec2(p_knot * 9.0, 1.7)) - 0.5)
    + 0.02 * sin(P.y * 6.5 + p_knot * 6.0)
    + 0.016 * sin(atan(P.x + 1e-4, P.y - p_rise + 1e-4) * 7.0 + p_knot * 3.0);
  float rOut = 0.94 + flare + knob;
  float dOut = doorSDF(P, rOut, p_rise);
  // Inner opening: a little chewed and uneven, kept clear for the branches.
  float rIn = p_open + 0.036 * (vnoise(P * 3.6 + vec2(3.1, p_knot * 5.0)) - 0.5)
    + 0.016 * sin(P.y * 9.0 + p_knot * 7.0);
  float dIn = doorSDF(P, rIn, p_rise);
  // The feet end flat on the ground line P.y = 0.
  float d = max(max(dOut, -dIn), -P.y);

  // Bark grain runs up the legs and round the crown: stretched noise, not regular bands.
  float crown = smoothstep(p_rise - 0.18, p_rise + 0.28, P.y);
  float along = mix(P.y * 1.15 + sign(P.x) * 1.9, atan(P.x + 1e-4, P.y - p_rise + 1e-4) * 1.45, crown);
  float grain = vnoise(vec2(along * 2.6, (d + 3.0) * 4.2 + p_knot * 5.0)) * 0.7
    + vnoise(vec2(along * 6.5 + 4.0, (d + 3.0) * 7.5)) * 0.3;
  vec3 col = mix(c0, c1, 0.42);
  col = mix(col, c0 * 0.55, 0.5 * smoothstep(0.55, 0.86, grain));
  col = mix(col, c1, 0.4 * (1.0 - smoothstep(0.16, 0.46, grain)));
  // Accent sap rim along the inner edge of the doorway.
  col = mix(col, c2, 0.78 * (1.0 - smoothstep(0.0, 0.11, dIn)));

  float soft = smoothstep(0.2, 0.5, EDGE);
  float body = fill(d);
  // Soft glow stays outside the doorway and only in soft themes.
  float glow = EDGE * 0.42 * soft * halo(max(d, 0.0), 0.09) * fillw(dIn, 0.06);
  return vec4(inked(col, d), max(body, glow));
}`,
});

/** Ground roots creeping out from under the two feet of the arch, over a low humus shadow. */
export const rootFloor = defineShape({
  name: 'root-floor',
  about: 'A low humus shadow with ground roots creeping outward from two feet as they grow.',
  params: { grow: 0.4, knot: 0 },
  glsl: `float rootVeins(vec2 q, float g, float seed) {
  float a = atan(q.y + 1e-4, q.x + 1e-4);
  float r = length(q) * (1.0 + 0.1 * sin(a * 4.0 + seed));
  float w = abs(sin(a * 2.6 + seed + 1.1 * sin(a * 1.9 + seed)));
  float reach = 0.07 + 0.26 * g;
  float width = 0.06 * (1.2 - 0.55 * clamp(r / max(reach, 0.02), 0.0, 1.0));
  return max(w * max(r, 0.015) - width, max(r - reach, 0.025 - r));
}
vec4 shape(vec2 uv) {
  float g = clamp(p_grow, 0.0, 1.0);
  float rr = length(vec2(uv.x * 0.86, uv.y));
  float dShadow = rr - (0.68 + 0.1 * (vnoise(uv * 3.2 + p_knot * 4.0) - 0.5));
  vec2 m = vec2(uv.x, uv.y * 0.37);
  float dVein = min(rootVeins(m - vec2(-0.48, -0.02), g, 0.9), rootVeins(m - vec2(0.48, -0.02), g, 2.6));
  float shadow = fill(dShadow);
  float vein = fillw(dVein, 0.07);
  float soft = smoothstep(0.2, 0.5, EDGE);
  vec3 shadowCol = mix(c0 * 0.46, c0 * 0.8, smoothstep(0.0, 0.68, rr));
  float far = clamp(length(m) / (0.07 + 0.26 * g), 0.0, 1.0);
  vec3 veinCol = mix(c1, c2, 0.4 * smoothstep(0.55, 0.98, far));
  vec3 col = mix(shadowCol, veinCol, clamp(vein, 0.0, 1.0));
  // Solid shadow in flat themes (no see-through paint), softer in soft themes.
  float alpha = max(shadow * mix(1.0, 0.7, soft), vein);
  return vec4(col, clamp(alpha, 0.0, 1.0));
}`,
});
