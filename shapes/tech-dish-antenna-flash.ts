import { defineShape } from '../core/define.ts';

// The feed sits at the origin of q. Project onto the tilted dish axis so the rim,
// bowl and struts meet even as the receiver changes elevation.
export const relayDish = defineShape({
  name: 'relay-dish',
  about: 'Parabolic reflector with a raised feed, hinged pedestal and illuminated rim.',
  params: { tilt: 0.7, charge: 0, part: 0 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 q = uv - vec2(0.28, 0.26);
  vec2 axis = vec2(sin(p_tilt), cos(p_tilt));
  vec2 b = vec2(dot(q, vec2(axis.y, -axis.x)), dot(q, axis));
  vec2 pivot = q + 0.82 * axis;
  float leg = max(abs(pivot.x) - 0.086 + pivot.y * 0.22, max(pivot.y, -1.1 - q.y));
  float base = max(abs(pivot.x) - 0.32, abs(q.y + 1.105) - 0.063);
  float hinge = length(pivot) - 0.146;
  float d = min(min(leg, base), hinge);
  vec3 paint = mix(c1, c0, step(0.01, pivot.x) * 0.72);
  paint = mix(paint, c2, fill(hinge + 0.071));

  vec2 v = vec2(b.x, b.y + 0.405);
  float shell = length(v * vec2(0.70, 1.0)) - 0.49;
  shell = max(shell, v.y);
  float rim = (length(v * vec2(1.0, 3.8)) - 0.70) * 0.36;
  float edge = min(shell, rim);
  float arc = abs(v.x + 0.23 + 0.36 * v.y);
  vec3 enamel = mix(c1, c0, smoothstep(-0.50, 0.62, v.x));
  enamel = mix(enamel, c2, 0.64 * fill(arc - 0.046));
  vec3 face = mix(c1, c0, smoothstep(-0.12, 0.18, v.y));
  face = mix(face, c2, fill(rim + 0.013) - fill(rim + 0.051));
  face = mix(face, c2, p_charge * fill(rim + 0.016) * 0.58);
  paint = mix(paint, mix(enamel, face, fill(rim * 4.0)), fill(edge * 4.0));
  d = min(d, edge);
  if (p_part > 0.5 && p_part < 1.5) return vec4(inked(paint, d * 2.6), fill(d * 4.0));

  float rod = max(abs(b.x) - 0.048, abs(b.y + 0.207) - 0.207);
  float brace = max(abs(abs(b.x) + b.y * 1.19) - 0.043, abs(b.y + 0.23) - 0.18);
  float stem = min(rod, brace);
  float cap = max(abs(b.x) - 0.089, abs(b.y) - 0.106);
  vec3 fpaint = mix(c2, mix(c0, c2, step(0.02, b.y)), fill(cap * 4.0));
  float fd = min(cap, stem);
  if (p_part > 1.5) return vec4(inked(fpaint, fd * 2.6), fill(fd * 4.0));
  paint = mix(paint, c2, fill(stem * 5.0));
  paint = mix(paint, mix(c0, c2, step(0.02, b.y)), fill(cap * 4.0));
  d = min(d, fd);
  return vec4(inked(paint, d * 2.6), fill(d * 4.0));
}`,
});

export const feedFlare = defineShape({
  name: 'feed-flare',
  about: 'White-hot aperture with four tapered rays and soft lens scatter.',
  params: { aperture: 0.24 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 v = abs(uv);
  float r = length(v);
  float rays = pow(sqrt(v.x) + sqrt(v.y), 2.0);
  float d = min((rays - 0.88) * 0.25, r - p_aperture);
  float a = max(fill(d), EDGE * halo(r, 0.58));
  return vec4(inked(mix(c0, c1, smoothstep(0.25, 0.89, r)), d * 2.0), a);
}`,
});
