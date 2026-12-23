// Shapes for a miniature Ferris wheel seen through a tilt-shift lens: the fairground paving, the two iron rims, the
// long-exposure light trails and the hanging cabins of the wheel. Every shape reads the same focus band (`fy` its
// middle height, `fh` its half width, `fall` how far the blur builds past it, `tilt` its turn in radians), so the
// paving, the wheel and the lights always agree on what is sharp. Soft styles really blur (wide soft edges, fading
// detail, a pale wash); flat styles drop fine detail past the band and tint it pale instead.
import { defineShape } from '../core/define.ts';

const BAND = { fy: 0.8, fh: 0.35, fall: 0.6, tilt: 0.12 };

/** How out of focus a point in the picture is: 0 inside the band, 1 well past it. GLSL twin of `blur` in the effect. */
const BAND_GLSL = `float bandDist(vec2 w) {
  return w.y * cos(p_tilt) - w.x * sin(p_tilt) - p_fy;
}
float blurOf(vec2 w) {
  return smoothstep(p_fh, p_fh + p_fall, abs(bandDist(w)));
}
float lineCov(float d, float halfW, float b, float hard) {
  float w = 0.006 + b * 0.2;
  return mix(1.0 - smoothstep(halfW - w, halfW + w, d), step(d, halfW), hard);
}
float fillCov(float d, float b, float hard) {
  float w = 0.008 + b * 0.2;
  return mix(1.0 - smoothstep(-w, w, d), step(d, 0.0), hard);
}
float roundBox(vec2 l, vec2 hs, float rr) {
  vec2 k = abs(l) - hs + rr;
  return length(max(k, 0.0)) + min(max(k.x, k.y), 0.0) - rr;
}`;

/** The fairground paving under the wheel: planks, a pool of lamp light, the deck shadow and tiny caught specks. */
export const fairPlaza = defineShape({
  name: 'fair-plaza',
  about: 'A rounded slab of fairground paving with plank seams, a pool of lamp light and the wheel deck shadow; sharp in the focus band and pale past it.',
  params: { ...BAND, haze: 0.7, hw: 1.65, hh: 0.85, poolR: 1.05, drift: 1 },
  glsl: `${BAND_GLSL}
vec4 shape(vec2 uv) {
  vec2 q = uv * SIZE;
  float b = blurOf(q);
  float hard = step(EDGE, 0.2);
  vec2 dd = abs(q) - vec2(p_hw, p_hh) + 0.22;
  float dSlab = (length(max(dd, 0.0)) + min(max(dd.x, dd.y), 0.0) - 0.22) / SIZE.x;
  float slabA = fill(dSlab);
  // Planks along x with staggered joints: crisp seams in the sharp band, dissolved and pale past it.
  float ry = (q.y + 4.0) / 0.24;
  float row = floor(ry);
  float px = q.x + fract(row * 0.37) * 0.68;
  float gx = abs(fract(px / 0.68) - 0.5) * 0.68;
  float gy = abs(fract(ry) - 0.5) * 0.24;
  float seam = min(gx, gy);
  float fine = 1.0 - smoothstep(0.016, 0.03 + b * 0.16, seam);
  fine *= 1.0 - hard * step(0.35, b);
  fine *= 1.0 - smoothstep(0.15, 0.7, b);
  // Pool of lamp light around the wheel foot and the soft shadow of the boarding deck on the paving.
  float r = length(q * vec2(1.0, 1.15));
  float pool = pow(max(0.0, 1.0 - r / max(p_poolR, 0.1)), 1.7);
  float deck = (1.0 - smoothstep(0.42, 0.64, r));
  // Tiny glints caught in the paving inside the sharp band.
  vec2 gq = q * 4.0 + vec2(0.0, U * p_drift);
  vec2 cell = floor(gq);
  vec2 cpos = fract(gq) - 0.5;
  float h1 = hash21(cell + vec2(3.0, 7.0));
  float h2 = hash21(cell + vec2(11.0, 2.0));
  float glint = smoothstep(0.085 * (0.5 + 0.5 * h2), 0.0, length(cpos - (vec2(h1, h2) - 0.5) * 0.55));
  float spec = step(0.74, h1) * glint * (1.0 - smoothstep(0.1, 0.55, b));
  vec3 col = mix(c0 * 0.34, c0 * 0.62, smoothstep(0.35, 0.95, r));
  col = mix(col, c1, fine * 0.32);
  col = mix(col, c1, pool * 0.38);
  col = mix(col, c0 * 0.25, deck * 0.7);
  col = mix(col, c2, spec * 0.8);
  float pale = mix(b * 0.62, step(0.35, b) * 0.72, hard) * p_haze;
  col = mix(col, c2, pale);
  float alpha = slabA * mix(1.0, 0.82, b * (1.0 - hard));
  return vec4(inked(col, dSlab), alpha);
}`,
});

/** One iron rim of the wheel: rim ring, inner ring, spokes, braces, hub and axle cap, turning with p_turn. */
export const ferrisRim = defineShape({
  name: 'ferris-rim',
  about: 'One iron rim of a Ferris wheel with spokes, braces, inner ring and hub, turning with p_turn; crisp in the focus band and soft, faint and pale past it.',
  params: {
    ...BAND, ox: 0, cy: 1.48, R: 1, turn: 0, spokes: 8, rimW: 0.056, spokeW: 0.026, hubR: 0.105,
    haze: 0.7, dim: 1,
  },
  glsl: `${BAND_GLSL}
vec4 shape(vec2 uv) {
  vec2 q = uv * SIZE;
  float b = blurOf(vec2(q.x + p_ox, q.y + p_cy));
  float hard = step(EDGE, 0.2);
  float r = length(q);
  float n = max(2.0, floor(p_spokes + 0.5));
  float stp = 6.2831853 / n;
  float a = atan(q.y, q.x) - p_turn;
  float f1 = (fract(a / stp + 0.5) - 0.5) * stp;
  float f2 = (fract(a / stp) - 0.5) * stp;
  float dSpoke = r * abs(sin(f1));
  float dBrace = r * abs(sin(f2));
  float fine = (1.0 - hard * step(0.35, b)) * (1.0 - 0.75 * b);
  float covRim = lineCov(abs(r - p_R), p_rimW, b, hard);
  float covInner = lineCov(abs(r - p_R * 0.58), p_spokeW * 1.15, b, hard) * fine;
  float covSpoke = lineCov(dSpoke, p_spokeW, b, hard) * step(0.08, r) * step(r, p_R) * fine;
  float covBrace = lineCov(dBrace, p_spokeW * 0.72, b, hard) * step(p_R * 0.38, r) * step(r, p_R * 0.9) * fine;
  float covHub = fillCov(r - p_hubR, b, hard);
  float covCap = fillCov(length(vec2(q.x, q.y)) - p_hubR * 0.42, b, hard) * fine;
  vec3 col = c0;
  col = mix(col, c2, covRim * 0.42 + covInner * 0.3 + covCap * 0.85);
  float pale = mix(b * 0.78, step(0.35, b) * 0.82, hard) * p_haze;
  col = mix(col, c2, pale);
  float alpha = max(max(covRim, covInner), max(max(covSpoke * 0.85, covBrace * 0.7), max(covHub, covCap)));
  alpha *= mix(1.0, 0.44, b * (1.0 - hard)) * p_dim;
  return vec4(col, clamp(alpha, 0.0, 1.0));
}`,
});

/** Long-exposure light trails behind every bulb on one rim plane: tapered arcs fading from hot head to cool tail. */
export const ferrisTrail = defineShape({
  name: 'ferris-trail',
  about: 'Long-exposure light trails: tapered glowing arcs behind each rim and spoke bulb, turning with p_turn; crisp tapering arcs in flat styles and soft glow in soft ones.',
  params: {
    ...BAND, ox: 0, cy: 1.48, R: 1, turn: 0, spokes: 8, arc: 1.7, width: 0.075, inner: 0.58,
    haze: 0.7, dim: 1,
  },
  glsl: `${BAND_GLSL}
vec4 shape(vec2 uv) {
  vec2 q = uv * SIZE;
  float b = blurOf(vec2(q.x + p_ox, q.y + p_cy));
  float hard = step(EDGE, 0.2);
  float r = length(q);
  float ang = atan(q.y, q.x) - p_turn;
  float n = max(2.0, floor(p_spokes + 0.5));
  float stp = 6.2831853 / n;
  float arc = max(0.05, p_arc);
  vec3 col = c1;
  float alpha = 0.0;
  for (int ring = 0; ring < 2; ring++) {
    float rr = ring == 0 ? p_R : p_R * p_inner;
    float off = ring == 0 ? 0.5 * stp : 0.0;
    float arcR = ring == 0 ? arc : arc * 0.62;
    float a = ang - off;
    float k = floor(a / stp + 1.0);
    float lag0 = k * stp - a;
    float sum = 0.0;
    float head = 0.0;
    for (int m = 0; m < 6; m++) {
      float lag = lag0 + float(m) * stp;
      float s = lag / arcR;
      float f = pow(clamp(1.0 - s, 0.0, 1.0), 1.3) * step(lag, arcR);
      sum += f;
      head += f * (1.0 - smoothstep(0.0, 0.3, s));
    }
    float s0 = clamp(lag0 / arcR, 0.0, 1.0);
    float wf = (1.0 - 0.45 * s0) * clamp(sum * 1.15, 0.16, 1.0);
    float halfW = p_width * (ring == 0 ? 1.0 : 0.68) * wf;
    float dr = abs(r - rr);
    float soft = 0.007 + b * 0.17;
    float cov = mix(1.0 - smoothstep(halfW - soft, halfW + soft, dr), step(dr, halfW), hard);
    float ringOn = ring == 0 ? 1.0 : 1.0 - hard;
    float vis = mix(clamp(sum * 0.95, 0.0, 1.0), step(0.16, sum), hard) * ringOn;
    vec3 tc = mix(c0, c1, smoothstep(0.3, 1.0, s0));
    tc = mix(tc, c2, clamp(head - 0.35, 0.0, 1.0) * 0.7);
    float w = cov * vis;
    float total = alpha + w;
    col = total > 0.0001 ? (col * alpha + tc * w) / total : tc;
    alpha = clamp(alpha + w, 0.0, 1.0);
  }
  float pale = mix(b * 0.78, step(0.35, b) * 0.84, hard) * p_haze;
  col = mix(col, c2, pale);
  alpha *= mix(1.0, 0.44, b * (1.0 - hard)) * p_dim;
  return vec4(col, clamp(alpha, 0.0, 1.0));
}`,
});

/** The hanging cabins: upright gondolas in a ring around the hub, with roof, hanger, lit window and a small pennant. */
export const ferrisCabin = defineShape({
  name: 'ferris-cabin',
  about: 'Hanging gondola cabins around the wheel in world-upright positions: body, roof, hanger, lit window and one pennant; soft, faint and pale out of focus.',
  params: {
    ...BAND, ox: 0, cy: 1.48, R: 1, drop: 0.31, carW: 0.19, carH: 0.125, turn: 0, cars: 8, mark: 0,
    haze: 0.7,
  },
  glsl: `${BAND_GLSL}
vec4 shape(vec2 uv) {
  vec2 q = uv * SIZE;
  float b = blurOf(vec2(q.x + p_ox, q.y + p_cy));
  float hard = step(EDGE, 0.2);
  float n = max(1.0, floor(p_cars + 0.5));
  float stp = 6.2831853 / n;
  float ang = atan(q.y, q.x) - p_turn;
  float k = floor(ang / stp + 0.5);
  float th = p_turn + k * stp;
  vec2 c = vec2(p_R * cos(th), p_R * sin(th) - p_drop);
  vec2 l = q - c;
  float cw = p_carW;
  float ch = p_carH;
  float dBody = roundBox(l, vec2(cw, ch), ch * 0.55);
  float dRoof = roundBox(vec2(l.x, l.y - ch - ch * 0.2), vec2(cw * 0.94, ch * 0.34), ch * 0.2);
  float hang = max(0.02, p_drop - ch);
  float dHang = roundBox(vec2(l.x, l.y - ch - hang * 0.5), vec2(cw * 0.12, hang * 0.5), cw * 0.05);
  float dWin = roundBox(vec2(l.x, l.y + ch * 0.1), vec2(cw * 0.58, ch * 0.44), ch * 0.3);
  float diff = mod(k - p_mark + n * 0.5, n) - n * 0.5;
  float marked = step(abs(diff), 0.4);
  float mastX = cw * 0.6;
  float dMast = roundBox(vec2(l.x - mastX, l.y - ch - cw * 0.48), vec2(cw * 0.07, cw * 0.48), cw * 0.05);
  float dFlag = roundBox(vec2(l.x - mastX - cw * 0.3, l.y - ch - cw * 0.72), vec2(cw * 0.3, cw * 0.22), cw * 0.08);
  float fine = (1.0 - hard * step(0.35, b)) * (1.0 - 0.7 * b);
  float covBody = fillCov(dBody, b, hard);
  float covRoof = fillCov(dRoof, b, hard);
  float covHang = fillCov(dHang, b, hard) * fine;
  float covWin = fillCov(dWin, b * 0.8, hard) * fine;
  float covMast = fillCov(dMast, b, hard) * fine * marked;
  float covFlag = fillCov(dFlag, b, hard) * fine * marked;
  vec3 col = c0;
  col = mix(col, c1, covRoof);
  col = mix(col, c1, covHang * 0.85);
  col = mix(col, c2, covWin);
  col = mix(col, c2, max(covMast, covFlag));
  float pale = mix(b * 0.78, step(0.35, b) * 0.82, hard) * p_haze;
  col = mix(col, c2, pale);
  float alpha = max(max(covBody, covRoof), max(covHang, max(covMast, covFlag)));
  alpha *= mix(1.0, 0.46, b * (1.0 - hard));
  return vec4(col, clamp(alpha, 0.0, 1.0));
}`,
});

/** The tilt-shift haze: a soft-edged pale wash and drifting bokeh discs over the blurred sides of the band. */
export const tiltVeil = defineShape({
  name: 'tilt-veil',
  about: 'A soft-edged pale wash with drifting bokeh discs over the out-of-focus parts of the scene; separate crisp pale bokeh discs in flat styles.',
  params: { ...BAND, ox: 0, oy: 1, hw: 2.05, hh: 2, haze: 0.7, drift: 1 },
  glsl: `${BAND_GLSL}
vec4 shape(vec2 uv) {
  vec2 q = uv * SIZE;
  vec2 w = vec2(q.x + p_ox, q.y + p_oy);
  float b = blurOf(w);
  float hard = step(EDGE, 0.2);
  vec2 m = q / max(SIZE, vec2(0.001));
  float mask = 1.0 - smoothstep(0.66, 0.96, length(m * vec2(0.92, 0.86)));
  float wash = p_haze * smoothstep(0.25, 0.9, b) * 0.2 * mask;
  float bokA = 0.0;
  vec3 bokCol = vec3(0.0);
  float flatA = 0.0;
  vec3 flatCol = vec3(0.0);
  for (int i = 0; i < 6; i++) {
    float fi = float(i);
    float hx = hash21(vec2(fi + 2.0, 1.7));
    float hy = hash21(vec2(fi + 4.0, 5.3));
    float hr = hash21(vec2(fi + 6.0, 9.1));
    vec2 dc = vec2((hx - 0.5) * (2.0 * p_hw * 0.84), (hy - 0.5) * (2.0 * p_hh * 0.8));
    dc.x += 0.12 * sin(U * 6.2831853 + fi * 2.1) * p_drift;
    dc.y += 0.08 * cos(U * 6.2831853 + fi * 1.3) * p_drift;
    float rad = 0.085 + 0.075 * hr;
    float dd = length(q - dc);
    float bd = blurOf(vec2(dc.x + p_ox, dc.y + p_oy));
    float zone = smoothstep(0.3, 0.8, bd) * mask;
    float softDisc = (1.0 - smoothstep(rad * 0.45, rad, dd)) * zone;
    vec3 dcCol = mix(c2, c1, fract(hr * 3.7));
    bokA += softDisc;
    bokCol += dcCol * softDisc;
    float flatDisc = step(dd, rad * 0.85) * step(0.68, bd) * step(0.25, p_haze) * step(0.5, mask);
    flatA = max(flatA, flatDisc);
    flatCol = mix(flatCol, dcCol, flatDisc);
  }
  float a = clamp(bokA, 0.0, 1.0);
  vec3 bcol = bokA > 0.0001 ? bokCol / bokA : c0;
  float softA = clamp(wash + a * p_haze * 0.4, 0.0, 1.0);
  vec3 softCol = mix(c0, bcol, clamp(a * 1.3, 0.0, 1.0));
  float flatAlpha = flatA * 0.72 * step(0.05, p_haze);
  vec3 flatC = mix(c0, flatCol, flatA);
  return vec4(mix(softCol, flatC, hard), mix(softA, flatAlpha, hard));
}`,
});
