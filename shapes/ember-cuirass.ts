import { defineShape } from '../core/define.ts';

/** A raised gorget, fluted breastplate and two overlapping shoulder lames. */
export const emberCuirass = defineShape({
  name: 'ember-cuirass',
  about: 'A riveted breastplate with a rolled neck opening and articulated shoulders.',
  params: { heat: 1 },
  glsl: `vec4 shape(vec2 uv) {
  float x = abs(uv.x);
  float y = uv.y;
  float neck = length(vec2(x, (y - 0.72) * 1.15)) - 0.32;
  float arm = length(vec2((x - 0.91) * 1.08, y - 0.38)) - 0.39;
  float hem = -0.72 + 0.32 * x - y;
  float flank = x - 0.625 - min(0.0, y) * 0.22;
  float top = y - 0.75 + x * 0.22;
  float body = max(max(hem, flank), max(top, max(-arm, -neck)));
  float cap = max(length(vec2(x - 0.72, (y - 0.31) * 0.78)) - 0.255, 0.21 - y - 0.2 * (x - 0.5));
  float skirt = max(max(0.54 - x, x - 0.91 + (0.2-y)*0.18), max(y - 0.32, 0.02 - y - (x-0.54)*0.26));
  float d = min(body, min(cap, skirt));
  float face = 0.5 + 0.5 * cos(uv.x * 5.4 + 1.0 - y * 0.7);
  float ridge = abs(y - 0.43 * x + 0.18);
  float belly = mod(hem + 0.04, 0.135);
  float panel = mix(face, 0.32 + 0.45 * belly / 0.135, step(0.0, -y - 0.245 + x * 0.25));
  float seam = min(abs(x - 0.028), ridge);
  float edge = min(abs(body + 0.047), abs(neck - 0.095));
  float rivet = min(length(vec2(x - 0.405, y - 0.49)), length(vec2(x - 0.42, y + 0.445)));
  if (skirt < 0.0) {
    panel = 0.18 + 0.3 * x;
    edge = abs(skirt + 0.034);
    seam = abs(skirt);
    rivet = 1.0;
  }
  if (cap < 0.0) {
    panel = 0.35 + 0.5 * smoothstep(0.24, 0.57, y);
    edge = abs(cap + 0.049);
    seam = abs(cap);
    rivet = length(vec2(x - 0.77, y - 0.245));
  }
  vec3 metal = mix(c0, c1, panel * 0.55) * (0.27 + 0.34 * panel);
  if (cap < 0.0 || skirt < 0.0) {
    metal = mix(c0, c2, smoothstep(0.26, 0.6, y) * 0.85) * (0.36 + 0.38 * panel);
  } else if (y < -0.245 + x * 0.25) {
    metal = mix(metal, c2 * (0.46 + 0.32 * face), smoothstep(0.089, 0.125, belly));
  }
  metal += c1 * (0.16 * p_heat * halo(length(vec2(x * 0.72, y + 0.17)), 0.48));
  metal *= 1.0 - 0.64 * fillw(seam - 0.018, 0.04);
  metal = mix(metal, c2 * (0.56 + 0.35 * face), fillw(edge - 0.024, 0.04));
  metal = mix(metal, c0 * 0.15, fillw(rivet - 0.052, 0.05));
  metal = mix(metal, c2, fillw(rivet - 0.032, 0.04));
  return vec4(inked(metal, d), fillw(d, 0.14));
}`,
});
