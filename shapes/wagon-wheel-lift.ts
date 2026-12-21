import { defineShape } from '../core/define.ts';

// Fold a wheel face into a single spoke bay. The same profile casts the floor silhouette.
const profile = `
vec2 wheelBay(vec2 v) {
  float pitch = 6.2831853 / p_count;
  float a = mod(atan(v.y, v.x + 0.00001) - p_angle + pitch * 0.5, pitch) - pitch * 0.5;
  return length(v) * vec2(cos(a), sin(a));
}
float wheelEdge(vec2 v, vec2 bay) {
  float r = length(v);
  float spoke = abs(bay.y) - p_beam * (1.18 - 0.5 * r + 0.32 * smoothstep(0.59, 0.76, r));
  return max(r - 0.9, min(min(spoke, r - 0.205), 0.9 - p_rim - r));
}
`;

export const wagonFace = defineShape({
  name: 'wagon-lift-face',
  about: 'Dished wagon wheel with tapered spokes, pinned felloe sections, iron tyre and bored axle box.',
  params: { count: 10, angle: 0, beam: 0.05, rim: 0.17, depth: 0.07 },
  glsl: `${profile}
vec4 shape(vec2 uv) {
  vec2 front = uv - vec2(p_depth * 0.5, 0.0);
  vec2 back = uv + vec2(p_depth * 0.5, 0.0);
  vec2 bay = wheelBay(front);
  float r = length(front);
  float edge = wheelEdge(front, bay);
  float rear = wheelEdge(back, wheelBay(back));
  float d = min(edge, rear);
  float sun = clamp(0.5 + dot(front, vec2(-0.38, 0.48)), 0.0, 1.0);
  float inner = 0.9 - p_rim;
  float bevel = smoothstep(-0.36, 0.12, bay.y / p_beam);
  vec3 paint = mix(c2, c0, bevel);
  paint = mix(paint, c1, 0.64 * smoothstep(0.18, 0.74, bay.y / p_beam));
  if (r > inner) {
    float t = (r - inner) / p_rim;
    float seam = abs(bay.y - bay.x * tan(3.14159265 / p_count) * 0.87);
    float pin = length(bay - vec2(inner + 0.41 * p_rim, 0.0));
    paint = mix(c0, c2, 0.24 * sun);
    if (t < 0.39) paint = mix(c2, c0, 0.18 * (1.0 - sun));
    if (t < 0.08 || seam < 0.012) paint = c1;
    if (t > 0.69) paint = mix(c1, c2, 0.43 * sun);
    if (t > 0.86 && sun > 0.58) paint = c2;
    if (pin < 0.034) paint = c1;
    if (pin < 0.021) paint = c2;
  }
  if (r < 0.22) {
    paint = c1;
    float boss = length(front - vec2(0.028, 0.0));
    if (boss < 0.173) paint = c0;
    if (boss < 0.139) paint = c2;
    if (boss < 0.081) paint = c1 * 0.42;
  }
  paint *= 0.76 + 0.24 * sun;
  vec3 side = c1 * (0.43 + 0.34 * sun);
  vec3 rgb = mix(side, paint, fillw(edge, 0.12));
  return vec4(inked(rgb, d * 2.5), fillw(d, 0.14));
}`,
});

export const wagonLight = defineShape({
  name: 'wagon-lift-light',
  about: 'A subdued patch of raking light across the ground under the wheel.',
  params: { grain: 0 },
  glsl: `vec4 shape(vec2 uv) {
  float streak = vnoise(vec2(uv.x * 3.0, uv.y * 16.0 + p_grain));
  float r = length(uv) + 0.055 * (streak - 0.5);
  float d = r - 0.82;
  vec3 rgb = mix(c0, c1, 0.48 + 0.22 * streak - 0.26 * r);
  return vec4(rgb, mix(fill(d), halo(r, 0.79), EDGE));
}`,
});

export const wagonCast = defineShape({
  name: 'wagon-lift-cast',
  about: 'A foreshortened spoke shadow with a softer penumbra as the wheel separates from the ground.',
  params: { count: 10, angle: 0, beam: 0.05, rim: 0.17, lift: 0 },
  glsl: `${profile}
vec4 shape(vec2 uv) {
  vec2 v = 1.24 * vec2(uv.x - 0.13 * uv.y, uv.y);
  float edge = wheelEdge(v, wheelBay(v));
  float soft = 0.02 + 0.09 * p_lift;
  float coverage = fillw(edge - 0.014, 0.18);
  float shade = smoothstep(-soft, soft, edge);
  return vec4(mix(c0, c1 * 0.42, shade), max(coverage, EDGE * halo(max(edge, 0.0), soft)));
}`,
});
