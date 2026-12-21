import { defineShape } from '../core/index.ts';

export const snowMound = defineShape({
  name: 'melt-snow-mound',
  about: 'A lumpy drift of snow with shaded hollows and a wet rim that shrinks into slush as it melts.',
  params: { melt: 0, height: 0.56 },
  glsl: `vec4 shape(vec2 uv) {
  float m = clamp(p_melt, 0.0, 1.0);
  float seed = PLAY * 6.2831853;
  float s = 1.0 - smoothstep(0.0, 1.0, m);
  if (s < 0.006) return vec4(c0, 0.0);
  float sink = smoothstep(0.0, 1.0, m);
  float cy = mix(-0.76 + p_height, -0.32, sink);
  vec2 p = vec2(uv.x / (0.62 * s), (uv.y - cy) / (p_height * s));
  float r = length(p);
  float ang = atan(p.y, p.x);
  float lump = 1.0 + 0.06 * sin(4.0 * ang + seed) + 0.04 * sin(7.0 * ang - seed * 1.7) + 0.024 * sin(11.0 * ang + seed * 2.3);
  float rag = m * (0.09 + 0.085 * sin(11.0 * ang + seed * 3.0) * sin(7.0 * ang - seed));
  float inside = r - (lump - rag);
  float d = inside * min(0.62, p_height) * s;
  float lip = 1.0 - smoothstep(-0.26, -0.02, inside);
  float top = -p.y + 0.22 * p.x;
  vec3 snow = mix(c1, c0, smoothstep(-0.55, 0.45, top));
  float pit = smoothstep(0.48, 0.94, 0.5 + 0.5 * sin(p.x * 5.4 + seed * 1.7) * sin(p.y * 4.6 - seed * 0.6));
  snow = mix(snow, c2, 0.3 * pit + 0.5 * lip);
  snow *= 0.9 + 0.14 * smoothstep(-0.5, 0.6, top);
  return vec4(inked(snow, d), fillw(d, 0.24));
}`,
});

export const thawGround = defineShape({
  name: 'thaw-ground',
  about: 'A wet patch of bare earth with fine grit, a spreading damp halo, a puddle sheen and glints.',
  params: { wet: 0 },
  glsl: `vec4 shape(vec2 uv) {
  float seed = PLAY * 6.2831853;
  vec2 q = vec2(uv.x / 0.82, (uv.y + 0.34) / 0.46);
  float r = length(q);
  float ang = atan(q.y, q.x);
  float lump = 1.0 + 0.055 * sin(5.0 * ang + seed) + 0.035 * sin(8.0 * ang - seed * 1.4);
  float inside = r - lump;
  float d = inside * 0.46;
  float grit = 0.5 + 0.5 * sin(q.x * 21.0 + seed * 2.0) * sin(q.y * 17.0 - seed);
  float coarse = 0.5 + 0.5 * sin(q.x * 7.3 - seed + q.y * 3.1) * sin(q.y * 6.1 + seed * 1.3);
  vec3 soil = mix(c0, c1, 0.3 + 0.34 * coarse + 0.1 * smoothstep(-0.9, 0.8, q.y));
  soil *= 0.7 + 0.36 * grit;
  float wet = clamp(p_wet, 0.0, 1.0);
  float wetR = mix(0.24, 1.22, wet);
  float damp = 1.0 - smoothstep(wetR - 0.35, wetR + 0.08, r + 0.09 * sin(6.0 * ang + seed));
  soil = mix(soil, c0 * 0.55, 0.5 * damp);
  float rim = smoothstep(wetR - 0.5, wetR - 0.16, r) * (1.0 - smoothstep(wetR - 0.12, wetR + 0.06, r));
  soil = mix(soil, c2, 0.42 * rim);
  float puddle = (1.0 - smoothstep(wetR * 0.35, wetR * 0.72, r + 0.12 * sin(5.0 * ang - seed))) * wet;
  soil = mix(soil, c2, 0.3 * puddle);
  float glint = smoothstep(0.88, 0.97, 0.5 + 0.5 * sin(q.x * 10.5 + seed * 2.0) * sin(q.y * 12.5 - seed * 0.7));
  soil = mix(soil, c2, 0.72 * glint * puddle);
  return vec4(inked(soil, d), fillw(d, 0.28));
}`,
});
