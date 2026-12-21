import { defineShape } from '../core/define.ts';

export const bloodMoon = defineShape({
  name: 'blood-moon',
  about: 'A crimson moon disc with dark maria, a shadowed limb and a hot bright rim.',
  params: { phase: 0, relief: 0.62, rim: 0.72 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 q = uv / 0.86;
  float r = length(q);
  float d = length(uv) - 0.86;
  float z = sqrt(max(0.0, 1.0 - r * r));
  vec3 n = normalize(vec3(q, z + 0.12));
  vec3 l = normalize(vec3(-0.5, 0.55, 0.68));
  float lam = clamp(dot(n, l) * 0.82 + 0.2, 0.0, 1.0);
  vec2 land = rot2(p_phase) * (q * (1.35 - 0.42 * z)) + PLAY * 9.0;
  float blot = fbm(land * 3.1) + 0.18 * vnoise(land * 13.0);
  float maria = smoothstep(0.48, 0.66, blot) * p_relief;
  vec3 body = mix(c1, c0, clamp(0.3 + 0.78 * lam, 0.0, 1.0));
  body *= 1.0 - 0.36 * maria;
  float limb = smoothstep(0.72, 0.86, r);
  float hot = limb * (0.35 + 0.65 * lam) + smoothstep(0.84, 0.9, r) * 0.5;
  body = mix(body, c2, clamp(hot * p_rim, 0.0, 1.0));
  return vec4(inked(body, d), fillw(d, 0.24));
}`,
});

export const bloodHalo = defineShape({
  name: 'blood-halo',
  about: 'A broad crimson lunar halo: a bright ring and inner gleam around the moon, and uneven red veils fading to a deep edge.',
  params: { breadth: 0.042, ring: 0.9, phase: 0, fog: 0.6, body: 0.9 },
  thin: '',
  glsl: `vec4 shape(vec2 uv) {
  float r = length(uv);
  float d = r - 0.62;
  vec2 flow = vec2(cos(p_phase), sin(p_phase));
  float veil = fbm(uv * vec2(3.1, 5.2) + flow * 0.55 + PLAY * 11.0);
  float light = smoothstep(0.24, 0.74, veil);
  float w = p_breadth * (0.8 + 0.4 * light);
  if (EDGE < 0.2) {
    float cover = mix(0.46, 0.18, clamp(p_fog, 0.0, 1.0));
    float ringW = max(w * (0.85 + 0.55 * p_ring), PIXEL * 0.9);
    float ringFlat = stroke(d, ringW);
    float gleamFlat = fillw(0.49 - r, 0.4) * fillw(r - 0.60, 0.4) * fillw(cover + 0.1 - light, 0.22);
    float bandFlat = fillw(0.275 - r, 0.4) * fillw(r - 0.50, 0.4) * fillw(cover + 0.1 - light, 0.22);
    float outerR = mix(0.76, 0.955, clamp(p_body, 0.0, 1.0));
    float outerFlat = fillw(0.655 - r, 0.4) * fillw(r - outerR, 0.4) * fillw(cover - light, 0.22);
    float aF = max(max(ringFlat, gleamFlat), max(bandFlat, outerFlat));
    vec3 colF = mix(c1, c2, fillw(0.74 - r, 0.3) * 0.9);
    colF = mix(colF, c0, max(gleamFlat, ringFlat));
    return vec4(colF, aF * fillw(r - 0.965, 0.2));
  }
  float ring = stroke(d, w) * p_ring * (1.0 - p_fog * 0.5 * (1.0 - light));
  float fringe = halo(abs(d), w * 2.8 + 0.055);
  float band = smoothstep(0.25, 0.42, r) * (1.0 - smoothstep(0.60, 0.70, r));
  float outer = smoothstep(0.62, 0.74, r) * (1.0 - smoothstep(0.82, 0.965, r));
  float nearRing = smoothstep(0.46, 0.62, r) * (1.0 - smoothstep(0.60, 0.70, r));
  float aura = halo(abs(d), 0.24);
  float inside = 0.42 + 0.58 * light;
  vec3 col = mix(c1, c2, smoothstep(0.68, 0.985, r));
  col = mix(col, c0, clamp(nearRing * 0.85 + fringe * 0.45 + ring * 0.85, 0.0, 1.0));
  float a = max(ring, max(fringe * 0.6, max(band * 0.72 * inside, outer * 0.62 * inside * clamp(p_body, 0.0, 1.2))));
  a = max(a, aura * 0.34 * inside);
  a *= mix(1.0, 0.3 + 0.7 * light, clamp(p_fog, 0.0, 1.0));
  return vec4(col, clamp(a, 0.0, 1.0) * (1.0 - smoothstep(0.93, 0.985, r)));
}`,
});
