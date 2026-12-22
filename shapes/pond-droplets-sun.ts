// Shapes for the sunlit pond: the water surface, the sun glare lying across it and the ripples a droplet leaves.
import { defineShape } from '../core/define.ts';

/** The sunlit pond surface: a round pool with soft drifting bands of reflected light. */
export const pondSurface = defineShape({
  name: 'pond-surface',
  about: 'A round pond surface with soft drifting bands of sunlight across the water.',
  params: { radius: 0.9, bands: 3, drift: 1, sky: 0.3 },
  glsl: `vec4 shape(vec2 uv) {
  float r = length(uv);
  float d = r - p_radius;
  float inside = 1.0 - smoothstep(0.0, p_radius, r);
  float lane = sin((uv.y * p_bands + uv.x * 0.9 + U * p_drift) * 6.2831853);
  float band = smoothstep(0.45, 0.95, lane) * smoothstep(p_radius * 0.2, p_radius * 0.7, r);
  float sky = p_sky * (1.0 - smoothstep(0.0, p_radius * 0.5, abs(uv.x + 0.14 - 0.16 * uv.y)));
  vec3 col = mix(c1, c0, inside);
  col = mix(col, c2, clamp(band * 0.34 + sky * 0.55, 0.0, 1.0));
  return vec4(inked(col, d), fill(d));
}`,
});

/** Reflected sunlight on water: scattered bright glints tapering along a soft band on the surface. */
export const sunStreak = defineShape({
  name: 'sun-streak',
  about: 'Scattered bright glints of sun reflected on water, drifting along a tapering band.',
  params: { reach: 0.88, width: 0.34, drift: 1, glints: 5 },
  glsl: `vec4 shape(vec2 uv) {
  float y = uv.y / max(p_reach, 0.05);
  float halfW = p_width * max(0.0, 1.0 - y * y);
  float row = uv.y * p_glints + U * 2.0 * p_drift;
  float n = floor(row + 0.5);
  float cy = (row - n) / max(p_glints, 1.0);
  float hs = hash21(vec2(n, 7.0));
  float rx = max(halfW * (0.42 + 0.52 * hs), 1e-3);
  float ry = 0.22 / max(p_glints, 1.0);
  float off = (hash21(vec2(n, 3.0)) - 0.5) * halfW * 0.95;
  float dist = length(vec2((uv.x - off) / rx, cy / ry));
  float d = (dist - 1.0) * min(rx, ry);
  d = max(d, abs(y) - 1.0);
  float ctr = clamp(1.0 - dist, 0.0, 1.0);
  vec3 col = mix(c1, c0, 0.22 + 0.78 * ctr);
  col = mix(col, c2, step(0.62, hs) * 0.45 * ctr);
  float inkD = d * max(1.0, 0.12 / max(min(rx, ry), 1e-4));
  return vec4(inked(col, inkD), fill(d));
}`,
});

/** Concentric pond ripples from a landing drop, bright on the sun side and thinning to nothing. */
export const pondRipple = defineShape({
  name: 'pond-ripple',
  about: 'Concentric pond ripples spreading from a landing drop, brighter on the sun side.',
  params: { reach: 0.62, width: 0.55, travel: 0, glint: 0.45, rings: 2 },
  thin: 'width',
  glsl: `vec4 shape(vec2 uv) {
  float r = length(uv);
  float spacing = p_reach / max(p_rings, 1.0);
  float x = r / max(spacing, 0.02) - p_travel;
  float f = abs(fract(x) - 0.5);
  float dLine = (f - p_width * 0.5) * spacing;
  float d = max(dLine, r - p_reach);
  d = max(d, spacing * 0.2 - r);
  float inner = 1.0 - smoothstep(0.0, p_reach, r);
  vec3 col = mix(c1, c0, 0.35 + 0.65 * inner);
  float sun = 0.0;
  if (r > 1e-3) sun = clamp(dot(uv / r, vec2(cos(p_glint), sin(p_glint))), 0.0, 1.0);
  float gl = smoothstep(0.4, 0.95, sun) * inner;
  col = mix(col, c2, 0.04 + 0.82 * gl);
  return vec4(col, fill(d));
}`,
});

/** Small droplets beading across the water surface, each swelling then shrinking away in the sun. */
export const pondBeads = defineShape({
  name: 'pond-beads',
  about: 'Small droplets beaded across water, each swelling and shrinking away in turn.',
  params: { radius: 0.9, count: 6, speed: 1 },
  glsl: `vec4 shape(vec2 uv) {
  float inPond = p_radius - length(uv);
  float d = 1e3;
  float hl = 1e3;
  float rbBest = 0.1;
  for (int i = 0; i < 8; i++) {
    float fi = float(i);
    float live = step(fi + 0.5, p_count);
    float h1 = hash21(vec2(fi * 7.13 + 1.0, 2.7));
    float h2 = hash21(vec2(fi * 3.37 + 2.0, 5.1));
    float h3 = hash21(vec2(fi * 5.71 + 3.0, 1.3));
    float ang = h1 * 6.2831853;
    float rad = sqrt(h2) * p_radius * 0.72;
    vec2 c = vec2(cos(ang), sin(ang)) * rad;
    float cycles = 1.0 + floor(h3 * 2.0);
    float ph = fract(U * cycles * p_speed + h1 * 2.3 + h2 * 4.1);
    float env = smoothstep(0.0, 0.14, ph) * (1.0 - smoothstep(0.58, 0.9, ph));
    float rb = (0.075 + 0.05 * h3) * env * live;
    float di = length(uv - c) - rb;
    if (di < d) { d = di; rbBest = max(rb, 1e-3); }
    vec2 hp = c + vec2(-0.33, 0.38) * rb;
    hl = min(hl, length(uv - hp) - rb * 0.34);
  }
  d = max(d, -inPond);
  float centre = clamp(-d / rbBest, 0.0, 1.0);
  vec3 col = mix(c1, c0, 0.25 + 0.75 * centre);
  col = mix(col, c2, fill(hl));
  return vec4(col, fill(d));
}`,
});

/** Bright sparkles of sunlight twinkling across the water surface and fading. */
export const pondGlints = defineShape({
  name: 'pond-glints',
  about: 'Bright sparkles of sunlight twinkling across the water and fading.',
  params: { radius: 0.9, count: 6, speed: 1 },
  glsl: `vec4 shape(vec2 uv) {
  float inPond = p_radius - length(uv);
  float d = 1e3;
  float lenBest = 0.1;
  float tone = 0.0;
  for (int i = 0; i < 8; i++) {
    float fi = float(i);
    float live = step(fi + 0.5, p_count);
    float h1 = hash21(vec2(fi * 4.13 + 1.0, 7.7));
    float h2 = hash21(vec2(fi * 2.71 + 4.0, 3.3));
    float h3 = hash21(vec2(fi * 6.31 + 2.0, 9.1));
    float ang = h1 * 6.2831853;
    float rad = sqrt(h2) * p_radius * 0.74;
    vec2 c = vec2(cos(ang), sin(ang)) * rad;
    float cycles = 1.0 + floor(h3 * 3.0);
    float ph = fract(U * cycles * p_speed + h1 * 5.1);
    float env = sin(3.14159265 * ph);
    float len = (0.085 + 0.075 * h3) * env * env * live;
    vec2 q = uv - c;
    float r = max(length(q), 1e-4);
    float cs = cos(2.0 * atan(q.y, q.x) + h3 * 6.2831853);
    float di = r - len * pow(abs(cs), 5.0);
    if (di < d) { d = di; lenBest = max(len, 1e-3); tone = h1; }
  }
  d = max(d, -inPond);
  float centre = clamp(1.0 - max(d, 0.0) / lenBest, 0.0, 1.0);
  vec3 col = mix(c1, c0, centre);
  col = mix(col, c2, step(0.72, tone) * centre);
  return vec4(col, fill(d));
}`,
});
