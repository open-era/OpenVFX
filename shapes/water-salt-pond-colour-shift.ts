// Shapes for salt evaporation ponds whose water changes colour in a travelling wave: the coloured pond grid,
// the pale salt-crust dykes between ponds, and sun glints skittering over the brine.
import { defineShape } from '../core/define.ts';

/**
 * The water of a grid of shallow salt ponds. Each pond turns through three colours (c0, c1, c2) around a wheel,
 * staggered from pond to pond so the colour sweeps across the field. Flat styles snap to solid bands, soft styles
 * blend. The quad is the whole field; `cols` and `rows` are the pond counts across and up, `period` the loop length.
 */
export const saltPondWater = defineShape({
  name: 'salt-pond-water',
  about: 'A grid of shallow salt ponds whose water turns through three colours in a wave: c0, c1 and c2 are the pond colours.',
  params: { cols: 4, rows: 3, period: 4, cycles: 1, spread: 0.9 },
  glsl: `vec3 pondWheel(float x, float soft) {
  float i = floor(x);
  float f = x - i;
  float k = mix(step(0.5, f), smoothstep(0.3, 0.7, f), soft);
  if (i < 1.0) return mix(c0, c1, k);
  if (i < 2.0) return mix(c1, c2, k);
  return mix(c2, c0, k);
}
vec4 shape(vec2 uv) {
  float inset = 0.93;
  vec2 q = uv * SIZE;
  float soft = step(0.2, EDGE);
  vec2 fuv = uv / inset;
  vec2 p = (fuv + 1.0) * 0.5;
  vec2 grid = vec2(max(p_cols, 1.0), max(p_rows, 1.0));
  vec2 g = p * grid;
  vec2 id = clamp(floor(g), vec2(0.0), grid - 1.0);
  vec2 f = fract(g);
  float cw = 2.0 * inset * SIZE.x / grid.x;
  float ch = 2.0 * inset * SIZE.y / grid.y;
  float dEdge = min(min(f.x, 1.0 - f.x) * cw, min(f.y, 1.0 - f.y) * ch);
  float turns = p_cycles * (T / p_period);
  float wave = p_spread * (id.x + 0.7 * id.y) / max(p_cols, 1.0);
  vec3 col = pondWheel(fract(turns + PLAY + wave) * 3.0, soft);
  // Slow mottling and current bands across the brine; brightness only, so the roles stay clear.
  float mott = fbm(q * 1.5 + id * 2.3 + vec2(T * 0.07, -T * 0.05) + vec2(floor(PLAY * 9.0), 0.0));
  float shade = 0.8 + 0.34 * mott;
  float bands = sin(q.x * 4.0 + q.y * 2.5 - 6.2831853 * 2.0 * (T / p_period) + id.x * 1.3 + id.y * 1.7);
  shade *= 1.0 + 0.05 * bands;
  float shallow = smoothstep(0.0, 0.3 * min(cw, ch), dEdge);
  shade *= 0.8 + 0.2 * shallow;
  col *= shade;
  float qd = (max(abs(fuv.x), abs(fuv.y)) - 1.0) * inset;
  return vec4(inked(col, qd), fill(qd));
}`,
});

/**
 * The pale salt-crust dykes that divide the ponds: a lattice centred on every cell boundary, a bright salt crest
 * (c0), brine flecks (c1) and a shaded foot (c2), with a crumbly edge. `levee` is the full dyke width as a share
 * of a pond cell.
 */
export const saltPondLevees = defineShape({
  name: 'salt-pond-levees',
  about: 'Pale salt-crust dykes dividing the ponds and the dry salt pans among them, with brine creases and crystal flecks: c0 the bright salt crest, c1 brine flecks, c2 the shaded foot.',
  params: { cols: 4, rows: 3, levee: 0.15, dry: 0.16 },
  glsl: `vec4 shape(vec2 uv) {
  float inset = 0.93;
  vec2 q = uv * SIZE;
  vec2 fuv = uv / inset;
  vec2 p = (fuv + 1.0) * 0.5;
  vec2 grid = vec2(max(p_cols, 1.0), max(p_rows, 1.0));
  vec2 g = p * grid;
  vec2 id = clamp(floor(g), vec2(0.0), grid - 1.0);
  vec2 f = fract(g);
  float cw = 2.0 * inset * SIZE.x / grid.x;
  float ch = 2.0 * inset * SIZE.y / grid.y;
  float dEdge = min(min(f.x, 1.0 - f.x) * cw, min(f.y, 1.0 - f.y) * ch);
  float lw = 0.5 * p_levee * min(cw, ch);
  lw = max(lw, 0.7 * PIXEL * SIZE.x);
  float crumb = (vnoise(q * 4.0 + vec2(floor(PLAY * 31.0), 2.0)) - 0.5) * 0.3 * lw;
  float edgeD = dEdge - lw + crumb;
  float qd = (max(abs(fuv.x), abs(fuv.y)) - 1.0) * inset;
  float dykeD = max(edgeD, qd * SIZE.x) / SIZE.x;
  float wuv = max(2.0 * lw / SIZE.x, 0.02);
  float cov = fillw(dykeD, clamp(wuv * 1.2, 0.02, 0.5));
  float crest = clamp(-edgeD / max(lw, 1e-4), 0.0, 1.0);
  vec3 col = mix(c2, c0, smoothstep(0.05, 0.62, crest));
  // Salt grain and damp brine flecks along the dyke.
  vec2 gp = floor(q * 16.0 + vec2(floor(PLAY * 17.0), 3.0));
  float grain = hash21(gp);
  float blotch = vnoise(q * 2.4 + vec2(floor(PLAY * 7.0), 1.0));
  float fleck = step(0.84, grain) * (0.35 + 0.65 * smoothstep(0.3, 0.85, blotch));
  col = mix(col, c1, 0.72 * fleck);
  col *= 0.88 + 0.24 * vnoise(q * 5.0 + vec2(3.7, 1.3));
  float inkD = dykeD * max(1.0, 0.2 / wuv);
  vec3 dykeCol = inked(col, inkD);
  // A share of the pans have dried out into pale cracked salt beds.
  float dryHash = hash21(id + vec2(floor(PLAY * 23.0) + 1.3, 8.7));
  float isDry = step(dryHash, p_dry);
  if (isDry > 0.5) {
    float dn = fbm(q * 2.8 + id * 4.1 + vec2(2.0, 7.0));
    vec3 dryCol = mix(c2, c0, 0.55 + 0.4 * dn);
    float vein = abs(fbm(q * 1.6 + id * 2.7 + vec2(5.1, 1.9)) - 0.5);
    dryCol = mix(dryCol, c1, 0.75 * (1.0 - smoothstep(0.05, 0.14, vein)));
    float dgrain = hash21(floor(q * 18.0 + vec2(5.0, floor(PLAY * 19.0))));
    dryCol = mix(dryCol, c1, 0.25 * step(0.92, dgrain));
    dryCol *= 0.9 + 0.2 * vnoise(q * 6.0 + vec2(2.3, 4.1));
    float dryD = max(-edgeD, qd * SIZE.x) / SIZE.x;
    float dryCov = fillw(dryD, 0.15);
    col = mix(dryCol, dykeCol, smoothstep(0.15, 0.85, cov));
    cov = max(cov, dryCov);
  } else {
    col = dykeCol;
  }
  return vec4(col, cov);
}`,
});

/**
 * Sun glints and slips of reflected light drifting over the pond water: one long soft slip and one small diamond
 * glint per pond, each twinkling and sliding round a small loop. Soft styles draw soft glowing dashes in c0 (hot)
 * and c1 (edge); flat styles draw solid diamonds in c0 and c1; c2 is the flat ripple tone.
 */
export const saltPondGlints = defineShape({
  name: 'salt-pond-glints',
  about: 'Sun glints and slips of reflected light drifting over the pond water: c0 the hot glint, c1 its coloured edge, c2 the flat ripple.',
  params: { cols: 4, rows: 3, period: 4, shimmer: 0.65 },
  glsl: `vec4 shape(vec2 uv) {
  float inset = 0.93;
  vec2 q = uv * SIZE;
  float soft = step(0.2, EDGE);
  vec2 fuv = uv / inset;
  vec2 p = (fuv + 1.0) * 0.5;
  vec2 grid = vec2(max(p_cols, 1.0), max(p_rows, 1.0));
  vec2 g = p * grid;
  vec2 id = clamp(floor(g), vec2(0.0), grid - 1.0);
  vec2 f = fract(g);
  float cw = 2.0 * inset * SIZE.x / grid.x;
  float ch = 2.0 * inset * SIZE.y / grid.y;
  vec2 cpos = (f - 0.5) * vec2(cw, ch);
  float turns = T / p_period;
  float sd = floor(PLAY * 97.0);
  float cov = 0.0;
  vec3 col = c0;
  for (int i = 0; i < 2; i++) {
    float fi = float(i);
    float h1 = hash21(id + vec2(13.7 + fi * 7.1, 5.3 - fi * 2.9) + vec2(sd, sd * 0.7));
    float h2 = hash21(id + vec2(3.1 + fi * 11.3, 19.7 + fi * 4.3) + vec2(sd * 1.7, sd));
    float h3 = hash21(id + vec2(23.9 - fi * 5.3, 7.1 + fi * 9.7) + vec2(sd * 0.6, sd));
    float tw = 0.5 + 0.5 * sin(6.2831853 * 2.0 * turns + h3 * 6.2831853);
    vec2 drift = vec2(sin(6.2831853 * turns + h1 * 6.2831853), cos(6.2831853 * turns + h2 * 6.2831853));
    vec2 gc = (vec2(h1, h2) - 0.5) * vec2(cw, ch) * 0.5 + drift * vec2(cw, ch) * 0.065;
    float env = p_shimmer * (0.35 + 0.65 * tw);
    float gw = max((fi < 0.5 ? 0.32 : 0.11) * cw * env, 1e-4);
    float gh = max((fi < 0.5 ? 0.05 : 0.085) * ch * env, 1e-4);
    vec2 d = cpos - gc;
    if (soft > 0.5) {
      float r = length(d / vec2(gw, gh));
      float x = clamp(1.0 - r, 0.0, 1.0);
      float a = x * x * (3.0 - 2.0 * x) * (0.4 + 0.6 * tw);
      if (a > cov) {
        cov = a;
        col = mix(c1, c0, x);
      }
    } else {
      float fw = max(gw, PIXEL * SIZE.x * 0.9);
      float fh = max(gh, PIXEL * SIZE.x * 0.75);
      float r = abs(d.x) / fw + abs(d.y) / fh - 1.0;
      float dd = r * min(fw, fh) / SIZE.x;
      float a = fillw(dd, clamp(2.0 * min(fw, fh) / SIZE.x, 0.02, 0.5));
      if (a > cov) {
        cov = a;
        col = mix(c1, c0, step(0.45, tw) * step(0.5, fi));
      }
    }
  }
  float qd = (max(abs(fuv.x), abs(fuv.y)) - 1.0) * inset;
  cov *= step(qd, 0.0);
  return vec4(col, cov);
}`,
});
