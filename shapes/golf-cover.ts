import { defineShape } from '../core/define.ts';

// Both passes intersect the same compressed sphere. The waves use arc length on
// the original cover, so they squeeze together with the dimples at the poles.
export const golfCover = defineShape({
  name: 'golf-cover',
  about: 'A resilient dimpled shell and a train of luminous spherical wavefronts.',
  params: { press: 0, turn: 0, rows: 14, pit: 0.4, sockets: 0, wave: 0, front: 0, gap: 0.48, breadth: 0.08, echoes: 2 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 plane = uv / 0.93;
  float cap = 0.52 * p_press;
  vec2 q = vec2(plane.x, plane.y * (1.0 - cap + cap * plane.y * plane.y));
  float edge = (length(q) - 1.0) * 0.93;
  vec3 n = vec3(q, sqrt(max(0.0, 1.0 - dot(q,q))));
  if (p_wave > 0.5) {
    vec3 source = normalize(vec3(-0.24, 0.83, 0.56));
    float arc = acos(clamp(dot(n, source), -1.0, 1.0));
    float behind = p_front - arc;
    float index = clamp(floor(behind / p_gap + 0.5), 0.0, p_echoes);
    float delta = abs(behind - p_gap * index);
    float w = p_breadth * (1.0 - 0.17 * index);
    float ridge = 1.0 - smoothstep(0.38*w, w, delta);
    float haze = 1.0 - smoothstep(w, w * 2.1, delta);
    float trough = smoothstep(0.35*w, 0.95*w, behind - p_gap * index);
    float mask = max(ridge, haze * (0.82 - EDGE * 0.25));
    vec3 crest = mix(c1, c0, ridge * 0.68) * (1.0 + 0.42 * ridge);
    crest = mix(crest, c2 * 0.36, trough * 0.86);
    return vec4(crest, fillw(edge, 0.12) * mask);
  }

  // Stagger the sockets by half a pitch and shorten each parallel to its
  // circumference. Measuring the offset in the tangent plane foreshortens
  // the dimples near the limb without stretching them at the poles.
  vec3 ball = vec3(0.96*n.x + 0.28*n.y, 0.96*n.y - 0.28*n.x, n.z);
  float pitch = 3.14159265 / p_rows;
  float lat = asin(clamp(ball.y, -1.0, 1.0));
  float row = floor(lat / pitch + 0.5);
  float around = max(1.0, floor(1.81 * p_rows * cos(row * pitch) + 0.5));
  float lon = atan(ball.x, max(0.0001, ball.z)) + p_turn;
  float dx = fract(lon * around / 6.2831853 + 0.5 * row + 0.5) - 0.5;
  vec2 local = vec2(dx, (lat / pitch - row) * 0.90) / p_pit;
  float r = length(local);
  float cup = 1.0 - smoothstep(0.78, 1.0, r);
  float bevel = smoothstep(0.52, 0.86, r) * (1.0 - smoothstep(0.86, 1.08, r));
  vec3 normal = normalize(vec3(q.x, q.y * (1.0 + 2.0*cap*q.y*q.y), n.z));
  vec3 key = normalize(vec3(-0.54, 0.73, 0.54));
  float lightSide = dot(normal,key);
  float wall = dot(local, vec2(0.68,-0.73));
  if (p_sockets > 0.5) {
    float sun = smoothstep(-0.45, 0.96, lightSide);
    vec3 inset = mix(c0 * 0.66, c1, smoothstep(-0.48, 0.45, wall));
    inset = mix(inset, c2, 0.36 * sun + smoothstep(0.18, 0.7, wall) * 0.62);
    float lip = smoothstep(0.1, 0.68, -wall) * bevel;
    inset = mix(inset, c1, lip) * (0.52 + 0.48 * sun);
    return vec4(inset, max(cup, lip) * fillw(edge + 0.025, 0.08));
  }
  float shade = clamp(0.48 + 0.52*lightSide - 0.18*wall*bevel, 0.0, 1.0);
  vec3 paint = mix(c1 * 0.86, c0, smoothstep(0.24, 0.78, shade));
  paint = mix(paint, c2, smoothstep(0.5, 0.95, shade));
  float rim = 1.0 - smoothstep(0.0, 0.32, n.z);
  paint = mix(paint, c1, rim * 0.8);
  return vec4(inked(paint, edge), fillw(edge, 0.12));
}`,
});
