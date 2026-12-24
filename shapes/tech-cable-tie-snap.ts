// Shapes and solid meshes for tech.cable-tie-snap: the locking head, the snap crack of light and the floor scuff.
import { defineShape } from '../core/define.ts';

/** Side-on locking head of a nylon cable tie: rounded collar, threading channel, bevel lip and ratchet pawl. */
export const snapHead = defineShape({
  name: 'cable-tie-head',
  about: 'A side-on cable-tie locking head: c0 nylon collar body, c1 slot and bevel, c2 ratchet pawl and strain glint.',
  params: { w: 0.7, h: 0.54, slot: 0.16, pawl: 0.25, strain: 0 },
  glsl: `vec4 shape(vec2 uv) {
  // Rounded rectangular collar housing
  vec2 b = vec2(p_w - 0.16, p_h - 0.16);
  vec2 q = abs(uv) - b;
  float dBody = length(max(q, vec2(0.0))) + min(max(q.x, q.y), 0.0) - 0.16;

  // Threading channel running along the strap axis (local x)
  vec2 sc = abs(uv - vec2(0.0, 0.02)) - vec2(p_w * 1.04, max(p_slot, 1.1 * PIXEL));
  float dSlot = length(max(sc, vec2(0.0))) + min(max(sc.x, sc.y), 0.0);

  // Bright bevel lip above the channel
  vec2 lb = abs(uv - vec2(0.0, p_slot + 0.1)) - vec2(p_w * 0.84, 0.03);
  float dLip = length(max(lb, vec2(0.0))) + min(max(lb.x, lb.y), 0.0);

  // Ratchet pawl tooth seated in the channel
  vec2 pc = abs(uv - vec2(-p_w * 0.12, 0.02 + p_slot * 0.28)) - vec2(p_w * p_pawl, max(p_slot * 0.42, 0.9 * PIXEL));
  float dPawl = length(max(pc, vec2(0.0))) + min(max(pc.x, pc.y), 0.0);

  float inside = 1.0 - smoothstep(-0.03, 0.03, dSlot);
  float bevel = (1.0 - smoothstep(-0.025, 0.025, dLip)) * (1.0 - inside);
  float pawl = fillw(dPawl, 0.12);

  // Moulded ridges along the collar face
  float rib = 0.5 + 0.5 * sin(uv.x * 22.0);
  vec3 col = mix(c0, c1, 0.12 + 0.16 * rib);
  col = mix(col, c1 * 0.42, inside * 0.85);
  col = mix(col, mix(c1, c2, 0.4), bevel * 0.6);
  col = mix(col, mix(c2, c1, 0.22 - 0.16 * p_strain), pawl);
  col = mix(col, c2, (1.0 - smoothstep(-0.02, 0.02, dLip)) * (0.2 + 0.65 * p_strain));

  float a = max(fill(dBody), fillw(dPawl, 0.12));
  a = max(a, EDGE * 0.38 * halo(max(dBody, 0.0), 0.12));
  return vec4(inked(col, dBody), a);
}`,
});

/** Jagged star of light splitting the strap at the break. */
export const snapCrack = defineShape({
  name: 'snap-crack',
  about: 'A jagged star of light cracking outward at the snap: c0 outer rays, c1 inner rays, c2 hot core.',
  params: { reach: 0.86, width: 0.13, core: 0.24, jag: 0.22 },
  thin: 'width',
  glsl: `vec4 shape(vec2 uv) {
  float r = length(uv);
  float ang = atan(uv.y, uv.x) / 6.2831853 + 0.5 + 0.13 * PLAY;
  float n = 7.0;
  float a = ang * n;
  float cell = floor(a);
  float u = fract(a) - 0.5;
  float h = hash21(vec2(mod(cell, 16.0), 4.3 + floor(PLAY * 17.0)));
  float len = p_reach * (0.5 + 0.5 * h);
  float falloff = max(0.0, 1.0 - r / max(len, 0.05));
  float line = r * abs(sin(u * 6.2831853 / n));
  float wobble = p_jag * falloff * (0.055 * sin(r * 21.0 + cell * 3.1) + 0.03 * sin(r * 43.0 + cell * 7.7));
  float halfW = p_width * (0.22 + 0.78 * h) * falloff;
  float dRay = line - halfW + wobble;
  dRay = max(dRay, r - len);
  float dCore = r - p_core;
  float hot = fillw(dCore, 0.14);
  float ray = fillw(dRay, 0.12);
  vec3 col = mix(c2, c1, smoothstep(0.0, max(p_core, 0.05) * 1.9, r));
  col = mix(col, c0, smoothstep(max(p_core, 0.05) * 1.2, p_reach * 0.82, r));
  col = mix(col, c2, hot * 0.85);
  float haloA = EDGE * 0.16 * halo(max(min(dRay, dCore), 0.0), 0.12);
  float inkD = min(dCore, dRay * 2.4);
  return vec4(inked(col, inkD), max(max(ray, hot * 0.9), haloA));
}`,
});

/** Rough dusty contact ring and grit smear left where the tie and debris meet the floor. */
export const snapScuff = defineShape({
  name: 'snap-scuff',
  about: 'A rough dusty floor contact ring with broken arcs and bright grit: c0 rim, c1 dust body, c2 bright grit.',
  params: { radius: 0.68, breadth: 0.14, grit: 0.5, turn: 0.4 },
  thin: 'breadth',
  glsl: `vec4 shape(vec2 uv) {
  float r = length(uv);
  float ang = atan(uv.y, uv.x);
  vec2 dir = rot2(p_turn) * (uv / max(r, 0.001));
  vec2 off = vec2(8.0 * SEED, 5.0 * PLAY);
  float lumps = vnoise(dir * 3.4 + off);
  float fine = vnoise(uv * 9.5 + off * 0.37);
  float rr = p_radius * (1.0 + 0.09 * (lumps - 0.5) + 0.03 * (fine - 0.5));
  float w = p_breadth * (0.55 + 0.55 * lumps + 0.2 * fine);
  float d = abs(r - rr) - w;
  float sweep = vnoise(vec2(ang * 1.7 + 2.0, 3.0 + floor(PLAY * 9.0)));
  float gap = smoothstep(0.16, 0.44, sweep);
  float haze = max(0.0, 1.0 - r / max(rr, 0.05));
  float fleck = smoothstep(0.62, 0.86, vnoise(uv * 15.0 + off * 1.3)) * smoothstep(0.95, 0.35, r);
  float body = fillw(d, 0.12) * gap;
  float alpha = max(body, max(haze * 0.12 * smoothstep(0.2, 0.6, sweep), fleck * p_grit * 0.35));
  vec3 col = mix(c0, c1, smoothstep(0.0, 0.08, d + w));
  col = mix(col, c2, max(fleck * p_grit, smoothstep(0.42, 0.82, fine) * 0.22));
  return vec4(inked(col, d), alpha);
}`,
});

/** Custom solid for the nylon locking head: four walls around a threading slot plus a ratchet pawl. */
export interface TieHeadSolid {
  readonly kind: 'custom';
  readonly positions: readonly number[];
  readonly indices: readonly number[];
}

function buildTieHead(): TieHeadSolid {
  const p: number[] = [];
  const idx: number[] = [];
  const quad = (a: number, b: number, c: number, d: number): void => { idx.push(a, b, c, a, c, d); };
  const box = (x0: number, x1: number, y0: number, y1: number, z0: number, z1: number): void => {
    const k = p.length / 3;
    p.push(
      x0, y0, z0, x1, y0, z0, x1, y1, z0, x0, y1, z0,
      x0, y0, z1, x1, y0, z1, x1, y1, z1, x0, y1, z1,
    );
    quad(k, k + 3, k + 2, k + 1);
    quad(k + 4, k + 5, k + 6, k + 7);
    quad(k, k + 1, k + 5, k + 4);
    quad(k + 3, k + 7, k + 6, k + 2);
    quad(k, k + 4, k + 7, k + 3);
    quad(k + 1, k + 2, k + 6, k + 5);
  };
  const L = 0.45, W = 0.36, T = 0.23, sy = 0.235, sz = 0.135;
  // Top and bottom walls of the collar, full width
  box(-L, L, -W, W, sz, T);
  box(-L, L, -W, W, -T, -sz);
  // Side walls framing the slot
  box(-L, L, sy, W, -sz, sz);
  box(-L, L, -W, -sy, -sz, sz);
  // Ratchet pawl tooth reaching into the slot
  box(-0.16, 0.06, -0.07, 0.07, 0.055, sz);
  return { kind: 'custom', positions: p, indices: idx };
}

/** Locking head solid: 60 triangles; right, away, up; origin at its centre. */
export const tieHeadSolid: TieHeadSolid = buildTieHead();
