// Shapes for royal jewellery: a gem-set circlet seen from a slant, and the velvet cushion it rests on.
import { defineShape } from '../core/define.ts';

/**
 * A circlet: a band with cut gems round it. Draw it in a quad about half as high as it is wide, so the circle reads as
 * a ring seen from a slant; the gems in front are a little bigger. c0 is the band, c1 the gems and c2 their bright
 * facets. radius and width are fractions of the quad's half-width.
 */
export const circlet = defineShape({
  name: 'circlet',
  about: 'A ring of cut gems on a band, seen from a slant. gems is how many stones; wide is the band width.',
  params: { gems: 8, radius: 0.64, width: 0.1, gem: 0.12, bloom: 1 },
  glsl: `vec4 shape(vec2 uv) {
  float r = length(uv);
  float dBand = abs(r - p_radius) - p_width * 0.5;
  float n = clamp(floor(p_gems + 0.5), 3.0, 14.0);
  float seg = 6.2831853 / n;
  float a = atan(uv.y, uv.x) + 1.5707963;
  float k = floor(a / seg + 0.5);
  float ca = k * seg - 1.5707963;
  vec2 centre = p_radius * vec2(cos(ca), sin(ca));
  // stones in front (lower on screen) are a touch bigger
  float big = p_gem * (1.0 + 0.3 * (0.5 - 0.5 * sin(ca)));
  vec2 q = uv - centre;
  // a diamond cut: a square turned a quarter
  float dGem = (abs(q.x) + abs(q.y)) * 0.7071 - big;
  float dAll = min(dBand, dGem);
  float cover = max(fill(dAll), EDGE * 0.4 * p_bloom * halo(max(dAll, 0.0), 0.14));
  vec3 col = c0;
  // gleam along the top of the band
  col = mix(col, c2, 0.6 * fillw(dBand, 0.1) * smoothstep(0.1, 0.9, 0.5 - 0.5 * sin(a - 1.5707963)));
  float inGem = fill(dGem);
  // facets: a bright upper-left half and a table in the middle
  float facet = smoothstep(-0.01, 0.01, q.y - q.x * 0.6) * 0.55 + 0.45 * fillw((abs(q.x) + abs(q.y)) * 0.7071 - big * 0.4, 0.2);
  vec3 gemCol = mix(c1, c2, clamp(facet, 0.0, 1.0));
  col = mix(col, gemCol, inGem);
  return vec4(inked(col, dAll), cover);
}`,
});

/**
 * A velvet cushion seen from the side: a plump body with piping round its edge, a dimple on top and a tassel at each
 * end. Draw it in a quad about 0.5 as high as it is wide. c0 is the velvet, c1 the piping and tassels, c2 a soft
 * highlight on the velvet.
 */
export const cushion = defineShape({
  name: 'cushion',
  about: 'A plump velvet cushion with piping, a dimple and tassels. dent is how deep the dimple is pressed.',
  params: { dent: 0.2, tassel: 1, bloom: 1 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 p = vec2(uv.x, uv.y * 0.5);
  vec2 h = vec2(0.82, 0.3 - 0.14 * p_dent);
  // a pillow: a box with a strongly rounded top, its top sinking in the middle
  vec2 e = abs(p - vec2(0.0, -0.05)) - h + 0.2;
  float body = length(max(e, 0.0)) + min(max(e.x, e.y), 0.0) - 0.2;
  body += 0.07 * p_dent * (1.0 - smoothstep(0.0, 0.55, abs(p.x))) * smoothstep(-0.1, 0.2, p.y);
  float dTassel = 1e3;
  for (int i = 0; i < 2; i++) {
    float sx = i == 0 ? -1.0 : 1.0;
    vec2 t = p - vec2(sx * 0.8, -0.2);
    float cord = max(abs(t.x) - 0.014, max(-t.y - 0.14, t.y - 0.02));
    float bob = length(vec2(t.x, (t.y + 0.14) * 0.7)) - 0.065;
    dTassel = min(dTassel, min(cord, bob));
  }
  dTassel += (1.0 - step(0.5, p_tassel)) * 1e3;
  float dAll = min(body, dTassel);
  float cover = max(fill(dAll), EDGE * 0.4 * p_bloom * halo(max(dAll, 0.0), 0.12));
  vec3 col = c0;
  col = mix(col, c2, 0.4 * fillw(body + 0.12, 0.3) * smoothstep(-0.05, 0.2, p.y));
  float pipe = smoothstep(0.0, 0.06, abs(body + 0.08));
  col = mix(c1, col, pipe);
  col = mix(col, c1, fill(dTassel));
  return vec4(inked(col, dAll), cover);
}`,
});

/**
 * The flashes of a circlet's stones: a four-pointed star on each stone, one after another round the ring. `clock` is
 * seconds since the first flash; stone k flashes at k * gap and lasts `life` seconds. Use it on the same ring as
 * `circlet`, in a quad `room` times larger with `radius` and `star` divided by `room`, so the stars are not cut off.
 * c0 is the star's body, c1 its hot centre.
 */
export const gemFlashes = defineShape({
  name: 'gem-flashes',
  about: 'Four-pointed star flashes on each stone of a ring, one after another. clock, gap and life are in seconds.',
  params: { gems: 8, radius: 0.64, star: 0.3, clock: 0, gap: 0.05, life: 0.32, bloom: 1 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 p = vec2(uv.x, uv.y * 0.5);
  float n = clamp(floor(p_gems + 0.5), 3.0, 14.0);
  float seg = 6.2831853 / n;
  float a = atan(uv.y, uv.x) + 1.5707963;
  float k0 = floor(a / seg + 0.5);
  float best = 1e3;
  float heat = 0.0;
  for (int i = -1; i <= 1; i++) {
    float k = k0 + float(i);
    float ca = k * seg - 1.5707963;
    float w = (p_clock - mod(k + n, n) * p_gap) / max(p_life, 0.01);
    float s = p_star * sin(3.14159265 * clamp(w, 0.0, 1.0));
    vec2 q = abs(p - p_radius * vec2(cos(ca), 0.5 * sin(ca)));
    // a four-pointed star: long thin spikes along x and y, with a small round body
    float d = (sqrt(q.x + 1e-5) + sqrt(q.y + 1e-5));
    d = (d * d - s) * 0.5;
    d = min(d, length(q) - s * 0.28);
    d = (w <= 0.0 || w >= 1.0) ? 1e3 : d;
    if (d < best) { best = d; heat = clamp(1.0 - length(q) / max(s, 1e-3), 0.0, 1.0); }
  }
  float cover = max(fill(best), EDGE * 0.5 * p_bloom * halo(max(best, 0.0), 0.1));
  return vec4(inked(mix(c0, c1, heat), best), cover);
}`,
});
