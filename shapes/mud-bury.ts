// Shapes for earth.mud-burying-stones: thick wet grey mud heaving up over stones, the wet slick it spreads on the
// ground, and the stones / mud clods it swallows.
import { defineShape } from '../core/define.ts';

/**
 * A wide, heaped mound of thick wet mud standing on the ground line (uv.y = -0.5) and filling most of its quad: lit
 * from the upper left (c0 wet streaks and glints), body (c1), deep creases and wet foot (c2). `erode` 0..1 sinks and
 * eats it away until nothing is left, `wet` brightens the sheen, `phase` drifts the flowing wet runnels, `lobes`
 * roughens the rim and `turn` turns it.
 */
export const mudMound = defineShape({
  name: 'mud-mound',
  about: 'A wide lumpy heap of wet mud on the ground line, lit upper-left; erode 0..1 sinks and breaks it away.',
  params: { erode: 0, wet: 0.7, lobes: 0.8, turn: 0, phase: 0 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 p = vec2(uv.x, uv.y + 0.50);
  vec2 sd = vec2(PLAY * 37.13, PLAY * 11.77);
  // Wide dome: half-width 0.88, height 0.86 above the ground line, with big rolling lobes round the rim.
  vec2 s = vec2(p.x / 0.88, p.y / 0.86);
  float rad = length(s);
  float ang = atan(p.y / 0.86, p.x / 0.88 + 0.00001);
  float lump = 1.0 + 0.14 * sin(3.0 * ang + 1.2) + 0.10 * p_lobes * sin(5.0 * ang - 0.4)
    + 0.07 * cos(7.0 * ang + 1.9) + 0.06 * sin(2.0 * ang + 0.5);
  float rim = (fbm(p * 3.2 + sd) - 0.47) * (0.26 + 0.22 * p_lobes) * (1.0 + 0.7 * p_erode);
  float d0 = (rad - lump) * 0.87 - rim;
  // Flat foot on the ground line.
  d0 = max(d0, -p.y * 1.8);
  // Sink and eat it away: the heap shrinks and its rim roughens until nothing is left at erode 1.
  float dTot = d0 + p_erode * 1.55;
  float cov = fill(dTot);
  // Matte wet body lit from upper-left; folds running down the flanks.
  vec3 nrm = normalize(vec3(s * vec2(0.95, 1.05), sqrt(max(0.0, 1.0 - min(1.0, dot(s, s))))));
  float lit = clamp(dot(nrm, normalize(vec3(-0.46, 0.50, 0.74))), 0.0, 1.0);
  float grit = fbm(p * 7.0 + sd * 1.5);
  float runnel = vnoise(vec2(ang * 4.0 + 0.55 * sin(p.y * 4.6 + 0.7), p.y * 4.8 - p_phase * 1.6));
  vec3 col = mix(c2, c1, smoothstep(0.10, 0.60, lit + 0.34 * (grit - 0.5)));
  col = mix(col, c2, (1.0 - smoothstep(0.16, 0.42, runnel)) * 0.60);
  col = mix(col, c2, (1.0 - smoothstep(0.0, 0.36, p.y)) * 0.60);
  // Wet sheen: bright wet ridges running down the flanks, a crown glint and flecks.
  float wetRidge = smoothstep(0.64, 0.90, runnel) * smoothstep(0.20, 0.66, lit);
  float crown = smoothstep(0.82, 0.97, lit + 0.16 * (grit - 0.5));
  float flecks = smoothstep(0.80, 0.95, vnoise(p * 9.0 + sd * 2.3)) * smoothstep(0.35, 0.75, lit);
  col = mix(col, c0, clamp((wetRidge * 0.90 + crown * 0.65 + flecks * 0.65) * p_wet, 0.0, 0.90));
  return vec4(inked(col, dTot), cov);
}`,
});

/**
 * A spreading puddle of wet mud on the ground: flow folds push outward from under the stones, a glossy lip marks the
 * front and drifting streaks catch the light. `recede` 0..1 shrinks and breaks the puddle away until nothing is left.
 */
export const mudPool = defineShape({
  name: 'mud-pool',
  about: 'A spreading wet mud puddle with flow folds and a glossy front lip; recede 0..1 shrinks and breaks it away.',
  params: { recede: 0, phase: 0, wet: 0.7, turn: 0 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 q = rot2(p_turn) * uv;
  vec2 sd = vec2(PLAY * 23.71, PLAY * 8.43);
  float r = length(q);
  float ang = atan(q.y, q.x + 0.00001);
  // Irregular splashed puddle edge filling most of the quad.
  float edge = 0.82 + 0.075 * sin(3.0 * ang + 1.1) + 0.05 * sin(5.0 * ang - 2.0) + 0.03 * cos(8.0 * ang + 0.6)
    + (fbm(q * 3.0 + sd) - 0.47) * 0.42;
  float d0 = r - edge;
  // Recede: the puddle draws back inward with a ragged rim until nothing is left.
  float rag = (fbm(q * 3.6 + sd * 0.9 + vec2(p_recede * 0.6, 0.0)) - 0.47) * 0.55;
  float shrink = 1.04 - 1.30 * p_recede;
  float d = r - (edge + rag * p_recede) * shrink;
  float cov = fill(d);
  // Concentric flow folds pushing outward from under the stones.
  float ripple = sin(r * 10.0 - p_phase * 5.0 + 0.9 * sin(ang * 3.0 + 1.2));
  float ridge = smoothstep(0.60, 0.96, ripple) * (1.0 - smoothstep(0.12, 0.85, r));
  float trough = (1.0 - smoothstep(-0.90, -0.25, ripple));
  float grit = fbm(q * 4.0 + sd * 1.3);
  vec3 col = mix(c2, c1, clamp(0.30 + 0.50 * smoothstep(0.15, 0.85, r) + ridge * 0.38 + 0.22 * (grit - 0.47), 0.0, 1.0));
  col = mix(col, c2, trough * 0.32);
  // Glossy wet front lip and drifting sheen streaks.
  float lip = (1.0 - smoothstep(0.0, 0.10, abs(r - edge + 0.04))) * p_wet;
  float streak = smoothstep(0.64, 0.94, vnoise(vec2(q.x * 2.2 + q.y * 1.5 + p_phase * 0.55, q.y * 1.2 - p_phase * 0.3) + sd));
  col = mix(col, c0, clamp(lip * 0.50 + streak * 0.22 * p_wet * smoothstep(0.15, 0.62, r) + ridge * 0.06, 0.0, 0.60));
  return vec4(inked(col, d), cov);
}`,
});

/**
 * A faceted stone standing on the ground line (uv.y = -0.62), or a smooth mud clod when `round` is near 1: flat planes
 * lit from the upper left (c0), body (c1), shaded facets and underside (c2). `wet` climbs a glossy mud film from the
 * foot; `erode` 0..1 breaks it raggedly away as the mud swallows it.
 */
export const rockLump = defineShape({
  name: 'rock-lump',
  about: 'A faceted stone or rounded mud clod on the ground line; wet climbs a glossy mud film from the foot, erode 0..1 breaks it away.',
  params: { erode: 0, round: 0.05, wet: 0.3, turn: 0 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 q = rot2(p_turn) * vec2(uv.x, uv.y + 0.02);
  vec2 sd = vec2(PLAY * 29.17, PLAY * 6.31);
  float r = length(q);
  float ang = atan(q.y, q.x + 0.00001);
  // Angular five-sided boulder silhouette, blending to a softer lump for mud clods.
  float seg = 1.25663706144;
  float a = mod(ang + 0.4, seg) - seg * 0.5;
  float idx = floor((ang + 0.4) / seg);
  float rr = 0.54 + 0.12 * hash21(vec2(idx, 3.0));
  float facet = rr * 0.90 / max(0.55, cos(a + 0.2));
  float lump = 0.60 + (fbm(q * 3.6 + sd) - 0.47) * 0.16;
  float base = mix(facet, lump, p_round);
  float d0 = r - base * (1.0 - 0.52 * p_erode);
  // Flat foot sitting on the ground line.
  d0 = max(d0, -(uv.y + 0.62) * 1.5);
  // Ragged break-up as it is swallowed.
  float pockets = fbm(q * 3.4 + sd * 0.66);
  float cut = 1.04 - 1.22 * p_erode;
  float d = max(d0, (pockets - cut) * 0.44);
  float cov = fill(d);
  // Flat facet planes: each side catches a different share of the upper-left light.
  float fa = idx * seg + 0.22;
  float plane = dot(vec2(cos(fa), sin(fa)), vec2(-0.55, 0.84));
  float n = vnoise(q * 4.5 + sd * 1.4);
  float lit = clamp(0.50 + 0.52 * plane + 0.16 * (uv.y + 0.05) + 0.18 * (n - 0.5), 0.0, 1.0);
  lit = mix(lit, 0.5 + 0.55 * dot(normalize(q + vec2(0.00001)), vec2(-0.55, 0.84)) + 0.2 * (n - 0.5), p_round);
  float crease = smoothstep(0.40 * seg, 0.5 * seg, abs(a));
  vec3 col = mix(c2, c1, smoothstep(0.22, 0.62, lit));
  col = mix(col, c0, smoothstep(0.64, 0.92, lit) * (0.86 - 0.3 * p_round));
  col = mix(col, c2, crease * 0.46 * (1.0 - p_round));
  // Wet mud film climbing from the foot and glossy glints where the mud reaches.
  float film = (1.0 - smoothstep(-0.42, 0.10, uv.y + 0.16 * sin(q.x * 4.2 + 1.4)));
  float glint = smoothstep(0.80, 0.96, lit + 0.22 * (n - 0.5)) * p_wet;
  col = mix(col, c0, clamp(glint * 0.7 + film * p_wet * 0.30, 0.0, 0.85));
  return vec4(inked(col, d), cov);
}`,
});
