import { defineShape } from '../core/define.ts';

/** Pleats follow the curvature of the shade, closer together at the two collars. */
export const pleatedGlobe = defineShape({
  name: 'pleated-globe',
  about: 'Ribbed paper shade with lacquered collars, a knot and a fringed pendant.',
  params: { heat: 1, folds: 7, fringe: 0.3 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 p = uv * vec2(1.12, 1.65);
  float r = length(p);
  float latitude = asin(clamp(p.y, -0.96, 0.96)) + 0.09 * (1.0 - p.x*p.x);
  float band = latitude * p_folds * 2.55;
  float rib = smoothstep(0.54, 1.0, cos(band));
  float shell = max(r - 0.975 + 0.02 * rib, abs(p.y) - 0.90);
  float collar = max(abs(p.x) - 0.395, abs(abs(p.y) - 0.935) - 0.09);
  float bead = length(p + vec2(0.0, 1.09)) - 0.09;
  float drop = (-p.y - 1.14) / p_fringe;
  float strands = max(abs(p.x) - (0.042 + 0.09*drop), max(-drop, drop-1.0) * p_fringe);
  float d = min(min(shell, collar), min(bead, strands));
  float light = 1.0 - smoothstep(0.08, 1.04, length(p * vec2(1.06, 0.91)));
  float edge = smoothstep(0.67, 0.97, r);
  vec3 paper = mix(c0, c1, 0.28 + 0.57 * edge + 0.15 * rib);
  vec3 tint = mix(paper, c2, light * 0.84);
  vec3 shade = paper * (0.23 + 0.14*light + 0.21*edge);
  vec3 rgb = mix(shade, tint, p_heat) * (1.0 - 0.28*rib + 0.055*sin(band));
  if (collar < shell || p.y < -1.02) {
    float trim = 1.0 - smoothstep(0.014, 0.044, abs(abs(p.y) - 0.925));
    rgb = mix(c1 * 0.52, c2, trim);
    if (p.y < -1.02) rgb = mix(c0,c2,0.45 + 0.35*cos(p.x*72.0));
    rgb *= 0.56 + 0.44*p_heat;
  }
  return vec4(inked(rgb, d), fillw(d, 0.34));
}`,
});

/** The halo becomes a cut-paper sunburst in styles without soft paint. */
export const lanternSpill = defineShape({
  name: 'lantern-spill',
  about: 'Light diffused through rice paper, with a scalloped edge in flat styles.',
  params: { strength: 1 },
  glsl: `vec4 shape(vec2 uv) {
  float r = length(uv);
  float l = max(0.0, 1.0-r);
  if (EDGE > 0.2) return vec4(mix(c0,c1,l), l*l*p_strength);
  float a = atan(uv.y, uv.x + 0.00001);
  float rays = 0.56 + 0.19 * pow(abs(cos(7.0*a)), 6.0);
  float d = r - rays*p_strength;
  return vec4(mix(c0,c1,0.45), fill(d));
}`,
});
