import { defineShape } from '../core/define.ts';

/** One bulging lobe of a towering storm cloud, lit from its upper right and shaded underneath. */
export const towerBillow = defineShape({
  name: 'storm-tower-billow',
  about: 'A lumpy cumulus lobe, sunlit on its upper-right ridges and shaded beneath. Relief deepens the billows, sun raises the warm light and roll boils the surface.',
  params: { relief: 0.8, sun: 0.8, roll: 1, seed: 0 },
  glsl: `float towerLump(vec2 q, float s) {
  vec2 c = q * 1.45 + vec2(11.3 * s, 5.3 * PLAY - 3.1 * s);
  float a = fbm(c);
  float ridge = 1.0 - abs(2.0 * vnoise(rot2(0.71) * c * 1.35 + vec2(3.7 + 4.0 * s, -2.3)) - 1.0);
  float fine = vnoise(rot2(0.83) * c * 3.1 + vec2(9.1 + 6.0 * s, -4.7));
  return 0.50 * a + 0.32 * ridge + 0.18 * fine;
}
vec4 shape(vec2 uv) {
  float cyc = 6.2831853 * (U + PLAY);
  vec2 q = uv + p_roll * vec2(0.035 * sin(cyc), -0.04 * cos(cyc + 0.9));
  vec2 l = vec2(0.69, 0.72);
  float s = p_seed;
  float n = towerLump(q, s);
  float nLit = towerLump(q + l * 0.09, s);
  float nHigh = towerLump(q * 1.06 + l * 0.20, s);
  float reach = min(0.64 + (n - 0.47) * 0.28 * p_relief + 0.03 * clamp(q.y, -1.0, 1.0), 0.78);
  float d = (length(q * vec2(0.94, 0.88)) - reach) * 0.9;
  float side = dot(q, l);
  float slope = (n - nLit) * 3.4 * p_relief;
  float lit = clamp(0.40 + side * 0.74 + slope + (nHigh - n) * 1.2 * p_relief, 0.0, 1.0);
  lit = clamp(lit * (0.50 + 0.50 * p_sun) + (p_sun - 0.80) * 0.26, 0.0, 1.0);
  float soft = 0.05 + EDGE * 0.24;
  vec3 rgb = mix(c2, c1, smoothstep(0.44 - soft, 0.44 + soft, lit));
  rgb = mix(rgb, c0, smoothstep(0.74 - soft, 0.74 + soft, lit));
  float rim = smoothstep(-0.16, -0.01, d) * smoothstep(0.56, 0.94, lit);
  rgb = mix(rgb, c0, rim * 0.8);
  return vec4(inked(rgb, d), fillw(d, 0.78));
}`,
});

/** A low sun peeking round the cloud crown, a bright disc with short turning spokes. */
export const sunHalo = defineShape({
  name: 'storm-tower-sun',
  about: 'A solid sunburst behind the crown: bright core, warm ring and short spokes whose reach follows sun.',
  params: { sun: 0.8, rays: 0.85, phase: 0 },
  glsl: `vec4 shape(vec2 uv) {
  float r = length(uv);
  float ang = r > 0.0001 ? atan(uv.y, uv.x) : 0.0;
  float turn = 6.2831853 * (U + p_phase);
  float spokes = pow(0.5 + 0.5 * cos(ang * 8.0 + 1.4 * sin(ang * 3.0 + p_phase * 6.2831853) + 0.3 * sin(turn)), 5.0);
  float reach = 0.32 + 0.28 * p_sun + (0.06 + 0.16 * p_sun) * p_rays * spokes;
  float d = r - reach;
  float inner = (1.0 - smoothstep(0.05, 0.44, r));
  vec3 rgb = mix(c2, c1, smoothstep(0.26, 0.72, inner + 0.20 * spokes * smoothstep(reach, 0.08, r)));
  rgb = mix(rgb, c0, smoothstep(0.50, 0.92, inner));
  float rim = smoothstep(-0.10, -0.015, d);
  rgb = mix(rgb, c0, rim * 0.60);
  return vec4(rgb, fillw(d, 0.55));
}`,
});
