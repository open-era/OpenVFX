import { defineShape } from '../core/define.ts';

/**
 * Thin rainwater film lying on the top of a window sill. The front edge (uv.y = -1) breaks into rounded tongues toward
 * the lip; crisp streaming lanes and a sweeping sheen glide along it. c0 is the shallow body, c1 the deeper film under
 * the window, c2 the crisp highlights and the bright meniscus rim.
 */
export const sillFilm = defineShape({
  name: 'sill-water-film',
  about: 'A film of rainwater pooled on a window sill top, with scalloped spilling tongues at the front lip, crisp streaming lanes and a bright meniscus rim.',
  params: { tongues: 5, phase: 0, spill: 0.68 },
  glsl: `vec4 shape(vec2 uv) {
  float x = uv.x, y = uv.y;
  float k = max(1.0, p_tongues);
  float lobes = sin(x * k * 1.45 + 0.55 * sin(p_phase) + 0.6);
  float front = -0.90 + 0.08 * p_spill * pow(abs(0.5 + 0.5 * lobes), 2.0) + 0.03 * sin(p_phase + x * 3.0);
  float side = 0.955 - 0.025 * (y + 1.0);
  float back = 0.93;
  float d = max(max(abs(x) - side, y - back), front - y);
  float lip = (1.0 - smoothstep(-0.9, 0.75, y));
  vec3 col = mix(c1, c0, 0.35 + 0.65 * lip);
  float lane = sin(x * 6.5 + y * 2.4 - p_phase * 2.0 + 0.5 * sin(y * 4.0 + p_phase));
  col = mix(col, c2, 0.85 * smoothstep(0.80, 0.98, lane) * (0.35 + 0.65 * lip));
  float sheen = pow(0.5 + 0.5 * sin(x * 3.2 + y * 2.1 + p_phase), 5.0);
  col = mix(col, c2, 0.80 * sheen * smoothstep(-0.95, -0.1, y));
  float rim = fillw(abs(d + 0.035) - 0.03, 0.10);
  col = mix(col, c2, 0.85 * rim);
  return vec4(inked(col, d * 2.6), fill(d));
}`,
});

/**
 * The sheet of water rolling over the front lip of the sill and hanging down before it breaks into falling drops. The
 * top (uv.y near +1) is shaded under the lip, a bright crest rolls over it, and glinting ridges glide downward; the
 * bottom edge scallops into tongues of different lengths.
 */
export const spillSheet = defineShape({
  name: 'window-sill-overflow-sheet',
  about: 'A curtain of water rolling over a sill lip with a bright crest, gliding ridges and scalloped tongues breaking off its lower edge.',
  params: { wx: 0.85, tongues: 5, phase: 0 },
  glsl: `vec4 shape(vec2 uv) {
  float x = uv.x, y = uv.y;
  float k = max(1.0, p_tongues);
  float t = clamp((0.94 - y) / 1.88, 0.0, 1.0);
  float side = p_wx * (0.95 + 0.06 * t) * (0.97 + 0.04 * sin(y * 4.5 + p_phase));
  float tongue = 0.5 + 0.5 * sin(x * k * 1.55 + 0.7 * sin(p_phase));
  float bottom = -0.93 + 0.32 * (1.0 - tongue) + 0.03 * sin(p_phase + x * 5.0);
  float top = 0.93;
  float d = max(max(abs(x) - side, y - top), bottom - y);
  float shade = smoothstep(0.25, 0.95, y);
  vec3 col = mix(c0, c1, 0.55 * shade);
  col = mix(col, c1, 0.28 * smoothstep(0.15, 1.0, abs(x) / max(side, 0.001)));
  float crest = fillw(abs(y - 0.74) - 0.055, 0.14);
  col = mix(col, c2, 0.90 * crest * (1.0 - smoothstep(0.55, 1.0, abs(x) / max(side, 0.001))));
  float ridge = 0.5 + 0.5 * sin(x * 9.0 + y * 3.5 + p_phase * 2.0 + 1.1 * sin(y * 3.0 - p_phase));
  float glint = pow(ridge, 6.0) * (0.35 + 0.65 * (1.0 - smoothstep(-0.9, 0.9, y)));
  col = mix(col, c2, 0.85 * glint);
  float rim = fillw(abs(d + 0.04) - 0.032, 0.10);
  col = mix(col, c2, 0.78 * rim);
  return vec4(inked(col, d * 2.2), fill(d));
}`,
});

/**
 * The puddle spread on the floor below the sill where the falling water lands. It has a softly lobed outline, lighter
 * centre and shaded rim, a crisp trailing sheen, bright meniscus, and expanding ripple rings with shrinking foam spots
 * at each impact point across the spill width.
 */
export const floorPuddle = defineShape({
  name: 'window-sill-floor-puddle',
  about: 'A lobed puddle on the floor below a sill with a crisp sweeping sheen, bright rim and expanding ripples with foam spots where the falling water strikes.',
  params: { ax: 2.9, phase: 0, run: 0, seed: 3, tongues: 5, spillq: 0.7 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 q = vec2(uv.x * p_ax, uv.y);
  float re = length(uv);
  float ang = atan(uv.y, uv.x);
  float edgeR = 0.74 + 0.09 * sin(ang * 3.0 + p_seed) + 0.05 * sin(ang * 5.0 - p_seed * 2.0);
  edgeR *= 1.0 + 0.12 * clamp(-uv.y / max(re, 0.001), -1.0, 1.0);
  float d = re - edgeR;
  float mid = (1.0 - smoothstep(0.10, 0.88, re));
  vec3 col = mix(c1, c0, 0.40 + 0.55 * mid);
  float sheen = pow(0.5 + 0.5 * sin(q.x * 2.1 + q.y * 1.6 + p_phase), 7.0);
  col = mix(col, c2, 0.76 * sheen * (0.35 + 0.65 * mid));
  col = mix(col, c2, 0.72 * fillw(abs(d + 0.04) - 0.03, 0.10));
  float n = max(1.0, floor(p_tongues + 0.5));
  for (int i = 0; i < 8; i++) {
    float fi = float(i);
    if (fi < n) {
      float cx = ((fi + 0.5) / n * 2.0 - 1.0) * p_spillq;
      float cy = -0.24 + 0.12 * sin(fi * 2.3 + p_seed);
      vec2 hq = q - vec2(cx, cy);
      float hr = length(hq);
      float ph = fract(p_run + fi * 0.37);
      float alive = step(ph, 0.80);
      float rad = 0.06 + 0.78 * ph;
      float w = 0.05 * (1.0 - ph * 0.85);
      float ring = fillw(abs(hr - rad) - w * 0.5, 0.08) * alive;
      col = mix(col, c2, 0.86 * ring);
      float fAlive = step(ph, 0.36);
      float frad = 0.11 * (1.0 - ph / 0.36);
      float foam = fillw(hr - frad, 0.09) * fAlive;
      col = mix(col, c2, 0.84 * foam);
    }
  }
  return vec4(inked(col, d * 2.4), fill(d));
}`,
});

/**
 * The wet glass pane behind the frame: dark tinted glass with crisp diagonal sky reflections, rivulets of rain sliding
 * down with bright bead heads and tapering tails, and a few standing droplets. c0 is the glass water body (darkened
 * here), c1 the bright glint of reflections and bead heads, c2 a shade mixed into the glass.
 */
export const wetPane = defineShape({
  name: 'wet-window-pane',
  about: 'Dark wet window glass with crisp diagonal sky reflections and sliding rain rivulets ending in bright bead heads, plus standing droplets.',
  params: { ax: 2.2, phase: 0, run: 0, seed: 3 },
  glsl: `vec4 shape(vec2 uv) {
  float x = uv.x, y = uv.y;
  vec2 q = vec2(x * p_ax, y);
  float diag = smoothstep(-0.9, 0.9, 0.65 * x - 0.45 * y);
  vec3 col = mix(c0, c2, 0.35) * (0.36 + 0.26 * diag);
  float band = pow(0.5 + 0.5 * sin((x * 1.15 - y * 1.6) * 2.2 + 0.5 * p_phase + p_seed), 6.0);
  col = mix(col, c1, 0.42 * band);
  float band2 = pow(0.5 + 0.5 * sin((x * 0.8 - y * 1.3) * 2.6 + 1.7 + p_seed), 8.0);
  col = mix(col, c1, 0.30 * band2);
  for (int i = 0; i < 5; i++) {
    float fi = float(i);
    float h1 = hash21(vec2(fi + 0.7, p_seed * 3.1 + 1.3));
    float h2 = hash21(vec2(fi + 3.3, p_seed * 5.7 + 4.1));
    float cx = (-0.82 + 1.64 * h1) * p_ax;
    float head = 1.18 - 2.55 * fract(h2 + p_run);
    float L = 0.32 + 0.55 * h1;
    float dx = q.x - (cx + 0.11 * sin(q.y * 4.6 + fi * 1.9 + p_phase));
    float along = q.y - head;
    float hw = 0.030 + 0.024 * h2;
    float taper = 1.0 - 0.72 * clamp(along / L, 0.0, 1.0);
    float dBody = max(abs(dx) - hw * taper, max(-along, along - L));
    float dHead = length(vec2(dx, q.y - head)) - (0.035 + 0.040 * h2);
    col = mix(col, c0, 0.90 * fillw(dBody, 0.05));
    col = mix(col, c1, 0.95 * fillw(dHead, 0.04));
  }
  for (int j = 0; j < 6; j++) {
    float fj = float(j);
    vec2 dp = vec2((hash21(vec2(fj + 9.1, p_seed + 2.0)) * 2.0 - 1.0) * 0.82 * p_ax,
                   hash21(vec2(fj + 4.4, p_seed + 5.0)) * 1.7 - 0.85);
    float dr = 0.022 + 0.022 * hash21(vec2(fj + 6.6, p_seed + 8.0));
    col = mix(col, c1, 0.80 * fillw(length(q - dp) - dr, 0.045));
  }
  float dPane = max(abs(x) - 0.98, abs(y) - 0.98);
  return vec4(inked(col, dPane * 2.5), fill(dPane));
}`,
});
