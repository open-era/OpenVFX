// Shapes for ambient.hotels: a revolving door seen from above.
import { defineShape } from '../core/define.ts';

/**
 * The drum of a revolving door from above: two curved walls on the left and right, with the lobby opening at the top
 * and the street opening at the bottom. The wall is c0 on the lobby half and shades to c1 on the street half. radius,
 * width and open are fractions of the quad's half-size and a half-angle in radians.
 */
export const revolvingDrum = defineShape({
  name: 'revolving-drum',
  about: 'Two curved walls of a revolving door seen from above, with an opening at the top (lobby) and bottom (street).',
  params: { radius: 0.83, width: 0.07, open: 0.7, cutA: -2, cutB: 2 },
  glsl: `vec4 shape(vec2 uv) {
  float r = length(uv);
  float ang = atan(uv.y, uv.x);
  float ringD = abs(r - p_radius) - p_width * 0.5;
  float gap = (abs(sin(ang)) - cos(p_open)) * p_radius * 0.9;
  float d = max(ringD, gap);
  float lobby = 0.5 + 0.5 * sin(ang);
  vec3 col = mix(c1, c0, lobby);
  float mask = step(p_cutA, uv.x) * step(uv.x, p_cutB);
  return vec4(inked(col, d), fillw(d, p_width * 1.5) * mask);
}`,
});

/**
 * The wings of a revolving door from above, turning about the axle. Each wing is a thin glass pane that flashes bright
 * (c0, with a hot centre line in c2) as it points to the lobby side (up) and dims into a mirror (c1) as it points to
 * the street side. `steps` is whole wings turned past a fixed point in one period (so the loop closes), negative to
 * turn the other way. `tint` is how deeply the street side dims: 0 keeps every wing bright.
 */
export const revolvingWings = defineShape({
  name: 'revolving-wings',
  about: 'Glass wings turning about an axle seen from above: bright on the lobby side, a dim mirror on the street side.',
  params: { wings: 4, steps: 3, length: 0.74, width: 0.05, tint: 0.8, axle: 0.1, cutA: -2, cutB: 2 },
  thin: '',
  glsl: `vec4 shape(vec2 uv) {
  float r = length(uv);
  float cell = 6.2831853 / max(p_wings, 1.0);
  float spin = U * p_steps * cell;
  float a = atan(uv.y, uv.x) - spin;
  float k = floor(a / cell + 0.5);
  float la = a - k * cell;
  float ca = k * cell + spin;
  vec2 q = r * vec2(cos(la), sin(la));
  float lit = mix(1.0, smoothstep(0.1, 0.95, 0.5 + 0.5 * sin(ca)), p_tint);
  float w = p_width * (0.8 + 0.4 * lit);
  float dWing = max(abs(q.y) - w, max(q.x - p_length, p_axle * 0.5 - q.x));
  float dAxle = r - p_axle;
  float d = min(dWing, dAxle);
  float line = fillw(max(abs(q.y) - w * 0.3, dWing), 0.08) * lit * lit;
  vec3 col = mix(c1, c0, lit);
  col = mix(col, c2, line * 0.8);
  col = mix(col, c2, step(dAxle, 0.0));
  float mask = step(p_cutA, uv.x) * step(uv.x, p_cutB);
  return vec4(inked(col, d), max(fillw(dWing, p_width * 1.5), fill(dAxle)) * mask);
}`,
});
