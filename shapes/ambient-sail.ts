// A square sail, front on, that fills with wind: cloth, battens and bands over it, and the yard it hangs from.
//
// The cloth and the battens share one frame (`SAIL_FRAME`): the upper seam is pinned to the yard, the sides are
// pulled in where the belly bulges, and the foot edge arches up between its two lower corners. The belly is a height
// field that starts low and climbs toward the yard as `belly` rises. Every animated number is an input, so the effect
// decides the timing and the shape stays a pure function of its inputs.
import { defineShape } from '../core/define.ts';

/** Shared GLSL: the belly profile, the warped frame of the sail and its height field. */
const SAIL_FRAME = `
// Belly profile along the height v (0 foot, 1 yard), 0 at both ends and 1 at v = peak, so the yard seam stays pinned.
float sailBell(float v, float peak) {
  float t = clamp(v, 0.0, 1.0);
  float pk = clamp(peak, 0.15, 0.8);
  float m = 2.0 * pk / (1.0 - pk);
  return pow(t / pk, m) * pow((1.0 - t) / (1.0 - pk), 2.0);
}
// (across -1..1, height 0..1, distance to the edge in uv units, foot edge height) of the point q.
vec4 sailFrame(vec2 q, float sw, float sh, float open, float depth, float belly) {
  float hgt = max(2.0 * sh * open, 1e-3);
  float footBase = sh - hgt;
  float v0 = clamp((q.y - footBase) / hgt, 0.0, 1.0);
  float wp = sw * (1.0 - 0.15 * depth * sailBell(v0, belly));
  float ux = q.x / wp;
  float roach = 0.2 * depth * hgt;
  float foot = footBase + roach * (1.0 - min(ux * ux, 1.0));
  float v = (q.y - foot) / max(sh - foot, 1e-3);
  float slope = 2.0 * roach * ux / wp;
  float dFoot = (foot - q.y) / sqrt(1.0 + slope * slope);
  float d = max(max(abs(q.x) - wp, q.y - sh), dFoot);
  return vec4(ux, v, d, foot);
}
// Half-width of the cloth at the height of q.
float sailHalfWidth(vec2 q, float sw, float sh, float open, float depth, float belly) {
  float hgt = max(2.0 * sh * open, 1e-3);
  float v0 = clamp((q.y - (sh - hgt)) / hgt, 0.0, 1.0);
  return sw * (1.0 - 0.15 * depth * sailBell(v0, belly));
}
float sailHeight(vec2 q, float sw, float sh, float open, float depth, float belly) {
  vec4 f = sailFrame(q, sw, sh, open, depth, belly);
  float ux = clamp(f.x, -1.0, 1.0);
  return depth * (1.0 - ux * ux) * sailBell(f.y, belly);
}
`;

export const sailCloth = defineShape({
  name: 'sail-cloth',
  about:
    'A square sail seen front on, filling with wind: c0 the cloth, c1 the lit belly, c2 the shaded side, seams and ' +
    'wrinkles. sw and sh are its half-width and half-height as fractions of the quad half-size; open furls it up to ' +
    'the yard at its top edge (0 is furled); depth is how far the belly bulges and belly where it sits up the sail.',
  params: {
    sw: 0.7, sh: 0.7,
    /** 1 hangs full height, 0 is furled up against the yard. */
    open: 1,
    /** How far the belly bulges: 0 is a flat sheet, 1 a full belly. */
    depth: 1,
    /** Height of the belly's peak up the sail, 0.15 (low) to 0.8 (near the yard). */
    belly: 0.35,
    /** Wrinkles pulled from the lower corners while the cloth is slack. */
    slack: 1,
    /** Where a band of gust light is across the sail, -1 left edge to 1 right edge; beyond that it is off. */
    gust: -3,
    /** Panels across the sail: this many cloth seams less one. Rounded. */
    seams: 5,
    /** uv units in one effect unit (1 over the quad half-size), so lines keep their size in units. */
    unit: 0.4,
  },
  glsl: `${SAIL_FRAME}
vec4 shape(vec2 uv) {
  float sw = p_sw;
  float sh = p_sh;
  vec4 f = sailFrame(uv, sw, sh, p_open, p_depth, p_belly);
  float ux = f.x;
  float v = clamp(f.y, 0.0, 1.0);
  float d = f.z;
  float hgt = max(2.0 * sh * p_open, 1e-3);

  // Light from the upper left on the height field, plus the belly's own brightness.
  float e = 0.012;
  float hx = sailHeight(uv + vec2(e, 0.0), sw, sh, p_open, p_depth, p_belly) - sailHeight(uv - vec2(e, 0.0), sw, sh, p_open, p_depth, p_belly);
  float hy = sailHeight(uv + vec2(0.0, e), sw, sh, p_open, p_depth, p_belly) - sailHeight(uv - vec2(0.0, e), sw, sh, p_open, p_depth, p_belly);
  vec2 grad = vec2(hx, hy) / (2.0 * e);
  vec3 n = normalize(vec3(-grad * 0.9, 1.0));
  vec3 L = normalize(vec3(-0.55, 0.6, 0.65));
  float hf = sailHeight(uv, sw, sh, p_open, p_depth, p_belly);
  float l = 0.45 + 1.5 * (dot(n, L) - L.z) + 0.1 * hf;

  // A band of light that rides across with the gust.
  float gb = exp(-pow(abs((ux - p_gust) / 0.3), 2.0));
  l += 0.26 * gb * (0.4 + 0.6 * (1.0 - v));

  // Wrinkles fan out from the two lower corners toward the belly while the cloth is slack.
  float cw = (1.0 - abs(clamp(ux, -1.0, 1.0))) * sw;
  float ch = v * hgt;
  float r = length(vec2(cw, ch));
  float ang = atan(ch, max(cw, 1e-4));
  float step_ = 0.16;
  float k = floor(ang / step_ + 0.5);
  float distW = abs(ang - k * step_) * r;
  float wrinkle = stroke(distW, (0.03 + 0.015 * p_slack) * p_unit) * smoothstep(1.7 * sw, 0.15 * sw, r) * clamp(p_slack, 0.0, 1.0)
    * step(0.5, k) * step(k, 7.5);

  // Hard-edged themes cut the shading into bands.
  float flatT = 1.0 - smoothstep(0.15, 0.25, EDGE);
  l = mix(l, floor(l * 4.0 + 0.5) / 4.0, flatT);
  vec3 cloth = mix(c2, c0, smoothstep(0.16, 0.5, l));
  cloth = mix(cloth, c1, smoothstep(0.72, 1.05, l) * 0.85);

  // Cloth seams follow the warped sides, so they pull in toward the belly.
  float np = max(1.0, floor(p_seams + 0.5));
  float tx = (ux * 0.5 + 0.5) * np;
  float distS = abs(fract(tx + 0.5) - 0.5) * (2.0 * sw / np);
  float seam = stroke(distS, 0.03 * p_unit) * step(abs(ux), 0.985) * step(1.5, np) * step(0.02, v) * step(v, 0.985);
  cloth = mix(cloth, c2, max(seam * 0.7, wrinkle * 0.75));

  // A darker hem round the edge.
  float hem = 1.0 - smoothstep(0.06 * p_unit, 0.22 * p_unit, -d);
  cloth = mix(cloth, c2, hem * 0.5);

  float body = fill(d) * step(0.03, hgt);
  float a = max(body, EDGE * 0.22 * halo(max(d, 0.0), 0.07) * step(0.03, hgt));
  return vec4(inked(cloth, d), a);
}`,
});

export const sailBattens = defineShape({
  name: 'sail-battens',
  about:
    'The stiff battens and a broad band across a sail drawn by sail-cloth: c0 their colour, c1 the lit edge, c2 the ' +
    'shaded edge. It takes the same sw, sh, open, depth and belly, so the battens bow with the cloth.',
  params: {
    sw: 0.7, sh: 0.7, open: 1, depth: 1, belly: 0.35,
    /** Battens across the sail, rounded; 0 for none. */
    count: 4,
    /** Thickness of a batten, in uv units. */
    thick: 0.02,
    /** Height of the band near the yard, as a share of the sail's height; 0 for none. */
    band: 0.1,
    /** uv units in one effect unit (1 over the quad half-size). */
    unit: 0.4,
  },
  glsl: `${SAIL_FRAME}
vec4 shape(vec2 uv) {
  vec4 f = sailFrame(uv, p_sw, p_sh, p_open, p_depth, p_belly);
  float ux = f.x;
  float v = f.y;
  float hgt = max(2.0 * p_sh * p_open, 1e-3);
  float high = max(p_sh - f.w, 1e-3);
  float wp = sailHalfWidth(uv, p_sw, p_sh, p_open, p_depth, p_belly);
  float cl = step(0.03, hgt);

  // Battens: stiff bars across the sail, a little longer than the cloth, bowing with it.
  float n = floor(p_count + 0.5);
  float kb = floor(v * (n + 1.0) + 0.5);
  float distB = abs(v - kb / (n + 1.0)) * high;
  float w = max(p_thick, 0.75 * PIXEL);
  float dB = max(distB - w, abs(uv.x) - wp - 0.12 * p_unit);
  float onB = step(0.5, n) * step(1.0, kb) * step(kb, n) * step(-0.12, v) * step(v, 1.0);
  float edgeSide = clamp((v * (n + 1.0) - kb) * 2.0, -1.0, 1.0);
  vec3 bc = mix(c0, mix(c2, c1, 0.5 + 0.5 * edgeSide), 0.45);
  float inkB = dB * max(1.0, 0.1 / max(w, 1e-4));
  vec4 bar = vec4(inked(bc, inkB), fillw(dB, 2.0 * w) * onB * cl);

  // A broad band of colour just under the yard, the width of the cloth, bordered by two thin lines.
  float top = 0.9;
  float bandTop = top;
  float bandBot = top - p_band;
  float dBand = max(max(abs(f.x) - 1.0, 0.0) * wp, max((v - bandTop) * high, (bandBot - v) * high));
  float line = max(stroke((v - bandBot) * high, 0.03 * p_unit), stroke((v - bandTop) * high, 0.03 * p_unit));
  vec3 bandC = mix(c0, c2, line * 0.8);
  float inBand = step(0.002, p_band) * cl * fill(max(dBand, f.z));
  vec4 band = vec4(bandC, inBand);

  // Band under the battens.
  float a = max(bar.a, band.a);
  vec3 rgb = mix(band.rgb, bar.rgb, bar.a / max(a, 1e-4));
  return vec4(rgb, a);
}`,
});

export const sailYard = defineShape({
  name: 'sail-yard',
  about:
    'The yard a square sail hangs from, with its lashings, and the lines from its ends up to the masthead. c0 the ' +
    'wood, c1 its lit top, c2 the lashings and lines. len is half its length as a share of the quad half-width; the ' +
    'bar sits on the quad middle and the masthead is lift above it.',
  params: {
    len: 0.7,
    /** Half the thickness of the bar, in uv units. */
    thick: 0.05,
    /** Lashings along the bar: one more than the sail's panels. Rounded. */
    ties: 6,
    /** Height of the masthead above the bar in uv units; 0 for no lines. */
    lift: 0.5,
    /** uv units in one effect unit (1 over the quad half-size). */
    unit: 0.4,
  },
  glsl: `vec4 shape(vec2 uv) {
  float t = max(p_thick, 0.75 * PIXEL);
  float dx = max(abs(uv.x) - (p_len - t), 0.0);
  float d = length(vec2(dx, uv.y)) - t;
  // Lit on top, shaded below.
  float shade = clamp(uv.y / t * 0.5 + 0.5, 0.0, 1.0);
  vec3 wood = mix(c2, c0, smoothstep(0.0, 0.45, shade));
  wood = mix(wood, c1, smoothstep(0.72, 1.0, shade) * 0.8);
  // Lashings.
  float nt = max(2.0, floor(p_ties + 0.5));
  float tx = (uv.x / p_len * 0.5 + 0.5) * (nt - 1.0);
  float dl = abs(tx - floor(tx + 0.5)) * (2.0 * p_len / (nt - 1.0));
  float lash = stroke(dl, 0.07 * p_unit) * step(abs(uv.x), p_len - t * 0.3);
  wood = mix(wood, c2, lash * 0.85);
  float bar = fillw(d, 2.0 * t);

  // Lines from the ends of the bar up to the masthead, and a truck on top.
  float lift = max(p_lift, 0.0);
  vec2 a = vec2(p_len * 0.92, 0.0);
  vec2 ap = vec2(0.0, lift);
  vec2 q = vec2(abs(uv.x), uv.y);
  vec2 pa = q - a;
  vec2 ba = ap - a;
  float hh = clamp(dot(pa, ba) / max(dot(ba, ba), 1e-5), 0.0, 1.0);
  float dRope = length(pa - ba * hh) - max(0.03 * p_unit, 0.75 * PIXEL * 0.5);
  float rope = fillw(dRope, 0.08) * step(0.01, lift) * step(0.0, uv.y);
  float dTruck = length(uv - ap) - 0.11 * p_unit - 0.5 * t;
  float truck = fillw(dTruck, 0.2) * step(0.01, lift);
  vec3 rgb = mix(c2, c0, truck);
  rgb = mix(rgb, wood, bar);
  float cover = max(bar, max(rope, truck));
  float dAll = lift > 0.01 ? min(d, min(dRope, dTruck)) : d;
  return vec4(inked(rgb, dAll), cover);
}`,
});
