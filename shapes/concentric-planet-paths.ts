import { defineShape } from '../core/define.ts';

// Resolve the wake in the planet's radial frame while the circular track stays fixed.
export const planetTrack = defineShape({
  name: 'planet-track',
  about: 'A circular filament with a broadening pool of light behind an orbiting body.',
  params: { width: 0.025, wake: 1.4, mist: 0.08, bearing: 0 },
  glsl: `vec4 shape(vec2 uv) {
  float r = length(uv);
  vec2 axis = vec2(cos(p_bearing), sin(p_bearing));
  float a = atan(dot(uv, vec2(-axis.y, axis.x)), dot(uv, axis) + 0.00001);
  float wake = (1.0 - smoothstep(0.0, p_wake, max(-a, 0.0))) * (1.0 - smoothstep(0.0, 0.12, a));
  float d = abs(r - 0.8);
  float w = p_width * ((EDGE < 0.2 ? 1.48 : 1.0) + 1.15 * wake);
  float line = stroke(d, w);
  float light = EDGE * (0.39 + 0.38 * wake) * halo(d, p_mist);
  vec3 rim = mix(c0, c1, wake);
  vec3 col = mix(c2, rim, line);
  return vec4(col, max(line, light));
}`,
});

export const pathWorld = defineShape({
  name: 'path-world',
  about: 'A sunlit sphere with curved cloud bands and a narrow atmospheric rim.',
  params: { angle: 0, bands: 0.4, tilt: 0.2 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 q = uv / 0.72;
  float z = sqrt(max(0.0, 1.0 - dot(q, q)));
  float d = length(uv) - 0.72;
  float key = dot(q, -vec2(cos(p_angle), sin(p_angle))) + z * 0.32;
  float day = smoothstep(-0.18, 0.7, key);
  float band = sin(13.0 * (q.y + q.x * p_tilt + 0.24 * z));
  vec3 body = mix(c0, c1, day * (1.0 - p_bands * smoothstep(0.0, 0.8, band)));
  float limb = smoothstep(0.56, 0.69, length(uv)) * smoothstep(0.0, 0.9, key);
  vec3 col = mix(body, c2, max(limb, smoothstep(0.85, 1.08, key) * 0.68));
  return vec4(inked(col, d), max(fill(d), EDGE * 0.48 * halo(abs(d), 0.16)));
}`,
});

export const pathSun = defineShape({
  name: 'path-sun',
  about: 'A white-hot stellar disc with four long rays and a short secondary corona.',
  params: { rays: 0.4 },
  glsl: `vec4 shape(vec2 uv) {
  float a = atan(uv.y, uv.x + 0.00001);
  float r = length(uv);
  float peaks = pow(abs(cos(2.0 * a)), 18.0) + 0.36 * pow(abs(sin(2.0 * a)), 13.0);
  float d = r - 0.39 - p_rays * peaks;
  vec3 col = mix(c0, c1, smoothstep(0.23, 0.41, r));
  col = mix(col, c2, smoothstep(0.4, 0.8, r));
  return vec4(inked(col, d), max(fill(d), EDGE * 0.8 * halo(max(r - 0.32, 0.0), 0.49)));
}`,
});
