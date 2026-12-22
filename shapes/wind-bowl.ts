// The stands of a stadium bowl, seen from the front and a little above: an ellipse of tiered seating round a pitch.
import { defineShape } from '../core/define.ts';

/**
 * A stadium bowl: rows of seating (c0) in sections split by aisles, round a pitch (c2), with a hot rim (c1) where the
 * stands meet the pitch. radius, pitchEdge and squash are shares of the quad's half-width; the bowl is an ellipse
 * `squash` as tall as it is wide. Sections are counted clockwise from the bottom of the bowl, as the fans standing in
 * it are.
 */
export const stadiumBowl = defineShape({
  name: 'stadium-bowl',
  about: 'Tiered stands in sections round a pitch, drawn as a squashed ellipse. c0 the seats, c1 the rim, c2 the pitch.',
  params: { radius: 0.92, pitchEdge: 0.5, squash: 0.6, sections: 12, tiers: 3, aisle: 0.014, rim: 0.03, minTier: 0 },
  glsl: `vec4 shape(vec2 uv) {
  float sq = max(p_squash, 0.05);
  vec2 q = vec2(uv.x, uv.y / sq);
  float r = length(q);
  // How fast r grows per unit of uv: turns the distance in r into a distance in uv units.
  float grad = max(length(vec2(q.x, q.y / sq)) / max(r, 1e-4), 1e-3);
  float d = (r - p_radius) / grad;
  float t = (r - p_pitchEdge) / max(p_radius - p_pitchEdge, 1e-3);
  float tc = clamp(t, 0.0, 0.9999) * p_tiers;
  float row = floor(tc);
  float rowFrac = fract(tc);
  float ang = atan(q.y, q.x);
  float sec = fract((-1.5707963 - ang) / 6.2831853 * p_sections);
  float edge = min(sec, 1.0 - sec);
  float aw = p_aisle / max(r * 6.2831853 / p_sections, 1e-3);
  float aisle = 1.0 - smoothstep(aw * 0.5, aw, edge);
  float tread = 1.0 - smoothstep(0.0, 0.1, rowFrac);
  vec3 seats = c0 * (0.82 + 0.18 * mod(row, 2.0)) * mix(1.0, 0.4, EDGE);
  seats = mix(seats, c0 * mix(0.5, 0.2, EDGE), max(aisle * 0.9, tread * 0.6));
  float mow = 0.5 + 0.1 * mod(floor((q.x + 1.0) * 5.0), 2.0);
  vec3 pitch = c2 * mow;
  vec3 col = t >= 0.0 ? seats : pitch;
  float dp = (r - p_pitchEdge) / grad;
  float line = (1.0 - smoothstep(p_rim * 0.5, p_rim, abs(dp))) * step(p_minTier, 0.5);
  col = mix(col, c1, line);
  float dStep = (p_pitchEdge + (p_radius - p_pitchEdge) * (p_minTier / max(p_tiers, 1.0)) - r) / grad;
  float dOut = p_minTier > 0.5 ? max(d, dStep) : d;
  return vec4(inked(col, dOut), fill(dOut));
}`,
});
