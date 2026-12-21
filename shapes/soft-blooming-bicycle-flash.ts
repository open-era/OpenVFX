import { defineShape } from '../core/define.ts';

/** The wheel of the bicycle: rim, turning spokes and hub, lit by the flash from one side. */
export const bikeWheel = defineShape({
  name: 'bike-wheel',
  about: 'A bicycle wheel silhouette: rim, turning spokes and hub lit from one side.',
  params: { spokes: 12, rim: 0.8, rimW: 0.055, hub: 0.115, spokeW: 0.026, turn: 0 },
  glsl: `vec4 shape(vec2 uv) {
  float r = length(uv);
  float ang = atan(uv.y, uv.x + 0.0001);
  float glint = smoothstep(-0.35, 0.95, cos(ang - 2.35));
  float n = max(p_spokes, 2.0);
  float cell = fract((ang + p_turn) * n / 6.2831853) - 0.5;
  float perp = r * abs(cell) * 6.2831853 / n;
  float sw = max(p_spokeW, max(PIXEL * 0.55, EDGE < 0.2 ? 0.032 : 0.0));
  float dSpoke = max(perp - sw, max(p_hub * 0.75 - r, r - (p_rim - p_rimW)));
  float covS = fillw(dSpoke, 0.25);
  vec3 colS = mix(c1, c0, 0.12 + 0.7 * glint);

  float dRim = abs(r - p_rim) - p_rimW;
  float covR = fill(dRim);
  float inkK = max(1.0, 0.085 / max(p_rimW, 1e-4));
  vec3 colR = inked(mix(c1, c0, 0.14 + 0.78 * glint), dRim * inkK);

  float dHub = r - p_hub;
  float covH = fill(dHub);
  vec3 colH = inked(mix(c2, c0, 0.3 + 0.45 * glint), dHub);

  float a = covS;
  vec3 col = colS;
  col = mix(col, colR, covR);
  a = max(a, covR);
  col = mix(col, colH, covH);
  a = max(a, covH);
  return vec4(col, a);
}`,
});

/** The soft flower of light: a round bloom cut by soft petals that echo the spokes, with a hot core. */
export const bikeBloom = defineShape({
  name: 'bike-bloom',
  about: 'A soft round bloom with petal rays like wheel spokes and a hot centre; a flat flower in flat themes.',
  params: { spokes: 12, petals: 1.7, radius: 0.94, core: 0.3, halo: 0.55, petalMix: 0.82, turn: 0 },
  glsl: `vec4 shape(vec2 uv) {
  float r = length(uv);
  float ang = atan(uv.y, uv.x + 0.0001);
  float n = max(p_spokes, 2.0);
  float ray = 0.5 + 0.5 * cos((ang + p_turn) * n);
  float petal = pow(max(ray, 0.0), p_petals) * smoothstep(0.0, 0.14, r);
  if (EDGE <= 0.2) {
    float reach = p_radius * (0.82 + 0.18 * p_halo);
    float edge = reach * (0.42 + 0.58 * petal);
    float d = r - edge;
    float t = clamp(r / max(edge, 0.05), 0.0, 1.0);
    vec3 paint = mix(c1, c0, smoothstep(0.16, 0.9, t));
    paint = mix(c1, paint, smoothstep(0.0, p_core * 1.2, r));
    vec3 col = inked(paint, d * 1.8);
    float a = fill(d);
    float coreD = r - p_core;
    float aC = fill(coreD);
    col = mix(col, inked(mix(c1, c2, 0.8), coreD), aC);
    a = max(a, aC);
    return vec4(col, a);
  }
  float env = clamp(1.0 - r / max(p_radius, 0.001), 0.0, 1.0);
  float body = pow(env, 1.5) * mix(1.0, 0.2 + 1.0 * petal, p_petalMix);
  float veil = p_halo * 0.55 * pow(env, 0.8);
  float a = clamp(body + veil, 0.0, 1.0);
  float heat = smoothstep(p_core * 2.0, p_core * 0.2, r);
  vec3 col = mix(c0, c1, clamp(0.08 + 0.92 * petal * (0.25 + 0.75 * env), 0.0, 1.0));
  col = mix(col, c2, heat);
  return vec4(col, a);
}`,
});
