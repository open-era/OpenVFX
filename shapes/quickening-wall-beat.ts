import { defineShape } from '../core/define.ts';

// A soft light wash spread across a wall, its plaster-mottled edge swelling with each beat.
export const wallWash = defineShape({
  name: 'quickening-wall-wash',
  about: 'A soft rounded wash of light on mottled plaster that brightens and widens with each beat.',
  params: { beat: 0.6, soft: 0.55, mottle: 0.55 },
  glsl: `vec4 shape(vec2 uv) {
  float b = clamp(p_beat, 0.0, 1.4);
  vec2 q = uv / (0.98 + 0.045 * b);
  vec2 seed = vec2(PLAY * 12.7, PLAY * 6.1);
  float m1 = vnoise(q * vec2(2.1, 2.9) + seed);
  float m2 = vnoise(q * vec2(4.7, 5.9) - seed * 0.6 + vec2(2.3, 1.1));
  float mottle = (m1 - 0.5) * 0.68 + (m2 - 0.5) * 0.32;
  vec2 ext = vec2(0.82, 0.78);
  float corner = 0.24;
  vec2 r = abs(q) - ext + corner;
  float box = length(max(r, 0.0)) + min(max(r.x, r.y), 0.0) - corner;
  float soft = mix(0.14, 0.5, p_soft) * (0.9 + 0.2 * b);
  float d = box * 1.45 + mottle * p_mottle * 0.30;
  float guard = 1.0 - smoothstep(0.86, 0.96, max(abs(uv.x), abs(uv.y)));
  float heart = clamp(1.0 - length(q * vec2(0.88, 1.02)) * 0.82 + 0.10 * mottle + 0.10 * b, 0.0, 1.0);
  float lit = clamp(heart * (0.66 + 0.5 * b), 0.0, 1.0);
  vec3 paint = mix(c0, c1, smoothstep(0.55, 0.95, lit));
  paint = mix(paint, c2, smoothstep(0.82, 1.08, lit) * (0.45 + 0.35 * b));
  if (EDGE > 0.2) {
    float a = (1.0 - smoothstep(-soft, soft * 0.45, d)) * guard;
    return vec4(paint, a * (0.84 + 0.16 * b));
  }
  float flatD = box * 1.4;
  vec3 flatPaint = mix(c0, c1, smoothstep(0.5, 0.95, lit));
  flatPaint = mix(flatPaint, c2, smoothstep(0.82, 1.08, lit) * (0.45 + 0.35 * b));
  flatPaint = mix(flatPaint, c1, 0.3 * smoothstep(0.55, 0.92, m1) * p_mottle);
  return vec4(inked(flatPaint, flatD), fillw(flatD, 0.5) * guard);
}`,
});

// Expanding echo of a beat along the wall: a soft oval ring that widens and thins as it runs outward.
export const wallEcho = defineShape({
  name: 'quickening-wall-echo',
  about: 'An oval ring travelling outward across a wall with a faint plaster wobble and a soft halo.',
  params: { radius: 0.2, width: 0.14, rough: 0.35 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 q = uv;
  vec2 seed = vec2(PLAY * 9.3, PLAY * 4.7);
  float e = length(q / vec2(0.84, 0.78));
  e += (vnoise(q * vec2(2.6, 3.2) + seed) - 0.5) * p_rough * 0.24;
  float band = max(p_width, 0.001);
  float dist = abs(e - p_radius) - band * 0.5;
  float duv = dist * 0.62;
  float guard = 1.0 - smoothstep(0.9, 0.985, max(abs(q.x), abs(q.y)));
  float t = clamp((e - (p_radius - band * 0.5)) / band, 0.0, 1.0);
  float pulse = 1.0 - abs(2.0 * t - 1.0);
  vec3 paint = mix(c0, c1, smoothstep(0.58, 0.96, pulse));
  paint = mix(c2, paint, smoothstep(0.0, 0.22, pulse));
  if (EDGE > 0.2) {
    float a = max(fill(duv), EDGE * 0.6 * halo(max(duv, 0.0), 0.36));
    return vec4(paint, a * guard);
  }
  return vec4(paint, fillw(duv, 0.32) * guard);
}`,
});

// The hot heart of the light, an oval with a soft horizontal glint, pulsing in size with the beat.
export const wallCore = defineShape({
  name: 'quickening-wall-core',
  about: 'A hot oval heart of light with a soft horizontal glint that swells with each beat.',
  params: { beat: 0.6, slim: 0.55, glint: 0.55 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 q = uv;
  float b = clamp(p_beat, 0.0, 1.3);
  float e = length(q / vec2(0.88, p_slim));
  float size = 0.66 + 0.14 * b;
  float d = (e - size) * 0.48;
  float hot = clamp(1.0 - e * 0.95, 0.0, 1.0);
  vec3 paint = mix(c0, c1, smoothstep(0.05, 0.62, hot));
  paint = mix(paint, c2, smoothstep(0.5, 0.98, hot));
  float glint = (1.0 - smoothstep(0.0, 0.20, abs(q.y))) * (1.0 - smoothstep(0.25, 0.92, abs(q.x)));
  paint = mix(paint, c2, 0.6 * p_glint * glint);
  float guard = 1.0 - smoothstep(0.84, 0.97, max(abs(q.x), abs(q.y)));
  if (EDGE > 0.2) {
    float a = max(fill(d), EDGE * 0.7 * halo(max(d, 0.0), 0.42)) * guard;
    return vec4(paint, a);
  }
  return vec4(inked(paint, d), fill(d) * guard);
}`,
});
