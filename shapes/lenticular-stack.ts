import { defineShape } from '../core/define.ts';

// One smooth lens-shaped cloud plate: a lit crown, a shaded underside and pearly sheen bands drifting across the face.
export const lensCloud = defineShape({
  name: 'lenticular-cloud',
  about: 'A smooth lens-shaped cloud with a shaded underside, a lit crown and bright sheen bands sliding across it.',
  params: { phase: 0, sheen: 0.7, seed: 0.37, bands: 2 },
  glsl: `vec4 shape(vec2 uv) {
  float S = 0.93;
  float qx = uv.x / S;
  float ax = abs(qx);
  float env = max(0.0, 1.0 - ax * ax);
  float top = pow(env, 0.68) * S;
  float bot = -pow(env, 0.96) * S;
  float fTop = uv.y - top;
  float fBot = bot - uv.y;
  float f = max(fTop, fBot);
  float slope = 0.0;
  if (fTop >= fBot) {
    slope = 2.0 * 0.68 * ax * pow(max(env, 0.0001), -0.32) / max(ASPECT, 0.2);
  } else {
    slope = 2.0 * 0.96 * ax * pow(max(env, 0.0001), -0.04) / max(ASPECT, 0.2);
  }
  float d = f / sqrt(1.0 + min(slope * slope, 36.0));
  d = max(d, (abs(uv.x) - S) * ASPECT);
  float ds = d * 0.55;
  float v = clamp((uv.y - bot) / max(top - bot, 0.0001), 0.0, 1.0);
  float x = clamp(qx, -1.0, 1.0);
  float grain = 0.58 * vnoise(vec2(x * 2.3 + p_seed * 13.0, v * 2.7 + 1.0))
    + 0.42 * vnoise(vec2(x * 4.4 - p_seed * 7.0 + 3.0, v * 5.1 + 6.0));
  vec3 col = mix(c1, c0, smoothstep(0.04, 0.56, v));
  col = mix(col, c2, smoothstep(0.66, 0.98, v) * 0.72);
  col *= 0.86 + 0.26 * grain;
  col *= mix(0.72, 1.0, smoothstep(0.0, 0.34, v));
  float edge = max(-d, 0.0);
  float ph = 6.2831853 * p_phase;
  float rim = halo(edge, 0.12) * smoothstep(0.32, 0.9, v);
  col = mix(col, c2, clamp(rim * p_sheen * (0.72 + 0.28 * sin(ph + x * 4.5 + p_seed * 6.0)), 0.0, 1.0));
  float lane = x * p_bands + 0.32 * v + 0.25 * sin(x * 2.8 + p_seed * 5.0);
  float glide = sin(ph + lane * 2.2 + p_seed * 4.0);
  float glide2 = sin(2.0 * ph + lane * 4.1 - p_seed * 6.0 + 1.4);
  float m = 0.7 * glide + 0.3 * glide2;
  float light = smoothstep(0.35, 0.95, m);
  float trough = smoothstep(0.55, 1.0, -m);
  col = mix(col, c2, light * 0.62 * p_sheen);
  col = mix(col, c1, trough * 0.28 * p_sheen);
  float a = fill(ds);
  return vec4(inked(clamp(col, 0.0, 1.0), ds), a);
}`,
});

// A bright crescent cap that hugs the top rim of one lens plate, with travelling glints along its length.
export const lensRim = defineShape({
  name: 'lenticular-rim',
  about: 'A bright crescent cap along the upper rim of a lens cloud, with travelling glints.',
  params: { phase: 0, thickness: 0.2, seed: 0.37 },
  glsl: `vec4 shape(vec2 uv) {
  float S = 0.93;
  float qx = uv.x / S;
  float ax = abs(qx);
  float env = max(0.0, 1.0 - ax * ax);
  float top = pow(env, 0.68) * S;
  float grow = pow(env, 0.55);
  float thick = max(p_thickness * grow * S, PIXEL * 1.25) * smoothstep(0.0, 0.08, env);
  float inner = top - thick;
  float f = max(uv.y - top, inner - uv.y);
  float slope = 2.0 * 0.68 * ax * pow(max(env, 0.0001), -0.32) / max(ASPECT, 0.2);
  float d = f / sqrt(1.0 + min(slope * slope, 36.0));
  d = max(d, (abs(uv.x) - S) * ASPECT);
  float ds = d * 0.75;
  float x = clamp(qx, -1.0, 1.0);
  float ph = 6.2831853 * p_phase;
  float across = clamp((top - uv.y) / max(thick, 0.0001), 0.0, 1.0);
  vec3 col = mix(c0, c1, smoothstep(0.0, 0.9, across));
  float run = 0.55 + 0.45 * sin(ph + x * 5.0 + p_seed * 6.0);
  float bead = smoothstep(0.42, 1.0, sin(ph * 2.0 + x * 9.0 + p_seed * 11.0));
  col = mix(col, c2, clamp(bead * 0.62 + run * 0.26, 0.0, 1.0));
  float a = fill(ds);
  return vec4(clamp(col, 0.0, 1.0), a);
}`,
});
