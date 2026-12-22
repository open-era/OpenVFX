import { defineShape } from '../core/index.ts';

// The face, engraving and travelling head use the same coordinates. The
// recording surface ends at .8; the reader shoes ride just outside its rim.
export const scanPlatter = defineShape({
  name: 'scan-platter',
  about: 'Bevelled optical platter with a spindle hole and paired bands of reflected light.',
  params: { hub: 0.2, phase: 0, shade: 1 },
  glsl: `vec4 shape(vec2 uv) {
  float r = length(uv);
  float d = max(r - 0.8, p_hub * 0.42 - r);
  vec2 q = uv / max(0.001, r);
  float fan = abs(dot(q, vec2(cos(p_phase), sin(p_phase))));
  float sheen = smoothstep(0.68, 0.99, fan);
  float foil = smoothstep(0.935, 0.99, fan);
  vec3 face = mix(c0, c1, 0.13 + 0.5 * sheen + 0.12 * r);
  face = mix(face, c2, 0.45 * foil) * (0.53 + 0.23 * sheen + 0.12 * r);
  float lip = stroke(r - 0.756, 0.044);
  face = mix(face, mix(c1, c2, sheen), lip);
  face = mix(face, c0, fillw(r - p_hub, 0.15));
  face = mix(face, c1, stroke(r - p_hub * 0.82, p_hub * 0.24));
  face = mix(face, c2, stroke(r - p_hub * 0.57, p_hub * 0.09));
  return vec4(inked(face * p_shade, d), fillw(d, 0.25));
}`,
});

export const scanTracks = defineShape({
  name: 'scan-tracks',
  about: 'Broken concentric data lanes with an asymmetric angular index and a pair of timing notches.',
  params: { hub: 0.2, lanes: 4, phase: 0, coverage: 0.5 },
  glsl: `vec4 shape(vec2 uv) {
  float r = length(uv);
  float a = atan(uv.y, uv.x + 0.00001) - p_phase;
  float inner = p_hub + 0.028;
  float pitch = (0.67 - inner) / p_lanes;
  float lane = (r - inner) / pitch;
  float n = floor(lane);
  float f = fract(lane);
  float sector = fract(a * 0.15915494 + 0.37 * n);
  float gap = abs(sector - 0.5) - p_coverage * 0.5;
  float band = abs(f - 0.46) * pitch - pitch * 0.23;
  float trim = max(inner - r, r - 0.67);
  float track = fillw(max(trim, max(band, gap * r * 6.2831853)), 0.05);
  float tick = fillw(max(abs(r - 0.699) - 0.018, (abs(fract(a * 3.81971863) - 0.5) - 0.28) * 0.18), 0.05);
  float index = fillw(max(abs(r - 0.583) - 0.128, abs(atan(sin(a), cos(a))) * r - 0.055), 0.09);
  float marks = fillw(max(abs(r - 0.68) - 0.035, abs(abs(atan(sin(a), cos(a))) - 0.19) * r - 0.022), 0.045);
  vec3 paint = mix(c0, c1, mod(n, 2.0));
  paint = mix(paint, c1, tick);
  paint = mix(paint, c2, max(index, marks));
  return vec4(paint, max(max(track, tick), max(index, marks)));
}`,
});

export const scanHead = defineShape({
  name: 'scan-head',
  about: 'A luminous chord with two reader shoes travelling on the outer rim.',
  params: { height: 0, width: 0.045, shoe: 0.075, shade: 1 },
  glsl: `vec4 shape(vec2 uv) {
  float halfSpan = sqrt(max(0.0, 0.64 - p_height * p_height));
  vec2 q = vec2(abs(uv.x) - halfSpan, abs(uv.y - p_height));
  float w = max(p_width, PIXEL * 0.88);
  float bar = max(q.x, q.y - w);
  float socket = max(abs(q.x) - p_shoe * 0.56, q.y - p_shoe * 1.08);
  socket = max(socket, abs(q.x) + q.y - p_shoe * 1.32);
  float d = min(bar, socket) - 0.013;
  vec3 paint = mix(c0, c1, fillw(q.y - w * 0.58, 0.035));
  paint = mix(paint, c2 * 0.26, fillw(socket, 0.06));
  paint = mix(paint, c1, fillw(socket + p_shoe * 0.29, 0.04));
  paint = mix(c2 * 0.26, paint, fillw(d + 0.014, 0.025));
  return vec4(paint * p_shade, fillw(d, 0.06));
}`,
});

export const scanWake = defineShape({
  name: 'scan-wake',
  about: 'A directional reflection left by the scanner, clipped to the moving chord of the disc.',
  params: { height: 0, travel: 1, spread: 0.2, width: 0.045 },
  glsl: `vec4 shape(vec2 uv) {
  float y = uv.y - p_height;
  float behind = -y * p_travel;
  float depth = p_spread * abs(p_travel);
  float edge = length(uv) - 0.798;
  float falloff = 1.0 - smoothstep(0.0, depth + 0.001, max(0.0, abs(y) - p_width));
  float tail = falloff * smoothstep(0.0, 0.018, behind);
  float light = halo(max(0.0, abs(y) - p_width), 0.11);
  float intensity = EDGE > 0.2 ? 0.65 * tail + 0.32 * light : step(0.53, tail);
  return vec4(mix(c0, c1, falloff * 0.64), intensity * fillw(edge, 0.12));
}`,
});
