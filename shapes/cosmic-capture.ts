// Shapes for a probe docking into a capture ring: the ring seen at a slant, the lights round its rim, the latches that
// clamp shut, and the probe's nose. Colour only through c0, c1 and c2 (the layer's colours).
import { defineShape } from '../core/define.ts';

/**
 * A ring seen at a slant (an ellipse), as a bright rim with a darker gasket just inside it. radius is the half-height
 * as a fraction of the quad, squash the width over the height, width the rim's thickness. heat turns the rim white-hot
 * and thicker. c0 is the rim, c1 its hot inner lip, c2 the gasket.
 */
export const captureRim = defineShape({
  name: 'capture-rim',
  about: 'A slanted ring: rim in c0 with a hot lip in c1, and a gasket band in c2 just inside it. heat flares the rim.',
  params: { radius: 0.7, width: 0.1, squash: 0.4, bloom: 1, heat: 0 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 s = vec2(uv.x / p_squash, uv.y);
  float len = max(length(s), 1e-4);
  vec2 g = vec2(s.x / p_squash, s.y) / len;
  float d = (len - p_radius) / max(length(g), 1.0);
  float w = p_width * (1.0 + 0.6 * p_heat);
  float e = abs(d) - w * 0.5;
  float a1 = fill(e);
  float gw = w * 0.38;
  float d2 = abs(d + w * 0.5 + gw) - gw;
  float a2 = fill(d2) * (1.0 - a1);
  float halo1 = EDGE * 0.55 * p_bloom * halo(max(e, 0.0), w * 1.6 + 0.03);
  float k = clamp(d / max(w, 0.001) + 0.5, 0.0, 1.0);
  vec3 body = mix(mix(c1, c0, smoothstep(0.0, 0.6, k)), c1, p_heat * (1.0 - 0.5 * k));
  float inkD = e * max(1.0, 0.12 / max(w, 1e-4));
  vec3 rim = inked(body, inkD);
  vec3 gasket = inked(c2, d2);
  float a = max(a1 + a2, halo1);
  vec3 col = (rim * a1 + gasket * a2 + body * max(halo1 - a1 - a2, 0.0)) / max(a1 + a2 + max(halo1 - a1 - a2, 0.0), 1e-3);
  return vec4(col, a);
}`,
});

/**
 * Round lights spaced round a slanted ring. A chase of light runs round them: head is the lit light's place in turns,
 * tail how much of a turn is lit behind it, lock lights all of them. c0 is an unlit light (darkened), c2 a lit one and
 * c1 the hot head of the chase.
 */
export const captureLights = defineShape({
  name: 'capture-lights',
  about: 'Lights round a slanted ring with a chase of light: head and tail in turns, lock for all lit.',
  params: { radius: 0.7, squash: 0.4, count: 12, dot: 0.055, head: 0, tail: 0.35, lock: 0, bloom: 1 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 s = vec2(uv.x / p_squash, uv.y);
  float n = max(p_count, 1.0);
  float w = 6.2831853 / n;
  float idx = floor(atan(s.y, s.x) / w + 0.5);
  float ca = idx * w;
  vec2 pt = vec2(cos(ca) * p_squash, sin(ca)) * p_radius;
  float f = fract(p_head - mod(idx, n) / n);
  float lit = clamp(1.0 - f / max(p_tail, 0.01), 0.0, 1.0);
  float L = max(lit, p_lock);
  float head = lit * lit * (1.0 - p_lock * 0.6);
  // Neighbours stay apart where the slanted ring is tightest, at its top and bottom.
  float room = 0.42 * p_squash * p_radius * w;
  float r = max(min(p_dot * (0.7 + 0.55 * L), room), 1.3 * PIXEL);
  float d = length(uv - pt) - r;
  vec3 col = mix(c0 * 0.38, c2, smoothstep(0.0, 0.5, L));
  col = mix(col, c1, head);
  float a = max(fill(d), EDGE * 0.55 * p_bloom * L * halo(max(d, 0.0), r * 1.7));
  return vec4(inked(col, d), a);
}`,
});

/**
 * Pairs of latches above and below a slanted ring, closing on the probe between them. clamp is 0 open (sitting on the
 * rim) to 1 shut (tips on the probe at grip, the probe's half-height). lock lights the lamp at each latch's base.
 * c0 is the latch, c1 its clamping tip, c2 the lamp.
 */
export const captureLatches = defineShape({
  name: 'capture-latches',
  about: 'Latch pairs over and under a slanted ring that close on what is in the middle: clamp 0 open, 1 shut.',
  params: { radius: 0.7, squash: 0.4, pairs: 2, jaw: 0.11, grip: 0.22, clamp: 0, lock: 0 },
  glsl: `vec4 shape(vec2 uv) {
  float sqR = p_squash * p_radius;
  float m = max(p_pairs, 1.0);
  float pitch = 1.7 * sqR / m;
  float x0 = -0.5 * pitch * m;
  float cell = clamp(floor((uv.x - x0) / pitch), 0.0, m - 1.0);
  float cx = x0 + (cell + 0.5) * pitch;
  float rx = clamp(cx / sqR, -0.98, 0.98);
  float yRim = p_radius * sqrt(1.0 - rx * rx);
  float jw = max(clamp(pitch * 0.25, 0.035, 0.08), 1.4 * PIXEL);
  float tip = mix(yRim + 0.04, p_grip, clamp(p_clamp, 0.0, 1.0));
  vec2 q = vec2(uv.x - cx, abs(uv.y) - (tip + p_jaw));
  vec2 b = abs(q) - vec2(jw, p_jaw);
  float d = length(max(b, 0.0)) + min(max(b.x, b.y), 0.0) - 0.012;
  float t = q.y / p_jaw;
  vec3 col = mix(c0 * 0.7, c1, (1.0 - smoothstep(-0.65, -0.2, t)));
  float lamp = length(q - vec2(0.0, p_jaw * 0.55)) - jw * 0.42;
  col = mix(col, mix(c0 * 0.5, c2, p_lock), fillw(lamp, 0.05));
  return vec4(inked(col, d), fill(d));
}`,
});

/**
 * A probe seen from the side, its nose pointing along +x just inside the quad's right edge: a rounded nose, a body with a
 * panel seam and a docking collar, a narrower tail and a lamp on the nose. Sized in half-heights of the quad:
 * h the body's half-height, nose its length, collar how far behind the tip the collar sits. c0 is the hull, c1 the
 * collar and stripe, c2 the lamp (lit by lamp, 0 to 1).
 */
export const probeNose = defineShape({
  name: 'probe-nose',
  about: 'A docking probe seen from the side, nose to the right: hull in c0, collar and stripe in c1, nose lamp in c2.',
  params: { h: 0.74, nose: 1.1, collar: 1.5, lamp: 0, bloom: 1 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 q = vec2(uv.x * ASPECT, uv.y);
  float tipX = ASPECT * 0.97;
  float xs = tipX - p_nose;
  float t = clamp((q.x - xs) / p_nose, 0.0, 1.0);
  float tail = mix(0.72, 1.0, smoothstep(-ASPECT * 0.94, -ASPECT * 0.94 + 0.5, q.x));
  float hp = p_h * sqrt(1.0 - t * t) * tail;
  float d = (abs(q.y) - hp) * 0.8;
  d = max(d, q.x - tipX);
  d = max(d, -q.x - ASPECT * 0.94);
  float collarX = tipX - p_collar;
  float band = fillw(abs(q.x - collarX) - 0.1, 0.08) * step(abs(q.y), hp * 1.12 + 0.02);
  float stripe = fillw(abs(q.y - hp * 0.5) - hp * 0.1, 0.08) * step(q.x, xs) * step(q.x, collarX - 0.16);
  float seam = fillw(abs(q.x - xs) - 0.02, 0.08);
  vec3 col = mix(c0, c1, max(band, stripe * 0.8));
  col = mix(col, c0 * 0.55, seam * (1.0 - band));
  float lampD = length(q - vec2(tipX - p_nose * 0.38, 0.0)) - 0.12;
  col = mix(col, mix(c0 * 0.45, c2, p_lamp), fillw(lampD, 0.04));
  float a = max(fill(d), EDGE * 0.3 * p_bloom * p_lamp * halo(max(lampD, 0.0), 0.3) * step(d, 0.0));
  return vec4(inked(col, d), a);
}`,
});
