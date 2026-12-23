import { defineShape } from '../core/define.ts';

// Shapes for light.flute-bright-line. All colours come from the layer's three roles c0, c1, c2.
// Geometry is expressed in "body units": one unit is the quad's half-height (the glass tube's radius is
// 0.74 of it), and the quad's half-width is ASPECT times that. Shapes that share the hole row use the same
// numbers, passed by the effect, so the holes, the light spilling out of them and the spots on the floor line up.

/** Side silhouette of the glass flute tube, used by 2D hosts in place of the lathe solid. */
export const fluteBody = defineShape({
  name: 'flute-body',
  about: 'A horizontal turned glass tube with a headjoint collar and a soft sheen along its shoulder.',
  params: { collar: 0.84 },
  glsl: `vec4 shape(vec2 uv) {
  float soft = smoothstep(0.18, 0.45, EDGE);
  float R = 0.74;
  float x = uv.x * ASPECT;
  float d = length(vec2(max(abs(x) - (ASPECT - R), 0.0), uv.y)) - R;
  float c = clamp(uv.y / R, -1.0, 1.0);
  // cylinder shading: deep under the tube, lit glass on top
  vec3 rgb = mix(c0 * 0.68, c0, smoothstep(-0.9, 0.2, c));
  rgb = mix(rgb, c1, smoothstep(-0.3, 0.9, c) * 0.6);
  rgb = mix(rgb, c2, exp(-pow(abs((c - 0.52) / 0.2), 2.0)) * 0.62);
  // the darker bore the bright line runs inside
  rgb = mix(rgb, c0 * 0.45, fillw(abs(uv.y) - R * 0.42, 0.5) * 0.55);
  // headjoint collar: two bands near the left end
  float xb = x + p_collar * ASPECT;
  float bands = max(fillw(abs(xb) - R * 0.42, 0.4), fillw(abs(xb - R * 1.08) - R * 0.18, 0.24));
  rgb = mix(rgb, mix(c1, c2, 0.45), bands * 0.78);
  float a = max(fill(d), soft * 0.34 * halo(max(d, 0.0), 0.34));
  return vec4(inked(rgb, d), a);
}`,
});

/** The finger holes and the embouchure: dark mouths with rims that light up as a surge passes. */
export const fluteHoles = defineShape({
  name: 'flute-holes',
  about: 'A row of oval finger holes and a larger embouchure with bright rims that flare as light reaches them.',
  params: { holes: 6, h0: 0.04, h1: 0.72, e: -0.46, pulses: 1, cycles: 1, lit: 1, lift: 0.3 },
  glsl: `vec4 shape(vec2 uv) {
  float soft = smoothstep(0.18, 0.45, EDGE);
  float R = 0.74;
  float x = uv.x * ASPECT;
  float n = max(p_holes, 1.0);
  float t = clamp((uv.x - p_h0) / max(p_h1 - p_h0, 0.001), 0.0, 1.0) * max(n - 1.0, 1.0);
  float k = floor(t + 0.5);
  float hxu = mix(p_h0, p_h1, k / max(n - 1.0, 1.0));
  float hr = R * 0.34;
  vec2 q = vec2((x - hxu * ASPECT) / (hr * 1.34), (uv.y - p_lift) / hr);
  float d = (length(q) - 1.0) * hr;
  vec2 qe = vec2((x - p_e * ASPECT) / (hr * 1.52), (uv.y - p_lift - hr * 0.12) / (hr * 1.2));
  float de = (length(qe) - 1.0) * hr;
  float dh = min(d, de);
  // travelling surge along the flute
  float wv = pow(0.5 + 0.5 * cos(6.2831853 * ((hxu + 1.0) * 0.5 * p_pulses - U * p_cycles)), 2.5);
  float wvE = pow(0.5 + 0.5 * cos(6.2831853 * ((p_e + 1.0) * 0.5 * p_pulses - U * p_cycles)), 2.5);
  float nearE = step(de, d);
  float hot = p_lit * mix(wv, wvE, nearE);
  float rim = max(stroke(d - hr * 0.04, hr * 0.26), stroke(de - hr * 0.05, hr * 0.28));
  vec3 mouth = mix(c0 * 0.24, c2, hot * 0.95);
  vec3 ring = mix(mix(c1, c2, 0.22), c2, hot);
  vec3 rgb = mix(mouth, ring, clamp(rim, 0.0, 1.0));
  rgb = mix(rgb, c2, hot * 0.3);
  float a = max(max(fill(dh), rim), soft * (0.3 + 0.7 * hot) * halo(max(dh, 0.0), hr * 1.7));
  return vec4(rgb, a);
}`,
});

/** Light spilling upward out of each hole as a soft tapered shaft. */
export const fluteSpill = defineShape({
  name: 'flute-spill',
  about: 'Tapered shafts of light fanning up from the finger holes and embouchure, brighter as a surge passes.',
  params: { xs: 6, hb: 2, holes: 6, h0: 0.02, h1: 0.68, e: -0.44, pulses: 1, cycles: 1, lift: 0.3, w: 0.42, lean: 0.12, top: 1 },
  glsl: `float shaft(float x, float vy, float hx, float height, float wBase, out float hot) {
  float t = vy - p_lift;
  float u = clamp(t / max(height, 0.001), 0.0, 1.0);
  float w = wBase * (0.34 + 1.05 * u) * pow(1.0 - u, 0.18);
  float cx = hx + p_lean * max(t, 0.0);
  float dx = abs(x - cx);
  float d = max(dx - w, -t);
  hot = pow(clamp(1.0 - dx / max(w, 0.0005), 0.0, 1.0), 1.7) * pow(1.0 - u, 0.45) * smoothstep(0.0, 0.16, t);
  return d;
}
vec4 shape(vec2 uv) {
  float soft = smoothstep(0.18, 0.45, EDGE);
  float X = uv.x * p_xs;
  float vy = (uv.y + 1.0) * p_hb;
  float n = max(p_holes, 1.0);
  float t = clamp((uv.x - p_h0) / max(p_h1 - p_h0, 0.001), 0.0, 1.0) * max(n - 1.0, 1.0);
  float k = floor(t + 0.5);
  float hxu = mix(p_h0, p_h1, k / max(n - 1.0, 1.0));
  float hT = 2.0 * p_hb - p_lift - p_top;
  float h1v;
  float d1 = shaft(X, vy, hxu * p_xs, hT, p_w, h1v);
  float h2v;
  float d2 = shaft(X, vy, p_e * p_xs, hT * 0.92, p_w * 1.35, h2v);
  float dB = min(d1, d2);
  float near1 = step(d1, d2);
  float wv = pow(0.5 + 0.5 * cos(6.2831853 * ((hxu + 1.0) * 0.5 * p_pulses - U * p_cycles)), 2.5);
  float wvE = pow(0.5 + 0.5 * cos(6.2831853 * ((p_e + 1.0) * 0.5 * p_pulses - U * p_cycles)), 2.5);
  float lit = mix(h2v * (0.45 + 0.55 * wvE), h1v * (0.4 + 0.6 * wv), near1);
  float core = mix(h2v * wvE, h1v * wv, near1);
  vec3 rgb = mix(c0, c2, clamp(lit * 0.85, 0.0, 1.0));
  rgb = mix(rgb, c1, clamp(core * 0.8, 0.0, 1.0));
  float uH = clamp((vy - p_lift) / max(hT, 0.001), 0.0, 1.0);
  float a = fillw(dB, 0.3) * pow(1.0 - uH, 0.55 * soft);
  a = max(a, soft * (0.25 + 0.55 * lit) * pow(1.0 - uH, 0.8) * halo(max(dB, 0.0), 0.42));
  return vec4(rgb, a);
}`,
});

/** The pool of light cast on the floor below the flute, with a bright band and spots under each hole. */
export const flutePool = defineShape({
  name: 'flute-pool',
  about: 'An oval pool of light on the ground with a warm band and spots beneath each hole.',
  params: { fx: 1, holes: 6, h0: 0.04, h1: 0.72, pulses: 1, cycles: 1 },
  glsl: `vec4 shape(vec2 uv) {
  float soft = smoothstep(0.18, 0.45, EDGE);
  float d = length(uv) - 1.0;
  float n = max(p_holes, 1.0);
  float ux = uv.x / max(p_fx, 0.001);
  float t = clamp((ux - p_h0) / max(p_h1 - p_h0, 0.001), 0.0, 1.0) * max(n - 1.0, 1.0);
  float k = floor(t + 0.5);
  float hxu = mix(p_h0, p_h1, k / max(n - 1.0, 1.0));
  float wv = pow(0.5 + 0.5 * cos(6.2831853 * ((hxu + 1.0) * 0.5 * p_pulses - U * p_cycles)), 2.5);
  float sx = (ux + 1.0) * 0.5;
  float stream = pow(0.5 + 0.5 * cos(6.2831853 * (sx * p_pulses - U * p_cycles)), 2.5);
  float band = exp(-pow(abs(uv.y / 0.15), 2.0)) * (1.0 - smoothstep(0.4, 0.97, abs(uv.x)));
  float spot = exp(-pow(abs((uv.x - hxu * p_fx) / 0.075), 2.0) - pow(abs(uv.y / 0.17), 2.0));
  float lit = clamp(band * (0.32 + 0.68 * stream) + spot * (0.3 + 0.7 * wv), 0.0, 1.0);
  float pool = fillw(d, 0.5);
  vec3 rgb = mix(c0 * 0.52, c1 * 0.66, 0.62);
  rgb = mix(rgb, c1 * 1.05, lit * 0.85);
  rgb = mix(rgb, c2, clamp(band * stream + spot * wv, 0.0, 1.0) * 0.7);
  float a = max(pool, soft * 0.42 * halo(max(d, 0.0), 0.46));
  return vec4(inked(rgb, d), a);
}`,
});
