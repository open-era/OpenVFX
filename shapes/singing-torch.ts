import { defineShape } from '../core/define.ts';

/** Two rolling edges and a folded centre catch the sung light at different heights. */
export const songPlume = defineShape({
  name: 'song-plume',
  about: 'A curling chimney of soot lit from within by a travelling note.',
  params: { voice: 0.5, curl: 1, phase: 0, cycles: 2 },
  glsl: `vec4 shape(vec2 uv) {
  float h = uv.y * 0.5 + 0.5;
  float phase = 6.2831853 * U * p_cycles + p_phase;
  float wave = 12.0 * h - phase;
  float spine = p_curl * (0.045 + 0.20 * h) * (sin(wave) + 0.34 * sin(1.9 * wave + phase * 0.9));
  float x = uv.x - spine;
  vec2 roll = vec2(cos(phase), sin(phase));
  vec2 q = vec2(x * 3.9, h * 10.0) + 13.0 * PLAY;
  float n = fbm(q + 0.85 * roll + 0.36 * vec2(sin(wave), cos(wave)));
  float curl = sin(wave + 5.0 * x + 4.5 * (n - 0.5));
  float width = (0.095 + 0.5 * h) * (1.0 + 0.24 * curl);
  float edge = abs(x + 0.13 * (n - 0.5)) - width + (0.16 + 0.47 * h) * (n - 0.5);
  float crown = h - 0.88 + 0.24 * (n - 0.46) + 0.20 * x * x;
  float d = max(edge, max(0.06 - h, crown) * 2.0);
  d = max(d, abs(uv.x) - 0.93);
  float seam = abs(x / width - 0.42 * curl + 1.1 * (n - 0.5));
  float fold = 1.0 - smoothstep(0.05, 0.74, seam);
  float beam = p_voice * (0.64 + 0.36 * cos(8.0 * h - phase));
  vec3 soot = mix(c0, c1, smoothstep(0.14, 0.78, n + 0.15 * curl));
  vec3 lit = mix(soot * (0.46 + 0.54 * p_voice), c2, clamp(beam * (0.36 + 0.88 * fold), 0.0, 1.0));
  float cover = fillw(d, 0.56);
  if (EDGE > 0.2) cover *= (0.58 + 0.42 * fold) * (1.0 - smoothstep(0.58, 0.98, h));
  return vec4(inked(lit, d), cover);
}`,
});

export const wickFlame = defineShape({
  name: 'singing-wick',
  about: 'A cupped flame with a slender tip bending above a hot wick.',
  params: { width: 0.5, sway: 0.8, cycles: 3, phase: 0 },
  glsl: `vec4 shape(vec2 uv) {
  float h = clamp((uv.y + 0.77) / 1.58, 0.0, 1.0);
  float t = U * 6.2831853 * p_cycles + p_phase;
  float x = uv.x - p_sway * h * (0.25 * sin(t - 6.0 * h) + 0.12 * sin(t * 2.0 - 9.0 * h));
  float tip = 0.65 + 0.11 * sin(t + 0.5) - 0.13 * abs(x);
  float w = p_width * (1.0 - h) * (0.9 + 0.15 * sin(11.0 * h - t)) * smoothstep(0.0, 0.19, h);
  float d = max(abs(x) - w, max(-0.77 - uv.y, uv.y - tip));
  float heat = 1.0 - h - 1.45 * abs(x + 0.04 * sin(t));
  vec3 col = mix(c2, c1, smoothstep(0.02, 0.34, heat));
  col = mix(col, c0, smoothstep(0.38, 0.55, heat));
  return vec4(inked(col, d), fillw(d, 0.42));
}`,
});

export const torchCup = defineShape({
  name: 'singing-torch-cup',
  about: 'Flared torch basket with a wrapped grip and a bright raised lip.',
  params: {},
  glsl: `vec4 shape(vec2 uv) {
  float h = 2.0 * uv.y + 0.8;
  float x = abs(uv.x);
  float grip = max(x - 0.19 - 0.035 * h, abs(h + 0.31) - 0.58);
  float basket = max(x - 0.27 - 0.57 * (h - 0.18), abs(h - 0.50) - 0.33);
  float lip = max(x - 0.77, abs(h - 0.79) - 0.108);
  float band = max(x - 0.37, abs(h - 0.16) - 0.086);
  float d = min(min(grip, basket), min(lip, band));
  float ribs = sin(uv.x * 19.0 / (1.0 + max(h, 0.0)));
  float shine = smoothstep(-0.35, 0.35, h > 0.17 ? ribs : sin(h * 24.0 - uv.x * 4.0));
  vec3 col = mix(c2, c1, 0.22 + 0.45 * shine);
  col = mix(col, c0, (1.0 - smoothstep(-0.04, 0.0, min(band, lip))) * (0.75 - 0.26 * uv.x));
  return vec4(inked(col, d), fillw(d, 0.18));
}`,
});
