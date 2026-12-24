import { defineShape } from '../core/define.ts';

/** A ratchet dial drum seen face on: saw teeth, a deep index slot, tick marks and a hub. */
export const dialDrum = defineShape({
  name: 'dial-drum',
  about: 'A toothed ratchet dial drum seen face on, with one deep index slot and tick marks; turn spins it.',
  params: { teeth: 8, turn: 0 },
  glsl: `float dialDrumRadius(float k, float f) {
  float r = f < 0.66 ? mix(0.64, 0.98, f / 0.66) : f < 0.87 ? 0.98 : 0.64;
  if (k < 0.5 && f > 0.68 && f < 0.82) r = mix(0.34, 0.98, abs(f - 0.75) / 0.07);
  return r;
}
vec4 shape(vec2 uv) {
  float r = length(uv);
  float ang = atan(uv.y, uv.x);
  float pitch = 6.2831853 / max(p_teeth, 1.0);
  float t0 = (ang + p_turn - (0.9599311 - 0.92 * pitch)) / pitch;
  float f = fract(t0);
  float k = mod(floor(t0), p_teeth);
  float edge = dialDrumRadius(k, f);
  float d = r - edge;
  vec3 col = c0;
  // Painted bevel band along the teeth and rim.
  col = mix(col, c2, fillw(max(d, -d - 0.075), 0.12) * 0.9);
  // Recessed dial face, ringed by a bold accent band.
  float face = fillw(r - 0.54, 0.1);
  col = mix(col, c1, face);
  col = mix(col, c2, fillw(abs(r - 0.57) - 0.035, 0.1));
  // Bold tick marks at each tooth valley.
  float da = abs(fract(f - 0.92 + 0.5) - 0.5) * pitch * r;
  float tick = fillw(max(da - 0.05, max(r - 0.45, 0.3 - r)), 0.11);
  col = mix(col, c2, tick * face);
  // Hub and pin.
  col = mix(col, c2, fillw(r - 0.18, 0.12));
  col = mix(col, c0, fillw(r - 0.065, 0.09));
  return vec4(inked(col, d), fill(d));
}`,
});

/** A hooked ratchet pawl lever, pivot at the centre; turn kicks it about the pivot. */
export const dialPawl = defineShape({
  name: 'dial-pawl',
  about: 'A hooked ratchet pawl lever with its pivot at the centre; turn rocks it about the pivot.',
  params: { turn: 0 },
  glsl: `float dialPawlSeg(vec2 p, vec2 a, vec2 b, float r) {
  vec2 pa = p - a;
  vec2 ba = b - a;
  float h = clamp(dot(pa, ba) / max(dot(ba, ba), 1e-6), 0.0, 1.0);
  return length(pa - ba * h) - r;
}
vec4 shape(vec2 uv) {
  float c = cos(p_turn);
  float s = sin(p_turn);
  vec2 q = vec2(uv.x * c - uv.y * s, uv.x * s + uv.y * c);
  const vec2 u = vec2(-0.573576, -0.819152);
  const vec2 w = vec2(0.819152, -0.573576);
  vec2 st = vec2(dot(q, u), dot(q, w));
  float d = dialPawlSeg(st, vec2(0.0, 0.0), vec2(0.64, 0.0), 0.1);
  d = min(d, length(st) - 0.19);
  d = min(d, dialPawlSeg(st, vec2(0.56, -0.02), vec2(0.72, -0.13), 0.078));
  d = min(d, dialPawlSeg(st, vec2(0.66, -0.07), vec2(0.78, -0.04), 0.062));
  vec3 col = c0;
  col = mix(col, c1, fillw(st.y + 0.005, 0.11) * 0.9);
  col = mix(col, c2, fillw(length(st) - 0.075, 0.1));
  return vec4(inked(col, d), fill(d));
}`,
});

/** A machine back plate standing behind the drums, its top edge notched into an index pointer above each drum. */
export const dialFrame = defineShape({
  name: 'dial-frame',
  about: 'A bolted machine back plate whose top edge dips into an index pointer above each drum.',
  params: { count: 4 },
  glsl: `vec4 shape(vec2 uv) {
  float halfW = ((p_count - 1.0) * 0.5) * 2.7 + 1.08;
  float top = 2.6;
  float pN = 2.7 / halfW;
  float dNu = abs(fract((uv.x + ((p_count - 1.0) * 0.5) * pN) / pN + 0.5) - 0.5) * pN;
  float nw = 0.21 / halfW;
  float nd = 0.42 / (top * 0.5);
  float dRect = max(abs(uv.x) - 1.0, abs(uv.y) - 1.0);
  float cut = max(dNu - nw, (1.0 - nd * (1.0 - dNu / nw)) - uv.y);
  float d = max(dRect, -cut);
  vec3 col = c0;
  // Solid base plinth band along the floor.
  col = mix(col, c1, fillw(uv.y + 0.42, 0.12));
  // Inlaid rim line just inside the plate edge.
  col = mix(col, c1, fillw(abs(d + 0.085) - 0.03, 0.075));
  // Small indicator slot under each pointer.
  float slot = max(abs(dNu) - 0.018, abs(uv.y - (1.0 - nd - 0.1)) - 0.075);
  col = mix(col, c2, fillw(slot, 0.06));
  // Low base line along the floor.
  col = mix(col, c1, fillw(abs(uv.y + 0.86) - 0.022, 0.07));
  return vec4(inked(col, d), fill(d));
}`,
});
