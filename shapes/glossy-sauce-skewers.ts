// A platter of glazed skewers, drawn in layout units (the quad half-size p_q is about one character wide):
// rounded pieces of food threaded on wooden sticks, a thick glossy sauce coat that clings to the top of each
// piece with hanging drips, and sauce bubbles swelling and popping on the glaze. The three shapes share the
// same row and chunk layout so the coat and bubbles sit exactly on the food.
import { defineShape } from '../core/define.ts';

const LAYOUT = `
float sdRound(vec2 p, vec2 b, float r) {
  vec2 q = abs(p) - b + r;
  return min(max(q.x, q.y), 0.0) + length(max(q, 0.0)) - r;
}
float smin(float a, float b, float k) {
  float h = clamp(0.5 + 0.5 * (b - a) / k, 0.0, 1.0);
  return mix(b, a, h) - k * h * (1.0 - h);
}
float crisp(float duv, float s) { return fillw(duv, s); }
float rowCy(float i) { return (i - (p_rows - 1.0) * 0.5) * 0.95; }
float rowOx(float i) { return (mod(i, 2.0) - 0.5) * 0.14; }
float rowAngle(float i) { return 0.24 + (i - (p_rows - 1.0) * 0.5) * 0.045; }
float chunkSp() { return 1.24 * p_len / max(p_pieces - 1.0, 1.0); }
float chunkCx(float i) { return -0.60 * p_len + i * chunkSp(); }
float chunkHw(float i) {
  float vary = 0.80 + 0.32 * hash21(vec2(p_seed * 9.1 + 1.0, i * 4.7 + 2.0));
  return min(chunkSp() * 0.44, 0.46 * p_csize) * vary;
}
float chunkHh(float i) {
  float h = hash21(vec2(i * 6.3 + 3.0, p_seed * 7.7 + 5.0));
  return (0.20 + 0.13 * h) * p_csize;
}
float chunkAng(float i) {
  return (hash21(vec2(i * 3.9 + 7.0, p_seed * 5.3 + 1.0)) - 0.5) * 0.42;
}
float chunkYo(float i) {
  return (hash21(vec2(i * 8.7 + 9.0, p_seed * 3.1 + 6.0)) - 0.5) * 0.08;
}
// Row-local coordinates: x along the skewer, y across it.
vec4 rowLocal(vec2 P) {
  // Pick the nearest angled stick, not a horizontal strip that cuts off the tips.
  vec4 nearest = vec4(0.0, 0.0, 1e5, 0.0);
  for (int row = 0; row < 4; row++) {
    float i = float(row);
    vec2 R = rot2(-rowAngle(i)) * (P - vec2(rowOx(i), rowCy(i)));
    if (i < p_rows && abs(R.y) < abs(nearest.z)) nearest = vec4(i, R, rowCy(i));
  }
  return nearest;
}
// Nearest food chunk on the row, testing its neighbours so slightly tilted pieces keep their edge.
float chunkSdf(vec2 R, float row, out vec2 cq, out float hw, out float hh, out float ci) {
  float sp = chunkSp();
  float base = clamp(floor((R.x + 0.60 * p_len) / sp + 0.5), 0.0, p_pieces - 1.0);
  float best = 1e5;
  ci = 0.0;
  cq = vec2(0.0);
  hw = 0.2;
  hh = 0.2;
  for (int k = -1; k <= 1; k++) {
    float slot = clamp(base + float(k), 0.0, p_pieces - 1.0);
    float i = slot + 5.0 * row;
    float w = chunkHw(i);
    float h = chunkHh(i);
    vec2 q = rot2(-chunkAng(i)) * (R - vec2(chunkCx(slot), chunkYo(i)));
    float roundness = mix(0.32, 0.92, hash21(vec2(i * 2.7 + 4.0, p_seed * 6.7 + 3.0)));
    float d = sdRound(q, vec2(w, h), min(w, h) * roundness);
    d += (vnoise(q * (2.8 / max(p_csize, 0.4)) + p_seed * 11.0 + i * 4.1) - 0.5) * 0.055 * p_csize;
    d += (vnoise(q * (6.4 / max(p_csize, 0.4)) + p_seed * 5.0 + i * 7.9) - 0.5) * 0.020 * p_csize;
    if (d < best) { best = d; cq = q; hw = w; hh = h; ci = i; }
  }
  return best;
}
`;

const SAUCE = `
// Height of the sauce's lower edge for a chunk, in its local coordinates.
float sauceEdgeAt(float x, float hw, float hh, float ci) {
  float u = x / max(hw, 1e-4);
  float wave = 0.075 * sin(u * 3.1 + ci * 1.7 + p_seed * 8.0) + 0.035 * sin(u * 6.7 + ci * 3.1 + p_seed * 5.0);
  return hh * (1.0 - 2.0 * p_coat) + wave * p_csize;
}
float sauceRegion(float ci, vec2 cq, float hw, float hh, float cd) {
  float edge = sauceEdgeAt(cq.x, hw, hh, ci);
  float body = edge - cq.y;
  float ha = hash21(vec2(ci * 5.1 + 3.0, p_seed * 9.0 + 1.0));
  float hb = hash21(vec2(ci * 7.3 + 5.0, p_seed * 4.0 + 2.0));
  float r1 = (0.080 + 0.045 * ha) * p_csize;
  float r2 = (0.055 + 0.035 * hb) * p_csize;
  float y1 = max(edge - (0.09 + 0.10 * hb) * p_csize, -hh - 0.12 * p_csize + r1);
  float y2 = max(edge - (0.06 + 0.07 * ha) * p_csize, -hh - 0.12 * p_csize + r2);
  vec2 d1 = vec2((ha - 0.5) * hw * 0.84, y1);
  vec2 d2 = vec2((0.5 - hb) * hw * 0.84, y2);
  float drop1 = length(cq - d1) - r1;
  float drop2 = length(cq - d2) - r2;
  float bodyD = smin(body, drop1, 0.065 * p_csize);
  bodyD = smin(bodyD, drop2, 0.055 * p_csize);
  // The glaze stays on the piece, and its lowest drips hang a little over the edge.
  return min(max(cd, bodyD), min(drop1, drop2));
}
`;

const BASE = { q: 2.4, rows: 3, pieces: 4, len: 2.15, csize: 1, seed: 0.5, mark: 1 };

/** Wooden sticks and seared food pieces. c0 the food body, c1 its seared shade, c2 the skewer wood. */
export const skewerFood = defineShape({
  name: 'glossy-skewer-food',
  about: 'A fan of wooden skewers threaded with rounded pieces of food, seared and shaded; c0 food, c1 shade, c2 stick.',
  params: BASE,
  thin: '',
  glsl: `${LAYOUT}
vec4 shape(vec2 uv) {
  vec2 P = uv * p_q;
  vec4 RL = rowLocal(P);
  vec2 R = RL.yz;
  vec2 cq;
  float ci, hw, hh;
  float cd = chunkSdf(R, RL.x, cq, hw, hh, ci);

  float halfLen = 1.03 * p_len;
  float shaft = sdRound(R - vec2(0.01 * p_len, 0.0), vec2(halfLen, 0.052), 0.032);
  vec2 tq = R - vec2(1.04 * p_len, 0.0);
  float tipLen = 0.07 * p_len;
  float cone = max(abs(tq.y) - 0.052 * clamp(1.0 - tq.x / tipLen, 0.0, 1.0), max(-tq.x, tq.x - tipLen));
  float sd = min(shaft, cone);
  float grain = 0.5 + 0.5 * sin(R.x * (22.0 / max(p_len, 1.0)) + R.y * 60.0 + p_seed * 20.0);
  vec3 wood = mix(c2, c2 * 0.55, grain * 0.42);
  wood = mix(wood, c0, 0.42 * smoothstep(-0.035, 0.045, R.y));

  float lum = clamp(0.45 + 0.55 * cq.y / max(hh, 1e-4), 0.0, 1.0);
  float mottle = vnoise(cq * (4.0 / max(p_csize, 0.4)) + p_seed * 8.0 + ci * 3.3);
  vec3 food = mix(c1, c0, clamp(0.36 + 0.64 * lum + 0.30 * (mottle - 0.5), 0.0, 1.0));
  float sear = smoothstep(0.42, 0.86, sin((cq.x * 0.9 + cq.y * 0.7) * (16.0 / max(p_csize, 0.4)) + ci * 1.9 + p_seed * 5.0));
  food = mix(food, c1 * 0.55, sear * 0.55);
  float rim = 1.0 - clamp(-cd / (0.15 * p_csize), 0.0, 1.0);
  food = mix(food, c1, 0.26 * rim);

  float d = min(cd, sd);
  float duv = d / p_q;
  // A thin line keeps its wood: only the chunky pieces take the full ink outline.
  vec3 col = cd < sd ? inked(food, (cd / p_q) * 1.6) : inked(wood, (sd / p_q) * 4.6);
  return vec4(col, crisp(duv, 0.10));
}`,
});

/** Thick glossy glaze coating the top of each piece, with drips, a moving sheen and specular streaks. */
export const sauceCoat = defineShape({
  name: 'glossy-skewer-sauce',
  about: 'A glossy sauce coat with hanging drips, a moving sheen and bright reflections; c0 the sauce, c1 deep shade, c2 highlights.',
  params: { ...BASE, coat: 0.72, gloss: 1, sheen: 1 },
  thin: '',
  glsl: `${LAYOUT}${SAUCE}
vec4 shape(vec2 uv) {
  vec2 P = uv * p_q;
  vec4 RL = rowLocal(P);
  vec2 R = RL.yz;
  vec2 cq;
  float ci, hw, hh;
  float cd = chunkSdf(R, RL.x, cq, hw, hh, ci);
  float reg = sauceRegion(ci, cq, hw, hh, cd);
  float sd = max(cd, reg);
  float duv = sd / p_q;

  float edge = sauceEdgeAt(cq.x, hw, hh, ci);
  float span = max(hh - edge, 0.2 * hh);
  float depth = clamp((hh - cq.y) / span, 0.0, 1.0);
  vec2 flow = vec2(cos(U * 6.2831853), sin(U * 6.2831853));
  float swirl = vnoise(cq * (5.5 / max(p_csize, 0.4)) + p_seed * 14.0 + ci * 6.2 + flow * 0.32);
  vec3 sauce = c0 * mix(1.12, 0.56, depth);
  sauce = mix(sauce, c0 * 0.48, 0.30 * swirl * (0.35 + 0.65 * depth));
  sauce = mix(sauce, c1, 0.10 + 0.20 * (1.0 - depth) + 0.28 * smoothstep(0.82, 1.0, depth));

  float waves = U * 6.2831853 * max(1.0, floor(p_sheen + 0.5));
  float sheen = pow(0.5 + 0.5 * sin(cq.x / max(hw, 1e-4) * 2.2 + ci * 2.1 + p_seed * 9.0 - waves), 3.0);
  sauce = mix(sauce, c2, sheen * 0.26 * p_gloss);
  // A darker wet meniscus where the glaze meets the food.
  sauce = mix(sauce, c0 * 0.44, smoothstep(-0.055 * p_csize, -0.003 * p_csize, reg) * 0.34);

  float yLine = hh * (0.34 + 0.16 * hash21(vec2(ci * 4.1, p_seed * 8.0))) + 0.075 * p_csize * sin(cq.x / max(hw, 1e-4) * 2.3 + ci * 1.3 + p_seed * 5.0);
  float dash = smoothstep(-0.2, 0.3, sin(cq.x / max(hw, 1e-4) * 4.8 + ci * 2.0 + p_seed * 7.0 + waves));
  float hi1 = crisp((abs(cq.y - yLine) - 0.032 * p_csize) / p_q, 0.05) * dash;
  vec2 hp = vec2(-0.42 * hw, hh * 0.55);
  float hi2 = crisp((length((cq - hp) * vec2(1.0, 1.25)) - 0.055 * p_csize) / p_q, 0.05);
  float mask = crisp((sd + 0.012 * p_csize) / p_q, 0.06) * crisp((cd + 0.022 * p_csize) / p_q, 0.06);
  vec3 col = mix(sauce, c2, clamp((hi1 * 0.88 + hi2 * 0.95) * p_gloss, 0.0, 1.0) * mask);
  col = inked(col, duv * 1.7);
  return vec4(col, crisp(duv, 0.09));
}`,
});

/** Round bubbles and pop rings on the glaze. */
export const sauceBubbles = defineShape({
  name: 'glossy-skewer-bubbles',
  about: 'Sauce bubbles swelling and popping on the glaze with a bright crown and a ring; c0 bubble, c1 deep tint, c2 highlight.',
  params: { ...BASE, coat: 0.72, bubbles: 2, bsize: 1, tempo: 2, gloss: 1 },
  thin: '',
  glsl: `${LAYOUT}${SAUCE}
vec4 over(vec4 top, vec4 under) {
  float a = top.a + under.a * (1.0 - top.a);
  vec3 c = a > 0.0001 ? (top.rgb * top.a + under.rgb * under.a * (1.0 - top.a)) / a : top.rgb;
  return vec4(c, a);
}
vec4 shape(vec2 uv) {
  vec2 P = uv * p_q;
  vec4 RL = rowLocal(P);
  vec2 R = RL.yz;
  vec2 cq;
  float ci, hw, hh;
  float cd = chunkSdf(R, RL.x, cq, hw, hh, ci);
  float cycles = max(1.0, floor(p_tempo + 0.5));
  float count = clamp(floor(p_bubbles + 0.5), 1.0, 4.0);
  vec4 res = vec4(c0, 0.0);
  for (int k = 0; k < 4; k++) {
    float fk = float(k);
    float isOn = step(fk, count - 0.5);
    float hid = ci * 13.7 + fk * 5.3 + p_seed * 19.0;
    float h1 = hash21(vec2(hid, 1.7));
    float h2 = hash21(vec2(hid, 4.3));
    float h3 = hash21(vec2(hid, 7.1));
    float h4 = hash21(vec2(hid, 2.9));
    float bx = ((fk + 0.5 + 0.32 * (h1 - 0.5)) / count - 0.5) * hw * 1.48;
    float edge = sauceEdgeAt(bx, hw, hh, ci);
    vec2 ctr = vec2(bx, mix(-0.10, 0.46, h2) * hh);
    ctr.y = min(max(ctr.y, edge + 0.085 * p_csize), hh * 0.72);
    ctr.x += 0.018 * p_csize * sin(6.2831853 * U + hid);
    ctr.y += 0.010 * p_csize * sin(12.5663706 * U + hid * 2.0);

    float life = fract(U * cycles + fract(h3 + fk * 0.43));
    float grow = smoothstep(0.0, 0.58, life);
    float popped = smoothstep(0.80, 0.865, life);
    float rBase = min(hw * min(0.56, 0.89 / count), (0.088 + 0.065 * h4) * p_csize * p_bsize * (1.25 / pow(count, 0.34)));
    float r = rBase * grow * (1.0 - popped);
    float vis = isOn * step(0.002, r);

    vec2 bq = cq - ctr;
    float bd = max(length(bq) - r, cd + 0.006 * p_csize);
    float buv = bd / p_q;
    float crown = clamp(0.5 + 0.5 * bq.y / max(r, 1e-4), 0.0, 1.0);
    vec3 bcol = mix(c0 * 0.60, mix(c0, c2, 0.46), crown);
    bcol = mix(bcol, c1, 0.12 * (1.0 - crown));
    float brim = smoothstep(0.62, 0.98, length(bq) / max(r, 1e-4));
    bcol = mix(bcol, c0 * 0.45, brim * 0.40);
    float arcD = abs(length(bq) - r * 0.78) - r * 0.085;
    float arcMask = step(0.05, bq.y / max(r, 1e-4)) * step(abs(bq.x), r * 0.62);
    bcol = mix(bcol, c2, crisp(arcD / p_q, 0.05) * arcMask * 0.78 * p_gloss);
    vec2 sp = bq - vec2(-0.36 * r, 0.34 * r);
    float spD = length(sp * vec2(1.0, 1.25)) - r * 0.19;
    bcol = mix(bcol, c2, crisp(spD / p_q, 0.05) * 0.92 * p_gloss);
    bcol = inked(bcol, buv * 2.4);
    res = over(vec4(bcol, crisp(buv, 0.07) * vis), res);

    float rt = clamp((life - 0.79) / 0.17, 0.0, 1.0);
    float ringOn = isOn * step(0.001, rt) * step(rt, 0.78);
    float ringR = rBase * (0.95 + 1.05 * rt);
    float ringW = rBase * 0.20 * (1.0 - rt);
    float rd = max(abs(length(bq) - ringR) - ringW, cd + 0.006 * p_csize);
    vec3 rcol = inked(mix(c0, c2, 0.35), (rd / p_q) * 2.2);
    res = over(vec4(rcol, crisp(rd / p_q, 0.06) * ringOn), res);
  }
  return res;
}`,
});
