import { defineShape } from '../core/define.ts';

// The iris and pupil of a glass eye bead on a tangent patch of the sphere: a streaked iris that opens from a drop to
// full size, a dark pupil, a bright inner ring and a wet glint. c0 is the iris, c1 the light, c2 the pupil tone.
export const glassEye = defineShape({
  name: 'glass-eye',
  about: 'A glass eye bead face: radial-streaked iris, dark pupil, bright inner ring and a wet glint that open as the bead forms.',
  params: { open: 1, twist: 0, sheen: 1 },
  glsl: `vec4 shape(vec2 uv) {
  float r = length(uv);
  float ang = atan(uv.y, uv.x);
  float grow = clamp(p_open, 0.0, 1.0);
  float R = mix(0.24, 0.86, grow);
  float pr = R * mix(0.14, 0.4, grow);
  float rays = 0.5 + 0.5 * sin(ang * 7.0 + p_twist + r * 2.0);
  float bands = 0.5 + 0.5 * sin(ang * 3.0 - p_twist * 1.4 + 1.1);
  float petal = rays * 0.65 + bands * 0.35;
  vec3 iris = mix(c0 * 0.42, c0, petal);
  iris = mix(iris, c1, 0.44 * smoothstep(0.6, 1.0, petal) * (0.4 + 0.6 * grow));
  float ring = abs(r - R * 0.72) - R * 0.1;
  iris = mix(iris, c1, 0.38 * fillw(ring, 0.18) * (0.35 + 0.65 * grow));
  float limbal = abs(r - R * 0.95) - R * 0.075;
  vec3 col = mix(iris, c2 * 0.22, fillw(limbal, 0.14));
  col = mix(col, c2 * 0.16, fillw(r - pr, 0.34));
  float bright = abs(r - pr * 1.22) - pr * 0.17;
  col = mix(col, c1, 0.85 * fillw(bright, 0.12) * grow);
  vec2 glintAt = vec2(-0.31, 0.34) * (0.45 + 0.55 * R);
  float glint = (1.0 - smoothstep(0.0, 0.2, length((uv - glintAt) * vec2(0.8, 1.2)))) * p_sheen;
  vec2 lowAt = vec2(0.13, -0.36) * (0.45 + 0.55 * R);
  float low = 1.0 - smoothstep(0.0, 0.5, length((uv - lowAt) * vec2(1.15, 0.55)));
  col = mix(col, c1, clamp(glint * 0.92 + 0.28 * p_sheen * low, 0.0, 1.0));
  float dOuter = r - R;
  float aOut = fillw(dOuter, 0.55) * smoothstep(0.0, 0.2, grow);
  return vec4(inked(col, dOuter), aOut);
}`,
});

// The round glass body drawn in flat hosts and over the solid bead: a shaded sphere with a bright lower caustic,
// a rim reflection and a hard window glint. c0 is the body, c1 the shade and c2 the rim light.
export const glassBead = defineShape({
  name: 'glass-bead',
  about: 'A round glass bead body: shaded sphere with a bright lower caustic, a rim reflection and a hard window glint.',
  params: { heat: 1 },
  glsl: `vec4 shape(vec2 uv) {
  float r = length(uv);
  float d = r - 0.92;
  float shade = smoothstep(0.1, 0.95, length(uv + vec2(0.16, 0.14)));
  vec3 col = mix(c0, c1, shade);
  col = mix(col, c1 * 0.62, 0.4 * smoothstep(0.5, 1.0, r));
  float rim = (1.0 - smoothstep(0.0, 0.3, abs(r - 0.8))) * smoothstep(-0.25, 0.7, uv.y * 0.8 - uv.x * 0.4);
  col = mix(col, c2, 0.55 * rim);
  float caustic = 1.0 - smoothstep(0.0, 0.42, length((uv - vec2(0.16, -0.34)) * vec2(1.1, 0.5)));
  col = mix(col, c2, 0.75 * caustic * p_heat);
  vec2 g = rot2(-0.61) * (uv - vec2(-0.34, 0.36));
  float glint = 1.0 - smoothstep(0.0, 0.17, length(g * vec2(0.6, 1.4)));
  col = mix(col, c2, glint);
  float a = fillw(d, 1.0);
  return vec4(inked(col, d), a);
}`,
});
