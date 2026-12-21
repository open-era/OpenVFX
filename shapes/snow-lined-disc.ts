import { defineShape } from '../core/define.ts';

// A cut lip around polished ice, with two families of submerged stress lines.
export const floeFace = defineShape({
  name: 'floe-face',
  about: 'A round ice sheet with a bevel, fine fissures and a travelling reflection.',
  params: { phase: 0, facets: 14, shine: 0.5 },
  glsl: `vec4 shape(vec2 uv) {
  float r = length(uv);
  vec2 n = uv / max(r, 0.001);
  float a = atan(uv.y, uv.x + 0.00001) + p_phase;
  float cut = abs(fract(a * p_facets / 6.2831853) - 0.5);
  float d = r - 0.81 + 0.035 * cut;
  float depth = clamp(0.58 + 0.37 * uv.y - 0.31 * uv.x + 0.12 * sin(a * 3.0) * r, 0.0, 1.0);
  vec3 glass = mix(c1 * 0.67, c0, depth * 0.84);
  float plane = uv.x - 0.43 * uv.y;
  float stripe = abs(plane + 0.51 - 0.47 * U);
  float streak = fillw(stripe - 0.062, 0.08) + 0.72 * fillw(abs(stripe - 0.11) - 0.012, 0.025);
  glass = mix(glass, c2, p_shine * (0.12 + 0.72 * streak));
  float seam = fract(3.0 * a / 6.2831853 + 0.62 * abs(r - 0.53) - 0.44 * abs(r - 0.37)) - 0.5;
  float branch = abs(seam - 0.85 * (r - 0.46)) + max(0.0, r - 0.46) + max(0.0, 0.32 - r);
  float crack = fillw(min(abs(seam), branch) * r - 0.011, 0.016) * smoothstep(0.18, 0.49, r);
  float lip = fillw(-d - 0.082, 0.07);
  vec3 edge = mix(c1, c2, clamp(0.28 + 0.52 * n.y + 0.58 * cut, 0.0, 1.0));
  glass = mix(glass, edge, lip);
  glass = mix(glass, c2, max(crack, 0.85 * stroke(d + 0.082, 0.012)));
  return vec4(inked(glass, d * 1.7), fillw(d, 0.13));
}`,
});

export const driftLip = defineShape({
  name: 'drift-lip',
  about: 'Interlocking snow banks thicken unevenly around a circular edge.',
  params: { phase: 0, lobes: 19, cover: 0.24, settle: 1 },
  glsl: `vec4 shape(vec2 uv) {
  float r = length(uv);
  float a = atan(uv.y, uv.x + 0.00001) + p_phase;
  float banks = 0.5 + 0.3 * sin(3.0 * a) + 0.2 * cos(7.0 * a + 1.1);
  float scallop = sqrt(max(0.0, 1.0 - pow(2.0 * abs(fract((a * p_lobes + 1.3 * sin(5.0*a)) / 6.2831853) - 0.5), 2.0)));
  float tuft = sin(2.0 * p_lobes * a + 1.7 * cos(3.0 * a));
  float fillLevel = clamp(1.69 * p_settle - 0.69 * (1.0 - banks), 0.0, 1.0);
  float w = p_cover * fillLevel * (0.24 + 0.76 * banks + 0.34 * scallop + 0.055 * tuft);
  float ridge = 0.762 + 0.015 * sin(9.0 * a);
  float inward = ridge - 0.76 * w - r;
  float outward = r - ridge - 0.30 * w;
  float d = max(inward, outward);
  float t = -inward / max(w, 0.001);
  float darkSide = 1.0 - smoothstep(0.05, 0.27, t + 0.075 * tuft);
  float crest = smoothstep(0.22, 0.44, t + 0.09 * scallop) * (1.0 - smoothstep(0.85, 1.09, t));
  vec3 snow = mix(c1, c0, 0.66 + 0.31 * crest);
  snow = mix(snow, c2, 0.66 * darkSide);
  return vec4(inked(snow, d * 2.5), fillw(d, 0.08) * smoothstep(0.0, 0.024, w));
}`,
});
