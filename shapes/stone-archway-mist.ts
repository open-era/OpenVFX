import { defineShape } from '../core/define.ts';

// Soft vapour body filling an arch opening: broad billows that roll down and out through the doorway and
// break into strands at the crown. Used as the required fallback (and the flat-theme drawing) of the mist volume.
export const archBillow = defineShape({
  name: 'stone-arch-billow',
  about: 'Thick vapour billowing down and out through an archway opening, with rolling folds and a bright crest.',
  params: { phase: 0, flow: 0, billow: 1, density: 1, thin: 1 },
  glsl: `vec4 shape(vec2 uv) {
  float hard = EDGE < 0.2 ? 1.0 : 0.0;
  float thin = clamp(p_thin, 0.0, 1.0);
  float bil = clamp(p_billow, 0.2, 2.6);
  float den = clamp(p_density, 0.2, 2.2);
  float drift = p_flow;
  float ph = p_phase;

  vec2 q = uv;
  float sway = 0.16 * sin(uv.y * 2.4 - drift * 1.2 + ph * 6.2831853) * bil;
  q.x += sway * (0.45 + 0.15 * (0.5 - 0.5 * uv.y));
  vec2 p1 = q * vec2(1.9, 1.5) + vec2(ph * 5.7, drift * 1.1);
  vec2 p2 = q * vec2(3.6, 2.9) + vec2(1.7 + ph * 2.3, drift * 1.8);
  float big = vnoise(p1);
  float mid = vnoise(p2);
  float body = big * 0.62 + mid * 0.38;
  float strands = vnoise(vec2(uv.x * 4.4 + 0.35 * sin(drift * 1.2 + ph * 4.0), uv.y * 1.1 + drift * 1.1) + 3.1);

  float foot = length(vec2(uv.x / (0.86 + 0.1 * (0.5 - 0.5 * uv.y)), (uv.y + 0.14) / 0.96));
  float rough = (big - 0.5) * (0.34 + 0.1 * bil) + (mid - 0.5) * 0.12;
  float edge = (foot - (0.73 + 0.05 * den) + rough) * 1.04;
  edge += smoothstep(0.05, 0.95, uv.y) * (strands - 0.5) * 0.2;
  edge += (1.0 - smoothstep(0.0, 0.28, thin)) * 1.4;
  edge += (1.0 - smoothstep(0.25, 0.95, den)) * 0.3;
  float border = (1.0 - smoothstep(0.86, 0.995, abs(uv.x))) * (1.0 - smoothstep(0.88, 0.995, abs(uv.y)));
  edge += (1.0 - border) * 0.7;

  float shade = clamp((0.5 - uv.y) * 0.34 + (0.56 - body) * 1.05 + (strands - 0.5) * 0.3 + 0.04, 0.0, 1.0);
  float crest = clamp(smoothstep(0.52, 0.84, body) * 0.8 + (0.55 - uv.y) * 0.14, 0.0, 1.0);
  if (hard > 0.5) {
    float d = edge * 1.12;
    float cover = fillw(d, 0.24);
    float band = smoothstep(0.42, 0.5, shade);
    float rim = (1.0 - smoothstep(0.0, 0.15, edge + 0.14)) * 0.5;
    vec3 col = mix(c1, c0, band * 0.85);
    col = mix(col, c2, crest * 0.82);
    col = mix(col, c0, rim * (1.0 - crest));
    return vec4(inked(col, d), cover);
  }
  float a = 1.0 - smoothstep(-0.16, 0.16, edge);
  float misting = 0.55 + 0.45 * smoothstep(0.2, 0.76, body);
  a = clamp(a * (0.78 * misting + halo(max(edge, 0.0), 0.3) * 0.22), 0.0, 1.0);
  float vis = smoothstep(0.0, 0.24, thin) * smoothstep(0.2, 0.7, den);
  vec3 col = mix(c0, c1, smoothstep(0.18, 0.78, shade) * 0.95);
  col = mix(col, c2, clamp(crest + (1.0 - smoothstep(0.0, 0.12, edge)) * 0.16, 0.0, 1.0) * 0.65);
  return vec4(col, a * vis);
}`,
});

// Low mist rolling forward over the ground from a narrow source and fanning wide: lies on the floor in front
// of the archway (uv +y points back toward the arch, -y toward the viewer / down the 2D screen).
export const floorSeep = defineShape({
  name: 'stone-floor-seep',
  about: 'Low mist rolling forward over the ground from a narrow source, fanning wide with billowy folds and curling wisps.',
  params: { phase: 0, flow: 0, curl: 1, density: 1, thin: 1 },
  glsl: `vec4 shape(vec2 uv) {
  float hard = EDGE < 0.2 ? 1.0 : 0.0;
  float thin = clamp(p_thin, 0.0, 1.0);
  float curl = clamp(p_curl, 0.15, 2.4);
  float den = clamp(p_density, 0.2, 2.2);
  float drift = p_flow;
  float ph = p_phase;

  float wide = 0.62 + 0.34 * smoothstep(0.95, -0.35, uv.y);
  vec2 q = vec2(uv.x / wide, uv.y);
  vec2 p1 = q * vec2(2.6, 1.6) + vec2(ph * 4.7, drift * 1.05);
  vec2 p2 = q * vec2(4.8, 2.9) + vec2(1.3 + ph * 2.1, drift * 1.75);
  float big = vnoise(p1);
  float mid = vnoise(p2);
  float body = big * 0.6 + mid * 0.4;
  float fine = vnoise(q * vec2(7.4, 2.2) + vec2(0.4 * sin(drift * 1.5 + uv.y * 2.4 + ph * 4.0), drift * 2.0) + vec2(2.1, 0.7));
  float eddy = vnoise(q * 1.4 + vec2(0.74, 1.6) - vec2(0.0, drift * 0.45));
  float finger = vnoise(vec2(uv.x * 3.8 + 0.55 * sin(uv.y * 2.1 + ph * 5.0 + drift * 0.6), uv.y * 1.15 + drift * 1.15) + 1.9);

  float foot = length(vec2(uv.x / (wide * 1.02), (uv.y + 0.02) / 0.95));
  float rough = (big - 0.5) * (0.34 + 0.06 * curl) + (mid - 0.5) * 0.12 + (finger - 0.5) * (0.34 + 0.08 * curl);
  float edge = (foot - (0.76 + 0.05 * (den - 1.0)) + rough) * 0.98;
  edge += (1.0 - smoothstep(0.0, 0.28, thin)) * 1.4;
  edge += (1.0 - smoothstep(0.25, 0.95, den)) * 0.3;
  float border = (1.0 - smoothstep(0.86, 0.995, abs(uv.x))) * (1.0 - smoothstep(0.86, 0.995, abs(uv.y)));
  edge += (1.0 - border) * 0.7;

  float ridge = clamp((eddy - 0.5) * 0.8 * curl + (0.5 - body) * 0.9 + 0.4, 0.0, 1.0);
  float streak = smoothstep(0.52, 0.84, fine + 0.18 * sin(uv.y * 4.6 + drift * 1.7 + ph * 3.0));
  float front = smoothstep(0.45, -0.8, uv.y);
  if (hard > 0.5) {
    float d = edge * 1.12;
    float cover = fillw(d, 0.24);
    float band = smoothstep(0.44, 0.52, ridge + (finger - 0.5) * 0.3);
    float rim = (1.0 - smoothstep(0.0, 0.16, edge + 0.14)) * 0.45;
    vec3 col = mix(c0, c1, band * 0.8);
    col = mix(col, c2, clamp(streak * 0.6 + front * 0.35, 0.0, 1.0) * 0.85);
    col = mix(col, c1, rim);
    return vec4(inked(col, d), cover);
  }
  float a = 1.0 - smoothstep(-0.18, 0.14, edge);
  float misting = smoothstep(0.24, 0.78, body * 0.55 + finger * 0.45);
  a = clamp(a * (0.5 + 0.5 * misting) * 0.95 + halo(max(edge, 0.0), 0.26) * 0.14, 0.0, 1.0);
  float vis = smoothstep(0.0, 0.24, thin) * smoothstep(0.2, 0.7, den);
  vec3 col = mix(c1, c0, smoothstep(0.22, 0.82, body) * 0.9);
  col = mix(col, c2, clamp(ridge * 0.32 + streak * 0.55 * front + body * 0.18, 0.0, 1.0));
  return vec4(col, a * vis);
}`,
});
