import { defineShape } from '../core/define.ts';

// A row of ammo slots that idle as thin rings, then fill with light and throw a burst ring as each shaft seats.
// Every slot is found analytically from the quad's horizontal coordinate, so any count up to six works.
export const arrowSlotGlow = defineShape({
  name: 'arrow-slot-glow',
  about: 'A row of ringed ammo slots that light up in turn with a flash as each shaft seats.',
  params: { count: 4, pitch: 0.6, first: 0.44, gap: 0.15, reach: 0.2, room: 1.46 },
  glsl: `vec4 shape(vec2 uv) {
  // Work in the un-shrunk socket coordinates so the whole row scales cleanly with the quad.
  float f = max(SIZE.x / max(p_room, 1e-3), 1e-3);
  vec2 q = uv * SIZE / f;
  float n = max(p_count, 1.0);
  float fi = q.x / max(p_pitch, 1e-3) + (n - 1.0) * 0.5;
  float idx = clamp(floor(fi + 0.5), 0.0, n - 1.0);
  float cx = (idx - (n - 1.0) * 0.5) * p_pitch;
  vec2 r = vec2(q.x - cx, q.y);
  float d = length(r);
  float seat = p_first + idx * p_gap;
  float dt = T - seat;
  float soft = step(0.2, EDGE);
  float lit = mix(step(0.0, dt), smoothstep(0.0, 0.035, dt), soft);
  float stay = smoothstep(0.0, 0.11, dt);
  float flash = exp(-max(dt, 0.0) * 6.0) * lit;
  float fadem = mix(step(0.22, flash), flash, soft);
  float R = max(p_reach, 1e-3);
  float px = max(PIXEL * 0.55, R * 0.045);
  // Socket outline, turning into the bright rim of the filled slot.
  float ring = stroke(d - R * 0.66, max(R * (0.065 + 0.045 * lit), px));
  // Thin inner collar once the slot is filled.
  float inner = stroke(d - R * 0.44, max(R * 0.045, px * 0.7)) * lit;
  // Flat themes fill the socket with a chamfered accent plate behind the seated arrow.
  float ps = R * (0.72 + 0.12 * stay);
  float plateD = max(max(abs(r.x), abs(r.y)) - ps, (abs(r.x) + abs(r.y)) * 0.7071 - 1.096 * ps);
  float plate = fillw(plateD, 0.55) * lit * (1.0 - soft);
  // Brief hot core at the click, gone as the flash fades.
  float pop = fillw(d - R * (0.1 + 0.24 * flash), 0.55) * fadem * lit;
  // Expanding shock ring thrown off at the seat.
  float grow = 1.0 - exp(-max(dt, 0.0) * 5.2);
  float burst = stroke(d - R * (0.66 + 0.85 * grow), max(R * (0.05 + 0.055 * flash), px)) * fadem;
  // Four-point glint at the seat.
  float glint = fillw((abs(r.x) + abs(r.y)) * 0.7071 - R * (0.07 + 0.42 * flash), 0.5) * fadem;
  vec3 col = mix(c2, c0, lit);
  col = mix(col, c0, plate);
  col = mix(col, mix(c1, c0, soft), inner * 0.85);
  col = mix(col, c1, max(pop, max(burst, glint)) * 0.92);
  // Soft bloom in soft themes only; flat themes keep the solid rings and plates.
  float glow = soft * halo(max(d - R * 0.5, 0.0), R * (0.95 + 0.55 * flash)) * (0.25 + 0.75 * stay);
  col = mix(col, c0, glow * 0.3);
  float solid = max(max(ring, inner), max(plate, max(pop, max(burst, glint))));
  float a = soft > 0.5 ? max(solid, glow * 0.62) : solid;
  return vec4(col, a);
}`,
});

// A soft oval contact shadow under the rack that turns into a hard flat ellipse in flat themes.
export const slotContact = defineShape({
  name: 'arrow-slot-contact',
  about: 'A soft oval contact shadow under the rack, hard-edged in flat themes.',
  params: { radius: 0.86 },
  glsl: `vec4 shape(vec2 uv) {
  float r = length(uv);
  float soft = step(0.2, EDGE);
  float edge = clamp(1.0 - r, 0.0, 1.0);
  float a = mix(step(r, p_radius), pow(edge, 1.4) * step(r, 0.99), soft);
  vec3 col = mix(c1, c0, smoothstep(0.0, p_radius, r));
  return vec4(col, a);
}`,
});
