import { defineShape } from '../core/define.ts';

// Orthographic view along an oblique saw cut. The near cap and the cylindrical
// surface share the same angular coordinate, so the bark rolls with the cracks.
export const rollingTimber = defineShape({
  name: 'rolling-timber',
  about: 'Foreshortened log with split end grain, raised bark ridges and an exposed knot.',
  params: { span: 1.35, slant: 0.66, roll: 0, flutes: 10, knot: 0.2 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 q = uv * vec2(p_span + 1.04, 1.18);
  float sideY = clamp(q.y, -1.0, 1.0);
  float z = sqrt(max(0.0, 1.0 - sideY * sideY));
  float a = asin(sideY) + p_roll;
  float along = (q.x - p_slant * z) / p_span;
  vec2 cut = vec2((q.x + p_span) / p_slant, q.y);
  float cutR = length(cut);
  float angle = atan(cut.y, cut.x + 0.00001) + p_roll;
  float cap = cutR - 1.0 - 0.035 * sin(angle * p_flutes + 0.5) - 0.022 * sin(3.0 * angle);
  float ridge = a * p_flutes + 0.45 * sin(4.0 * along + a * 2.0) + 0.32 * sin(9.0 * along - a);
  float bark = abs(q.y) - 1.0 - 0.035 * sin(ridge) - 0.022 * sin(3.0 * a);
  float back = length(vec2(max(q.x - p_span, 0.0) / p_slant, q.y)) - 1.0;
  float trunk = max(max(bark, back - 0.035), -q.x - p_span);
  float d = min(trunk, cap);
  float lightSide = smoothstep(-0.8, 0.75, q.y);
  float grooves = smoothstep(-0.88, -0.35, sin(ridge));
  vec3 wood = mix(c1 * 0.36, c0, (0.36 + lightSide * 0.62) * grooves);
  float fleck = smoothstep(0.15, 0.8, sin(6.0 * along + floor(a * 3.0)));
  wood = mix(wood, c2, smoothstep(0.63, 0.98, cos(ridge + 0.26)) * (0.24 + fleck * 0.55));
  vec2 bud = vec2((along - p_knot) * p_span * 0.64, sin(a - 0.35));
  float knot = length(bud);
  float exposed = smoothstep(0.2, 0.55, cos(a - 0.35));
  wood = mix(wood, c1 * 0.32, exposed * fillw(knot - 0.29, 0.2));
  wood = mix(wood, c2, exposed * stroke(knot - 0.176, 0.075));
  vec2 pith = cut - 0.092 * vec2(cos(p_roll), -sin(p_roll));
  float rings = length(pith) + 0.029 * sin(angle * 3.0 + cutR * 6.0) * cutR;
  vec3 face = mix(c2, c0, 0.18 + 0.27 * cutR);
  float ring = min(abs(rings - 0.24), abs(rings - 0.51));
  face = mix(face, c1 * 0.48, max(stroke(ring, 0.064), fillw(rings - 0.085, 0.1)));
  float split = abs(sin(angle + 0.32 * cutR) * cutR) - 0.054 * cutR;
  face = mix(face, c1 * 0.24, fillw(split, 0.09) * smoothstep(0.36, 0.55, cutR));
  face = mix(face, mix(c1 * 0.3, c0, 0.46 * smoothstep(-0.3, 0.8, sin(angle * p_flutes))),
             smoothstep(0.74, 0.81, cutR + 0.02 * sin(angle * 5.0)));
  wood = mix(wood, face, fillw(cap, 0.28));
  return vec4(inked(wood, d), fillw(d, 0.42));
}`,
});

export const trackVerge = defineShape({
  name: 'timber-track-verge',
  about: 'Two chipped edge lines and short passing dashes marking the narrow part of a track.',
  params: {},
  glsl: `vec4 shape(vec2 uv) {
  vec2 p = vec2(abs(uv.x), uv.y);
  float strip = max(abs(p.x - 0.78) - 0.034, abs(p.y) - 0.91);
  float dash = max(abs(p.x - 0.89) - 0.045, abs(fract(p.y * 2.5 + 0.5) - 0.5) - 0.27);
  float d = min(strip, max(dash, abs(p.y) - 0.79));
  return vec4(mix(c0, c1, step(0.83, p.x)), fillw(d, 0.12));
}`,
});
