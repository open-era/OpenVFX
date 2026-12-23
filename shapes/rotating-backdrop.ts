// The rotating backdrop reveal's shapes (ambient.rotating-backdrop): a ray-cast room in perspective, a scenery
// panel that pivots about a vertical hinge at the opening's left edge, a light pool on the floor and a light veil
// that stands in for the volume layer. All four share one stage: a pinhole camera at z = +9 (focal 9, so the opening
// at z = 0 is one unit per effect unit) looking down -z at a box AW wide and AH tall; the opening spans x in
// [-AW, AW] and y in [-AH, AH] in stage coordinates.
import { defineShape } from '../core/define.ts';

/** The shared stage helpers, in uv units (the quad is 2 high). */
const STAGE = `
const float RB_AW = 2.6;
const float RB_AH = 1.6;
const float RB_CAM = 9.0;
const float RB_DEPTH = 5.2;
float rbFlat() { return 1.0 - smoothstep(0.1, 0.25, EDGE); }
/** One-pixel-ish edge coverage from a signed margin (negative inside) in local stage units. Hard in flat themes. */
float rbCover(float margin, float fw) {
  float soft = clamp(margin / max(fw, 1e-4) + 0.5, 0.0, 1.0);
  return mix(soft, step(0.0, margin), rbFlat());
}
float rbBand(float x, float a, float b, float fw) { return rbCover(x - a, fw) * rbCover(b - x, fw); }
float rbHalo(float d, float r) {
  float x = clamp(1.0 - d / max(r, 1e-4), 0.0, 1.0);
  return x * x * (3.0 - 2.0 * x) * x;
}
float rbSeg(vec2 p, vec2 a, vec2 b) {
  vec2 pa = p - a, ba = b - a;
  float h = clamp(dot(pa, ba) / max(dot(ba, ba), 1e-5), 0.0, 1.0);
  return length(pa - ba * h);
}
vec2 rbSlab(float a0, float a1, float lo, float hi) {
  if (abs(a1) < 1e-6) {
    if (a0 >= lo && a0 <= hi) return vec2(-1e9, 1e9);
    return vec2(1e9, -1e9);
  }
  float t1 = (lo - a0) / a1;
  float t2 = (hi - a0) / a1;
  return vec2(min(t1, t2), max(t1, t2));
}
`;

/**
 * The new room revealed behind the backdrop: a moonlit room in true perspective, with an arched window, curtains, a
 * potted plant, a hanging pendant lamp and a light pool on a tiled floor. c0 is the upper wall, c1 the floor, wainscot
 * and curtains, c2 the window sky, moon and lamp light. Parameters: window size, plant size, lamp size, glow of the
 * room light, seed for the decor layout and lit (how far it has woken as the panel opens). The quad covers the room's
 * opening exactly.
 */
export const roomStage = defineShape({
  name: 'room-stage',
  about: 'A moonlit room in true perspective: arched window with crescent moon, curtains, plant, tiled floor light pool and a hanging lamp.',
  params: { window: 1, plant: 1, lamp: 1, glow: 1, seed: 0.5, lit: 1 },
  glsl: `${STAGE}
vec4 shape(vec2 uv) {
  float fw = RB_AW * max(max(fwidth(uv.x), fwidth(uv.y)), PIXEL);
  float rbFl = rbFlat();
  vec2 st = uv * vec2(2.8, 1.74);
  float insideA = rbCover(min(RB_AW - abs(st.x), RB_AH - abs(st.y)), fw);
  float tBack = 1.0 + RB_DEPTH / RB_CAM;
  float tSide = RB_AW / max(abs(st.x), 1e-4);
  float tUp = RB_AH / max(abs(st.y), 1e-4);
  float tHit = min(tBack, min(tSide, tUp));
  float Px = st.x * tHit;
  float Py = st.y * tHit;
  float Pz = RB_CAM * (1.0 - tHit);
  bool backWall = (tBack <= tSide + 1e-4) && (tBack <= tUp + 1e-4);
  bool sideWall = !backWall && (tSide < tUp);
  bool ceiling = !backWall && !sideWall && (st.y > 0.0);
  float seed = p_seed;
  float ws = p_window;
  float X0 = 0.35 + (seed - 0.5) * 0.5;
  float wr = 1.02 * ws;
  float Ybot = -1.08;
  float Ys = 0.02;
  float lit = clamp(p_lit, 0.0, 1.0);
  float glow = clamp(p_glow, 0.0, 1.6);
  vec3 col = mix(c0, c1, 0.3);
  if (backWall) {
    float X = Px;
    float Y = Py;
    vec3 wall = mix(c0, c2, 0.15 + 0.14 * smoothstep(-1.6, 1.6, Y));
    wall = mix(wall, mix(c1, c2, 0.3), rbBand(Y, 1.4, 1.5, fw) * 0.9);
    float railY = -0.78;
    float wains = rbCover(railY - Y, fw);
    float grooveD = abs(fract(X / 0.56 + 0.5) - 0.5) * 0.56;
    float groove = rbCover(0.022 - grooveD, fw);
    vec3 wcol = mix(c1, c0, 0.28);
    wcol = mix(wcol, mix(c1, c0, 0.05), groove * 0.8);
    wall = mix(wall, wcol, wains);
    wall = mix(wall, mix(c2, c1, 0.25), rbBand(Y, railY - 0.09, railY, fw) * 0.9);
    // arched window
    float cx = X - X0;
    float cyMid = (Ybot + Ys) * 0.5;
    float hh = (Ys - Ybot) * 0.5;
    float dRect = max(abs(cx) - wr, abs(Y - cyMid) - hh);
    float dCirc = length(vec2(cx, Y - Ys)) - wr;
    float dWin = min(dRect, dCirc);
    float inside = rbCover(-dWin, fw);
    float vt = clamp((Y - Ybot) / max(Ys + wr - Ybot, 0.1), 0.0, 1.0);
    vec3 sky = mix(mix(c2, c0, 0.72), mix(c2, c0, 0.36), smoothstep(0.15, 0.9, vt));
    sky = mix(sky, mix(c1, c0, 0.45), (1.0 - lit) * 0.45);
    // stars
    vec2 sg = vec2(X, Y) * 6.5;
    vec2 sc = floor(sg);
    vec2 sf = fract(sg) - 0.5;
    float srnd = hash21(sc + seed * 7.0 + 3.0);
    vec2 soff = (vec2(hash21(sc + 1.7), hash21(sc + 9.1)) - 0.5) * 0.45;
    float sstar = step(0.62, srnd) * rbCover(0.075 - length(sf - soff), fw * 6.5);
    float twk = 0.6 + 0.4 * sin(T * 2.1 + srnd * 31.0);
    sky = mix(sky, c2, sstar * twk);
    // crescent moon with an ink outline in flat themes
    float mx = X0 + (seed - 0.5) * 0.5 * wr;
    float my = Ys + 0.44 * wr + 0.1;
    float mr = 0.34 * wr;
    float dMoon = length(vec2(X - mx, Y - my)) - mr;
    float dCut = length(vec2(X - mx - 0.38 * mr, Y - my + 0.2 * mr)) - 0.84 * mr;
    float dCres = max(dMoon, -dCut);
    float moon = rbCover(-dCres, fw);
    vec3 moonCol = inked(c2, dCres / RB_AH);
    sky = mix(sky, moonCol, moon);
    sky = mix(sky, c2, (1.0 - rbFl) * 0.45 * rbHalo(max(dMoon, 0.0), mr * 2.6));
    // mullions
    float barW = max(0.042, 0.052 * wr);
    float dBar = min(abs(cx) - barW, abs(Y + 0.26) - barW * 0.82);
    float bars = rbCover(-dBar, fw) * inside;
    vec3 frameCol = mix(c1, c0, 0.35);
    vec3 winCol = mix(sky, frameCol, bars);
    col = wall;
    col = mix(col, frameCol, rbCover(dWin - 0.115, fw) * (1.0 - inside));
    col = mix(col, winCol, inside);
    col = mix(col, mix(c2, c1, 0.35), rbCover(0.028 - abs(dWin + 0.02), fw) * 0.8);
    // sill
    float dSill = max(abs(cx) - (wr + 0.2), abs(Y - (Ybot - 0.075)) - 0.075);
    col = mix(col, mix(c1, c0, 0.35), rbCover(-dSill, fw));
    col = mix(col, mix(c2, c1, 0.45), rbBand(Y, Ybot - 0.035, Ybot + 0.005, fw) * rbCover(wr + 0.2 - abs(cx), fw) * 0.8);
    // curtains
    float cTop = Ys + wr * 0.78;
    float cBot = Ybot - 0.1;
    float cyc = (cTop + cBot) * 0.5;
    float chh = (cTop - cBot) * 0.5;
    float dCur = min(
      max(abs(X - (X0 - wr - 0.26)) - 0.36, abs(Y - cyc) - chh),
      max(abs(X - (X0 + wr + 0.26)) - 0.36, abs(Y - cyc) - chh)
    );
    float cur = rbCover(-dCur, fw);
    float fold = 0.5 + 0.5 * sin((X - X0) * 15.0 + sin(Y * 1.4 + T * 0.35 + seed * 6.0) * 0.7);
    vec3 curCol = mix(mix(c1, c0, 0.12), mix(c1, c2, 0.45), fold * 0.9);
    curCol = inked(curCol, dCur / RB_AH);
    col = mix(col, curCol, cur);
  } else if (sideWall) {
    float Y = Py;
    float Z = Pz;
    float side = st.x < 0.0 ? -1.0 : 1.0;
    vec3 wall = mix(c0, c2, 0.14 + 0.14 * smoothstep(-2.6, 0.0, -Z));
    float railY = -0.78;
    float wains = rbCover(railY - Y, fw);
    float grooveD = abs(fract(Z / 0.56 + 0.5) - 0.5) * 0.56;
    float groove = rbCover(0.022 - grooveD, fw);
    vec3 wcol = mix(c1, c0, 0.28);
    wcol = mix(wcol, mix(c1, c0, 0.05), groove * 0.8);
    wall = mix(wall, wcol, wains);
    wall = mix(wall, mix(c2, c1, 0.25), rbBand(Y, railY - 0.09, railY, fw) * 0.9);
    wall = mix(wall, mix(c1, c2, 0.3), rbBand(Y, 1.4, 1.5, fw) * 0.9);
    if (side > 0.0) {
      float zc = -3.15;
      float dW = max(abs(Z - zc) - 0.62, abs(Y - 0.05) - 0.78);
      float inside = rbCover(-dW, fw);
      vec3 sky = mix(mix(c2, c0, 0.62), mix(c2, c0, 0.32), smoothstep(-0.7, 0.8, Y));
      sky = mix(sky, mix(c1, c0, 0.45), (1.0 - lit) * 0.45);
      float dBar = min(abs(Z - zc) - 0.045, abs(Y - 0.05) - 0.045);
      float bars = rbCover(-dBar, fw) * inside;
      sky = mix(sky, mix(c1, c0, 0.35), bars);
      wall = mix(wall, mix(c1, c0, 0.35), rbCover(dW - 0.1, fw) * (1.0 - inside));
      wall = mix(wall, sky, inside);
      wall = mix(wall, mix(c2, c1, 0.35), rbCover(0.026 - abs(dW + 0.015), fw) * 0.8);
    } else {
      vec2 pc = vec2(Z + 3.2, Y - 0.3);
      float dF = max(abs(pc.x) - 0.72, abs(pc.y) - 0.55);
      float inside = rbCover(-dF, fw);
      vec3 canvas = mix(mix(c2, c0, 0.35), mix(c1, c0, 0.35), (1.0 - smoothstep(-0.35, 0.45, pc.y)));
      float hill = pc.y - (-0.22 + 0.22 * sin(pc.x * 3.1 + 1.2) + 0.1 * sin(pc.x * 7.3));
      canvas = mix(canvas, mix(c1, c0, 0.15), rbCover(hill, fw) * 0.85);
      float sun = rbCover(0.12 - length(vec2(pc.x - 0.26, pc.y - 0.2)), fw);
      canvas = mix(canvas, mix(c2, c1, 0.25), sun);
      vec3 frameC = mix(c1, c0, 0.25);
      vec3 picC = mix(frameC, canvas, inside);
      float dOuter = dF - 0.085;
      float picCov = rbCover(-dOuter, fw);
      picC = inked(picC, dOuter / RB_AH);
      wall = mix(wall, picC, picCov);
    }
    col = wall;
  } else if (ceiling) {
    float X = Px;
    float Z = Pz;
    vec3 cc = mix(c1, c0, 0.2);
    float bd = abs(fract(X / 1.3 + 0.5) - 0.5) * 1.3;
    cc = mix(cc, mix(c1, c0, 0.45), rbCover(0.075 - bd, fw) * 0.8);
    float pd = abs(fract(Z / 0.7 + 0.5) - 0.5) * 0.7;
    cc = mix(cc, mix(c1, c0, 0.4), rbCover(0.02 - pd, fw) * 0.4);
    col = cc;
  } else {
    // floor in perspective: a strong checker, then the moonlight pool
    float X = Px;
    float Z = Pz;
    float tsz = 0.86;
    vec2 g = vec2(X, Z) / tsz;
    vec2 cell = floor(g);
    float chk = mod(cell.x + cell.y, 2.0);
    vec3 tileA = mix(c1, c2, 0.35);
    vec3 tileB = mix(c0, c1, 0.55);
    vec3 floorCol = mix(tileA, tileB, chk);
    vec2 gf = abs(fract(g + 0.5) - 0.5) * tsz;
    float grout = rbCover(0.034 - min(gf.x, gf.y), fw);
    floorCol = mix(floorCol, mix(c1, c0, 0.12), grout * 0.8);
    floorCol = mix(floorCol, mix(c1, c0, 0.2), 0.25 * smoothstep(-1.0, 0.0, Z));
    // moonlight pool cast from the arched window
    float lx = X0 + 0.22;
    float lz = -2.15;
    float pd = length(vec2((X - lx) / max(wr * 1.45, 0.1), (Z - lz) / 1.35));
    float pool = mix((1.0 - smoothstep(0.35, 1.0, pd)), step(pd, 0.94), rbFl);
    float light = pool * lit * clamp(glow, 0.0, 1.6);
    floorCol = mix(floorCol, c2, clamp(light * 0.72, 0.0, 0.88));
    float sh = min(abs(X - lx), abs(Z - lz - 0.05) * 0.9);
    float shCov = rbCover(0.07 - sh, fw) * pool;
    floorCol = mix(floorCol, mix(c1, c0, 0.35), shCov * 0.65);
    col = floorCol;
  }
  // potted plant standing on the floor near the back-right corner
  float tP = 1.0 + 4.15 / RB_CAM;
  vec2 pp = st * tP;
  float inFrontP = step(tP - 0.004, tHit);
  float ps = p_plant;
  float ppx = pp.x - 1.78;
  float pBase = -1.6;
  float potH = 0.46 * ps;
  float potY = clamp((pp.y - pBase) / max(potH, 0.05), 0.0, 1.0);
  float potHW = ps * (0.16 + 0.11 * potY);
  float dPot = max(abs(ppx) - potHW, max(pBase - pp.y, pp.y - (pBase + potH)));
  vec2 stemA = vec2(1.78, pBase + potH * 0.95);
  float dLeaf = 1e3;
  float dStem = 1e3;
  vec3 leafPick = mix(c0, c1, 0.4);
  for (int i = 0; i < 5; i++) {
    float fi = float(i);
    float a = 1.0 + fi * 0.48 + (seed - 0.5) * 0.6;
    vec2 d = vec2(cos(a), sin(a));
    float reach = ps * (0.55 + 0.14 * mod(fi, 2.0));
    vec2 lp = pp - (stemA + d * reach * 0.62);
    float along = dot(lp, d);
    float across = dot(lp, vec2(-d.y, d.x));
    float ra = 0.36 * ps;
    float rc = 0.15 * ps;
    float dl = (length(vec2(along / ra, across / rc)) - 1.0) * rc;
    if (dl < dLeaf) {
      dLeaf = dl;
      leafPick = mix(mix(c0, c1, 0.42), mix(c0, c2, 0.35), step(0.5, mod(fi, 2.0)));
    }
    dStem = min(dStem, rbSeg(pp, stemA, stemA + d * reach * 0.85) - 0.022 * ps);
  }
  float plantD = min(min(dPot, dLeaf), dStem);
  float plantCov = rbCover(-plantD, fw * 1.4) * inFrontP;
  vec3 potCol = mix(c1, c0, 0.3);
  potCol = mix(potCol, mix(c2, c0, 0.35), rbBand(pp.y, pBase + potH - 0.1, pBase + potH, fw) * 0.85);
  vec3 stemCol = mix(c1, c0, 0.16);
  vec3 plantCol = dPot <= dLeaf ? potCol : mix(leafPick, stemCol, step(dStem, dLeaf));
  plantCol = inked(plantCol, plantD / RB_AH);
  col = mix(col, plantCol, plantCov);
  // hanging pendant lamp in the middle of the room
  float tL = 1.0 + 3.0 / RB_CAM;
  vec2 lpp = st * tL;
  float inFrontL = step(tL - 0.004, tHit);
  float lx0 = 1.55 + (seed - 0.5) * 0.5;
  float ls = p_lamp;
  vec2 lg = vec2(lx0, 0.62);
  float rG = 0.3 * ls;
  float dGlobe = length(lpp - lg) - rG;
  float dCord = max(abs(lpp.x - lx0) - 0.03, max((lg.y + rG * 0.9) - lpp.y, lpp.y - 1.65));
  float capY = lpp.y - (lg.y + rG);
  float capHalf = rG * (0.62 - 0.35 * clamp(capY / max(rG * 0.75, 0.02), 0.0, 1.0));
  float dCap = max(abs(lpp.x - lx0) - capHalf, max(-capY, capY - rG * 0.75));
  float dLamp = min(min(dGlobe, dCord), dCap);
  float lampVis = rbCover(-dLamp, fw) * inFrontL;
  col = mix(col, c2, (1.0 - rbFl) * 0.32 * rbHalo(max(dGlobe, 0.0), rG * 3.4) * inFrontL * lit);
  if (rbFl > 0.5) {
    col = mix(col, mix(c2, c0, 0.35), rbCover(0.16 * ls - abs(dGlobe - 0.12 * ls), fw) * inFrontL * 0.7);
  }
  vec3 cordCol = mix(c1, c0, 0.22);
  vec3 capCol = mix(c1, c0, 0.4);
  float gg = clamp(1.0 - length(lpp - lg) / max(rG, 0.02), 0.0, 1.0);
  vec3 globeCol = mix(mix(c2, c0, 0.4), c2, smoothstep(0.0, 0.7, gg));
  globeCol = mix(globeCol, mix(c1, c0, 0.35), (1.0 - lit) * 0.3);
  vec3 lampCol = dGlobe <= min(dCord, dCap) ? globeCol : (dCap <= dCord ? capCol : cordCol);
  lampCol = inked(lampCol, dLamp / RB_AH);
  col = mix(col, lampCol, lampVis);
  return vec4(col, insideA);
}`,
});

/**
 * The pivoting scenery backdrop: a solid slab hinged on a vertical axis at the opening's left edge, swinging inward
 * into the room. Its front face carries an old room painting (striped wallpaper, wainscot, a framed landscape, a
 * candle sconce and a grandfather clock with a swinging pendulum); its back and thin edges are plain board. c0 is the
 * wallpaper accent, c1 the wood and frames, c2 the candle, clock face and picture highlights. Parameters: angle of
 * the hinge in radians, slab thickness, wallpaper stripe count, candle flame size and clock hour.
 */
export const pivotBackdrop = defineShape({
  name: 'pivot-backdrop',
  about: 'A hinged scenery panel in true perspective, painted as an old room with striped wallpaper, a framed picture, a candle sconce and a clock, swinging inward to reveal the room behind.',
  params: { angle: 0, thick: 0.1, stripes: 12, flame: 1, hour: 0.4, seed: 0.5 },
  glsl: `${STAGE}
vec4 shape(vec2 uv) {
  float fw = RB_AW * max(max(fwidth(uv.x), fwidth(uv.y)), PIXEL);
  float rbFl = rbFlat();
  vec2 st = uv * vec2(2.8, 1.74);
  float th = p_thick;
  float ct = cos(p_angle);
  float sn = sin(p_angle);
  float W = 2.0 * RB_AW;
  float u0 = RB_AW * ct - RB_CAM * sn;
  float du = st.x * ct + RB_CAM * sn;
  float w0 = RB_AW * sn + RB_CAM * ct;
  float dw = st.x * sn - RB_CAM * ct;
  float dv = st.y;
  vec2 tu = rbSlab(u0, du, 0.0, W);
  vec2 tv = rbSlab(0.0, dv, -RB_AH, RB_AH);
  vec2 tw = rbSlab(w0, dw, -th * 0.5, th * 0.5);
  float tn = max(tu.x, max(tv.x, tw.x));
  float tf = min(tu.y, min(tv.y, tw.y));
  if (tn > tf || tf < 0.0) return vec4(0.0);
  float u = u0 + du * tn;
  float v = dv * tn;
  float w = w0 + dw * tn;
  float dw0 = abs(w + th * 0.5);
  float dw1 = abs(w - th * 0.5);
  float du0 = abs(u);
  float du1 = abs(u - W);
  float dv0 = abs(v + RB_AH);
  float dv1 = abs(v - RB_AH);
  float px = u - RB_AW;
  float py = v;
  float seed = p_seed;
  // front face: the painted old room
  if (dw1 <= dw0 && dw1 <= du0 && dw1 <= du1 && dw1 <= dv0 && dw1 <= dv1) {
    float mEdge = min(RB_AW - abs(px), RB_AH - abs(py));
    float fieldW = 2.0 * (RB_AW - 0.14);
    float ns = max(4.0, p_stripes);
    float sw = fieldW / ns;
    float sxr = (px + (RB_AW - 0.14)) / sw;
    float band = mod(floor(sxr), 2.0);
    vec3 paper = mix(c0, mix(c0, c1, 0.45), band);
    float fxs = fract(sxr);
    float pin = rbCover(0.04 - min(fxs, 1.0 - fxs), fw / max(sw, 0.05));
    paper = mix(paper, mix(c0, c2, 0.4), pin * 0.6);
    float rowH = 0.62;
    float row = floor((py + RB_AH) / rowH);
    vec2 fc = vec2(fxs - 0.5, fract((py + RB_AH) / rowH) - 0.5);
    float dm = abs(fc.x) * 0.85 + abs(fc.y) * 0.72;
    float motif = rbCover(0.17 - dm, fw) * step(0.5, mod(row, 2.0) + 0.75);
    paper = mix(paper, mix(c0, c2, 0.55), motif * 0.8);
    // wainscot
    float wains = rbCover(-0.78 - py, fw);
    vec3 wcol = mix(c1, c0, 0.2);
    float gd = abs(fract(px / 0.64 + 0.5) - 0.5) * 0.64;
    wcol = mix(wcol, mix(c1, c0, 0.04), rbCover(0.026 - gd, fw) * 0.8);
    wcol = mix(wcol, mix(c1, c2, 0.35), rbBand(py, -0.9, -0.86, fw) * 0.6);
    paper = mix(paper, wcol, wains);
    paper = mix(paper, mix(c1, c2, 0.25), rbBand(py, -0.86, -0.78, fw) * 0.95);
    paper = mix(paper, mix(c1, c0, 0.05), (1.0 - rbCover(py + (RB_AH - 0.12), fw)) * 0.85);
    // framed landscape picture
    vec2 pc = vec2(px - (-1.25 + (seed - 0.5) * 0.22), py - 0.36);
    float dPic = max(abs(pc.x) - 0.68, abs(pc.y) - 0.52);
    float picIn = rbCover(-dPic, fw);
    vec3 canv = mix(mix(c2, c0, 0.35), mix(c1, c0, 0.4), (1.0 - smoothstep(-0.35, 0.45, pc.y)));
    float hill = pc.y - (-0.14 + 0.16 * sin(pc.x * 3.4 + 1.2) + 0.1 * sin(pc.x * 7.3));
    canv = mix(canv, mix(c1, c0, 0.18), rbCover(hill, fw) * 0.85);
    float dsun = length(vec2(pc.x - 0.25, pc.y - 0.18)) - 0.12;
    canv = mix(canv, mix(c2, c1, 0.2), rbCover(-dsun, fw));
    vec3 picFrameCol = mix(c1, c0, 0.18);
    vec3 picCol = mix(picFrameCol, canv, picIn);
    float dOuter = dPic - 0.085;
    float picCov = rbCover(-dOuter, fw);
    picCol = inked(picCol, dOuter / RB_AH);
    paper = mix(paper, picCol, picCov);
    paper = mix(paper, mix(c2, c1, 0.35), rbCover(0.026 - abs(dPic), fw) * 0.85);
    // candle sconce
    vec2 scp = vec2(px - (0.5 + (seed - 0.5) * 0.35), py - 0.1);
    float fl = 0.85 + 0.15 * sin(T * 3.4 + seed * 9.0);
    float flame = clamp(p_flame, 0.2, 2.2);
    float dBracket = max(abs(scp.x) - 0.17, abs(scp.y) - 0.045);
    float dC = max(abs(scp.x) - 0.07, abs(scp.y - 0.26) - 0.26);
    float fy = scp.y - (0.64 + 0.018 * sin(T * 4.1 + seed * 4.0));
    float fx = scp.x - 0.012 * sin(T * 3.7 + seed * 8.0);
    float fr = 0.09 * flame;
    float dFlame = (length(vec2(fx / (fr * 0.75), fy / (fr * 1.45))) - 1.0) * fr * 0.75;
    paper = mix(paper, c2, (1.0 - rbFl) * 0.55 * clamp(flame, 0.0, 1.4) * rbHalo(max(dFlame, 0.0), 0.58 * flame * (0.72 + 0.28 * fl)));
    vec3 sconceCol = mix(mix(c1, c0, 0.2), mix(c2, c1, 0.25), rbCover(-dC, fw));
    float dSconce = min(dBracket, dC);
    float sconceCov = rbCover(-dSconce, fw);
    sconceCol = inked(sconceCol, dSconce / RB_AH);
    paper = mix(paper, sconceCol, sconceCov);
    vec3 flameCol = inked(c2, dFlame / RB_AH);
    float flameCov = rbCover(-dFlame, fw);
    flameCol = mix(flameCol, c2, rbCover(-((length(vec2(fx / (fr * 0.32), (fy + fr * 0.25) / (fr * 0.7))) - 1.0) * fr * 0.32), fw));
    paper = mix(paper, flameCol, flameCov);
    // grandfather clock
    float clx = 1.92;
    vec2 cc = vec2(px - clx, py);
    float dCase = max(abs(cc.x) - 0.28, max(-1.5 - cc.y, cc.y - 0.86));
    float dRoof = max(abs(cc.x) - 0.34 * clamp((1.12 - cc.y) / 0.28, 0.0, 1.0), max(cc.y - 1.12, 0.86 - cc.y));
    float dClock = min(dCase, dRoof);
    vec3 caseCol = mix(c1, c0, 0.22);
    caseCol = mix(caseCol, mix(c1, c0, 0.04), smoothstep(0.14, 0.28, abs(cc.x)) * 0.75);
    caseCol = mix(caseCol, mix(c1, c2, 0.25), step(0.86, cc.y));
    float dPW = max(abs(cc.x) - 0.13, max(-0.98 - cc.y, cc.y - 0.16));
    float pwCov = rbCover(-dPW, fw);
    vec3 pwCol = mix(c1, c0, 0.1);
    float swv = 0.09 * sin(T * 1.9 + seed * 6.0);
    float dPend = rbSeg(cc, vec2(0.0, 0.12), vec2(swv, -0.62));
    float dPendW = length(vec2(cc.x - swv, cc.y + 0.68)) - 0.075;
    pwCol = mix(pwCol, mix(c2, c1, 0.3), rbCover(0.024 - dPend, fw) * 0.8);
    pwCol = mix(pwCol, mix(c2, c1, 0.4), rbCover(-dPendW, fw));
    caseCol = mix(caseCol, pwCol, pwCov);
    float dFace = length(cc - vec2(0.0, 0.42)) - 0.21;
    float faceCov = rbCover(-dFace, fw);
    vec3 faceCol = mix(c2, c1, 0.32);
    float ah = (p_hour - 0.5) * 3.6;
    float am = p_hour * 10.681;
    vec2 hc = cc - vec2(0.0, 0.42);
    float dHands = min(rbSeg(hc, vec2(0.0), vec2(sin(ah), cos(ah)) * 0.13), rbSeg(hc, vec2(0.0), vec2(sin(am), cos(am)) * 0.18));
    faceCol = mix(faceCol, mix(c1, c0, 0.06), rbCover(0.022 - dHands, fw));
    caseCol = mix(caseCol, mix(c1, c2, 0.2), rbCover(0.034 - abs(dFace), fw));
    caseCol = mix(caseCol, faceCol, faceCov);
    caseCol = mix(caseCol, mix(c2, c1, 0.35), rbCover(0.022 - abs(dCase), fw) * 0.55);
    caseCol = inked(caseCol, dClock / RB_AH);
    paper = mix(paper, caseCol, rbCover(-dClock, fw));
    // outer trim frame
    vec3 trimCol = mix(c1, c0, 0.2);
    vec3 trimHi = mix(c2, c1, 0.35);
    vec3 col = mix(paper, trimCol, rbCover(0.12 - mEdge, fw));
    col = mix(col, trimHi, rbCover(0.03 - abs(mEdge - 0.12), fw) * 0.75);
    col = mix(col, mix(c1, c0, 0.05), rbCover(0.04 - abs(mEdge - 0.02), fw) * 0.6);
    float margin = min(min(u, W - u), min(v + RB_AH, RB_AH - v));
    return vec4(col, rbCover(margin, fw * 1.6));
  }
  // back face: plain boards
  if (dw0 < dw1 && dw0 <= du0 && dw0 <= du1 && dw0 <= dv0 && dw0 <= dv1) {
    vec3 bk = mix(c1, c0, 0.28);
    float plank = abs(fract(px / 0.55 + 0.5) - 0.5) * 0.55;
    bk = mix(bk, mix(c1, c0, 0.14), rbCover(0.022 - plank, fw) * 0.7);
    float brace = min(abs(py - px * 0.55), abs(py + px * 0.55));
    bk = mix(bk, mix(c1, c0, 0.42), rbCover(0.09 - brace, fw) * 0.6);
    float margin = min(min(u, W - u), min(v + RB_AH, RB_AH - v));
    return vec4(bk, rbCover(margin, fw * 1.6));
  }
  // thin edges: cabinetry rim lit toward the room
  vec3 edgeCol = mix(mix(c1, c0, 0.35), mix(c2, c1, 0.4), clamp((w + th * 0.5) / max(th, 1e-4), 0.0, 1.0) * 0.6);
  float edgeMargin;
  if (du1 <= du0 && du1 <= dv0 && du1 <= dv1) {
    edgeMargin = min(min(v + RB_AH, RB_AH - v), min(w + th * 0.5, th * 0.5 - w));
    edgeCol = mix(edgeCol, mix(c1, c0, 0.5), 0.25);
  } else if (du0 <= dv0 && du0 <= dv1) {
    edgeMargin = min(min(v + RB_AH, RB_AH - v), min(w + th * 0.5, th * 0.5 - w));
    edgeCol = mix(edgeCol, mix(c1, c0, 0.18), 0.4);
  } else {
    edgeMargin = min(min(u, W - u), min(w + th * 0.5, th * 0.5 - w));
    edgeCol = mix(edgeCol, mix(c1, c0, 0.2), dv0 <= dv1 ? 0.35 : 0.5);
  }
  edgeCol = inked(edgeCol, -edgeMargin / RB_AH);
  return vec4(edgeCol, rbCover(edgeMargin, fw * 1.6));
}`,
});

/**
 * The room's moonlight spilling out across the floor in front of the opening: a widening trapezoid pool of c0
 * (brightest), c1 (the deeper accent at the edge) and c2, crossed by the window's mullion shadows. Parameters: open
 * (how far the panel has swung, 0..1), glow (brightness) and seed for the shadow bars.
 */
export const floorSpill = defineShape({
  name: 'floor-spill',
  about: 'A widening pool of room light on the floor with mullion shadow bars, growing as the backdrop opens.',
  params: { open: 1, glow: 1, seed: 0.5 },
  glsl: `float fsFlat() { return 1.0 - smoothstep(0.1, 0.25, EDGE); }
float fsCover(float margin, float fw) {
  float soft = clamp(margin / max(fw, 1e-4) + 0.5, 0.0, 1.0);
  return mix(soft, step(0.0, margin), fsFlat());
}
vec4 shape(vec2 uv) {
  float fw = max(max(fwidth(uv.x), fwidth(uv.y)), PIXEL);
  float rbFl = fsFlat();
  float open = clamp(p_open, 0.0, 1.0);
  float x = uv.x;
  float y = uv.y;
  float t = clamp(0.5 - 0.5 * y, 0.0, 1.0);
  float halfW = mix(0.5, 0.88, t) * (0.55 + 0.45 * open);
  float dSide = abs(x) - halfW;
  float dEnd = max(y - 0.86, -y - 0.84);
  float d = max(dSide, dEnd);
  float cover = fsCover(-d, fw * 1.4);
  vec3 poolCol = mix(c1, c0, (1.0 - smoothstep(0.05, 0.45, t)));
  poolCol = mix(poolCol, c0, (1.0 - smoothstep(0.0, 0.3, length(vec2(x * 1.15, (y - 0.5) * 1.2)))) * 0.4);
  poolCol = mix(poolCol, c2, smoothstep(0.62, 1.0, t) * 0.55);
  float barX = 0.18 + 0.08 * p_seed;
  float barY = 0.05 + 0.15 * p_seed;
  float bar = min(abs(abs(x) - barX), abs(y - barY));
  float barCov = fsCover(0.06 - bar, fw);
  poolCol = mix(poolCol, mix(c1, c2, 0.55), barCov * 0.85);
  float amt = clamp(p_glow, 0.0, 1.6);
  if (rbFl > 0.5) {
    float mask = step(0.0, -d) * step(0.12, open * amt);
    return vec4(poolCol, mask > 0.5 ? 1.0 : 0.0);
  }
  float a = cover * open * amt * (0.3 + 0.2 * (1.0 - t));
  return vec4(poolCol, clamp(a, 0.0, 0.54));
}`,
});

/**
 * The haze fallback shape: a few drifting upright veils of light standing in the opened doorway. The volume layer
 * draws this wherever ray marching is not used. Parameters: open (0..1), glow (strength) and seed.
 */
export const hazeVeil = defineShape({
  name: 'haze-veil',
  about: 'Drifting upright veils of light standing in the opened doorway, used as the volume fallback.',
  params: { open: 1, glow: 1, seed: 0.5 },
  glsl: `float hvFlat() { return 1.0 - smoothstep(0.1, 0.25, EDGE); }
float hvCover(float margin, float fw) {
  float soft = clamp(margin / max(fw, 1e-4) + 0.5, 0.0, 1.0);
  return mix(soft, step(0.0, margin), hvFlat());
}
vec4 shape(vec2 uv) {
  float fw = max(max(fwidth(uv.x), fwidth(uv.y)), PIXEL);
  float rbFl = hvFlat();
  float open = clamp(p_open, 0.0, 1.0);
  float glow = clamp(p_glow, 0.0, 1.5);
  float seed = p_seed;
  vec3 col = mix(c2, c1, 0.22);
  float mask = 0.0;
  for (int i = 0; i < 5; i++) {
    float fi = float(i);
    float bx = -0.6 + fi * 0.3 + (seed - 0.5) * 0.15;
    float ph = T * (0.5 + 0.1 * fi) + fi * 1.9 + seed * 6.0;
    float wob = 0.07 * sin(uv.y * 3.0 + ph) + 0.04 * sin(uv.y * 5.7 - ph * 1.4);
    float wid = 0.1 + 0.03 * sin(ph * 0.8 + fi);
    float dx = abs(uv.x - bx - wob);
    float band = hvCover(wid - dx, fw) * hvCover(0.78 - abs(uv.y), fw * 2.0);
    float fadeV = mix((1.0 - smoothstep(0.3, 1.0, abs(uv.y))), 1.0, rbFl);
    float cov = band * fadeV;
    vec3 bc = mix(c2, c1, 0.08 + 0.22 * fi / 4.0);
    col = mix(col, bc, clamp(cov, 0.0, 1.0));
    mask = max(mask, cov);
  }
  float a = rbFl > 0.5 ? (mask > 0.45 && open * glow > 0.08 ? 1.0 : 0.0) : clamp(mask * open * glow * 0.85, 0.0, 0.85);
  return vec4(col, a);
}`,
});
