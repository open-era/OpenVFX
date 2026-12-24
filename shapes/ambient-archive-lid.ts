// The painted faces of an archive box sliding open: the front of the archive box, the sliding tray lid, the row of
// archive binders inside and the light rising out of the opened box. Colours come only from c0, c1 and c2. Each solid
// face has an empty `inset` margin at the quad edge so its soft edge never touches the quad border.
import { defineShape } from '../core/define.ts';

const BOX2 = `float box2(vec2 p, vec2 b, float r) {
  vec2 q = abs(p) - b + r;
  return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - r;
}`;

/**
 * The front elevation of the archive box: a planked wooden body (c0 primary and c1 secondary boards), brass corner
 * guards with a rivet, a brass label holder (c2 accent) with a ruled paper label and a finger pull slot. `planks` is
 * the number of horizontal boards; `inset` is the share of the quad left empty at its border.
 */
export const archiveBox = defineShape({
  name: 'archive-box',
  about: 'The front of a planked archive box with brass corner guards, a ruled label plate and a finger pull: c0 boards, c1 seams, c2 brass.',
  params: { planks: 4, inset: 0.1 },
  glsl: `${BOX2}
vec4 shape(vec2 uv) {
  vec2 p = uv * SIZE;
  vec2 b = SIZE * (1.0 - p_inset);
  float body = box2(p, b, 0.0);
  float hw = max(b.x, 1e-4), hh = max(b.y, 1e-4);
  float rows = max(2.0, floor(p_planks + 0.5));
  float rowH = 2.0 * hh / rows;
  float ry = (p.y + hh) / rowH;
  float row = floor(ry);
  float fy = fract(ry);
  vec3 col = mod(row, 2.0) < 0.5 ? mix(c0, c1, 0.22) : mix(c1, c0, 0.26);
  // seam between two boards
  float seam = min(fy, 1.0 - fy) * rowH;
  if (seam < 0.011 * hh) col = mix(c1, c0, 0.06);
  // top rail and bottom skirt bands
  float railH = hh * 0.14;
  float skirtH = hh * 0.10;
  if (p.y > hh - railH) col = mix(c1, c0, 0.36);
  if (p.y < -hh + skirtH) col = mix(c1, c0, 0.28);
  // thin brass strip along the top edge
  if (p.y > hh - hh * 0.036) col = c2;
  // brass corner guards with a rivet
  vec2 q = abs(p);
  float cw = hw * 0.14, ch = hh * 0.24;
  vec2 cc = vec2(hw - cw * 0.5, hh - ch * 0.5);
  float dGuard = box2(q - cc, vec2(cw * 0.5, ch * 0.5), 0.0);
  if (dGuard < 0.0) {
    col = c2;
    float riv = length(q - cc) - min(cw, ch) * 0.17;
    if (riv < 0.0) col = mix(c2, c1, 0.68);
  }
  // brass label holder with a paper label and three ruled lines
  vec2 lp = p - vec2(0.0, hh * 0.08);
  float dPlate = box2(lp, vec2(hw * 0.48, hh * 0.34), hh * 0.07);
  if (dPlate < 0.0) {
    col = c2;
    float dPaper = box2(lp, vec2(hw * 0.40, hh * 0.26), hh * 0.05);
    if (dPaper < 0.0) {
      col = mix(c0, c1, 0.50);
      float t = hh * 0.028;
      float ln1 = max(abs(lp.x) - hw * 0.31, abs(lp.y - hh * 0.12) - t);
      float ln2 = max(abs(lp.x) - hw * 0.24, abs(lp.y) - t);
      float ln3 = max(abs(lp.x + hw * 0.05) - hw * 0.18, abs(lp.y + hh * 0.12) - t);
      if (min(min(ln1, ln2), ln3) < 0.0) col = mix(c1, c0, 0.04);
    }
  }
  // finger pull slot with a brass rim below the plate
  float dSlot = box2(p - vec2(0.0, -hh * 0.56), vec2(hw * 0.24, hh * 0.075), hh * 0.06);
  if (dSlot < 0.0) col = mix(c1, c0, 0.04);
  float dRim = abs(dSlot + hh * 0.034) - hh * 0.024;
  if (dSlot > 0.0 && dRim < 0.0) col = c2;
  return vec4(inked(col, body), fillw(body, 0.3));
}`,
});

/**
 * The front edge of the sliding tray lid: the wooden edge of the top panel (c0) with a brass trim line, and the
 * hanging strapped rim below it (c1) with brass straps and end caps (c2). `panel` is the top panel's share of the
 * total height (0.05 to 0.9); `inset` is the share of the quad left empty at its border.
 */
export const archiveLid = defineShape({
  name: 'archive-lid',
  about: 'The front edge of a sliding tray lid: wood panel edge with brass trim above, strapped hanging rim with brass end caps below.',
  params: { panel: 0.35, inset: 0.1 },
  glsl: `${BOX2}
vec4 shape(vec2 uv) {
  vec2 p = uv * SIZE;
  vec2 b = SIZE * (1.0 - p_inset);
  float body = box2(p, b, 0.0);
  float hw = max(b.x, 1e-4), hh = max(b.y, 1e-4);
  float yb = (p.y + hh) / (2.0 * hh);
  float panel = clamp(p_panel, 0.05, 0.9);
  vec3 col;
  if (yb > 1.0 - panel) {
    // edge of the top panel: a wooden board with a brass trim along its underside
    col = mix(c0, c1, 0.24);
    float grain = fract(yb * 22.0);
    if (grain < 0.16) col = mix(col, c1, 0.5);
    if (yb < 1.0 - panel + panel * 0.26) col = c2;
  } else {
    // hanging rim: darker strapped wood with brass straps and end caps
    col = mix(c1, c0, 0.30);
    float seam = abs(fract(p.x / hw * 2.5 + 0.5) - 0.5);
    if (seam < 0.016) col = mix(c1, c0, 0.05);
    float strap = abs(abs(p.x) - hw * 0.56);
    if (strap < hw * 0.065) col = c2;
    if (abs(p.x) > hw - hw * 0.10) col = c2;
    // lower lip
    if (yb < 0.14) col = mix(col, c1, 0.35);
  }
  return vec4(inked(col, body), fillw(body, 0.3));
}`,
});

/**
 * The front row of archive binders standing inside the box: `count` upright volumes in turn of primary (c0),
 * secondary (c1) and accent (c2), each inked along its own edges with a contrasting label band (c2 or c0), ruled
 * lines, a board edge at the top and shaded spine edges. `gap` is the share of a slot taken by the seam (0 to 0.4);
 * `inset` is the share of the quad left empty at its border.
 */
export const archiveRecords = defineShape({
  name: 'archive-records',
  about: 'A row of upright archive binders: alternating primary, secondary and accent spines, inked at the edges with label bands and ruled lines.',
  params: { count: 5, gap: 0.12, inset: 0.1 },
  glsl: `${BOX2}
vec4 shape(vec2 uv) {
  vec2 p = uv * SIZE;
  vec2 b = SIZE * (1.0 - p_inset);
  float body = box2(p, b, 0.0);
  float n = max(1.0, floor(p_count + 0.5));
  float pitch = 2.0 * b.x / n;
  float gap = pitch * clamp(p_gap, 0.0, 0.4);
  float bookW = max(0.01, pitch - gap);
  float x0 = p.x + b.x;
  float fi = clamp(floor(x0 / pitch), 0.0, n - 1.0);
  float lx = x0 - fi * pitch;
  float yb = (p.y + b.y) / (2.0 * max(b.y, 1e-4));
  vec3 col = mix(c1, c0, 0.08);
  float dBook;
  if (lx >= 0.0 && lx <= bookW) {
    dBook = max(-lx, lx - bookW);
    float m = mod(fi, 3.0);
    col = m < 0.5 ? c0 : (m < 1.5 ? c1 : c2);
    // contrasting spine label band with ruled lines
    if (yb > 0.54 && yb < 0.74) {
      col = m > 1.5 ? c0 : c2;
      float ln = min(abs(yb - 0.60), abs(yb - 0.68));
      if (ln < 0.020 && abs(lx - bookW * 0.5) < bookW * 0.30) col = m > 1.5 ? mix(c0, c1, 0.55) : mix(c2, c1, 0.65);
    }
    // top board edge
    if (yb > 0.925) col = mix(c0, c1, 0.42);
    // shaded spine edges
    if (lx < bookW * 0.08 || lx > bookW * 0.92) col = mix(col, c1, 0.45);
  } else {
    dBook = lx - bookW;
  }
  float dAll = max(dBook, abs(p.y) - b.y);
  col = inked(col, dAll);
  return vec4(col, fillw(body, 0.3));
}`,
});

/**
 * Light rising out of the opened archive: a fan of five tapered shafts of different heights that start as points at
 * the bottom edge of the quad and taper to points at their tips, swaying slightly over T. Hot core (c0) at the
 * opening through primary (c1) to accent (c2) at the tips. The quad's bottom edge sits on the box rim.
 */
export const archiveGlow = defineShape({
  name: 'archive-glow',
  about: 'Five tapered shafts of light of different heights fanning up from the base of the quad, c0 at the opening through c1 to c2 at the tips.',
  params: {},
  glsl: `vec4 shape(vec2 uv) {
  vec2 p = uv * SIZE;
  float hh = max(SIZE.y, 1e-4);
  float hw = max(SIZE.x, 1e-4);
  float t = (p.y + hh) / (2.0 * hh);
  float inside = step(0.02, t) * step(t, 1.0);
  float tc = clamp(t, 0.0, 1.0);
  float dmin = 10.0;
  for (int k = 0; k < 5; k++) {
    float j = float(k) - 2.0;
    float len = clamp(0.72 + 0.28 * cos(j * 0.85) + 0.05 * sin(j * 2.1), 0.4, 1.0);
    float tl = tc / len;
    float ok = step(tc, len);
    float xc = j * hw * (0.10 + 0.24 * tc) + hw * 0.035 * sin(j * 1.7 + tc * 1.3) + hw * 0.012 * sin(T * 1.4 + j * 1.9);
    float w = hw * (0.045 + 0.16 * tl) * pow(max(0.0, 1.0 - tl), 0.75) * smoothstep(0.02, 0.10, tc);
    float d = abs(p.x - xc) - w;
    dmin = min(dmin, d + (1.0 - ok) * 10.0);
  }
  vec3 col = mix(c1, c0, 1.0 - smoothstep(0.0, 0.35, tc));
  col = mix(col, c2, smoothstep(0.30, 0.72, tc));
  return vec4(col, fillw(dmin, 0.5) * inside);
}`,
});
