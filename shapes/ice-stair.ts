// Shapes for a spiral stair that grows from light, seen from the side. Both work in units: SIZE is the quad's half-width
// and half-height, the stair's foot is `mar` units above the quad's bottom, and the stair is `steps` treads of `rise` units each. A
// tread is one cell of the quad (found by dividing the height, with no loop), so a thick tread must stay inside its
// own cell: a tread is at most 0.8 of `rise` tall.
import { defineShape } from '../core/define.ts';

/** What both shapes work out for the tread under a point, from its row: where it is, when it forms, locks and leaves. */
const TREAD = `
  vec2 q = uv * SIZE;
  float j = clamp(floor((q.y + SIZE.y - p_mar) / p_rise), 0.0, p_steps - 1.0);
  float fj = j / max(p_steps - 1.0, 1.0);
  float ang = j * p_turn;
  float sn = sin(ang);
  float cs = cos(ang);
  vec2 ctr = vec2(0.55 * p_rad * sn, (j + 0.5) * p_rise - SIZE.y + p_mar);
  float t0 = fj * p_grow;
  // s: the tread forming out of light, 0 to 1; lv: 1 while it stands, then 0 as it leaves, top first.
  float s = clamp((U - t0) / p_dt, 0.0, 1.0);
  float lv = 1.0 - smoothstep(0.0, 1.0, clamp((U - (p_exit + (1.0 - fj) * p_sweep)) / p_de, 0.0, 1.0));
  float since = max(U - t0 - p_dt, 0.0);
`;

/**
 * The treads of a spiral stair, drawn one by one. Each forms as a bar of light (c1) that lengthens out from the
 * stair's axis, hardens into ice (c0, with c2 along its underside and c1 along its top edge) and flashes as it locks.
 * Treads turn `turn` radians from one to the next, so the ones turned toward the viewer read as large and bright and the
 * ones turned away as dim. Time runs on the layer's own U: tread i begins at its share of `grow`, takes `dt`, and leaves
 * from `exit` on, the top ones first over `sweep`, each shrinking over `de`.
 */
export const iceStair = defineShape({
  name: 'ice-stair',
  about: 'A spiral stair of treads that form from light and lock one after another (c0 ice, c1 light and top edge, c2 underside); grow, dt, exit, sweep and de are shares of the layer time.',
  params: { steps: 12, rise: 0.3, mar: 0.15, turn: 0.65, rad: 1.1, thick: 0.5, grow: 0.35, dt: 0.15, exit: 0.6, sweep: 0.1, de: 0.08 },
  glsl: `vec4 shape(vec2 uv) {${TREAD}
  // A tread nearly gone is gone: a sliver of one would show as a smudge of ink in flat styles.
  float live = step(0.001, s) * step(0.3, lv);
  float form = smoothstep(0.0, 1.0, s);
  float hl = p_rad * (0.5 * abs(sn) + 0.38 * abs(cs)) * form * lv;
  float th = 0.5 * p_thick * p_rise * (0.55 + 0.45 * smoothstep(0.4, 1.0, s)) * (1.0 + 0.2 * cs) * mix(1.0, lv, 0.6);
  float rr = min(th, hl) * 0.35;
  vec2 dd = abs(q - ctr) - vec2(max(hl - rr, 0.0), max(th - rr, 0.0));
  float d = length(max(dd, 0.0)) + min(max(dd.x, dd.y), 0.0) - rr;
  float body = fillw(d / SIZE.y, th / SIZE.y) * live * step(0.002, hl);
  // Light before it locks, a flash as it locks; the ice itself is c0, darker on the back of the turn.
  float hot = (1.0 - smoothstep(0.55, 1.0, s)) + step(0.999, s) * exp(-14.0 * since) * 0.8;
  float v = (q.y - ctr.y) / max(th, 0.001);
  vec3 ice = mix(c0, c2, clamp(-cs, 0.0, 1.0) * 0.8);
  vec3 col = mix(ice, c2, (1.0 - smoothstep(-0.6, 0.3, v)) * 0.85);
  col = mix(col, c1, smoothstep(0.35, 0.8, v) * 0.85);
  col = mix(col, c1, clamp(hot, 0.0, 1.0));
  float room = max(p_rise * 0.5 - th, 0.01);
  float lit = EDGE * 0.7 * clamp(hot, 0.0, 1.0) * halo(max(d, 0.0), room) * live;
  return vec4(body > 0.01 ? inked(col, d / SIZE.y) : c1, max(body, lit * (1.0 - body)));
}`,
});

/**
 * The ring each tread gives as it locks: a flat ellipse in the tread's own plane (c0, with c1 at its inner edge) that
 * widens from the tread over `ringd` of the layer's time and thins away as it goes. It stays inside the tread's own cell.
 */
export const iceStairRings = defineShape({
  name: 'ice-stair-rings',
  about: 'A ring that spreads from each tread as it locks (c0, c1 inside); radius is rr in units, ringd its length as a share of the layer time.',
  params: { steps: 12, rise: 0.3, mar: 0.15, turn: 0.65, rad: 1.1, grow: 0.35, dt: 0.15, exit: 0.6, sweep: 0.1, de: 0.08, ringd: 0.1, rr: 0.9 },
  glsl: `vec4 shape(vec2 uv) {${TREAD}
  float tl = clamp(since / p_ringd, 0.0, 1.0);
  float on = step(0.999, s) * step(0.0001, tl) * (1.0 - step(0.9999, tl)) * step(0.5, lv);
  float rx = p_rr * (0.25 + 0.75 * (1.0 - (1.0 - tl) * (1.0 - tl)));
  float ry = max(0.42 * p_rise * (0.3 + 0.7 * tl), 0.01);
  vec2 e = (q - ctr) / vec2(rx, ry);
  float k0 = length(e);
  float k1 = length(vec2((q.x - ctr.x) / (rx * rx), (q.y - ctr.y) / (ry * ry)));
  float d = k0 * (k0 - 1.0) / max(k1, 0.0001);
  float w = max(0.03 * (1.0 - tl), 0.002) + 0.004;
  float a = stroke(d / SIZE.y, w / SIZE.y) * on;
  // The inner edge is the hot colour, so the ring has a light side and a body.
  vec3 col = mix(c0, c1, smoothstep(0.0, 1.0, 0.5 - 0.5 * d / w));
  return vec4(col, a * (EDGE > 0.2 ? 1.0 - tl : 1.0));
}`,
});
