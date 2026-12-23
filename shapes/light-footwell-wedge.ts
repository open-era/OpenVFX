// Custom shapes for light.footwell-wedge: a warm courtesy lamp in a recessed car footwell.
// The effect is designed in space: the footwell floor is the ground plane (y = 0), the firewall rises at
// x = +0.95, the dash underside sits at y = 1.70 and the door opening is the open side at x = -1.0.
// 1. footwellShell: the recessed cavity itself (back wall, mat, trim), a scenery object.
// 2. footwellPedals: brake and accelerator pedals hanging from the dash, a scenery object.
// 3. footwellLamp: the small warm courtesy lamp lens tucked under the dash.
// 4. footwellBeam: the warm light wedge thrown down the recess from the lamp (also the volume fallback).
// 5. footwellPool: the warm pool of light on the footwell floor (ground plane).
import { defineShape } from '../core/define.ts';

/** Shared signed-distance helpers; every distance is in real effect units. */
const SDF = `
float sdRoundRect(vec2 p, vec2 halfSize, float r) {
  vec2 q = abs(p) - halfSize + r;
  return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - r;
}
float sdBox(vec2 p, vec2 halfSize) {
  vec2 q = abs(p) - halfSize;
  return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0);
}
float sdCapsule(vec2 p, vec2 a, vec2 b, float r) {
  vec2 pa = p - a, ba = b - a;
  float h = clamp(dot(pa, ba) / max(dot(ba, ba), 1e-5), 0.0, 1.0);
  return length(pa - ba * h) - r;
}
`;

/** The recessed footwell cavity: rounded box interior, panel grain, floor mat and dash lip trim. */
export const footwellShell = defineShape({
  name: 'footwell-shell',
  about:
    'A recessed car footwell cavity seen from the open door: c0 primary lit wall and floor mat, c1 secondary shaded wall and grooves, c2 accent dash lip, mount plate and edge trim. '
    + 'cx, cy are the quad centre in effect units; the cavity spans x -1.0..0.95 and y 0..1.70.',
  params: { cx: 0, cy: 0.85 },
  thin: '',
  glsl: `${SDF}vec4 shape(vec2 uv) {
  vec2 p = uv * SIZE + vec2(p_cx, p_cy);
  float k = 1.0 / SIZE.y;
  // Recessed cavity rounded box.
  vec2 c = vec2(-0.025, 0.85);
  vec2 hq = vec2(0.975, 0.85);
  float r = 0.14;
  float d = sdRoundRect(p - c, hq, r);
  float cov = fillw(d * k, 0.85);
  if (cov <= 0.002) return vec4(0.0);
  float flatT = step(EDGE, 0.199);
  vec2 lamp = vec2(-0.30, 1.60);
  float lit = (1.0 - smoothstep(0.2, 2.15, length(p - lamp)));
  float litB = mix(lit, step(0.34, lit), flatT);
  vec3 col = mix(c1, c0, litB * 0.40);
  // Subtle panel grain (off in flat themes) and a darker recess in soft themes.
  float grain = vnoise(p * vec2(5.5, 4.2) + 3.7);
  col *= 1.0 + (1.0 - flatT) * (grain - 0.5) * 0.24;
  col *= mix(0.58, 1.0, flatT);
  // Firewall inner seam.
  float seam = fillw(abs(p.x - 0.88) * k - 0.013 * k, 0.1);
  col = mix(col, c2, seam * 0.55);
  // Floor mat along the bottom with ribs running across the well.
  float mat = (1.0 - smoothstep(0.15, 0.165, p.y));
  float rib = 0.5 + 0.5 * cos(p.x * 24.0 + PLAY * 5.0);
  float ribB = mix(rib, step(0.55, rib), flatT);
  vec3 matCol = mix(c1, c2, 0.58 + 0.30 * ribB);
  matCol *= mix(0.78, 1.0, flatT);
  col = mix(col, matCol, mat * 0.92);
  // Dash lip trim across the top.
  float lip = smoothstep(1.60, 1.63, p.y);
  col = mix(col, c2, lip * 0.95);
  // Lamp mount plate on the ceiling around the lamp.
  vec2 mp = abs(p - vec2(-0.30, 1.64)) - vec2(0.25, 0.05);
  float plate = fillw(max(mp.x, mp.y) * k, 0.2);
  col = mix(col, c2, plate * 0.78);
  // Floor edge trim line.
  float edge = fillw(abs(p.y - 0.02) * k - 0.012 * k, 0.1);
  col = mix(col, c2, edge * 0.4);
  return vec4(inked(col, d * k), cov);
}`,
});

/** Brake and accelerator pedals hanging from the dash, silhouetted in front of the light wedge. */
export const footwellPedals = defineShape({
  name: 'footwell-pedals',
  about:
    'A brake pad and accelerator pad hanging on their arms from the dash: c0 primary pad face, c1 secondary arm and rubber grooves, c2 accent warm rim and ribs. '
    + 'pad scales both pads about their centres; lev scales the warm rim light.',
  params: { cx: 0, cy: 0.85, pad: 1, lev: 1 },
  thin: '',
  glsl: `${SDF}
vec4 shape(vec2 uv) {
  vec2 p = uv * SIZE + vec2(p_cx, p_cy);
  float k = 1.0 / SIZE.y;
  float pad = p_pad;
  vec2 bC = vec2(0.14, 0.78);
  vec2 aC = vec2(0.55, 0.66);
  vec2 bH = vec2(0.132, 0.235) * pad;
  vec2 aH = vec2(0.102, 0.265) * pad;
  float dPadB = sdRoundRect(p - bC, bH, 0.055 * pad);
  float dPadA = sdRoundRect(p - aC, aH, 0.050 * pad);
  float dPad = min(dPadB, dPadA);
  float dArmB = sdBox(p - vec2(0.10, 1.34), vec2(0.030, 0.38));
  float dArmA = sdBox(p - vec2(0.57, 1.33), vec2(0.026, 0.40));
  float dArm = min(dArmB, dArmA);
  float dAll = min(dPad, dArm);
  float cov = fillw(dAll * k, 0.5);
  if (cov <= 0.002) return vec4(0.0);
  vec2 toL = normalize(vec2(-0.30, 1.60) - p);
  float facing = clamp(-toL.x * 0.55 + toL.y * 0.65, 0.0, 1.0);
  float rimE = (1.0 - smoothstep(0.0, 0.070, -dPad));
  float rimW = rimE * (0.50 * clamp(-toL.x, 0.0, 1.0) + 0.70 * clamp(toL.y, 0.0, 1.0));
  // Rubber grooves: horizontal on the brake pad, vertical on the accelerator.
  float gy = min(abs(p.y - (bC.y - 0.115 * pad)), min(abs(p.y - bC.y), abs(p.y - (bC.y + 0.115 * pad))));
  float gxA = min(abs(p.x - (aC.x - 0.055 * pad)), min(abs(p.x - aC.x), abs(p.x - (aC.x + 0.055 * pad))));
  float inB = step(dPadB, 0.0);
  float inA = step(dPadA, 0.0);
  float groove = max(fillw(gy * k - 0.015 * k, 0.12) * inB, fillw(gxA * k - 0.013 * k, 0.12) * inA);
  if (EDGE < 0.2) {
    // Flat themes: crisp pad face, darker grooves, accent rim band and ink outline.
    vec3 flatPad = mix(c0, c2, rimW * step(0.022, -dPad) * step(-dPad, 0.06) * clamp(p_lev, 0.0, 1.2));
    flatPad = mix(flatPad, c1, groove * 0.9);
    vec3 colF = dPad <= dArm ? flatPad : c1;
    return vec4(inked(colF, dAll * k), cov);
  }
  vec3 colArm = mix(c1, c0, 0.26) * 0.86;
  float shade = clamp((p.y - 0.5) * 0.45 + 0.35, 0.0, 1.0);
  vec3 colPad = mix(c1, c0, 0.30 + 0.34 * facing);
  colPad = mix(colPad, c1, shade * 0.35);
  colPad *= 0.9;
  colPad = mix(colPad, c2, clamp(rimW * (0.55 + 0.30 * p_lev), 0.0, 0.92));
  colPad = mix(colPad, c1 * 0.7, groove * 0.82);
  vec3 col = dPad <= dArm ? colPad : colArm;
  return vec4(inked(col, dAll * k), cov);
}`,
});

/** The small warm courtesy lamp lens tucked under the dashboard. Drawn in its own local quad. */
export const footwellLamp = defineShape({
  name: 'footwell-lamp',
  about:
    'A small recessed courtesy lamp: c0 core hot filament capsule, c1 primary lens capsule, c2 accent bezel housing. '
    + 'lev flickers the hot core and the soft bloom around it. Geometry is in quad units, so the quad has wide margins.',
  params: { lev: 1 },
  thin: '',
  glsl: `${SDF}
vec4 shape(vec2 uv) {
  // Quad-normalized isotropic coordinates: 1 unit is the quad half-height, x scaled by ASPECT.
  vec2 q = vec2(uv.x * ASPECT, uv.y);
  float lv = clamp(p_lev, 0.0, 1.3);
  // The dash ceiling sits at q.y = 0.353 inside the quad; nothing is drawn above it.
  float ceilY = 0.353;
  float dHousing = max(sdRoundRect(q - vec2(0.0, -0.03), vec2(0.794, 0.383), 0.265), q.y - ceilY);
  float dLens = sdCapsule(q, vec2(-0.441, 0.132), vec2(0.441, 0.132), 0.182);
  float inner = min(dLens, dHousing);
  float hl = halo(max(inner, 0.0), 0.647)
    * (1.0 - smoothstep(ceilY - 0.06, ceilY + 0.09, q.y))
    * (1.0 - smoothstep(0.647, 0.824, -q.y))
    * (1.0 - smoothstep(0.882, 1.294, abs(q.x)));
  float dAll = inner;
  float covH = fillw(dHousing, 0.6);
  float covL = fillw(dLens, 0.5);
  if (EDGE < 0.2) {
    float coreR = 0.58 + 0.34 * lv;
    float coreF = step(length(vec2(q.x / (0.441 * coreR), (q.y - 0.132) / (0.141 * coreR))), 1.0);
    vec3 colL = mix(c1, c0, coreF);
    vec3 colH = mix(c2, c1, 0.18);
    vec3 colF = covL > 0.5 ? colL : colH;
    return vec4(inked(colF, dAll), max(covH, covL));
  }
  float coreF = clamp(1.0 - length(vec2(q.x / 0.470, (q.y - 0.132) / 0.153)), 0.0, 1.0);
  vec3 colH = mix(c2, c1, 0.22) * 0.58;
  colH = mix(colH, c0, 0.20 * halo(max(dHousing, 0.0), 0.35));
  colH = mix(colH, c2, 0.45 * halo(abs(dHousing), 0.12));
  vec3 colL = mix(c1, c0, smoothstep(0.12, 0.78, coreF * (0.62 + 0.42 * lv)));
  vec3 col = covL > 0.5 ? colL : colH;
  float a = max(max(covH, covL), EDGE * 0.36 * hl * lv);
  return vec4(inked(col, dAll), clamp(a, 0.0, 1.0));
}`,
});

/** The warm wedge of light thrown from the lamp down the recess: firewall wash, floor fan and pedal shadows. */
export const footwellBeam = defineShape({
  name: 'footwell-wedge-beam',
  about:
    'A warm light wedge from a lamp under the dash, fanning down the recessed footwell wall and floor: c0 core hot heart near the lamp, c1 primary body, c2 secondary pedal shadows. '
    + 'reach draws the fan out from the lamp (0 off to 1 full), spread widens it, len sets how far it reaches, lev flickers it, shadow and pad set the pedal shadow bands.',
  params: { cx: 0, cy: 0.85, lx: -0.30, ly: 1.60, len: 1, spread: 1, reach: 1, lev: 1, shadow: 0.55, pad: 1, cover: 1 },
  thin: 'reach',
  glsl: `vec4 shape(vec2 uv) {
  vec2 p = uv * SIZE + vec2(p_cx, p_cy);
  float k = 1.0 / SIZE.y;
  vec2 L = vec2(p_lx, p_ly);
  vec2 d = p - L;
  float r = length(d);
  float rel = atan(d.y, d.x) + 1.25;
  float halfW = 0.62 * p_spread;
  float maxR = 2.08 * p_len * p_reach;
  float fanEdge = halfW - abs(rel);
  float dIn = min(min(p.y, 1.70 - p.y), min(0.95 - p.x, p.x + 1.0));
  // Radial shadow bands cast by the pedals away from the lamp.
  float sB = smoothstep(0.150 * p_pad, 0.055 * p_pad, abs(rel - 0.182)) * smoothstep(0.45, 0.85, r);
  float sA = smoothstep(0.085 * p_pad, 0.030 * p_pad, abs(rel - 0.425)) * smoothstep(0.55, 0.95, r);
  float sh = clamp(p_shadow * max(sB, sA), 0.0, 1.0);
  float lv = clamp(p_lev, 0.0, 1.3);
  if (EDGE < 0.2) {
    float cov = step(0.0, fanEdge) * fillw(-dIn * k, 0.7) * step(r, maxR) * step(0.02, p_cover);
    if (cov <= 0.002) return vec4(0.0);
    float dOut = max(max(-fanEdge * r, r - maxR), -dIn);
    float sBF = step(abs(rel - 0.182), 0.150 * p_pad) * step(0.50, r);
    float sAF = step(abs(rel - 0.425), 0.085 * p_pad) * step(0.65, r);
    float band = clamp(p_shadow * max(sBF, sAF), 0.0, 1.0);
    float hotR = (0.95 * p_len * p_reach) * (0.68 + 0.34 * lv);
    float hotF = step(r, hotR) * (0.55 + 0.45 * clamp(lv, 0.0, 1.2));
    vec3 col = mix(c1, c2, band * 0.85);
    col = mix(col, c0, hotF * (1.0 - band * 0.6));
    return vec4(inked(col, dOut * k), cov);
  }
  float fan = smoothstep(0.0, 0.035, fanEdge);
  float clipM = smoothstep(-0.03, 0.035, dIn);
  float rM = smoothstep(maxR, maxR - 0.45, r);
  float t = clamp(r / max(maxR, 0.05), 0.0, 1.0);
  float fall = pow(1.0 - t, 1.45);
  float hot = pow(clamp(1.0 - r / (1.0 * p_len * p_reach + 0.07), 0.0, 1.0), 2.4);
  float streak = 0.80 + 0.20 * fbm(vec2(rel * 8.0 + PLAY * 7.0, r * 1.6 + PLAY * 3.0));
  float a = fan * clipM * rM * p_cover * streak * lv * (0.60 * fall + 0.42 * hot) * (1.0 - 0.84 * sh);
  vec3 col = mix(c2, c1, smoothstep(0.06, 0.72, fall));
  col = mix(col, c0, smoothstep(0.25, 0.92, hot));
  col = mix(col, c2, sh * 0.85);
  return vec4(col, clamp(a, 0.0, 1.0));
}`,
});

/** The warm pool of light on the footwell floor plane (drawn with space: 'ground'). */
export const footwellPool = defineShape({
  name: 'footwell-wedge-pool',
  about:
    'A warm light pool lying flat on the footwell floor, brightest under the lamp and spreading toward the firewall, crossed by the brake pedal shadow and floor-mat ribs: '
    + 'c0 core hot heart, c1 primary body, c2 accent outer rim. Shadow bands darken the body; len, reach and cover shape it, lev flickers it.',
  params: { len: 1, reach: 1, lev: 1, shadow: 0.55, pad: 1, cover: 1 },
  thin: 'cover',
  glsl: `vec4 shape(vec2 uv) {
  vec2 p = uv * SIZE;
  float k = 1.0 / SIZE.y;
  float lv = clamp(p_lev, 0.0, 1.3);
  float span = max(0.25, 1.18 * p_len * p_reach);
  float ex = (p.x + 0.28) / span;
  float ey = p.y / 0.42;
  float er = length(vec2(ex, ey));
  float dOut = (er - 1.0) * 0.42;
  float floorIn = min(min(p.x + 0.96, 0.86 - p.x), 0.44 - abs(p.y));
  dOut = max(dOut, -floorIn);
  float sw = 0.26 * p_pad;
  float strip = smoothstep(sw, sw * 0.45, abs(p.x - 0.53)) * smoothstep(0.28, 0.72, ex);
  float sh = clamp(p_shadow * strip, 0.0, 1.0);
  float rib = 0.5 + 0.5 * cos(p.y * 21.0 + PLAY * 6.0);
  if (EDGE < 0.2) {
    float cov = fillw(dOut * k, 0.7) * step(0.02, p_cover);
    if (cov <= 0.002) return vec4(0.0);
    float band = clamp(p_shadow * step(abs(p.x - 0.53), sw) * step(0.05, ex), 0.0, 1.0);
    float hotF = step(length(vec2((p.x + 0.28) / max(0.2, 0.62 * p_len * p_reach), p.y / 0.25)), 1.0) * (0.55 + 0.45 * lv);
    vec3 col = mix(c1, c2, step(0.62, er) * 0.92);
    col = mix(col, c1 * 0.5, band * 0.8);
    col = mix(col, c0, hotF * (1.0 - band * 0.6));
    return vec4(inked(col, dOut * k), cov);
  }
  float xf = clamp(1.0 - er, 0.0, 1.0);
  float fall = pow(xf, 1.1);
  float hot = pow(clamp(1.0 - length(vec2((p.x + 0.28) / max(0.2, 0.70 * p_len * p_reach), p.y / 0.26)), 0.0, 1.0), 2.0);
  float clipM = smoothstep(-0.04, 0.03, floorIn);
  float streak = 0.86 + 0.14 * fbm(vec2(p.x * 2.2 + PLAY * 5.0, p.y * 3.0));
  float a = clipM * p_cover * lv * streak * (0.52 * fall + 0.30 * hot) * (1.0 - 0.80 * sh) * (0.88 + 0.12 * rib);
  vec3 col = mix(c2, c1, smoothstep(0.05, 0.72, fall));
  col = mix(col, c0, smoothstep(0.30, 0.95, hot));
  col = mix(col, c1 * 0.45, sh * 0.85);
  return vec4(col, clamp(a, 0.0, 1.0));
}`,
});
