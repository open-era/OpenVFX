// Shapes for a wizard's spiral stair seen from the side: the treads (one bar per level, from a tight coil to a
// straight ramp), the newel column the coil winds round, and a cloaked climber. Treads are found from the pixel's
// height alone (one tread per level), so any number of them cost the same. The layers share one design world (units,
// y up, the base of the stair at y 0), and the quad is `halfw` x `halfh` units centred at height `cy`.
import { defineShape } from '../core/define.ts';

/**
 * The treads. Each level i has an arm that starts at the column and ends at radius * sin(angle) (the coil seen from the
 * side) and morphs, by `w` (0 coiled .. 1 a ramp), into a flat step of a straight ramp that climbs left to right.
 * `build` reveals the treads bottom to top, `gone` shrinks them all away.
 */
export const wizardTreads = defineShape({
  name: 'wizard-treads',
  about: 'A spiral stair of one bar per level that uncoils into a straight ramp. c0 is the lit front of the stair, c1 its shaded back, c2 the bright top edge of each tread.',
  params: {
    halfw: 3, halfh: 2.6, cy: 1.6, count: 12, rise: 0.28, radius: 0.9, ramp: 3, thick: 1, w: 0, spin: 0, build: 1, gone: 1,
  },
  glsl: `vec4 shape(vec2 uv) {
  float x = uv.x * p_halfw;
  float y = p_cy + uv.y * p_halfh;
  float iy = 1.0 / p_halfh;
  float n = p_count;
  float i = clamp(floor(y / p_rise + 0.5), 0.0, n - 1.0);
  float top = step(n - 1.5, i);
  float th = i * 1.0471976 + p_spin;
  float s = sin(th);
  float front = 0.5 + 0.5 * cos(th);
  float cs = 0.5 * p_radius * s;
  float ls = 0.5 * p_radius * abs(s) + 0.1;
  float stepLen = p_ramp / max(n - 1.0, 1.0);
  float cr = (i / max(n - 1.0, 1.0) - 0.5) * p_ramp;
  float lr = max(0.2, 0.5 * stepLen * 1.15);
  float cx = mix(cs, cr, p_w);
  float hl = mix(ls, lr, p_w);
  // The landing at the top is a wider platform once the stair is straight.
  hl = hl * mix(1.0, 1.0 + 1.1 * top, p_w);
  cx = cx + top * p_w * (hl - lr) * 0.9;
  float a = smoothstep(i / n * 0.65, i / n * 0.65 + 0.28, p_build);
  // Collapse top-to-bottom cleanly as p_gone falls from 1 to 0, avoiding tiny dark ink specks in flat themes.
  float idx = (n - 1.0 - i) / max(n - 1.0, 1.0);
  float g = smoothstep(idx * 0.55, idx * 0.55 + 0.45, p_gone);
  float k = a * g;
  float minK = EDGE < 0.2 ? 0.26 : 0.01;
  float vis = step(minK, k);
  float ht = 0.095 * p_thick * k;
  hl *= k;
  vec2 q = abs(vec2(x - cx, y - i * p_rise)) - vec2(hl, ht);
  float d = length(max(q, 0.0)) + min(max(q.x, q.y), 0.0);
  float shade = mix(front, 1.0, p_w);
  float underside = smoothstep(ht * 0.15, -ht * 0.85, y - i * p_rise);
  vec3 col = mix(c0, c1, clamp((1.0 - shade) * 0.85 + underside * 0.55, 0.0, 1.0));
  float rim = smoothstep(ht * 0.1, ht, y - i * p_rise);
  col = mix(col, c2, rim * 0.85);
  col = inked(col, d * iy * 2.8);
  return vec4(col, fillw(d * iy, 0.045) * vis);
}`,
});

/** The newel the coil winds round: an architectural column with base, finial, and a subtle aura that retracts into the floor as the stair uncoils. */
export const wizardNewel = defineShape({
  name: 'wizard-newel',
  about: 'A vertical tower column from the floor to the top of the stair with base, finial, and soft glow. c0 is the column, c1 its glow, c2 its trim.',
  params: { halfw: 3, halfh: 2.6, cy: 1.6, top: 3.2, show: 1 },
  glsl: `vec4 shape(vec2 uv) {
  float x = uv.x * p_halfw;
  float y = p_cy + uv.y * p_halfh;
  float iy = 1.0 / p_halfh;
  float s = clamp(p_show, 0.0, 1.0);
  float vis = step(EDGE < 0.2 ? 0.12 : 0.01, s);
  float w = 0.08 * (0.55 + 0.45 * s);
  float curTop = p_top * s;
  float dy = max(-y, y - curTop);
  vec2 q = vec2(abs(x) - w, dy);
  float dShaft = length(max(q, 0.0)) + min(max(q.x, q.y), 0.0);
  // Subtle base plinth and finial orb at the top of the column.
  float bs = smoothstep(0.0, 0.25, s);
  vec2 qb = abs(vec2(x, y + 0.04)) - vec2(0.18 * bs, 0.08 * bs);
  float dBase = length(max(qb, 0.0)) + min(max(qb.x, qb.y), 0.0);
  float dCap = length(vec2(x, y - (curTop + 0.08 * bs))) - 0.13 * bs;
  float d = min(dShaft, min(dBase, dCap));
  float body = fillw(d * iy, 0.035) * vis;
  float glow = step(0.2, EDGE) * halo(max(d, 0.0), 0.26) * 0.35 * s;
  float capMask = (1.0 - smoothstep(-0.02, 0.04, dCap));
  vec3 col = mix(c0, c2, capMask * 0.75);
  col = mix(c1, col, body);
  col = inked(col, d * iy * 2.5);
  return vec4(col, max(body, glow) * vis);
}`,
});

/** A cloaked climber with a pointed wizard hat and lantern, drawn in a quad about one unit across. */
export const wizardClimber = defineShape({
  name: 'wizard-climber',
  about: 'A small hooded, cloaked wizard figure with a lantern, facing right. c0 is the cloak, c1 the lantern, c2 the hat trim and shadow.',
  params: { lamp: 1 },
  glsl: `vec4 shape(vec2 uv) {
  // Cloak: a flared robe from the shoulders to a wide hem.
  float t = clamp((uv.y + 0.85) / 1.15, 0.0, 1.0);
  float hw = mix(0.52, 0.18, t);
  float dCloak = max(abs(uv.x) - hw, max(-0.85 - uv.y, uv.y - 0.30));
  // Pointed wizard hat + brim on top.
  vec2 pb = abs(uv - vec2(0.0, 0.32)) - vec2(0.36, 0.055);
  float dBrim = length(max(pb, 0.0)) + min(max(pb.x, pb.y), 0.0);
  float ht = clamp((uv.y - 0.32) / 0.56, 0.0, 1.0);
  float hcx = -0.10 * ht * ht;
  float dCone = max(abs(uv.x - hcx) - mix(0.24, 0.02, ht), max(0.32 - uv.y, uv.y - 0.88));
  float d = min(dCloak, min(dBrim, dCone));
  float hasLamp = smoothstep(0.0, 0.12, p_lamp);
  float rLamp = (0.09 + 0.055 * clamp(p_lamp, 0.0, 2.0)) * hasLamp;
  float dLamp = length(uv - vec2(0.56, -0.22)) - rLamp;
  float body = fillw(d, 0.14);
  float lamp = fillw(dLamp, 0.08) * hasLamp;
  float glowR = 0.24 + 0.22 * clamp(p_lamp, 0.0, 2.0);
  float glow = step(0.2, EDGE) * halo(max(dLamp, 0.0), glowR) * min(0.85, 0.48 * p_lamp);
  float hatShade = smoothstep(0.28, 0.72, uv.y);
  vec3 col = mix(c0, c2, hatShade * 0.55);
  float lampMix = clamp(max(lamp, glow), 0.0, 1.0);
  col = mix(col, c1, lampMix);
  float dAll = hasLamp > 0.01 ? min(d, dLamp) : d;
  col = inked(col, dAll * 0.55);
  return vec4(col, clamp(max(body, max(lamp, glow)), 0.0, 1.0));
}`,
});
