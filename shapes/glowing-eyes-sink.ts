import { defineShape } from '../core/define.ts';

// A single glowing almond eye: c0 is the eye body, c1 the iris and c2 the hot slit and catchlight. The lid opens,
// squints and tilts by its inputs, and dim fades the light as the eye sinks beneath the water.
export const sinkingEye = defineShape({
  name: 'sinking-eye',
  about: 'A glowing almond eye with a bright iris, a slit pupil and a catchlight; open 0 shuts it.',
  params: { open: 1, gaze: 0, slant: 0.16, slit: 0.55, dim: 1, glow: 1, side: 1 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 q = vec2(uv.x * p_side, uv.y);
  q.y += p_slant * q.x * q.x;
  float w = 0.84;
  float nx = clamp(q.x / w, -1.0, 1.0);
  float lid = max(0.02, 0.56 * p_open * pow(max(0.0, 1.0 - nx * nx), 0.86));
  float d = max(abs(q.y) - lid, abs(q.x) - w) * 0.92;
  vec2 c = vec2(p_gaze * 0.26, 0.0);
  vec2 v = q - c;
  float r = length(v);
  float irisR = 0.34;
  float hot = clamp(1.0 - r / irisR, 0.0, 1.0);
  float ang = atan(v.y, v.x);
  float streak = 0.5 + 0.5 * sin(ang * 12.0 + p_gaze * 5.0);
  vec3 irisCol = mix(c1, c2, p_dim * (0.34 + 0.66 * hot * hot));
  irisCol = mix(irisCol, c2, 0.16 * streak * p_dim);
  vec3 body = mix(c0, c1, 0.1 + 0.26 * (1.0 - smoothstep(0.0, max(0.02, p_open * 0.54), abs(q.y))));
  body *= 0.62 + 0.38 * p_dim;
  float irisMask = clamp(fillw(max(r - irisR, d), 0.55), 0.0, 1.0);
  body = mix(body, irisCol, irisMask);
  float pw = max(0.032, 0.085 * p_slit * (0.4 + 0.6 * p_open));
  float pd = length(vec2(v.x / pw, v.y / (irisR * 0.94)));
  float pupil = clamp(fillw((pd - 1.0) * 0.12, 0.45), 0.0, 1.0);
  vec3 deep = mix(c0, c1, 0.25) * 0.18;
  body = mix(body, deep, pupil * irisMask);
  float glint = clamp(fillw(length(v + vec2(0.1, -0.11)) - 0.055, 0.22), 0.0, 1.0);
  body = mix(body, c2, glint * irisMask * p_dim);
  float aura = EDGE * p_glow * p_dim * (0.3 + 0.7 * hot) * halo(max(d, 0.0), 0.42);
  return vec4(inked(body, d), max(fill(d), aura));
}`,
});

// One ripple crest on the water plane: a lit inner lip, a shaded outer trough and broken glints that travel around
// the ring as it spreads. c0 is the crest body, c1 the trough and c2 the hot lip and glints.
export const sinkingRipples = defineShape({
  name: 'sinking-ripples',
  about: 'One expanding water ripple crest with a hot inner lip, a shaded trough and broken glints.',
  params: { width: 0.045, chop: 0.35, glints: 5, phase: 0, span: 0.76 },
  glsl: `vec4 shape(vec2 uv) {
  float t = clamp(U, 0.0, 1.0);
  float r = length(uv);
  float ang = atan(uv.y, uv.x);
  float run = 1.0 - pow(1.0 - t, 2.3);
  float wob = sin(ang * 3.0 + p_phase + t * 2.4) + 0.45 * sin(ang * 5.0 - p_phase * 1.7 - t * 3.1);
  float radius = p_span * (0.045 + 0.855 * run) * (1.0 + 0.075 * p_chop * (1.0 - 0.45 * t) * wob);
  float d = r - radius;
  float lit = clamp(0.5 + 0.42 * sin(ang) + 0.2 * wob * p_chop, 0.0, 1.0);
  float w = p_width * (0.72 + 0.56 * lit) * (1.0 - 0.34 * t);
  w = min(w, 0.1);
  if (EDGE <= 0.2) {
    w *= 0.24 + 0.76 * (1.0 - smoothstep(0.58, 0.9, t));
    if (PIXEL == 0.0) {
      w = min(w * 1.3, 0.1);
    }
  }
  float rim = stroke(d, w);
  float lip = stroke(d + w * 0.55, w * 0.42);
  float trough = stroke(d - w * 1.32, w * 0.52);
  float bead = smoothstep(0.56, 0.9, 0.5 + 0.5 * sin(ang * p_glints + p_phase * 2.1 + t * 1.9)) * smoothstep(0.15, 0.7, lit);
  float accent = clamp(lip + rim * bead * 0.9, 0.0, 1.0);
  vec3 rgb = mix(c0, c1, smoothstep(-w * 0.35, w * 0.55, d));
  rgb = mix(rgb, c2, accent);
  rgb = mix(rgb, c1, clamp(trough * (1.0 - rim), 0.0, 1.0) * 0.85);
  if (EDGE > 0.2) {
    float life = smoothstep(0.0, 0.07, t) * (1.0 - smoothstep(0.46, 0.97, t));
    float a = max(rim, max(lip, trough * 0.55));
    a = max(a, halo(abs(d), w * 3.6 + 0.02) * 0.42);
    return vec4(rgb, a * life);
  }
  float show = step(0.075, t) * step(t, 0.9);
  vec3 solid = mix(c0, c1, step(0.0, d));
  solid = mix(solid, c2, step(0.5, accent * 1.4));
  solid = mix(solid, c1, step(0.5, trough * (1.0 - rim)));
  float a = step(0.45, max(rim, max(lip, trough))) * show;
  return vec4(solid, a);
}`,
});

// A pool of light on the water surface: a soft radial falloff in soft themes, flat steps of colour in flat themes
// so no partial alpha or dither is left there. c0 is the outer edge, c1 the centre.
export const sinkingPool = defineShape({
  name: 'sinking-pool',
  about: 'A pool of light on the water: a soft falloff in soft themes and flat halo rings in flat themes.',
  params: { power: 2, dim: 1 },
  glsl: `vec4 shape(vec2 uv) {
  float r = length(uv);
  float x = clamp(1.0 - r, 0.0, 1.0);
  if (EDGE <= 0.2) {
    float outer = step(0.72, r) * step(r, 0.9);
    float inner = step(0.36, r) * step(r, 0.56);
    return vec4(mix(c0, c1, inner), max(outer, inner));
  }
  return vec4(mix(c0, c1, x * x), pow(x, p_power) * p_dim);
}`,
});
