import { defineShape } from '../core/define.ts';

// The near wall catches the sky inside the hollow; the far side catches it on the rolled lip.
export const pressedMetal = defineShape({
  name: 'pressed-metal',
  about: 'A recessed strike with a folded rim and narrow reflections in the creases.',
  params: { phase: 0, depth: 0.6, buckle: 0.08 },
  glsl: `vec4 shape(vec2 uv) {
  float a = atan(uv.y, uv.x + 0.00001) + p_phase;
  float folds = cos(5.0*a) + 0.44*sin(9.0*a + 1.6) + 0.24*cos(17.0*a);
  float r = length(uv) * (1.0 + 0.69 * p_buckle * folds);
  vec2 n = uv / max(length(uv), 0.001);
  float face = dot(n, vec2(-0.57, 0.82));
  float wall = smoothstep(0.06, 0.51, r);
  float band = 1.0 - smoothstep(0.59, 0.65, r);
  float strip = abs(uv.y + 0.29*uv.x + 0.31 + 0.05*folds*wall);
  float sheen = 1.0 - smoothstep(0.015, 0.105, strip);
  float facing = smoothstep(-0.35, 0.77, -face);
  vec3 hollow = mix(c1, c0, 0.12 + 0.75*facing*wall) * (0.64 - 0.51*p_depth + 0.67*facing*wall);
  hollow = mix(hollow, c2, 0.84*sheen*wall);
  hollow *= 1.0 - 0.7*smoothstep(0.48, 0.62, r);
  float roll = smoothstep(0.57, 0.68, r) * (1.0 - smoothstep(0.69, 0.82, r));
  float facet = clamp(0.48 + 0.48*face + 0.16*folds, 0.0, 1.0);
  vec3 lip = mix(c1*0.32, c0, facet);
  lip = mix(lip, c2, roll * smoothstep(0.34, 0.88, facet));
  float groove = 1.0 - smoothstep(0.005, 0.055, abs(folds + 0.62));
  vec3 metal = mix(lip, hollow, band) * (1.0 - 0.48*groove*wall);
  float edge = r - 0.82 + 0.085*groove;
  return vec4(inked(metal, edge), fillw(edge, 0.32));
}`,
});

export const flexCrest = defineShape({
  name: 'flex-crest',
  about: 'A travelling raised fold with opposite reflections on its leading and trailing slopes.',
  params: { phase: 0, radius: 0.6, width: 0.15, buckle: 0.07, decay: 0 },
  glsl: `vec4 shape(vec2 uv) {
  float a = atan(uv.y, uv.x + 0.00001) + p_phase;
  float crease = cos(5.0*a) + 0.44*sin(9.0*a + 1.6);
  float r = length(uv) * (1.0 + p_buckle * crease);
  float face = dot(uv / max(length(uv), 0.001), vec2(-0.57, 0.82));
  float slope = (r - p_radius) / max(0.001, p_width);
  float reflection = smoothstep(-0.12, 0.12, slope) * 2.0 - 1.0;
  float light = clamp(0.48 + 0.51*reflection*face + 0.08*crease, 0.0, 1.0);
  vec3 metal = mix(c1*0.26, c0, light);
  float glint = 1.0 - smoothstep(0.015, 0.21, abs(abs(slope)-0.21));
  metal = mix(metal, c2, glint * smoothstep(0.46, 0.86, light));
  float span = 0.19 + 0.49*abs(face) + 0.13*crease - 0.98*p_decay;
  float ridge = 0.14 * smoothstep(0.34, 1.25, crease) * (1.0 - p_decay);
  float d = abs(r - p_radius + ridge*p_width) - p_width*(span + ridge);
  return vec4(inked(metal, d*3.5), fillw(d, 0.11));
}`,
});
