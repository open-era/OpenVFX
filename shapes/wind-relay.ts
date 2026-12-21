// Shapes for a torch relay: a row of runners along a route, and a torch flame that leans and flickers.
import { defineShape } from '../core/define.ts';

/**
 * Up to four runners, each holding a torch arm high, standing on points of a route. Positions are given in card
 * units, from the middle of a card of half-size 0.9 (x0..x3 along, y0..y3 up), so the figures scale with whatever
 * card holds them (including a card closing on the release). A runner's feet are at its point, about 0.5 card units
 * below the middle, and it is about 1.2 units tall on a card of half-size 0.9.
 */
export const relayRunners = defineShape({
  name: 'relay-runners',
  about: 'Up to four small runners standing on given points, torch arm raised: c0 the body, c1 the head and arm.',
  params: {
    count: 4, x0: -1.8, y0: 0, x1: -0.6, y1: 0, x2: 0.6, y2: 0, x3: 1.8, y3: 0, bob: 0.04,
  },
  glsl: `float seg(vec2 p, vec2 a, vec2 b, float r) {
  vec2 pa = p - a;
  vec2 ba = b - a;
  float h = clamp(dot(pa, ba) / dot(ba, ba), 0.0, 1.0);
  return length(pa - ba * h) - r;
}
// Distance, in units, to a runner whose feet are at c; the body's parts as a body and a head with a raised arm.
vec2 figure(vec2 p, vec2 c, float on, float phase) {
  vec2 q = p - c;
  q.y -= p_bob * (0.5 + 0.5 * sin(T * 6.2831853 * 1.5 + phase));
  float body = seg(q, vec2(0.0, 0.34), vec2(0.0, 0.78), 0.17);
  body = min(body, seg(q, vec2(-0.03, 0.36), vec2(-0.17, 0.02), 0.095));
  body = min(body, seg(q, vec2(0.03, 0.36), vec2(0.19, 0.05), 0.095));
  float skin = length(q - vec2(0.02, 1.02)) - 0.2;
  skin = min(skin, seg(q, vec2(0.05, 0.72), vec2(0.24, 1.14), 0.085));
  float off = (1.0 - on) * 10.0;
  return vec2(body + off, skin + off);
}
vec4 shape(vec2 uv) {
  // Card units: the figures are authored on a card of half-size 0.9, so the whole card scales them.
  vec2 p = uv * 0.9;
  vec2 a = figure(p, vec2(p_x0, p_y0), 1.0, 0.0);
  vec2 b = figure(p, vec2(p_x1, p_y1), step(1.5, p_count), 1.7);
  vec2 c = figure(p, vec2(p_x2, p_y2), step(2.5, p_count), 3.1);
  vec2 e = figure(p, vec2(p_x3, p_y3), step(3.5, p_count), 4.6);
  float body = min(min(a.x, b.x), min(c.x, e.x)) / 0.9;
  float skin = min(min(a.y, b.y), min(c.y, e.y)) / 0.9;
  float d = min(body, skin);
  // The ink outline is a sliver of the runner (about a body radius across), a share of the card, not all ink.
  float inkD = d * 0.75;
  vec3 rgb = mix(c0, c1, step(skin, body - 0.0001) * step(skin, 0.0));
  return vec4(inked(rgb, inkD), fillw(d, 0.1));
}`,
});

/**
 * A torch flame: a teardrop with a hotter heart that leans and flickers. It stands on the bottom of its quad (uv.y of
 * -0.9) and its tip is at 0.9. `lean` pushes the tip sideways in uv units (negative leans the other way), `flick` is
 * how much the tongue licks.
 */
export const relayFlame = defineShape({
  name: 'relay-flame',
  about: 'A teardrop flame standing on the bottom of its quad: c0 the body, c1 the hot heart, c2 the tip.',
  params: { width: 0.5, lean: 0.1, flick: 1 },
  glsl: `float tongue(vec2 uv, float h, float w, float body) {
  float lick = p_flick * 0.1 * h * sin(T * 17.0 + h * 5.0 + PLAY * 6.28);
  float x = uv.x - p_lean * h * h - lick * body;
  float hw = w * 2.7 * sqrt(max(h, 0.0)) * pow(max(1.0 - h, 0.0), 1.25);
  float d = (abs(x) - hw) * 0.8;
  return max(d, max(-h, h - 1.0) * 0.8);
}
vec4 shape(vec2 uv) {
  float h = (uv.y + 0.9) / 1.8;
  float outer = tongue(uv, h, p_width, 1.0);
  float hi = (h - 0.02) / 0.6;
  float heart = tongue(uv, hi, p_width * 0.5, 0.6);
  vec3 rgb = mix(c0, c2, smoothstep(0.55, 1.0, h));
  rgb = mix(rgb, c1, fillw(heart, 0.4));
  return vec4(inked(rgb, outer), fill(outer));
}`,
});
