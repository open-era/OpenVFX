import { defineShape } from '../core/define.ts';

/** A printed prize ticket turning about its vertical axis. `face` is the apparent face width: 1 face-on, smaller edge-on. */
export const spinningTicket = defineShape({
  name: 'spinning-ticket',
  about: 'A bold notched prize ticket with a perforated stub, serial bars and a star seal, shaded as it turns face-on and edge-on.',
  params: { face: 1, gleam: 0.3, bend: 0.05 },
  glsl: `vec4 shape(vec2 uv) {
  float face = max(p_face, 0.22);
  float x = uv.x / face;
  float y = uv.y + p_bend * (1.4 * x * x - 0.3);
  float hw = 0.92;
  float hh = 0.5;
  float rad = 0.09;
  vec2 q = abs(vec2(x, y)) - vec2(hw - rad, hh - rad);
  float d = length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - rad;
  // Two half-round notches straddle the perforation line.
  d = max(d, 0.13 - length(vec2(x + 0.2, abs(y) - hh)));
  float stub = smoothstep(-0.21, -0.19, x);
  vec3 paper = mix(c0, c2, stub);
  // Inner frame and star seal on the long half.
  float frame = abs(max(abs(x + 0.56) - 0.28, abs(y) - 0.32));
  float border = stroke(frame, 0.055);
  vec2 star = vec2(x + 0.56, y);
  float a = atan(star.y, star.x + 0.00001) - 1.5708;
  float ray = abs(mod(a + 0.62832, 1.25664) - 0.62832);
  float seal = fillw(length(star) * sin(ray + 0.423) - 0.22, 0.4);
  // Fine print drops out when an art pixel is too coarse to hold it.
  float fine = 1.0 - smoothstep(0.028, 0.065, PIXEL);
  // Three bold serial bars on the stub.
  float b1 = max(abs(x - 0.2) - 0.055, abs(y) - 0.19);
  float b2 = max(abs(x - 0.46) - 0.055, abs(y) - 0.19);
  float b3 = max(abs(y) - 0.19, abs(x - 0.72) - 0.055);
  float serial = max(max(fillw(b1, 0.22), fillw(b2, 0.22)), fillw(b3, 0.22)) * fine;
  // Perforation dashes down the tear line.
  float perf = max(abs(x + 0.2) - 0.02, abs(mod(y + 0.09, 0.18) - 0.09) - 0.032);
  float printMask = max(max(border, seal), max(serial, fillw(perf, 0.09) * fine));
  // A bright band sweeps across the card as it turns.
  float gx = (x - p_gleam) / 0.3;
  float band = 1.0 / (1.0 + 7.0 * gx * gx);
  float shade = clamp(0.9 + 0.17 * band - 0.15 * x + 0.1 * y, 0.56, 1.12);
  vec3 paint = mix(paper, c1 * 0.36, printMask) * shade;
  paint = mix(paint, c1 * 0.3, 0.7 * (1.0 - fillw(d + 0.028 * face, 0.08)));
  float dd = d * face;
  return vec4(inked(paint, dd), fillw(dd, 0.32));
}`,
});
