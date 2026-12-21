// Shapes for the tilting temperature arrow: a rounded gauge plate with a cold-to-hot thermal gradient,
// a pivot-centred hot/cold arc scale with live fill, a tick-and-knob overlay, and the tilting pointer arrow.
// All GLSL is WGSL-portable (no loops, switch, discard, fwidth or fixed colours; only c0, c1, c2).
import { defineShape } from '../core/define.ts';

/** Rounded gauge backing plate with a vertical cold-to-hot gradient, bevel rim, inset line and corner studs. */
export const tempPlate = defineShape({
  name: 'temp-plate',
  about:
    'Rounded gauge backing plate: c0 cold bottom, c2 neutral middle, c1 hot top, with a bevel rim, inset trim line and four corner studs.',
  params: { rx: 0.78, ry: 0.9, corner: 0.11, trim: 0.016, solid: 0 },
  thin: '',
  glsl: `
float tPlateBox(vec2 p, vec2 b, float r) {
  vec2 q = abs(p) - (b - vec2(r));
  return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - r;
}
vec4 shape(vec2 uv) {
  float S = clamp(p_solid, 0.0, 1.0);
  vec2 hb = vec2(max(p_rx, 0.12), max(p_ry, 0.12));
  float cr = min(p_corner, min(hb.x, hb.y) * 0.48);
  float d = tPlateBox(uv, hb, cr);
  float body = fillw(d, 0.3);
  float gy = clamp(uv.y / hb.y, -1.0, 1.0);
  float gx = clamp(uv.x / hb.x, -1.0, 1.0);
  float t = clamp(gy * 0.5 + 0.5, 0.0, 1.0);
  vec3 g = t < 0.5 ? mix(c0, c2, t * 2.0) : mix(c2, c1, (t - 0.5) * 2.0);
  float lit = clamp(0.62 - 0.24 * gx + 0.12 * gy, 0.0, 1.0);
  vec3 col = g * (0.58 + 0.34 * lit);
  // Chamfer rim just inside the edge.
  float rimW = max(p_trim, 0.6 * PIXEL);
  float rimD = abs(d + 0.05) - rimW * 0.5;
  float rim = fillw(rimD, 0.16) * body;
  col = mix(col, mix(c2 * 0.72, c2, 0.35 + 0.55 * lit), rim * 0.92);
  // Fine inset trim line.
  float inD = abs(d + 0.05 + rimW + 0.016) - max(rimW * 0.34, 0.5 * PIXEL);
  float inset = fillw(inD, 0.2) * body;
  col = mix(col, c1, inset * 0.55);
  // Four corner studs.
  vec2 sp = abs(uv) - vec2(max(hb.x - cr - 0.05, 0.0), max(hb.y - cr - 0.05, 0.0));
  float studD = length(sp) - max(0.026, 0.85 * PIXEL);
  float stud = fillw(studD, 0.14) * body;
  col = mix(col, c2, stud * 0.94);
  float dotD = length(sp) - max(0.01, 0.4 * PIXEL);
  float dotC = fillw(dotD, 0.1) * body;
  col = mix(col, c1, dotC * 0.95);
  col = inked(col, d);
  float a = max(body, (1.0 - S) * EDGE * 0.16 * halo(max(d, 0.0), 0.065));
  return vec4(col, clamp(a, 0.0, 1.0));
}`,
});

/** Pivot-centred temperature arc scale: dim track and a bright cold-to-hot fill that reaches the reading. */
export const tempScale = defineShape({
  name: 'temp-scale',
  about:
    'A gauge arc around a pivot: c0 cold end, c1 middle, c2 hot end; a bright fill grows from the cold end to the reading.',
  params: { pivx: -0.35, pivy: 0, arcr: 0.78, arcw: 0.08, span: 0.9, temp: 0.4, solid: 0 },
  thin: '',
  glsl: `
vec4 shape(vec2 uv) {
  vec2 d = uv - vec2(p_pivx, p_pivy);
  float r = length(d);
  float ang = atan(d.y, d.x);
  float span = max(p_span, 0.1);
  float f = clamp((ang + span) / (2.0 * span), 0.0, 1.0);
  vec3 g = f < 0.5 ? mix(c0, c1, f * 2.0) : mix(c1, c2, (f - 0.5) * 2.0);
  // Slim dim track over the whole arc.
  float halfT = max(p_arcw * 0.3, 0.5 * PIXEL);
  float dRadT = abs(r - p_arcr) - halfT;
  float dAngT = (abs(ang) - span) * r;
  float sdTrack = length(max(vec2(dRadT, dAngT), 0.0)) + min(max(dRadT, dAngT), 0.0);
  float covTrack = fillw(sdTrack, 0.2);
  // Bright fill band from the cold end up to the current reading.
  float cur = clamp(p_temp, -1.0, 1.0) * span;
  float halfF = max(p_arcw * 0.5, 0.7 * PIXEL);
  float midF = (cur - span) * 0.5;
  float halfAngF = max((cur + span) * 0.5, 0.0);
  float dRadF = abs(r - p_arcr) - halfF;
  float dAngF = (abs(ang - midF) - halfAngF) * r;
  float sdFill = length(max(vec2(dRadF, dAngF), 0.0)) + min(max(dRadF, dAngF), 0.0);
  float covFill = fillw(sdFill, 0.12);
  // A fine bright core line along the fill centre keeps it legible in every theme.
  float dCore = abs(r - p_arcr) - max(p_arcw * 0.12, 0.4 * PIXEL);
  float dCoreAng = (abs(ang - midF) - halfAngF) * r;
  float sdCore = length(max(vec2(dCore, dCoreAng), 0.0)) + min(max(dCore, dCoreAng), 0.0);
  float covCore = fillw(sdCore, 0.1) * covFill;
  vec3 arcCol = mix(g * 0.34, g, covFill);
  arcCol = mix(arcCol, c2, covCore * 0.22);
  arcCol = inked(arcCol, min(sdTrack, sdFill) * 2.2);
  float a = max(covTrack, covFill);
  return vec4(arcCol, clamp(a, 0.0, 1.0));
}`,
});

/** Tick marks spread along the arc and the hot/cold end knobs that swell at the ends of the reading. */
export const tempMarks = defineShape({
  name: 'temp-marks',
  about:
    'Gauge tick marks and hot/cold end knobs around a pivot: c0 ticks and knob pins, c1 cold knob, c2 hot knob.',
  params: {
    pivx: -0.35,
    pivy: 0,
    arcr: 0.78,
    arcw: 0.08,
    span: 0.9,
    ticks: 5,
    ticklen: 0.092,
    tickw: 0.028,
    knobr: 0.054,
    temp: 0.4,
    solid: 0,
  },
  thin: '',
  glsl: `
vec4 shape(vec2 uv) {
  vec2 d = uv - vec2(p_pivx, p_pivy);
  float ang = atan(d.y, d.x);
  float span = max(p_span, 0.1);
  // Nearest tick along the arc.
  float N = max(p_ticks, 2.0);
  float k = clamp(floor(clamp((ang + span) / (2.0 * span), 0.0, 1.0) * (N - 1.0) + 0.5), 0.0, N - 1.0);
  float fk = k / (N - 1.0);
  float ak = -span + fk * 2.0 * span;
  vec2 tv = vec2(cos(ak), sin(ak));
  float qx = dot(d, tv);
  float qy = dot(d, vec2(-tv.y, tv.x));
  float r0 = p_arcr + p_arcw * 0.5 + 0.03;
  float r1 = r0 + max(p_ticklen, 0.01);
  float xc = clamp(qx, r0, r1);
  float dTick = length(vec2(qx - xc, qy)) - max(p_tickw * 0.5, 0.5 * PIXEL);
  float covTick = fillw(dTick, 0.2);
  // Hot and cold end knobs.
  float hotAct = clamp((p_temp - 0.55) / 0.45, 0.0, 1.0);
  float coldAct = clamp((-p_temp - 0.55) / 0.45, 0.0, 1.0);
  vec2 kHot = vec2(cos(span), sin(span)) * p_arcr;
  vec2 kCold = vec2(cos(-span), sin(-span)) * p_arcr;
  float rHot = p_knobr * (0.88 + 0.22 * hotAct);
  float rCold = p_knobr * (0.88 + 0.22 * coldAct);
  float dKH = length(d - kHot) - rHot;
  float dKC = length(d - kCold) - rCold;
  float covKH = fillw(dKH, 0.12);
  float covKC = fillw(dKC, 0.12);
  float covKHi = fillw(length(d - kHot) - rHot * 0.46, 0.08);
  float covKCi = fillw(length(d - kCold) - rCold * 0.46, 0.08);
  vec3 col = inked(c0, dTick * 4.5);
  float a = covTick;
  col = mix(col, inked(c2, dKH * 2.0), covKH);
  a = max(a, covKH);
  col = mix(col, inked(c1, dKC * 2.0), covKC);
  a = max(a, covKC);
  col = mix(col, c0, covKHi * 0.94);
  a = max(a, covKHi);
  col = mix(col, c0, covKCi * 0.94);
  a = max(a, covKCi);
  return vec4(col, clamp(a, 0.0, 1.0));
}`,
});

/** A tilting temperature arrow pivoting on its hub, with a faceted triangular head and a glowing tip. */
export const tempArrow = defineShape({
  name: 'temp-arrow',
  about:
    'A pointer arrow pivoting on a hub: c0 shaft and body, c1 hub ring and cold head tint, c2 hot head tint, hub pin and tip glow.',
  params: {
    pivx: -0.35,
    pivy: 0,
    tilt: 0.7,
    len: 0.7,
    headlen: 0.18,
    headhalf: 0.085,
    shafthalf: 0.04,
    taillen: 0.18,
    tailhalf: 0.03,
    hubr: 0.078,
    temp: 0.4,
    solid: 0,
  },
  thin: '',
  glsl: `
vec4 shape(vec2 uv) {
  float S = clamp(p_solid, 0.0, 1.0);
  vec2 d = uv - vec2(p_pivx, p_pivy);
  float ca = cos(p_tilt);
  float sa = sin(p_tilt);
  vec2 q = vec2(d.x * ca + d.y * sa, -d.x * sa + d.y * ca);
  float len = max(p_len, 0.1);
  float hl = clamp(p_headlen, 0.05, len * 0.62);
  float shaftEnd = len - hl * 0.84;
  float xm = clamp(q.x, -p_taillen, shaftEnd);
  float w = mix(p_tailhalf, p_shafthalf, smoothstep(-p_taillen, 0.0, xm));
  float dShaft = length(vec2(q.x - xm, q.y)) - w;
  float ratio = p_headhalf / hl;
  vec2 qh = q - vec2(len, 0.0);
  float nrm = sqrt(1.0 + ratio * ratio);
  float f1 = (abs(qh.y) + ratio * qh.x) / nrm;
  float f2 = -hl - qh.x;
  float f3 = qh.x;
  float dHead = max(max(f1, f2), f3);
  float dBody = min(dShaft, dHead);
  float dHub = length(q) - p_hubr;
  float dDot = length(q) - p_hubr * 0.44;
  float hot = clamp(p_temp, 0.0, 1.0);
  float cold = clamp(-p_temp, 0.0, 1.0);
  float ly = clamp(0.5 + 0.6 * d.y / max(p_taillen + p_headhalf + p_shafthalf, 0.12), 0.0, 1.0);
  vec3 bodyCol = mix(c0 * 0.72, c0, 0.32 + 0.68 * ly);
  vec3 headBase = mix(mix(c0, c1, 0.62 * cold), c2, 0.22 + 0.58 * hot);
  vec3 headCol = mix(headBase * 0.78, headBase, ly);
  float covHead = fillw(dHead, 0.16);
  vec3 col = mix(bodyCol, headCol, covHead);
  vec3 hubCol = mix(c1, c2, 0.28 + 0.3 * hot);
  float covHub = fillw(dHub, 0.14);
  col = mix(col, hubCol, covHub);
  float covDot = fillw(dDot, 0.12);
  col = mix(col, c2, covDot);
  float covBody = max(fillw(dBody, 0.18), max(covHub, covDot));
  col = inked(col, min(dBody, dHub) * 2.4);
  // Soft tip glow in soft themes only.
  float tipD = length(q - vec2(len, 0.0));
  float tip = (1.0 - S) * EDGE * (0.3 + 0.55 * hot) * halo(tipD, hl * 1.4);
  vec3 glowCol = mix(c1, c2, 0.45 + 0.45 * clamp(p_temp, -1.0, 1.0));
  col = mix(glowCol, col, smoothstep(0.04, 0.45, covBody));
  float a = max(covBody, tip);
  return vec4(col, clamp(a, 0.0, 1.0));
}`,
});
