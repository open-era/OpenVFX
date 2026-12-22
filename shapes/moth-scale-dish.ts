import { defineShape } from '../core/define.ts';

// The lower lip is a second ellipse displaced towards the viewer. Only the front
// crescent joins the lips, leaving the glass clear behind the specimen.
export const specimenDish = defineShape({
  name: 'moth-specimen-dish',
  about: 'A shallow clear dish with a rolled lip and broken reflections in the side wall.',
  params: { depth: 0.16, lip: 0.034, gleam: 0, rimOnly: 0 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 v = vec2(uv.x, -uv.y + p_depth * 0.5);
  vec2 b = v - vec2(0.0, p_depth);
  float r = length(v);
  float rb = length(b);
  float top = abs(r - 0.83) - p_lip;
  float bottom = max(abs(rb - 0.812) - p_lip*0.65, -b.y);
  float wall = max(max(rb - 0.812, 0.83 - r), -b.y);
  float seam = abs(r - (0.8 - 1.6*p_lip)) - 0.009;
  float a = min(min(top, bottom), min(seam, wall));
  float line = abs(v.x + v.y*0.44 - p_gleam);
  float light = smoothstep(0.52, 0.76, line);
  float stripe = 1.0 - smoothstep(0.012, 0.049, abs(line - 0.54));
  vec3 glass = mix(c1, c0, 0.2 + 0.65*light);
  glass = mix(glass, c2, stripe*0.78 + 0.2*light);
  vec3 edge = mix(c0, c2, max(light, stripe));
  if (p_rimOnly > 0.5) return vec4(inked(edge, top * 5.0), fillw(top, 0.058));
  vec3 paint = mix(glass, edge, fillw(top, 0.05));
  paint = mix(paint, c1, fillw(seam, 0.02));
  return vec4(inked(paint, a*5.0), fillw(a, 0.058));
}`,
});

export const wingScale = defineShape({
  name: 'moth-wing-scale',
  about: 'A single bending wing scale with a stalk, combed ridges and a toothed fan end.',
  params: { bend: 0, tilt: 1, sheen: 0 },
  glsl: `vec4 shape(vec2 uv) {
  float t = clamp((uv.x + 0.78) / 1.49, 0.0, 1.0);
  float y = uv.y - p_bend*(t*t - 0.32);
  float w = p_tilt*(0.056 + 0.378*smoothstep(0.11, 0.65, t));
  float across = y / w;
  float tooth = 0.074*cos(across*9.42478);
  float end = 0.72 + tooth - 0.13*across*across;
  float body = max(abs(y) - w, max(uv.x - end, -0.8 - uv.x));
  float rib = smoothstep(0.2, 0.86, cos(across*9.42478));
  float band = smoothstep(0.56, 0.6, t + 0.1*across*across);
  float shine = 1.0 - smoothstep(0.0, 0.22, abs(t + 0.09*across - p_sheen));
  vec3 face = mix(c1, c0, 0.2 + 0.68*band);
  face = mix(face, c2, (0.26*rib + 0.58*shine)*smoothstep(0.09, 0.38, t));
  return vec4(inked(face, body*1.4), fillw(body, 0.32));
}`,
});
