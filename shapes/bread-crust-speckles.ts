import { defineShape } from '../core/define.ts';

// Contact mark on the floor under a loaf: a deeper oval core with a warmer toasted rim. Flat themes get a crisp ellipse.
export const crustShadow = defineShape({
  name: 'crust-shadow',
  about: 'A soft toasted contact shadow under a loaf: a deeper oval core with a warm rim, a crisp ellipse in flat themes.',
  params: { radius: 0.86, rim: 0.62, deep: 0.56, halo: 0.4 },
  glsl: `vec4 shape(vec2 uv) {
  float r = length(uv);
  float soft = smoothstep(0.2, 0.4, EDGE);
  float core = 1.0 - smoothstep(p_rim * 0.45, p_rim + 0.36, r);
  float band = smoothstep(p_rim * 0.85, p_rim + 0.1, r) * (1.0 - smoothstep(0.86, 1.0, r));
  float fade = max(core * p_deep, band * p_halo);
  float hard = fillw(r - p_radius, 0.4) * 0.9;
  vec3 col = mix(c0, c1, smoothstep(0.62, 0.92, r));
  return vec4(col, mix(hard, fade, soft));
}`,
});

// A flat drawn batard for 2D hosts: two domed halves joined, with three pale slashes over the crown.
export const crustLoaf = defineShape({
  name: 'crust-loaf',
  about: 'A flat drawn batard for 2D hosts: two domed halves joined into an oval loaf with three pale slashes.',
  params: { l: 0.5, wx: 1.62, wy: 0.81, cut: 1 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 P = vec2(uv.x * p_wx, 0.25 + uv.y * p_wy);
  float rough = (vnoise(P * 7.0 + vec2(SEED * 9.0, SEED * 4.0)) - 0.5) * 0.045;
  float d = 4.0;
  for (int i = 0; i < 2; i++) {
    float c = i == 0 ? -p_l : p_l;
    float dx = P.x - c;
    float ad = clamp(abs(dx), 0.0, 1.0);
    float rho = sqrt(max(0.0, 1.0 - ad * ad));
    float inside = max(abs(dx) - 1.0, max(P.y - rho, -0.5 * rho - P.y));
    d = min(d, inside);
  }
  d += rough;
  float grain = vnoise(P * 12.0 + SEED * 5.0);
  float lit = clamp(P.y * 0.82 + 0.34, 0.0, 1.0);
  vec3 crust = mix(c1, c0, lit * (0.72 + 0.28 * grain));
  crust *= 0.82 + 0.32 * grain;
  float cut = 4.0;
  for (int i = -1; i <= 1; i++) {
    float k = float(i);
    vec2 q = P - vec2(k * 0.36 * (p_l + 0.3) + 0.08, 0.70 - 0.05 * k * k);
    q = vec2(q.x * 0.93 + q.y * 0.37, -q.x * 0.37 + q.y * 0.93);
    float len = 0.2 * (1.0 - 0.14 * k * k) * p_cut;
    cut = min(cut, max(abs(q.x) - len, abs(q.y) - 0.05));
  }
  crust = mix(crust, c2, fillw(cut, 0.2) * 0.78);
  crust *= 1.0 - 0.32 * smoothstep(-0.14, 0.0, d);
  return vec4(inked(crust, d), fillw(d, 0.35));
}`,
});

// A single toasted fleck for 2D hosts, rounded with a slightly warmer rim.
export const speckDot = defineShape({
  name: 'speck-dot',
  about: 'A small rounded toasted fleck with a slightly warmer rim.',
  params: { radius: 0.66 },
  glsl: `vec4 shape(vec2 uv) {
  float r = length(uv);
  float d = r - p_radius;
  return vec4(mix(c0, c1, smoothstep(p_radius * 0.35, p_radius, r)), fillw(d, 0.3));
}`,
});
