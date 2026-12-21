import { defineShape } from '../core/define.ts';

// One rolling billow of dust: a broad, low bank whose back lobes swell forward into a
// curling crest. p_sun is the sun's direction in radians, scroll tumbles the folds, and
// erase tears the trailing side away as a wave spends itself. The crest catches the light
// with a bright rim and small glints of dust.
export const sunlitDustWave = defineShape({
  name: 'sunlit-dust-wave',
  about: 'A rolling wave of dust: a broad low bank with a curling crest, a sunlit rim and glinting grains; scroll advances the fold.',
  params: { scroll: 0, billow: 1, sun: 0.62, glint: 0, erase: 0 },
  glsl: `float waveEllipse(vec2 q, vec2 c, vec2 r) {
  vec2 k = (q - c) / r;
  return (length(k) - 1.0) * min(r.x, r.y);
}
float waveUnion(float a, float b, float k) {
  float h = clamp(0.5 + 0.5 * (b - a) / k, 0.0, 1.0);
  return mix(b, a, h) - k * h * (1.0 - h);
}
float waveFold(vec2 q) {
  vec2 p = q * vec2(3.1, 3.7) + vec2(17.0 * PLAY - p_scroll * 2.2, 4.0);
  return 0.63 * fbm(p) + 0.37 * vnoise(rot2(0.65) * p * 2.1 + 6.3);
}
vec4 shape(vec2 uv) {
  vec2 q = uv;
  // low trailing tail, swelling body, tall forward crest curling over its own hollow
  float d = waveEllipse(q, vec2(-0.05, -0.235), vec2(0.605, 0.302));
  d = waveUnion(d, waveEllipse(q, vec2(-0.353, -0.252), vec2(0.286, 0.21)), 0.14);
  d = waveUnion(d, waveEllipse(q, vec2(-0.017, -0.386), vec2(0.521, 0.168)), 0.12);
  d = waveUnion(d, waveEllipse(q, vec2(0.218, -0.101), vec2(0.353, 0.336)), 0.14);
  d = waveUnion(d, waveEllipse(q, vec2(0.319, 0.151), vec2(0.244, 0.319 + 0.042 * p_billow)), 0.12);
  d = waveUnion(d, waveEllipse(q, vec2(-0.134, -0.042), vec2(0.235, 0.252)), 0.13);
  d = waveUnion(d, waveEllipse(q, vec2(0.050, 0.017), vec2(0.202, 0.269)), 0.12);
  d = waveUnion(d, waveEllipse(q, vec2(0.487, 0.252), vec2(0.143, 0.151)), 0.10);
  d = max(d, -waveEllipse(q, vec2(0.470, 0.050), vec2(0.109, 0.118)));

  float detail = EDGE > 0.2 ? 1.0 : 0.45;
  float n0 = waveFold(q);
  d += (n0 - 0.47) * 0.30 * p_billow * detail;
  float rip = vnoise(q * vec2(10.0, 12.0) + vec2(PLAY * 29.0 - p_scroll * 4.0, 2.0));
  d += (rip - 0.5) * 0.055 * detail;

  // The trailing side tears away as the wave rolls out its life.
  float edge = mix(-1.7, 0.92, clamp(p_erase, 0.0, 1.0));
  d = max(d, (edge - q.x) * 1.15 + (n0 - 0.47) * 0.85 * p_erase);

  vec2 l = vec2(cos(p_sun), sin(p_sun));
  float n1 = waveFold(q + l * 0.11);
  float slope = (n0 - n1) * 3.4 * p_billow;
  float dome = dot(q - vec2(0.0, -0.22), l);
  float lit = clamp(0.46 + dome * 0.62 + slope + (n0 - 0.47) * 0.55, 0.0, 1.0);
  float rim = smoothstep(-0.15, -0.015, d) * smoothstep(0.20, 0.60, lit);

  // small sunlit grains glinting along the crest
  vec2 gp = vec2(q.x * 10.0 - p_scroll * 3.0 + PLAY * 7.0, q.y * 10.0 + PLAY * 5.0);
  vec2 gi = floor(gp);
  vec2 gf = fract(gp) - 0.5;
  float gh = hash21(gi + vec2(floor(PLAY * 23.0), 3.0));
  float tw = 0.55 + 0.45 * sin(p_glint + gh * 6.2831853);
  float speck = smoothstep(0.58, 0.97, gh) * (1.0 - smoothstep(0.06, 0.17, length(gf))) * tw;
  speck *= smoothstep(0.42, 0.76, lit) * (1.0 - smoothstep(-0.03, 0.0, d));

  if (EDGE <= 0.2) {
    lit = 0.5 * step(0.34, lit) + 0.5 * step(0.68, lit);
    rim = step(0.45, rim);
    speck = 0.0;
  }

  vec3 rgb = mix(c2, c1, smoothstep(0.16, 0.56, lit));
  rgb = mix(rgb, c0, smoothstep(0.62, 0.90, lit));
  rgb = mix(rgb, c0, rim * 0.78);
  rgb = mix(rgb, c0, clamp(speck * 1.3, 0.0, 1.0));

  float a = fillw(d, 0.86);
  if (EDGE > 0.2) {
    a = mix(a, halo(max(d + 0.03, 0.0), 0.12), 0.33) * (0.84 + 0.16 * n0);
  }
  return vec4(inked(rgb, d), clamp(a, 0.0, 1.0));
}`,
});

// A broad wash of sunlight spilling across the sky from the sun's side; a whole-screen
// post layer so it fades smoothly in every theme.
export const sunWash = defineShape({
  name: 'sun-wash',
  about: 'A broad glow of sunlight spilling across the sky from the upper right.',
  params: { reach: 1, power: 1.4, gain: 0.4 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 p = (uv - vec2(0.42, 0.5)) * vec2(ASPECT, 1.0) * 0.66;
  float r = length(p);
  float x = clamp(1.0 - r / max(0.08, p_reach), 0.0, 1.0);
  float a = pow(x, p_power) * p_gain;
  vec3 col = mix(c1, c0, smoothstep(0.0, 0.85, x));
  return vec4(col, clamp(a, 0.0, 0.6));
}`,
});

// The low sun behind the dust: a soft warm glow in lit styles and a flat disc with
// an ink edge in the flat ones.
export const sunGlow = defineShape({
  name: 'low-sun',
  about: 'A low sun behind the dust: a soft glow in lit styles and a flat disc with an ink edge in flat ones.',
  params: { core: 0.36, halo: 0.7 },
  glsl: `vec4 shape(vec2 uv) {
  float r = length(uv);
  if (EDGE > 0.2) {
    float x = clamp(1.0 - r, 0.0, 1.0);
    float body = pow(x, 2.0 - 0.7 * p_halo);
    float disc = 1.0 - smoothstep(p_core * 0.62, p_core, r);
    float a = clamp(body * (0.24 + 0.38 * p_halo) + disc * 0.55, 0.0, 1.0);
    vec3 col = mix(c1, c2, smoothstep(0.0, p_core, r));
    col = mix(col, c0, disc);
    return vec4(col, a);
  }
  float d = r - p_core;
  vec3 col = mix(c1, c0, smoothstep(-0.06, 0.04, -d));
  return vec4(inked(col, d), fillw(d, 0.78));
}`,
});
