import { defineShape } from '../core/define.ts';

// Rows of chamfered geometric tiles slide sideways into a locked mosaic. Layer 0 is the recessed glowing
// channel under the tiles; layer 1 is the moving tile faces with their diamond inlays.
export const slidingFloor = defineShape({
  name: 'sliding-geometric-tiles',
  about: 'A grid of chamfered floor tiles whose alternate rows slide into place over a glowing channel.',
  params: { tiles: 5, gap: 0.1, slide: 0.68, inlay: 0.44, travel: 0, lock: 0, glow: 0.55, open: 1, layer: 0 },
  glsl: `vec4 shape(vec2 uv) {
  const float SPAN = 0.78;
  vec2 q = uv / SPAN;
  float inside = fillw((max(abs(uv.x), abs(uv.y)) - SPAN) * 1.4, 0.035);
  float n = max(2.0, p_tiles);
  vec2 g = (q * 0.5 + 0.5) * n;
  float row = clamp(floor(g.y), 0.0, n - 1.0);
  float cy = g.y - row - 0.5;
  float parity = mod(row, 2.0);
  float dir = (parity < 0.5 ? 1.0 : -1.0) * (PLAY > 0.5 ? 1.0 : -1.0);
  float off = dir * p_slide * (1.0 - p_travel);
  float gx = g.x + off;
  float col = floor(gx);
  float cx = gx - col - 0.5;
  float alive = step(-0.5, col) * step(col, n - 0.5);
  float unit = 2.0 * SPAN / n;
  float grain = hash21(vec2(row * 11.0 + col, PLAY * 5.3));
  float hs = max(0.0, (0.5 - 0.5 * p_gap) * p_open);
  vec2 a = abs(vec2(cx, cy));
  float cut = 0.2;
  float d = max(max(a.x, a.y) - hs, (a.x + a.y - hs * (2.0 - cut)) * 0.70710678);
  float faceCover = fillw(d * unit, 0.055 * unit) * alive * inside;
  float slideAmt = clamp((1.0 - p_travel) * 2.0, 0.0, 1.0) * step(0.0005, p_slide);
  float lead = smoothstep(0.1, 0.44, -dir * cx) * slideAmt;
  if (p_layer < 0.5) {
    float chY = abs(g.y - floor(g.y + 0.5));
    float chX = abs(g.x - floor(g.x + 0.5));
    float ch = 1.0 - smoothstep(0.0, 0.16, min(chY, chX));
    float exposed = clamp(1.0 - faceCover, 0.0, 1.0);
    float dash = smoothstep(0.3, 0.68, 1.0 - abs(fract(g.x * 2.0 + p_travel * 2.0 - PLAY) - 0.5) * 2.0);
    float pulse = p_glow * (0.12 + 0.72 * exposed + 0.28 * dash * exposed) + p_lock * (0.1 + 0.75 * exposed);
    vec3 base = mix(c0, c2, 0.3) * (0.34 + 0.22 * ch + 0.2 * dash * exposed);
    vec3 hot = mix(c2, c1, clamp(0.15 + 0.75 * exposed + 0.2 * dash, 0.0, 1.0)) * (0.72 + 0.28 * ch);
    vec3 colr = mix(base, hot, clamp(pulse, 0.0, 1.0));
    return vec4(colr, inside);
  }
  float dia = abs(cx) + abs(cy) - p_inlay * 0.5;
  float inDia = fillw(dia * unit, 0.04 * unit);
  float gem = fillw((abs(cx) + abs(cy) - p_inlay * 0.16) * unit, 0.04 * unit);
  float lit = clamp(0.5 + 0.62 * (-(cx + cy)), 0.0, 1.0);
  vec3 slab = parity < 0.5 ? c0 : c1;
  vec3 face = slab * (0.68 + 0.3 * lit);
  float bevel = smoothstep(-0.12, -0.04, d);
  face = mix(face, mix(slab, c2, 0.5) * 1.02, bevel * 0.65);
  float frame = 1.0 - smoothstep(0.0, 0.035, abs(d + 0.105));
  face = mix(face, mix(slab, c2, 0.62), frame * 0.55);
  face = mix(face, c2 * (0.72 + 0.3 * lit), inDia * (0.86 + 0.12 * grain));
  face = mix(face, mix(c0, c1, 0.5) * (0.78 + 0.26 * lit), gem * 0.92);
  float seal = (1.0 - smoothstep(0.0, 0.09, abs(d + 0.035))) * p_lock;
  face = mix(face, mix(c2, slab, 0.18), clamp(lead * 0.55 + seal * 0.55, 0.0, 1.0));
  return vec4(inked(face, d * unit), faceCover);
}`,
});

// Flat fallback for the raised border ring: the same chamfered slabs laid round the floor, turning with it.
export const tileBorder = defineShape({
  name: 'tile-border',
  about: 'A ring of chamfered octagonal floor tiles around a mosaic, seen from above.',
  params: { count: 16, r: 0.8, tile: 0.12, turn: 0, open: 1, lock: 0 },
  glsl: `vec4 shape(vec2 uv) {
  float count = max(3.0, p_count);
  float step = 6.2831853 / count;
  float a = atan(uv.y, uv.x);
  float th = floor((a - p_turn) / step + 0.5) * step + p_turn;
  vec2 dir = vec2(cos(th), sin(th));
  vec2 perp = vec2(-dir.y, dir.x);
  vec2 c = uv - dir * p_r;
  vec2 lc = vec2(dot(c, dir), dot(c, perp));
  vec2 aa = abs(lc);
  float hs = max(0.0, p_tile * p_open);
  float d = max(max(aa.x, aa.y) - hs, (aa.x + aa.y - hs * 1.72) * 0.70710678);
  float cover = fillw(d, 0.035);
  float lit = clamp(0.5 + 0.62 * (lc.x * 0.55 + lc.y * 0.85) / max(hs, 0.01), 0.0, 1.0);
  float bevel = smoothstep(-0.5 * hs, -0.16 * hs, d);
  vec3 face = mix(c1, c0, 0.32 + 0.52 * lit);
  face = mix(face, c2, bevel * 0.42);
  face = mix(face, c2, p_lock * smoothstep(0.2 * hs, 0.0, abs(d + 0.12 * hs)) * 0.6);
  return vec4(inked(face, d), cover);
}`,
});

// Flat fallback for the raised stepped medallion at the centre.
export const tileBoss = defineShape({
  name: 'tile-boss',
  about: 'A stepped square stone medallion turned on the corner, seen from above.',
  params: { open: 1, lock: 0 },
  glsl: `vec4 shape(vec2 uv) {
  float m = abs(uv.x) + abs(uv.y);
  float edge = (m - 1.0) * 0.7071;
  float cover = fillw(edge, 0.045);
  float s1 = (1.0 - smoothstep(0.84, 0.86, m));
  float s2 = (1.0 - smoothstep(0.58, 0.6, m));
  vec3 col = mix(c1, c0, 0.3 + 0.45 * s1) * (0.7 + 0.3 * s1);
  col = mix(col, c0, s2 * 0.8);
  col = mix(col, c2, (1.0 - smoothstep(0.0, 0.06, abs(m - 0.86))) * 0.55);
  col = mix(col, c2, (1.0 - smoothstep(0.0, 0.05, abs(m - 0.6))) * 0.45);
  col = mix(col, c2, p_lock * (1.0 - smoothstep(0.0, 0.09, abs(m - 0.96))) * 0.6);
  return vec4(inked(col, edge), cover);
}`,
});
