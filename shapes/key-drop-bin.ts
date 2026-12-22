import { defineShape } from '../core/index.ts';

// Shapes for the key drop bin effect. All are drawn in quad uv (-1..1). Roles arrive as c0, c1, c2.
// Flat themes (EDGE < 0.2) get solid, ink-edged silhouettes; soft themes get the same artwork with
// see-through falloff, so no fade or ray is lost in toon or pixel.

export const binPool = defineShape({
  name: 'bin-pool',
  about: 'A pool of light spilled on the floor around a lit bin, broken into soft spokes.',
  params: { lit: 0.6, pulse: 0, turn: 0, rays: 12 },
  glsl: `vec4 shape(vec2 uv) {
  float r = length(uv);
  float ang = atan(uv.y, uv.x + 0.00001) + p_turn;
  float lit = clamp(p_lit, 0.0, 1.0);
  float pulse = clamp(p_pulse, 0.0, 1.0);
  float spokes = pow(0.5 + 0.5 * cos(ang * p_rays), 4.0);
  float fine = pow(0.5 + 0.5 * cos(ang * p_rays + 1.5708), 6.0);
  vec3 col;
  float alpha;
  float d;
  if (EDGE < 0.2) {
    float edge = 0.62 + 0.18 * spokes;
    d = (r - edge) * 0.55;
    alpha = fillw(d, 0.06);
    col = mix(c2, c1, smoothstep(0.0, 0.34, r));
    col = mix(col, c0, smoothstep(0.36, 0.82, r));
    float ring = fillw(abs(r - 0.44) - 0.035, 0.05);
    col = mix(col, c2, ring * (0.35 + 0.45 * pulse));
    col *= 0.6 + 0.4 * lit;
    col = inked(col, d);
  } else {
    float edge = 0.62 + 0.2 * spokes + 0.08 * fine;
    d = (r - edge) * 0.55;
    float fall = 1.0 - smoothstep(0.04, edge, r);
    alpha = clamp(pow(fall, 1.05) * (0.74 + 0.26 * lit), 0.0, 1.0);
    col = mix(c2, c1, smoothstep(0.0, 0.28, r));
    col = mix(col, c0, smoothstep(0.3, 0.76, r));
    float ring = pow(clamp(1.0 - abs(r - 0.44) / 0.2, 0.0, 1.0), 2.0) * pulse;
    col = mix(col, c2, ring * 0.6);
    col *= 0.58 + 0.42 * lit;
    col = inked(col, d);
  }
  return vec4(col, alpha);
}`,
});

export const binMouth = defineShape({
  name: 'bin-mouth',
  about: 'A bright lamp-like orb of light sitting in the open mouth of the bin.',
  params: { lit: 0.5, pulse: 0 },
  glsl: `vec4 shape(vec2 uv) {
  float r = length(uv);
  float lit = clamp(p_lit, 0.0, 1.0);
  float pulse = clamp(p_pulse, 0.0, 1.0);
  vec3 col;
  float alpha;
  float d;
  if (EDGE < 0.2) {
    d = (r - 0.68) * 0.55;
    alpha = fillw(d, 0.06);
    col = mix(c1, c2, 1.0 - smoothstep(0.0, 0.62, r));
    float ring = fillw(abs(r - 0.68) - 0.05, 0.05);
    col = mix(col, c0, ring * 0.55);
    col *= 0.72 + 0.28 * lit;
    col = inked(col, d);
  } else {
    d = (r - 0.9) * 0.55;
    float fall = 1.0 - smoothstep(0.05, 0.9, r);
    alpha = clamp(pow(fall, 1.6) * (0.55 + 0.45 * lit) + 0.18 * pulse * pow(fall, 1.2), 0.0, 1.0);
    col = mix(c2, c1, smoothstep(0.0, 0.42, r));
    col = mix(col, c0, smoothstep(0.42, 0.86, r));
    col *= 0.72 + 0.28 * lit;
  }
  return vec4(col, alpha);
}`,
});

export const binBeam = defineShape({
  name: 'bin-beam',
  about: 'A fan of light welling up and out of the lit bin, with soft rays.',
  params: { lit: 0.5, pulse: 0, turn: 0, rays: 9, spill: 0.7 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 p = vec2(uv.x, uv.y + 1.0);
  float d = length(p * vec2(0.82, 1.0));
  float ang = atan(p.x, max(p.y, 0.00001));
  float lit = clamp(p_lit, 0.0, 1.0);
  float pulse = clamp(p_pulse, 0.0, 1.0);
  float q = clamp((uv.y + 1.0) * 0.5, 0.0, 1.0);
  float fan = 0.35 + 0.72 * p_spill;
  float rays = pow(0.5 + 0.5 * cos(ang * p_rays * 1.7 + p_turn), 3.0);
  float spread = 0.62;
  float side = 1.0 - smoothstep(0.42, spread, abs(ang));
  vec3 col;
  float alpha;
  float edgeD;
  if (EDGE < 0.2) {
    float reach = 0.58 + 0.28 * rays;
    edgeD = max(d - reach, max((abs(ang) - spread) * 0.62, (0.08 - q) * 1.1));
    alpha = fillw(edgeD, 0.06);
    col = mix(c2, c1, smoothstep(0.02, 0.4, d));
    col = mix(col, c0, smoothstep(0.42, 0.92, d));
    col *= 0.64 + 0.36 * lit;
    col = inked(col, edgeD);
  } else {
    float reach = 0.66 + 0.4 * fan * 0.46 + 0.18 * rays + 0.1 * pulse;
    edgeD = (d - reach) * 0.55;
    float fall = pow(clamp(1.0 - d / max(reach, 0.05), 0.0, 1.0), 1.35);
    float base = smoothstep(0.0, 0.12, q);
    float top = 1.0 - smoothstep(0.86, 0.99, uv.y);
    alpha = clamp(fall * side * base * top * (0.45 + 0.55 * lit), 0.0, 1.0);
    col = mix(c2, c1, smoothstep(0.0, 0.42, d));
    col = mix(col, c0, smoothstep(0.4, 0.9, d));
    col *= 0.62 + 0.38 * lit;
  }
  return vec4(col, alpha);
}`,
});
