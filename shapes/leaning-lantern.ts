import { defineShape } from '../core/define.ts';

/** A warm patch of floor light: hot and round at the lantern's foot, stretched into a tapering tongue. */
export const lanternSpill = defineShape({
  name: 'leaning-lantern-spill',
  about: 'A soft patch of light lying on the ground: a hot pool at the lantern end stretching out into a tapering tongue that fades at the tip.',
  params: { core: 0.36, tail: 0.32, bend: 0.14, fall: 1.35, flat: 0 },
  glsl: `vec4 shape(vec2 uv) {
  float x = uv.x;                       // -1 at the lantern's foot, +1 at the far tip
  float y = uv.y;                       // across the patch
  float s = clamp((x + 1.0) * 0.5, 0.0, 1.0);
  // The tongue wanders a little off the straight line, a living light and not a ruler line.
  float drift = p_bend * (0.15 + 0.85 * s) * sin(s * 2.6 + SEED * 6.2831853 + U * 3.0);
  float yy = y - drift;
  // Broad near the lantern, narrowing slowly into a soft tongue toward the tip.
  float w = mix(0.78, max(p_tail, 0.05), smoothstep(0.34, 0.95, s));
  // Both ends close up well inside the quad so the patch never runs into its own edge.
  float endsSoft = smoothstep(0.0, 0.14, s) * (1.0 - smoothstep(0.86, 1.0, s));
  float endsFlat = smoothstep(0.12, 0.3, s) * (1.0 - smoothstep(0.76, 0.9, s));
  float ends = p_flat > 0.5 ? endsFlat : endsSoft;
  float wEdge = w * ends * (p_flat > 0.5 ? 0.9 : 1.0);
  float inside = clamp(1.0 - abs(yy) / max(wEdge, 0.004), 0.0, 1.0);
  float body = pow(inside, max(p_fall, 0.5)) * mix(1.0, 0.62, smoothstep(0.12, 1.0, s));
  float streak = pow(inside, max(p_fall, 0.5) * 2.2) * mix(1.0, 0.4, s);
  // The hot pool spilling out from under the lantern's foot.
  vec2 q = vec2((x + 0.48) / max(p_core, 0.08), (y - drift * 0.2) / max(p_core * 1.75, 0.08));
  float hot = exp(-dot(q, q) * 1.25);
  // Flat themes paint solid: the patch keeps its outline, the soft themes keep their light falloff.
  float edge = abs(yy) - wEdge;
  float soft = clamp(body * 0.92 + hot * 0.78 + streak * 0.28, 0.0, 1.0) * ends;
  float a = p_flat > 0.5 ? fill(edge) : soft;
  vec3 col = mix(c1, c0, clamp(0.35 + body * 1.05 + streak * 0.35, 0.0, 1.0));
  col = mix(col, c2, clamp(hot * 0.95, 0.0, 1.0));
  return vec4(col, a);
}`,
});

/** A soft warm halo around the lamp: gold body, an outer tint, and a hot near-white heart. */
export const lanternHalo = defineShape({
  name: 'leaning-lantern-halo',
  about: 'A soft round halo of warm light, tinted toward its outer fringe and hottest at the heart.',
  params: { fall: 1.75, flat: 0 },
  glsl: `vec4 shape(vec2 uv) {
  float r = length(uv);
  float x = clamp(1.0 - r, 0.0, 1.0);
  float body = pow(x, max(p_fall, 0.6));
  float ring = pow(x, max(p_fall, 0.6) * 2.5);
  // Soft themes: accent fringe, gold body, hot core. Flat themes: a compact warm disc with a thin accent rim.
  vec3 softCol = mix(c0, c1, smoothstep(0.04, 0.5, body));
  softCol = mix(softCol, c2, smoothstep(0.42, 0.95, ring));
  vec3 flatCol = mix(c2, c1, smoothstep(0.06, 0.42, r));
  flatCol = mix(flatCol, c0, smoothstep(0.5, 0.58, r));
  float soft = clamp(body * 0.85 + ring * 0.35, 0.0, 1.0);
  float a = p_flat > 0.5 ? fill(r - 0.58) : soft;
  return vec4(p_flat > 0.5 ? flatCol : softCol, a);
}`,
});

/** A little upright tongue of flame: wide and bright low down, tapering and bending toward a soft tip. */
export const lanternFlame = defineShape({
  name: 'leaning-lantern-flame',
  about: 'A small upright tongue of flame, brightest at its foot and tapering to a soft bending tip.',
  params: { bend: 0.2, power: 1.35, flat: 0 },
  glsl: `vec4 shape(vec2 uv) {
  float y = clamp(uv.y * 0.5 + 0.5, 0.0, 1.0);     // 0 foot .. 1 tip
  float x = uv.x - p_bend * (y - 0.32) * (y - 0.32) * 1.5;
  float w = mix(0.56, 0.05, smoothstep(0.14, 0.92, y));
  float inside = clamp(1.0 - abs(x) / max(w, 0.004), 0.0, 1.0);
  float foot = smoothstep(0.03, 0.3, y);
  float tip = 1.0 - smoothstep(0.64, 0.93, y);
  float h = pow(inside, max(p_power, 0.5)) * foot * tip;
  float core = pow(inside, max(p_power, 0.5) * 2.6) * smoothstep(0.1, 0.28, y) * (1.0 - smoothstep(0.32, 0.74, y));
  vec3 col = mix(c0, c1, smoothstep(0.02, 0.55, h));
  col = mix(col, c2, clamp(core, 0.0, 1.0));
  float soft = clamp(h + core * 0.35, 0.0, 1.0);
  // Flat themes keep the flame well inside its quad so art pixels never touch the border.
  float edgeF = max(abs(x) - w * 0.5, max(0.16 - y, y - 0.84));
  float a = p_flat > 0.5 ? fill(edgeF) : soft;
  return vec4(col, a);
}`,
});
