import { defineShape } from '../core/define.ts';

// A tall pale haze of light hanging in the broken opening of a gateway, ragged along its edges.
export const gatewayVeil = defineShape({
  name: 'broken-gateway-veil',
  about: 'A tall pale haze of light filling a broken gateway, its edges torn and drifting.',
  params: { flicker: 1, look: 0 },
  glsl: `vec4 shape(vec2 uv) {
  float y = uv.y;
  float flow = vnoise(vec2(uv.x * 2.1 + PLAY * 5.0, y * 1.6 - T * 0.5));
  float torn = vnoise(vec2(uv.x * 5.4 + PLAY * 3.0, y * 3.1 - T * 0.9)) - 0.5;
  float w = (0.45 + 0.14 * flow) * (1.0 - 0.46 * y * y);
  float x = uv.x - 0.10 * y * p_look + 0.04 * sin(y * 3.4 + PLAY * 6.0);
  float d = abs(x) - w + torn * 0.12;
  d = max(d, max(-y - 0.86, y - 0.88));
  float r = length(vec2(x * 0.92, y * 0.74));
  vec3 col = mix(c1, c0, smoothstep(0.84, 0.26, r));
  col = mix(col, c2, smoothstep(0.56, 0.04, r) * 0.7);
  if (EDGE < 0.2) {
    float df = abs(x) - (w * 0.52 + 0.05) + torn * 0.06;
    df = max(df, max(-y - 0.40, y - 0.44));
    vec3 band = mix(c0, c2, fillw(abs(x) - w * 0.30, 0.12));
    return vec4(inked(band, df), fill(df));
  }
  float a = smoothstep(0.0, 0.44, -d) * (0.42 + 0.58 * p_flicker);
  return vec4(col, a * 0.78);
}`,
});

// A pale watcher's eye: a bright iris, a dark slit pupil, a glint, and a lid that blinks it narrow.
export const watchEye = defineShape({
  name: 'broken-gateway-eye',
  about: 'A pale eye of light with a ringed iris, dark slit pupil, glint and blinking lid.',
  params: { open: 1, look: 0, dilate: 0.5, glow: 1 },
  glsl: `vec4 shape(vec2 uv) {
  float open = max(0.12, p_open);
  float rx = 0.66;
  float ry = max(0.06, 0.46 * open);
  float dEye = (length(vec2(uv.x / rx, uv.y / ry)) - 1.0) * ry;
  vec2 iq = uv - vec2(p_look * 0.17, 0.0);
  float rIris = 0.40 * (0.82 + 0.18 * open);
  float dIris = length(iq) - rIris;
  float dIrisIn = max(dIris, dEye);
  float pw = max(0.07, 0.12 + 0.08 * p_dilate);
  float ph = 0.28 + 0.10 * p_dilate;
  float dPupil = (length(vec2(iq.x / pw, iq.y / ph)) - 1.0) * pw;
  float dSlit = max(dPupil, dIrisIn);
  float dGlint = max(length(iq - vec2(-0.10, 0.13)) - 0.055, dIrisIn);
  vec3 deep = c1 * (EDGE < 0.2 ? 0.5 : 0.72);
  vec3 pale = mix(c0, c2, smoothstep(0.68, 0.22, length(uv)) * 0.55);
  vec3 iris = mix(mix(c0, c2, 0.5), c2, smoothstep(0.34, 0.05, length(iq)));
  iris = mix(iris, deep, stroke(dIris + 0.06, 0.045));
  vec3 col = mix(pale, iris, fill(dIrisIn));
  col = mix(col, deep, fill(dSlit));
  col = mix(col, c2, fill(dGlint));
  if (EDGE < 0.2) {
    return vec4(inked(col, dEye), fill(dEye));
  }
  float haloC = halo(length(uv), 0.98) * p_glow;
  return vec4(col, max(fill(dEye), EDGE * haloC * 0.5));
}`,
});

// Pale light spilling out through the gateway and fanning across the floor toward the viewer.
export const gatewaySpill = defineShape({
  name: 'broken-gateway-spill',
  about: 'A fan of pale light spilling from a gateway across the floor.',
  params: { flicker: 1 },
  glsl: `vec4 shape(vec2 uv) {
  float y = uv.y;
  float flow = vnoise(vec2(uv.x * 3.0 + PLAY * 4.0, y * 2.4 + T * 0.35));
  float fan = 0.30 + 0.46 * (0.55 - y * 0.5);
  float sx = uv.x + 0.05 * sin(y * 4.0 + PLAY * 5.0);
  float d = abs(sx) - fan + (flow - 0.5) * 0.15;
  d = max(d, max(-y - 0.84, y - 0.88));
  float r = length(vec2(sx * 0.78, y * 0.72));
  vec3 col = mix(c1, c0, smoothstep(0.84, 0.28, r));
  col = mix(col, c2, smoothstep(0.66, 0.08, r) * 0.85);
  if (EDGE < 0.2) {
    float inner = fillw(abs(sx) - fan * 0.52 + (flow - 0.5) * 0.08, 0.16);
    vec3 band = mix(c0, c1, smoothstep(-0.85, 0.85, y));
    band = mix(band, c2, inner);
    return vec4(inked(band, d * 0.8), fill(d));
  }
  float a = smoothstep(0.0, 0.42, -d) * (0.6 + 0.4 * p_flicker);
  return vec4(col, a * 0.86);
}`,
});
