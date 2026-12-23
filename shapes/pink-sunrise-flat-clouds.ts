import { defineShape } from '../core/index.ts';

// Full-screen dawn sky: warm accent band at the horizon, rose primary through the middle and a deep secondary zenith.
export const sunriseSky = defineShape({
  name: 'pink-sunrise-sky',
  about: 'A whole-view dawn sky grading from a warm horizon band through rose to a deep zenith, with a wide glow around the low sun.',
  params: { horizon: -0.42, sunX: 0, sunY: -0.2, glow: 0.6 },
  glsl: `vec4 shape(vec2 uv) {
    float hz = p_horizon;
    float above = fillw(hz - uv.y, 0.02);
    float up = clamp((uv.y - hz) / (1.0 - hz), 0.0, 1.0);
    float dn = clamp((hz - uv.y) / (hz + 1.0), 0.0, 1.0);
    vec3 sky = mix(c2, c0, smoothstep(0.0, 0.3, up));
    sky = mix(sky, c1, smoothstep(0.16, 0.96, up));
    float band = halo(up, 0.34);
    sky = mix(sky, c2, band * 0.5);
    vec2 q = (uv - vec2(p_sunX, p_sunY)) * vec2(ASPECT, 1.0);
    float d = length(q);
    float wide = halo(d, 0.4 + 1.45 * p_glow);
    sky = mix(sky, c2, wide * 0.5);
    sky = mix(sky, c0, wide * 0.34 * smoothstep(0.0, 0.55, up));
    vec3 ground = mix(mix(c1, c0, 0.42), c1, smoothstep(0.0, 0.72, dn));
    ground = mix(ground, c2, (1.0 - smoothstep(0.0, 0.14, dn)) * 0.45);
    float path = halo(abs(uv.x - p_sunX), 0.32 + 0.55 * p_glow);
    ground = mix(ground, c0, path * (1.0 - smoothstep(0.0, 0.55, dn)) * 0.5);
    return vec4(mix(ground, sky, above), 1.0);
  }`,
});

// The low sun: a flat disc with an inner warm ring and a broad corona, clipped at the horizon and hidden later by clouds.
export const sunriseSun = defineShape({
  name: 'pink-sunrise-sun',
  about: 'A rising sun disc, clipped at the horizon, with a hot heart, a warm rim and a wide corona.',
  params: { horizon: -0.42, sunX: 0, sunY: -0.2, radius: 0.11, glow: 0.6, backlit: 0 },
  glsl: `vec4 shape(vec2 uv) {
    vec2 q = (uv - vec2(p_sunX, p_sunY)) * vec2(ASPECT, 1.0);
    float r = p_radius;
    float d = length(q) - r;
    float above = fillw(p_horizon - uv.y, 0.02);
    float disc = fillw(d, max(0.07, r * 0.6));
    float inner = halo(max(d, 0.0), r * (0.55 + 1.15 * p_glow));
    float corona = halo(max(d, 0.0), r * (1.25 + 3.6 * p_glow));
    float rim = smoothstep(-r * 0.38, 0.0, d);
    vec3 body = mix(c0, c1, rim * 0.5);
    body = mix(body, c1 * 1.2, p_backlit * 0.6);
    vec3 haze = mix(c2, c1, inner);
    haze = mix(haze, c0, p_backlit * 0.5);
    vec3 col = mix(haze, body, disc);
    float glowA = max(inner * 0.62, corona * 0.42);
    float a = max(disc, glowA) * above;
    return vec4(col, clamp(a, 0.0, 1.0));
  }`,
});

// Shafts of light fanning up from the sun, between its rim and the cloud deck.
export const sunriseRays = defineShape({
  name: 'pink-sunrise-rays',
  about: 'Uneven soft shafts of light fanning upward from around the sun.',
  params: { sunX: 0, sunY: -0.2, radius: 0.11, count: 8, reach: 1.3, spread: 1.05, phase: 0 },
  glsl: `vec4 shape(vec2 uv) {
    vec2 v = (uv - vec2(p_sunX, p_sunY)) * vec2(ASPECT, 1.0);
    float len = length(v);
    float ang = atan(v.x, max(v.y, 1e-4));
    float upward = smoothstep(-0.11, 0.07, v.y / max(len, 1e-4));
    float fan = 1.0 - smoothstep(p_spread * 0.78, p_spread, abs(ang));
    float lane = ang * (p_count / (2.0 * p_spread)) + 0.5 * p_count + p_phase;
    float idx = floor(lane);
    float rnd = hash21(vec2(idx + 2.3, 8.7));
    float centre = 0.22 + 0.56 * hash21(vec2(idx + 6.1, 19.3));
    float shaft = 1.0 - smoothstep(0.03, 0.27 + 0.27 * rnd, abs(fract(lane) - centre));
    float startR = p_radius * 0.85;
    float radial = smoothstep(startR, startR + 0.16 + 0.4 * p_radius, len) * (1.0 - smoothstep(startR, startR + p_reach, len));
    float streak = 0.72 + 0.28 * vnoise(vec2(idx * 3.1 + 1.7, len * 2.2 - p_phase));
    float a = shaft * fan * upward * radial * streak * (0.34 + 0.66 * rnd);
    vec3 col = mix(c0, c1, 1.0 - smoothstep(0.0, p_reach * 0.72, len));
    return vec4(col, clamp(a, 0.0, 1.0));
  }`,
});

// A deck of flat cloud bars: rows of long horizontal slabs with rounded ends, flat bottoms and gently swelling tops.
// Undersides catch warm light near the sun. Reused for the high wisps and the lower silhouetted deck.
export const flatCloudDeck = defineShape({
  name: 'pink-sunrise-flat-deck',
  about: 'Rows of long flat cloud bars with rounded ends, lit from below near the sun.',
  params: {
    rows: 4, thick: 0.6, length: 0.9, drift: 0, seed: 0.3,
    sunX: 0, sunY: -0.2, lit: 0.7, bot: -0.06, top: 0.34, shade: 0.24,
  },
  glsl: `vec4 shape(vec2 uv) {
    float rows = max(p_rows, 1.0);
    float spacing = (p_top - p_bot) / rows;
    float best = 10.0;
    float under = 0.0;
    float tone = 0.0;
    for (int i = 0; i < 8; i++) {
      float fi = float(i);
      if (fi < rows) {
        float s1 = hash21(vec2(fi + 1.7, p_seed * 41.0));
        float s2 = hash21(vec2(fi + 5.3, p_seed * 67.0));
        float s3 = hash21(vec2(fi + 9.1, p_seed * 29.0));
        float cy = mix(p_bot, p_top, (fi + 0.5) / rows) + (s1 - 0.5) * spacing * 0.6;
        float th = min(p_thick * (0.05 + 0.05 * s2), spacing * 0.46);
        float hl = p_length * (0.45 + 0.85 * s3);
        float base = ((fi + 0.5) / rows - 0.5) * 1.05 + (s1 - 0.5) * 0.5;
        float slide = p_drift * (0.55 + 0.45 * s2);
        float xc = base + slide;
        float hx = abs(uv.x - xc);
        float t = clamp(hx / hl, 0.0, 1.0);
        float prof = sqrt(max(0.0, 1.0 - t * t)) * (1.0 - smoothstep(0.78, 1.0, t));
        float lump = vnoise(vec2((uv.x - xc) * 2.6 + fi * 4.7 + p_seed * 23.0, fi * 1.3 + 0.5));
        float top = cy + th * prof * (0.5 + 0.85 * lump + 0.22 * prof);
        float bot = cy - th * prof * 0.78;
        float sd = max(max(uv.y - top, bot - uv.y), hx - hl);
        if (sd < best) {
          best = sd;
          under = 1.0 - smoothstep(0.0, th * 1.8 + 0.012, uv.y - bot);
          tone = s1 * 0.6 + s3 * 0.4;
        }
      }
    }
    float detail = clamp(max(0.03, p_thick * 0.13), 0.02, 0.2);
    float body = fillw(best, detail);
    vec2 sv = (uv - vec2(p_sunX, p_sunY)) * vec2(ASPECT, 1.0);
    float nearSun = halo(length(sv), 0.5 + 1.05 * p_lit);
    float rim = nearSun * under * (0.45 + 0.55 * p_lit);
    float vert = clamp((uv.y - p_bot) / max(0.001, p_top - p_bot), 0.0, 1.0);
    float low = 1.0 - vert;
    float grain = vnoise(vec2(uv.x * 3.4 + p_seed * 19.0, uv.y * 9.0 + p_seed * 7.0));
    float shade = clamp(p_shade + 0.34 * low + 0.3 * (grain - 0.5) + 0.2 * tone, 0.0, 0.55);
    vec3 toneCol = mix(c0, c1, shade);
    vec3 col = mix(toneCol, c2, clamp(rim * 0.9, 0.0, 1.0));
    return vec4(col, body);
  }`,
});
