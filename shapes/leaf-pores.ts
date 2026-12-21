import { defineShape } from '../core/index.ts';

// One leaf, a staggered field of pores over its blade, and the pale rings
// each pore throws out as it swings open. Every pass shares the same leaf
// outline, cell layout and opening clock so the layers stay registered.
export const leafPores = defineShape({
  name: 'leaf-pores',
  about: 'A single veined leaf with pores opening in sequence across its blade, each throwing a spreading ring.',
  params: { pass: 0, breadth: 0.56, bend: 0.07, cols: 3, rows: 4, pore: 0.075, open: 0.85, sweep: 0.9, stagger: 0.55, snap: 0.12, ring: 1, phase: 0 },
  glsl: `float leafClock(float y) {
  return clamp((y + 0.86) / 1.78, 0.0, 1.0);
}
float leafBow(float t) {
  return p_bend * sin(3.14159 * t);
}
float leafProfile(float t) {
  float a = pow(max(t, 1e-4), 0.42);
  float b = pow(max(1.0 - t, 1e-4), 0.75);
  return a * b / 0.466;
}
float leafHalf(float t) {
  return p_breadth * leafProfile(t);
}
float bladeDist(vec2 uv) {
  float t = leafClock(uv.y);
  float lx = uv.x - leafBow(t);
  float hw = leafHalf(t);
  float d = max(abs(lx) - hw, max(-0.86 - uv.y, uv.y - 0.93));
  d += 0.007 * sin(50.0 * uv.y + 1.7 * sin(lx * 11.0)) * smoothstep(0.025, 0.12, hw);
  return d;
}
float stemDist(vec2 uv) {
  return max(abs(uv.x - p_bend * 0.05) - 0.024, max(-0.99 - uv.y, uv.y + 0.84));
}
float ellD(vec2 q, vec2 a) {
  return (length(q / a) - 1.0) * min(a.x, a.y);
}
vec4 shape(vec2 uv) {
  float t = leafClock(uv.y);
  float lx = uv.x - leafBow(t);
  float hw = max(leafHalf(t), 0.03);
  if (p_pass < 0.5) {
    float db = bladeDist(uv);
    float ds = stemDist(uv);
    float dLeaf = min(db, ds);
    float h = clamp(abs(lx) / hw, 0.0, 1.25);
    float across = lx / hw;
    float lit = clamp(0.5 - 0.5 * across, 0.0, 1.0);
    float tone = 0.72 + 0.28 * lit;
    vec3 leafCol = c0 * tone;
    leafCol = mix(leafCol, c1 * tone, smoothstep(0.15, 0.85, across) * 0.85);
    float mottle = vnoise(vec2(lx * 8.0, uv.y * 8.0) + p_phase * 0.7);
    leafCol *= 0.92 + 0.14 * mottle;
    float ribW = 0.05 * pow(max(1.0 - t, 1e-4), 0.62) + 0.008;
    float ribD = abs(lx) - ribW;
    float ribMask = fillw(ribD, 0.08) * smoothstep(0.02, 0.10, t) * (1.0 - smoothstep(0.88, 0.97, t));
    float vp = t * 6.0 - h * 1.7 + 0.30;
    float lf = min(fract(vp), 1.0 - fract(vp));
    float latW = 0.016 * (1.0 - 0.35 * h) + 0.003;
    float latD = lf / 4.2 - latW;
    float latMask = fillw(latD, 0.08) * smoothstep(0.05, 0.14, h) * smoothstep(0.02, 0.10, t) * (1.0 - smoothstep(0.80, 0.93, t));
    float vein = clamp(max(ribMask, latMask * 0.92), 0.0, 1.0);
    float rim = 1.0 - smoothstep(0.02, 0.10, -db);
    vec3 bladeCol = mix(leafCol, c2, 0.8 * vein);
    bladeCol = mix(bladeCol, c2, 0.7 * rim);
    vec3 stemCol = c1 * 0.8;
    vec3 leafOut = mix(bladeCol, stemCol, 1.0 - smoothstep(-0.015, 0.015, ds - db));
    return vec4(inked(leafOut, dLeaf), fillw(dLeaf, 0.55));
  }
  // Staggered cell layout of the pores, mapped into the tapering blade.
  float gridY = max(p_rows, 1.0);
  float gridX = max(p_cols, 1.0);
  float rowF = clamp((t - 0.10) / 0.80, 0.0, 0.9999) * gridY;
  float row = floor(rowF);
  float shift = 0.5 * mod(row, 2.0);
  float tRow = 0.10 + 0.80 * (row + 0.5) / gridY;
  float hwRow = max(leafHalf(tRow), 0.06);
  float ux = (uv.x - leafBow(tRow)) / hwRow;
  float colF = (ux + 0.85) / 1.70 * gridX + shift;
  float col = floor(colF);
  vec2 cell = vec2(col, row);
  float h1 = hash21(cell + vec2(p_phase + 3.7, 1.3));
  float h2 = hash21(cell + vec2(7.1, p_phase + 5.9));
  float h3 = hash21(cell + vec2(p_phase + 13.4, 9.7));
  vec2 jit = (vec2(h1, h2) - 0.5) * 0.18;
  float tC = clamp(0.10 + 0.80 * (row + 0.5 + jit.y) / gridY, 0.04, 0.96);
  float uxC = ((col + 0.5 + jit.x - shift) / gridX) * 1.70 - 0.85;
  vec2 centre = vec2(leafBow(tRow) + uxC * hwRow, -0.86 + 1.78 * tC);
  vec2 local = uv - centre;
  float cellW = 1.70 / gridX * hwRow;
  float cellH = 0.80 * 1.78 / gridY;
  float R = min(p_pore, 0.31 * min(cellW, cellH));
  float dC = bladeDist(centre);
  float live = step(dC, -(R * 1.36 + 0.012));
  float order = clamp((tC - 0.10) / 0.80, 0.0, 1.0);
  order = clamp(mix(h3, order + 0.10 * (h3 - 0.5), p_sweep), 0.0, 1.0);
  float start = 0.07 + order * p_stagger;
  float swingDur = clamp(min(p_snap, 0.94 - start), 0.04, 0.6);
  float a = clamp((U - start) / swingDur, 0.0, 1.0);
  float swing = 1.0 - pow(1.0 - a, 3.0);
  float o = clamp(swing * (1.0 + 0.22 * sin(3.14159 * a)) * p_open, 0.0, 1.0);
  if (p_pass < 1.5) {
    vec2 q = local / max(R, 1e-4);
    vec2 aOut = vec2(0.90 + 0.20 * o, 0.36 + 0.56 * o);
    vec2 aIn = vec2(0.46 + 0.28 * o, 0.10 + 0.46 * o);
    float gD = ellD(q, aOut) * R;
    float haloD = ellD(q, aOut * 1.12) * R;
    float apD = ellD(q, aIn) * R;
    float dAll = max(haloD, bladeDist(uv) + 0.02);
    float poreCover = fillw(dAll, 0.10) * live;
    float shade = clamp(0.5 + 0.5 * q.y / max(aOut.y, 0.01), 0.0, 1.0);
    vec3 body = c1 * (0.76 + 0.24 * shade);
    body = mix(body, c2 * 0.4, stroke(gD, 0.06 * R) * 0.85);
    float outer = smoothstep(-0.02 * R, 0.06 * R, gD);
    vec3 base = mix(body, c2 * 0.32, outer);
    float glint = smoothstep(0.42, 0.95, q.y / max(aOut.y, 0.01)) * smoothstep(0.15, 0.6, o) * stroke(gD + 0.04 * R, 0.05 * R);
    base = mix(base, c0, glint * 0.9);
    vec3 apCol = mix(c2 * 0.32, c0, smoothstep(0.05, 0.5, o));
    float apR = length(q / max(aIn, vec2(0.01, 0.01)));
    apCol = mix(apCol, c1, 0.25 * smoothstep(0.62, 1.0, apR) * smoothstep(0.2, 0.7, o));
    vec3 poreCol = mix(base, apCol, fillw(apD, 0.08));
    return vec4(poreCol, poreCover);
  }
  // Ring thrown out from the pore as it opens; stays on the blade and thins away.
  float ringDur = clamp(min(p_snap * 2.4, 0.96 - start), 0.03, 0.6);
  float ra = clamp((U - start) / ringDur, 0.0, 1.0);
  float rr = R * (1.30 + 2.0 * ra * p_ring);
  float thick = R * 0.40 * (1.0 - ra);
  float ringBand = abs(length(local) - rr) - thick;
  float dRing = max(ringBand, bladeDist(uv) + 0.012);
  float ringCover = fillw(dRing, 0.12) * live * step(0.0, U - start) * step(ra, 0.998);
  vec3 ringCol = mix(c1, c0, smoothstep(0.0, 0.85, ra));
  return vec4(ringCol, ringCover);
}`,
});
