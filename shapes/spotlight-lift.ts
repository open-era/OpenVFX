import { defineShape } from '../core/define.ts';

/** The beam runs from the lens at -x to its open end at +x. */
export const liftBeam = defineShape({
  name: 'lift-beam',
  about: 'A flared spotlight shaft with a bright throat, two lens streaks and a feathered far end.',
  params: { aperture: 0.18, phase: 0, focus: 0.5 },
  glsl: `vec4 shape(vec2 uv) {
  float along = uv.x * 0.57 + 0.5;
  float t = clamp(along, 0.0, 1.0);
  float radius = mix(p_aperture, 0.88, t);
  float q = uv.y / radius;
  float rim = abs(uv.y) - radius;
  float soft = smoothstep(0.2, 0.65, EDGE);
  float band = abs(q + 0.28 + 0.05 * sin(p_phase));
  float line = 1.0 - smoothstep(0.03, 0.09 + 0.09 * soft, band);
  float heart = 1.0 - smoothstep(0.07, 0.42 + 0.23 * soft, abs(q - 0.08));
  float strand = 1.0 - smoothstep(0.015, 0.06 + 0.06 * soft, abs(q - 0.61));
  float shine = max(heart * (0.45 + p_focus * 0.36), max(0.74 * line, 0.5 * strand));
  vec3 body = mix(c0, c1, smoothstep(0.24, 0.94, abs(q) + 0.25 * t));
  vec3 rgb = mix(body, c2, max(shine, 1.0 - smoothstep(0.0, 0.27, t)));
  float falloff = (1.0 - smoothstep(0.32, 1.0, t)) * (1.0 - 0.6 * t);
  float profile = 1.0 - smoothstep(0.42, 1.0, abs(q));
  float endCap = t + 0.032 * q * q - 0.935;
  float solidBeam = fillw(max(rim, endCap * 4.0), 0.19);
  float light = falloff * (0.19 + 0.49 * profile + 0.3 * shine) * fillw(rim, 0.4);
  float gate = smoothstep(-0.012, 0.008, along) * (1.0 - smoothstep(0.94, 1.0, abs(uv.y)));
  return vec4(rgb, gate * mix(solidBeam, light, soft));
}`,
});

/** Resolve the nearest pivot analytically so a whole row shares one draw per part. */
export const liftRow = defineShape({
  name: 'lift-row',
  about: 'Floor reflections, turning lamp housings and luminous apertures along a lighting bar.',
  params: { count: 4, pitch: 1, radius: 0.14, pass: 0, bearing: 0.6, angle: 1 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 xy = uv * SIZE;
  float halfCount = (p_count - 1.0) * 0.5;
  float index = clamp(floor(xy.x / p_pitch + halfCount + 0.5) - halfCount, -halfCount, halfCount);
  float lane = index / halfCount;
  vec2 p = (xy - vec2(index * p_pitch, 0.0)) / max(0.0001, p_radius);
  vec3 tint = mix(c0, c1, step(0.75, abs(lane)));
  float soft = smoothstep(0.2, 0.65, EDGE);
  if (p_pass < 0.5) {
    float d = length(p * vec2(0.51, 1.75));
    float a = mix(fillw(d - 0.9, 0.2), halo(d, 1.12), soft);
    return vec4(mix(c2, tint, 0.8 * max(0.0, 1.0 - d)), a);
  }
  vec2 axis = normalize(vec2(p_bearing * lane * cos(p_angle), sin(p_angle)));
  vec2 q = vec2(dot(p, axis), dot(p, vec2(-axis.y, axis.x)));
  if (p_pass < 1.5) {
    float d = length(vec2(max(0.0, abs(q.x) - 0.39), q.y)) - 1.12;
    float seam = smoothstep(0.15, 0.22, q.x);
    return vec4(mix(c2, tint, 0.14 + 0.51 * seam), fillw(d, 0.15));
  }
  float d = length(q * vec2(1.7, 1.0));
  float iris = fillw(d - 0.84, 0.16);
  float aura = halo(length(p), 1.26) * soft;
  return vec4(mix(tint, c2, 1.0 - smoothstep(0.2, 0.93, d)), max(iris, aura));
}`,
});
