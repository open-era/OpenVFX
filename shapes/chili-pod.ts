import { defineShape } from '../core/index.ts';

// A whole dried red chili pod seen from the side: curved tapered body, glossy lit flank, dry skin marks, and a short
// stem and calyx at the shoulder. Painted with the layer's three colours: body, shade, highlight and stem.
export const chiliPod = defineShape({
  name: 'chili-pod',
  about: 'A curved tapered dried chili pod with a short stem, for tumbling peppers and spilled spice.',
  params: { bend: 0.12, fat: 0.34, stem: 0.16, vary: 0.5 },
  glsl: `vec4 shape(vec2 uv) {
  float x = uv.x;
  float t = clamp((x + 0.94) / 1.64, 0.0, 1.0);
  float c = p_bend * (t * t * 0.9 - 0.30);
  float w = p_fat * pow(t, 0.62) * (1.0 - 0.30 * smoothstep(0.84, 1.0, t));
  float dy = uv.y - c;
  float dBody = max(abs(dy) - w, max(-0.94 - x, x - 0.72));

  float cEnd = p_bend * 0.60;
  float sx = clamp((x - 0.70) / max(p_stem, 0.001), 0.0, 1.0);
  float yS = cEnd + 0.02 + 0.16 * sx + 0.05 * sin(sx * 3.14159);
  float wS = 0.085 - 0.035 * sx;
  float dStem = max(abs(uv.y - yS) - wS, max(0.70 - x, x - (0.70 + p_stem)));

  vec2 q = vec2((x - 0.725) * 1.35, uv.y - cEnd);
  float ca = atan(q.y, q.x);
  float dCal = length(q) - (0.112 + 0.024 * cos(ca * 5.0));

  float d = min(min(dBody, dStem), dCal);
  float ny = clamp(dy / max(w, 0.05), -1.0, 1.0);
  float lit = clamp(0.52 + 0.55 * ny, 0.0, 1.0);
  vec3 col = mix(c1, c0, smoothstep(0.10, 0.72, lit));

  // Glossy lit flank.
  float gloss = smoothstep(0.32, 0.52, ny) * (1.0 - smoothstep(0.64, 0.86, ny))
    * smoothstep(0.06, 0.28, t) * (1.0 - smoothstep(0.66, 0.90, t));
  col = mix(col, c2, 0.70 * gloss);

  // Dry skin: fine wrinkles and speckles toward the shoulder.
  float wr = 0.5 + 0.5 * sin(t * 17.0 + ny * 2.2 + p_vary * 6.283);
  col = mix(col, c1, 0.16 * smoothstep(0.62, 0.96, wr) * smoothstep(0.12, 0.40, t));
  float sp = vnoise(vec2(t * 7.5 + p_vary * 9.0, ny * 3.2 + p_vary * 5.0));
  col = mix(col, c1, 0.20 * smoothstep(0.63, 0.90, sp) * smoothstep(0.10, 0.50, t));

  vec3 stemCol = mix(c1, c2, smoothstep(0.15, 0.70, sx));
  col = mix(col, stemCol, step(dStem, dBody));
  vec3 calCol = mix(c1, c2, clamp(0.42 + 0.35 * ny, 0.0, 1.0));
  col = mix(col, calCol, step(dCal, min(dBody, dStem)));

  return vec4(inked(col, d), fill(d));
}`,
});

// The ragged splat of powder thrown outward across the floor where a chili strikes: an irregular puffed blob with a
// torn rim, hot where it is thick and deeper in the dust lobes.
export const powderSkirt = defineShape({
  name: 'powder-skirt',
  about: 'A ragged puff of dust spreading out flat on the ground around a strike.',
  params: { radius: 0.8, ragged: 0.6, vary: 0.5 },
  glsl: `vec4 shape(vec2 uv) {
  float r = length(uv);
  float a = atan(uv.y, uv.x);
  vec2 dir = vec2(cos(a), sin(a));
  float n1 = vnoise(dir * 2.2 + vec2(SEED * 13.7 + p_vary * 3.1, p_vary * 7.3));
  float n2 = vnoise(dir * 4.8 - vec2(p_vary * 5.7, SEED * 9.1));
  float edge = p_radius * (0.84 + 0.42 * p_ragged * (n1 - 0.5) + 0.24 * p_ragged * (n2 - 0.5));
  float d = r - edge;
  float puff = fbm(uv * 3.0 + vec2(SEED * 19.0, p_vary * 11.0));
  d += (puff - 0.5) * 0.36 * p_ragged;
  float ld = dot(uv, vec2(-0.55, 0.835)) / max(edge, 0.12);
  float light = clamp(0.48 + 0.46 * ld + (puff - 0.5) * 0.85, 0.0, 1.0);
  vec3 col = mix(c1, c0, smoothstep(0.20, 0.82, light));
  col = mix(col, c2, 0.55 * smoothstep(0.55, 0.92, puff));
  return vec4(inked(col, d), fill(d));
}`,
});
