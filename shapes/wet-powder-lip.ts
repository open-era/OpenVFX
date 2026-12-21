import { defineShape } from '../core/define.ts';

/** Wet powder collects on the leading edge and breaks into islands as it dries. */
export const powderLip = defineShape({
  name: 'wet-powder-lip',
  about: 'A raised rim of wet grit with a broken glossy inner face and granular edges.',
  params: { radius: 0.6, width: 0.12, roughness: 1, erosion: 0, phase: 0 },
  glsl: `vec4 shape(vec2 uv) {
  float r = length(uv);
  vec2 normal = uv / max(0.03, r);
  vec2 seed = vec2(p_phase, PLAY * 12.0);
  float ridge = vnoise(normal * 5.3 + seed);
  float flecks = vnoise(uv * 32.0 + seed);
  float clods = vnoise(uv * 13.0 - seed);
  float offset = r - p_radius - p_roughness * (0.092 * (ridge - 0.5) + 0.035 * (clods - 0.5));
  float buildup = 0.55 * clods + 0.45 * flecks;
  float halfBand = p_width * (0.27 + 0.52 * ridge) + p_roughness * 0.105 * (buildup - 0.5);
  float d = abs(offset) - halfBand + p_erosion * (0.24 - 0.11 * clods);
  float slope = offset / max(0.01, p_width);
  float wet = 1.0 - smoothstep(0.025, 0.145, abs(slope + 0.22 + 0.12 * (flecks - 0.5)));
  float sheen = wet * smoothstep(0.24, 0.65, ridge * 0.55 + flecks * 0.45);
  vec3 pigment = mix(c1, c0, smoothstep(0.22, 0.72, buildup + slope * 0.36));
  vec3 col = mix(pigment, c2, max(sheen, smoothstep(0.77, 0.93, flecks) * 0.84));
  return vec4(inked(col, d * 3.5), fillw(d, 0.075));
}`,
});
