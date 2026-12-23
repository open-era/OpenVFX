import { defineShape } from '../core/define.ts';

/** Side view of a cargo truck body in its own frame, wheel wells cut out for the axles beneath. */
export const truckBody = defineShape({
  name: 'truck-body',
  about: 'A cargo truck in side view: tall box body, lower cab with raked glass, hood, bumpers, lamps, stripe and chassis spring brackets.',
  params: { stripe: 0.06 },
  glsl: `float rbox(vec2 p, vec2 c, vec2 b, float r) {
  vec2 d = abs(p - c) - b + r;
  return length(max(d, 0.0)) + min(max(d.x, d.y), 0.0) - r;
}
vec4 shape(vec2 uv) {
  vec2 p = uv * vec2(2.32, 0.68);
  float x = p.x;
  float y = p.y;
  // Lower chassis rail and sill.
  float d = rbox(p, vec2(0.0, -0.32), vec2(2.06, 0.17), 0.05);
  // Tall cargo box behind the cab.
  d = min(d, rbox(p, vec2(-1.00, 0.18), vec2(1.06, 0.32), 0.045));
  // Lower cab cut by the raked windscreen.
  vec2 n = normalize(vec2(0.48, 0.28));
  float screen = dot(p - vec2(1.24, 0.40), n);
  float cab = max(rbox(p, vec2(0.84, 0.13), vec2(0.68, 0.27), 0.06), screen);
  d = min(d, cab);
  // Hood and nose.
  d = min(d, rbox(p, vec2(1.80, -0.21), vec2(0.34, 0.10), 0.035));
  // Bumpers.
  d = min(d, rbox(p, vec2(-2.11, -0.42), vec2(0.06, 0.065), 0.02));
  d = min(d, rbox(p, vec2(2.14, -0.405), vec2(0.055, 0.07), 0.02));
  // Spring brackets under the chassis at each axle.
  d = min(d, min(rbox(p, vec2(-1.42, -0.50), vec2(0.14, 0.045), 0.02), rbox(p, vec2(1.42, -0.50), vec2(0.14, 0.045), 0.02)));

  vec3 paint = mix(c0 * 0.60, c0, smoothstep(-0.49, 0.48, y));
  // Dark chassis skirt along the bottom.
  float skirt = max(-0.50 - y, y + 0.415);
  paint = mix(paint, c1 * 0.70, fillw(skirt, 0.045));
  // Thick accent stripe along the lower body.
  float stripe = abs(y + 0.26) - p_stripe;
  paint = mix(paint, c2, fillw(stripe, 0.05));
  // Roof rail shade on the cargo box.
  float rail = max(y - 0.50, 0.40 - y);
  paint = mix(paint, c1 * 0.78, fillw(rail, 0.05) * (1.0 - smoothstep(0.0, 0.14, x)));
  // Cargo door seams.
  float seam = min(abs(x + 1.36), abs(x + 0.70)) - 0.018;
  seam = max(seam, max(-0.10 - y, y - 0.36));
  paint = mix(paint, c1 * 0.52, fillw(seam, 0.04));
  // Cargo latch bar.
  float latch = max(abs(x + 1.03) - 0.10, abs(y - 0.03) - 0.025);
  paint = mix(paint, c2, fillw(latch, 0.03));
  // Cab door seam and handle.
  float doorSeam = max(abs(x - 0.56) - 0.016, max(-0.12 - y, y - 0.36));
  paint = mix(paint, c1 * 0.52, fillw(doorSeam, 0.04));
  float handle = max(abs(x - 0.66) - 0.06, abs(y + 0.02) - 0.022);
  paint = mix(paint, c2, fillw(handle, 0.03));
  // Raked cab glass split by a pillar.
  float win = max(rbox(p, vec2(1.00, 0.18), vec2(0.32, 0.18), 0.035), screen + 0.075);
  float pillar = max(abs(x - 0.98) - 0.032, abs(y - 0.18) - 0.20);
  win = max(win, -pillar);
  vec3 glass = mix(c1 * 0.22, c1 * 0.72, smoothstep(0.0, 0.36, y));
  float streak = abs((x - 0.88) - (y - 0.18) * 0.50) - 0.035;
  glass = mix(glass, mix(c1, c2, 0.5), 0.6 * fillw(streak, 0.03));
  paint = mix(paint, glass, fillw(win, 0.06));
  paint = mix(paint, c1 * 0.45, fillw(abs(win) - 0.022, 0.035));
  // Headlamp and tail lamp.
  float head = max(abs(x - 2.02) - 0.055, abs(y + 0.20) - 0.045);
  paint = mix(paint, mix(c2, c0, 0.35), fillw(head, 0.03));
  float tail = max(abs(x + 2.00) - 0.05, abs(y + 0.31) - 0.05);
  paint = mix(paint, c2, fillw(tail, 0.03));
  return vec4(inked(paint, d * 1.4), fill(d));
}`,
});

export const truckWheel = defineShape({
  name: 'truck-wheel',
  about: 'A truck tyre with tread blocks, five-spoke rim, lug ring and hub cap.',
  params: { bulge: 0, phase: 0 },
  glsl: `vec4 shape(vec2 uv) {
  float r = length(uv);
  float ang = atan(uv.y, uv.x + 0.00001);
  float turn = ang + p_phase;
  float d = r - 0.885;
  // Rubber tyre with tread blocks on the outer band.
  vec3 rubber = mix(c1 * 0.20, c1 * 0.48, smoothstep(-0.85, 0.85, uv.y));
  float treadBand = max(0.67 - r, r - 0.86);
  float tread = 0.5 + 0.5 * cos(turn * 14.0);
  rubber = mix(rubber, c1 * 0.13, fillw(treadBand, 0.07) * smoothstep(0.35, 0.75, tread));
  rubber = mix(rubber, c1 * 0.10, 0.7 * fillw(abs(r - 0.76) - 0.018, 0.04));
  rubber *= 1.0 - 0.28 * p_bulge * (1.0 - smoothstep(-0.88, -0.5, uv.y));
  // Metal rim with a dark well and five spokes.
  vec3 metal = mix(c2 * 0.66, c2, smoothstep(-0.6, 0.6, uv.y));
  vec3 col = mix(rubber, c1 * 0.32, fillw(r - 0.55, 0.12));
  col = mix(col, metal, fillw(r - 0.56, 0.12));
  float well = fillw(r - 0.50, 0.10);
  float spoke = smoothstep(-0.2, 0.35, cos(5.0 * turn));
  col = mix(col, mix(c1 * 0.30, metal, spoke), well);
  col = mix(col, mix(c2, c0, 0.35), fillw(abs(r - 0.56) - 0.035, 0.06));
  // Six-lobed lug ring and hub cap.
  float lugR = 0.335 + 0.05 * cos(6.0 * turn);
  col = mix(col, c0, fillw(abs(r - lugR) - 0.042, 0.06));
  col = mix(col, c0, fillw(r - 0.14, 0.08));
  col = mix(col, mix(c2, c0, 0.5), fillw(r - 0.065, 0.05));
  return vec4(inked(col, d), fill(d));
}`,
});

export const coilSpring = defineShape({
  name: 'coil-spring',
  about: 'A vertical coil spring around a damper rod, its coils bunching as the quad shortens and its end seats kept thick.',
  params: { turns: 5, wire: 0.18, ratio: 1 },
  glsl: `vec4 shape(vec2 uv) {
  float turns = max(p_turns, 1.0);
  float y = uv.y;
  float fx = 0.62 * cos(y * turns * 3.14159265 / 0.84);
  float coilD = max(abs(uv.x - fx) - p_wire, abs(y) - 0.84);
  float rodD = max(abs(uv.x) - 0.07, abs(y) - 0.84);
  float pt = min(0.10 / max(p_ratio, 0.18), 0.10);
  float plateD = max(abs(abs(y) - 0.82) - pt, abs(uv.x) - 0.74);
  vec3 coil = mix(c0, c2, smoothstep(-0.62, 0.62, uv.x));
  coil = mix(coil, c2, 0.45 * fillw(abs(uv.x - fx) - p_wire * 0.3, 0.07));
  vec3 rod = mix(c1 * 0.55, c0, 0.4);
  vec3 col = mix(rod, coil, fillw(coilD, 0.12));
  col = mix(col, c2, fillw(plateD, 0.14));
  float cov = max(max(fillw(coilD, 0.12), fillw(plateD, 0.14)), fillw(rodD, 0.07));
  return vec4(col, cov);
}`,
});
