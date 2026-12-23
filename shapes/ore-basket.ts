// Custom shapes for earth.ore-basket-fill-glow: a squat stone ore basket of rough masonry courses (also the flat
// stand-in for the 3D stone ring), the heap of faceted ore heaped over its rim that glows hotter as it rises, the
// warm bloom above the mouth, the pool of light on the floor, and a single falling ore nugget for the flat fallback.
import { defineShape } from '../core/define.ts';

/**
 * Front view of the stone ore basket: three courses of big chipped masonry blocks with dark joints and warm glow
 * spilling over the upper inner stones as it fills. uv ground line at y = -0.80, rim top at y = -0.06.
 * c0: lit stone face, c1: shaded stone and joints, c2: warm glow spill and edge highlights.
 */
export const stoneBasket = defineShape({
  name: 'ore-stone-basket',
  about: 'Squat dry-stone ore basket of three masonry courses that catches warm glow from its mouth as it fills.',
  params: { lit: 0 },
  glsl: `
float obHalf(float y) {
  float t = clamp((y + 0.80) / 0.74, 0.0, 1.0);
  float base = mix(0.525, 0.605, pow(t, 0.8));
  float lip = 0.035 * smoothstep(-0.30, -0.20, y);
  return base + lip;
}
float obBox(vec2 p, vec2 h, float rad) {
  vec2 q = abs(p) - h + rad;
  return min(max(q.x, q.y), 0.0) + length(max(q, 0.0)) - rad;
}
vec4 shape(vec2 uv) {
  float x = uv.x, y = uv.y;
  float halfW = obHalf(y);
  float top = -0.06, bot = -0.80;
  vec2 qb = vec2(abs(x) - halfW + 0.04, abs(y - 0.5 * (top + bot)) - 0.5 * (top - bot) + 0.04);
  float dBody = min(max(qb.x, qb.y), 0.0) + length(max(qb, 0.0)) - 0.04;

  float row = y < -0.52 ? 0.0 : (y < -0.27 ? 1.0 : 2.0);
  float y0 = row < 0.5 ? -0.80 : (row < 1.5 ? -0.52 : -0.27);
  float y1 = row < 0.5 ? -0.52 : (row < 1.5 ? -0.27 : -0.06);
  float rh = y1 - y0;
  float n = row < 1.5 ? 4.0 : 5.0;
  float offs = row < 0.5 ? 0.0 : (row < 1.5 ? 0.5 : 0.25);
  float t = (x / max(halfW, 0.001) + 1.0) * 0.5;
  float cx = t * n + offs;
  float ci = floor(cx);
  float fx = fract(cx) - 0.5;
  float fy = (y - y0) / rh - 0.5;
  float sd = floor(PLAY * 37.0);
  float h1 = hash21(vec2(ci * 2.0 + row * 13.0, row * 7.0 + sd));
  float h2 = hash21(vec2(ci * 5.0 + row * 3.0, row * 11.0 + sd + 9.0));
  float cw = 2.0 * halfW / n;
  vec2 p = vec2(fx * cw, fy * rh) - vec2((h2 - 0.5) * 0.018, (h1 - 0.5) * 0.022);
  vec2 lh = vec2(cw * (0.40 + 0.055 * h1), rh * (0.41 + 0.055 * h2));
  vec2 crn = vec2(h1 > 0.5 ? 1.0 : -1.0, h2 > 0.5 ? 1.0 : -1.0);
  float chip = mix(0.12, 0.38, h2) * min(lh.x, lh.y);
  float cut = dot(p * crn, vec2(0.7071)) - (lh.x + lh.y) * 0.56 + chip;
  float dStone = max(obBox(p, lh, 0.026), cut);
  float stoneMask = fillw(dStone, 0.16);

  vec3 joint = c1 * 0.52;
  float facet = p.x * 0.55 + p.y * 0.84 + (h1 - 0.5) * 0.028;
  float up = smoothstep(-0.010, 0.010, facet);
  vec3 stone = mix(mix(c1, c0, 0.42), c0, up);
  float bevel = smoothstep(lh.y - 0.045, lh.y - 0.008, p.y) * (1.0 - smoothstep(lh.x - 0.035, lh.x, abs(p.x)));
  stone = mix(stone, mix(c0, c2, 0.30 + 0.45 * p_lit), clamp(bevel * (0.45 + 0.35 * h2), 0.0, 1.0));
  stone *= 0.80 + 0.30 * h1;

  float inner = (1.0 - smoothstep(0.50, 1.0, abs(x) / max(halfW, 0.001)));
  float high = smoothstep(-0.46, -0.05, y);
  float spill = clamp(p_lit, 0.0, 1.2) * inner * high;
  stone = mix(stone, c2, clamp(spill * (0.30 + 0.46 * (1.0 - up)), 0.0, 0.82));
  joint = mix(joint, c2 * 0.62, clamp(spill * 0.55, 0.0, 0.65));

  vec3 col = mix(joint, stone, stoneMask);
  col *= 0.78 + 0.22 * smoothstep(-0.80, -0.30, y);
  return vec4(inked(col, dBody), fill(dBody));
}`,
});

/**
 * Mound of faceted ore lumps heaped over the basket rim: its base lies on uv y = -0.86 (the rim line) and it
 * rises with `fill` up to `height`, glowing hotter from inside as `heat` climbs. Rows of angular chunks with
 * per-lump facets, dark seams and glowing rich faces and seams.
 * c0: lit rock, c1: shaded rock and seams, c2: glowing ore heat.
 */
export const oreHeap = defineShape({
  name: 'ore-heap',
  about: 'Heaped dome of faceted ore lumps over the rim line that rises with fill and glows hotter as heat climbs.',
  params: { fill: 0.5, height: 0.7, heat: 0.5 },
  glsl: `
float obChunk(vec2 p, vec2 h, float rad) {
  vec2 q = abs(p) - h + rad;
  return min(max(q.x, q.y), 0.0) + length(max(q, 0.0)) - rad;
}
vec4 shape(vec2 uv) {
  float x = uv.x, y = uv.y;
  float fillAmt = clamp(p_fill, 0.0, 1.0);
  float heat = clamp(p_heat, 0.0, 1.0);
  float baseY = -0.86;
  float rise = p_height * (0.10 + 0.90 * fillAmt);
  float wb = 0.62 + 0.12 * fillAmt;
  float tt = clamp(x / max(wb, 0.001), -1.0, 1.0);
  float dome = pow(max(1.0 - tt * tt, 0.0), 0.58);
  float topY = baseY + rise * dome;
  topY += (vnoise(vec2(x * 11.0, 2.5)) - 0.5) * 0.055 * fillAmt;
  topY = max(topY, baseY + 0.004);
  float dMound = max(max(y - topY, abs(x) - wb), baseY - y);
  float moundCov = fill(dMound);

  float rowH = 0.195;
  float ry = (y - baseY) / rowH;
  float ri = floor(ry);
  float fy = fract(ry) - 0.5;
  float cw = rowH * 1.14;
  float rx = x / cw + 0.5 * mod(ri, 2.0);
  float ci = floor(rx);
  float fx = fract(rx) - 0.5;
  float sd = floor(PLAY * 53.0);
  float h1 = hash21(vec2(ci * 2.0 + 3.0, ri * 5.0 + sd));
  float h2 = hash21(vec2(ci * 7.0 + 1.0, ri * 3.0 + sd + 11.0));
  float h3 = hash21(vec2(ci * 5.0 + 9.0, ri * 11.0 + sd + 23.0));
  vec2 rp = vec2(fx * cw, fy * rowH) - vec2((h1 - 0.5) * 0.042, (h2 - 0.5) * 0.036);
  vec2 rl = vec2(cw * (0.39 + 0.055 * h1), rowH * (0.40 + 0.055 * h2));
  vec2 crn = vec2(h1 > 0.5 ? 1.0 : -1.0, h2 > 0.5 ? 1.0 : -1.0);
  float cutR = dot(rp * crn, vec2(0.7071)) - (rl.x + rl.y) * 0.55 + mix(0.12, 0.34, h3) * min(rl.x, rl.y);
  float dRock = max(obChunk(rp, rl, 0.028), cutR);
  float rockMask = fillw(max(dRock, dMound), 0.18);

  float sideLight = clamp(0.5 - (rp.x / max(rl.x, 0.001)) * 0.34 + (rp.y / max(rl.y, 0.001)) * 0.50, 0.0, 1.0);
  vec3 rockA = mix(c1, c0, clamp(0.26 + 0.64 * sideLight, 0.0, 1.0));
  vec3 rockB = mix(c1 * 0.68, c0, 0.26 + 0.34 * h3);
  float facet = rp.y * 0.86 + rp.x * 0.46 + (h3 - 0.5) * 0.04;
  float upf = smoothstep(-0.012, 0.012, facet);
  vec3 rockCol = mix(rockB, rockA, upf);
  float rich = smoothstep(0.42, 0.72, h3);
  float hot = heat * (0.06 + 0.36 * upf * (0.35 + 0.55 * h1) + 0.22 * rich * upf);
  rockCol = mix(rockCol, c2, clamp(hot, 0.0, 0.60));
  rockCol = mix(rockCol, c2, EDGE * heat * 0.26 * smoothstep(-0.07, 0.0, dRock));

  vec3 seam = mix(c1 * 0.40, c2 * 0.56, clamp(heat * 0.70, 0.0, 0.75));
  vec3 col = mix(seam, rockCol, rockMask);
  return vec4(inked(col, dMound), moundCov);
}`,
});

/**
 * Warm bloom above the basket mouth. Soft styles get a radial halo with faint rays; flat styles get a solid
 * spiked crown of light that sits behind the heap and swells with heat.
 * c0: hot core, c1: outer glow, c2: inner tint.
 */
export const oreBloom = defineShape({
  name: 'ore-bloom',
  about: 'Warm halo or spiked crown of light over the ore heap that grows softer on soft styles and solid on flat ones.',
  params: { heat: 0.5, rays: 7 },
  glsl: `
vec4 shape(vec2 uv) {
  float heat = clamp(p_heat, 0.0, 1.0);
  float r = length(uv * vec2(1.0, 1.06));
  float ang = atan(uv.y, uv.x);
  float soft = step(0.2, EDGE);
  if (soft > 0.5) {
    float core = halo(max(r - 0.05, 0.0), 0.95);
    float lobes = 0.74 + 0.26 * cos(ang * p_rays + SEED * 6.2831853);
    float a = heat * clamp(core * (0.62 + 0.38 * lobes), 0.0, 1.0);
    vec3 col = mix(c1, c0, clamp(core * 1.15 - 0.10, 0.0, 1.0));
    float rayTint = clamp((lobes - 0.74) / 0.26, 0.0, 1.0) * (1.0 - core * 0.72);
    col = mix(col, c2, clamp(rayTint * 0.50 + halo(max(r - 0.36, 0.0), 0.34) * 0.18, 0.0, 0.55));
    return vec4(col, a);
  }
  float wave = pow(abs(cos(ang * p_rays * 0.5 + PLAY * 3.14159)), 2.0);
  float outer = 0.30 + 0.34 * heat + 0.22 * wave * (0.45 + 0.55 * heat);
  float d = r - outer;
  vec3 col = mix(c1, c0, clamp(1.0 - r / max(outer, 0.01), 0.0, 1.0));
  return vec4(inked(col, d), fill(d));
}`,
});

/**
 * Pool of light lying on the floor around the basket's foot. Soft styles get a fading pool; flat styles get a
 * solid stepped light puddle whose hot centre spreads with heat.
 * c0: pool hot light, c1: outer pool, c2: hot centre ring.
 */
export const oreFloor = defineShape({
  name: 'ore-floor-pool',
  about: 'Pool of light on the ground around the basket that fades softly on soft styles and is a stepped solid puddle on flat ones.',
  params: { heat: 0.5 },
  glsl: `
vec4 shape(vec2 uv) {
  float heat = clamp(p_heat, 0.0, 1.0);
  float r = length(uv);
  float soft = step(0.2, EDGE);
  if (soft > 0.5) {
    float x = clamp(1.0 - r, 0.0, 1.0);
    float a = heat * pow(x, 2.0) * (0.62 + 0.42 * heat);
    vec3 col = mix(c1, c0, smoothstep(0.0, 0.60, x));
    col = mix(col, c2, smoothstep(0.26, 0.86, x) * 0.88);
    return vec4(col, clamp(a, 0.0, 1.0));
  }
  float outer = 0.90;
  float ringAt = 0.74;
  float coreR = 0.24 + 0.38 * heat;
  float d = r - outer;
  float inRing = fillw(r - ringAt, 0.22) * fillw(ringAt - 0.12 - r, 0.22);
  float inCore = fillw(r - coreR, 0.35);
  vec3 col = mix(c1, c0, 0.70);
  col = mix(col, c2, inRing);
  col = mix(col, mix(c0, c2, 0.50), inCore);
  return vec4(inked(col, d), fill(d));
}`,
});

/**
 * A single faceted ore nugget for the flat stand-in of the falling 3D chunks.
 * c0: lit rock, c1: shaded rock, c2: glowing face.
 */
export const oreLump = defineShape({
  name: 'ore-lump',
  about: 'One angular ore nugget with a lit facet, a shaded facet and a glowing hot face.',
  params: { heat: 0.5 },
  glsl: `
vec4 shape(vec2 uv) {
  float heat = clamp(p_heat, 0.0, 1.0);
  vec2 p = rot2(SEED * 6.2831853) * uv;
  float corner = mix(0.62, 0.86, fract(SEED * 7.31));
  float d = max(max(abs(p.x) - 0.62, abs(p.y) - 0.58), (abs(p.x) + abs(p.y)) * 0.7071 - corner * 1.10);
  float up = smoothstep(-0.015, 0.015, p.y * 0.84 + p.x * 0.44);
  vec3 rock = mix(mix(c1, c0, 0.40), c0, up);
  float hot = smoothstep(0.10, 0.42, p.y * 0.62 - p.x * 0.48);
  rock = mix(rock, c2, clamp(heat * (0.30 + 0.50 * hot) * up, 0.0, 0.80));
  return vec4(inked(rock, d), fill(d));
}`,
});
