import { defineShape } from '../core/define.ts';

/** A slanting sunbeam that narrows toward its top, with a hot core, a mottled dust body and a thin split ray. */
export const powderShaft = defineShape({
  name: 'powder-shaft',
  about: 'A slanting volumetric sunbeam, narrow at the top and bright at the floor, with a thin split ray.',
  params: { lean: 0, width: 0.3, taper: 0.38, breath: 0.6, dust: 0.8, ray: 0.7 },
  glsl: `vec4 shape(vec2 uv) {
  float h = uv.y * 0.5 + 0.5;
  float axis = p_lean * (1.0 - 2.0 * h);
  float x = uv.x - axis;
  float w = max(p_width * (1.0 - p_taper * h), 0.0001);
  float q = abs(x) / w;
  float wave = 0.62 * sin(T * 4.18879 + SEED * 6.2832) + 0.38 * sin(T * 8.37758 + SEED * 12.566);
  float breath = 1.0 - p_breath * (0.24 + 0.24 * wave);
  float mott = 0.5 + 0.5 * fbm(vec2(x * 2.1 + h * 1.3 + PLAY * 4.0, h * 2.7));
  float drift = 0.5 + 0.5 * sin(6.2831853 * (U + x * 0.9 + h * 0.55));
  float dust = 1.0 + p_dust * (0.42 * (mott - 0.5) + 0.10 * (drift - 0.5));
  float body;
  float side;
  float across;
  if (EDGE > 0.2) {
    float vertical = smoothstep(0.0, 0.08, h) * (1.0 - smoothstep(0.86, 1.0, h));
    float lat = 1.0 - smoothstep(0.10, 1.02, q);
    float core = exp(-4.2 * q * q);
    float haloA = halo(max(q - 0.72, 0.0) * w, 0.6 * w);
    body = (lat * (0.50 + 0.50 * core) + 0.22 * haloA) * vertical * dust * 0.60 * breath;
    float sideQ = abs(x - w * 0.42) / max(w * 0.22, 0.0001);
    side = (1.0 - smoothstep(0.2, 1.0, sideQ)) * 0.32 * vertical * dust * p_ray * breath;
    across = clamp(1.0 - smoothstep(0.0, 0.95, q), 0.0, 1.0);
  } else {
    float vD = max((0.03 - h) * 2.0, (h - 0.95) * 2.0);
    body = fillw(max((q - 0.86) * w, vD), 0.16);
    float sideQ = abs(x - w * 0.42) / max(w * 0.22, 0.0001);
    side = fillw(max((sideQ - 0.95) * w * 0.22, vD), 0.06) * p_ray;
    across = 1.0 - smoothstep(0.30, 0.72, q);
  }
  float heat = across * (0.58 + 0.42 * (1.0 - h));
  vec3 col = mix(c0, c1, clamp(heat, 0.0, 1.0));
  col = mix(col, c2, clamp(0.55 * (1.0 - across) + 0.30 * smoothstep(0.50, 1.0, h), 0.0, 0.68));
  col = mix(col, c1, clamp(side * 1.5, 0.0, 0.55));
  col *= 0.70 + 0.30 * breath;
  float a = clamp(max(body, side), 0.0, 1.0);
  if (EDGE > 0.2) a *= 1.0 - smoothstep(0.95, 1.0, max(abs(uv.x), abs(uv.y)));
  return vec4(col, a);
}`,
});

/** The lit dust haze filling the beam: a soft, slowly billowing column of scattered light. */
export const beamHaze = defineShape({
  name: 'beam-haze',
  about: 'A soft billowing column of sunlit dust inside a slanting beam, used for volume and 2D fallback.',
  params: { lean: 0, width: 0.34, taper: 0.34, breath: 0.6, billow: 0.8 },
  glsl: `vec4 shape(vec2 uv) {
  float h = uv.y * 0.5 + 0.5;
  float axis = p_lean * (1.0 - 2.0 * h);
  float x = uv.x - axis;
  float w = max(p_width * (1.0 - p_taper * h), 0.0001);
  float q = abs(x) / w;
  float wave = 0.62 * sin(T * 4.18879 + SEED * 6.2832 + 1.1) + 0.38 * sin(T * 8.37758 + SEED * 12.566 + 0.4);
  float breath = 1.0 - p_breath * (0.22 + 0.22 * wave);
  vec2 np = vec2(x * 1.9 + h * 1.1 + PLAY * 3.0, h * 2.6 + 0.35 * sin(6.2831853 * U + PLAY * 5.0));
  float clouds = clamp(0.42 + 0.75 * fbm(np) + 0.22 * (p_billow - 0.7) + 0.12 * (p_billow - 0.7) * sin(6.2831853 * U + h * 3.0), 0.08, 1.3);
  float swirl = 0.78 + 0.22 * sin(6.2831853 * (U + x * 0.7 - h * 0.4) + PLAY * 4.0);
  float a;
  vec3 col;
  if (EDGE > 0.2) {
    float vertical = smoothstep(0.0, 0.12, h) * (1.0 - smoothstep(0.78, 1.0, h));
    float lat = halo(max(q - 0.18, 0.0) * w, 0.9 * w) * (0.58 + 0.42 * exp(-1.6 * q * q));
    a = lat * clouds * vertical * swirl * breath * 0.74;
    col = mix(c0, c1, clamp(0.15 + 0.45 * clouds, 0.0, 1.0));
    col = mix(col, c2, clamp(0.30 + 0.55 * (1.0 - smoothstep(0.0, 0.9, q)) + 0.15 * h, 0.0, 0.82));
  } else {
    float vD = max((0.02 - h) * 2.0, (h - 0.94) * 2.0);
    float lat = fillw(max((q - 0.56) * w, vD), 0.3);
    a = lat;
    col = c2 * (0.82 + 0.18 * clamp(clouds, 0.2, 1.2));
  }
  if (EDGE > 0.2) a *= 1.0 - smoothstep(0.92, 1.0, max(abs(uv.x), abs(uv.y)));
  return vec4(col, clamp(a, 0.0, 0.92));
}`,
});
