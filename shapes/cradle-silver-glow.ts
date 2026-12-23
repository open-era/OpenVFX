import { defineShape } from '../core/index.ts';

/** A hot silver orb of light with a slow inner swirl and a soft corona. */
export const silverOrb = defineShape({
  name: 'silver-orb',
  about: 'A glowing silver orb with a bright heart, a slow inner swirl and a soft corona.',
  params: { silver: 1, swirl: 1, pulse: 0.3 },
  glsl: `vec4 shape(vec2 uv) {
  float r = length(uv);
  float R = 0.62;
  float d = r - R;
  float t = clamp(r / R, 0.0, 1.0);
  float ang = atan(uv.y, uv.x);
  float band = 0.5 + 0.5 * sin(ang * 3.0 + p_swirl * (r * 9.0 - T * 1.5) + PLAY * 6.2831853);
  vec3 col = mix(c1, c0, (1.0 - smoothstep(0.42, 1.0, t)));
  col *= 0.84 + 0.16 * band;
  float heart = (1.0 - smoothstep(0.06, 0.52, t)) * (0.78 + 0.22 * band);
  col = mix(col, c2, clamp(heart, 0.0, 1.0));
  float sheen = (1.0 - smoothstep(0.04, 0.34, length(uv - vec2(-0.24, 0.27))));
  col = mix(col, c2, 0.42 * sheen);
  float breathe = 1.0 - p_pulse * 0.16 * (0.5 - 0.5 * sin(6.2831853 * 2.0 * U + PLAY * 6.2831853));
  col *= breathe;
  float grey = (col.r + col.g + col.b) / 3.0;
  col = mix(col, vec3(grey), p_silver * 0.88);
  float cov = fill(d);
  if (EDGE > 0.2) {
    cov = max(cov, (0.55 * halo(max(d, 0.0), 0.42) + 0.18 * halo(max(r - 0.25, 0.0), 0.75)) * breathe);
  }
  return vec4(inked(col, d), clamp(cov, 0.0, 1.0));
}`,
});

/** A wide silver radiance with slow ripple rings around the orb. */
export const silverAura = defineShape({
  name: 'silver-aura',
  about: 'A wide silver radiance around a glowing orb, breathing with slow ripple rings.',
  params: { silver: 1, ripple: 1, pulse: 0.3 },
  glsl: `vec4 shape(vec2 uv) {
  float r = length(uv);
  float breathe = 1.0 + p_pulse * 0.22 * sin(6.2831853 * 2.0 * U + PLAY * 6.2831853);
  float ring = abs(r - 0.58) - 0.035;
  vec3 col = mix(c0, c1, smoothstep(0.1, 0.8, r));
  float wave = 0.5 + 0.5 * sin(r * 10.0 - T * 2.6 + PLAY * 6.2831853);
  col = mix(col, c2, 0.32 * wave * (1.0 - smoothstep(0.2, 0.95, r)));
  float grey = (col.r + col.g + col.b) / 3.0;
  col = mix(col, vec3(grey), p_silver * 0.86);
  if (EDGE > 0.2) {
    float a = 0.46 * halo(r, 1.0) * breathe + 0.34 * p_ripple * halo(abs(ring), 0.30);
    return vec4(col, clamp(a, 0.0, 1.0));
  }
  vec3 flatCol = mix(c0, c1, 0.55 * (0.5 + 0.5 * wave));
  flatCol = mix(flatCol, vec3((flatCol.r + flatCol.g + flatCol.b) / 3.0), p_silver * 0.86);
  float ang = atan(uv.y, uv.x);
  float seg = abs(fract(ang / 6.2831853 * 8.0 + 0.5) - 0.5) * 2.0;
  float tang = seg * 0.7853982 * max(r, 0.2);
  float rayD = max(abs(r - 0.76 * breathe) - 0.1, tang - 0.055);
  float ringD = abs(r - 0.56 * breathe) - 0.065;
  float d = min(ringD, rayD);
  return vec4(inked(flatCol, d), fill(d));
}`,
});

/** The silver pool of light cast on the floor beneath the orb. */
export const silverPool = defineShape({
  name: 'silver-pool',
  about: 'A soft silver pool of light cast on the floor, swelling and rippling with the glow.',
  params: { silver: 1, ripple: 1, pulse: 0.3 },
  glsl: `vec4 shape(vec2 uv) {
  float r = length(uv);
  float breathe = 1.0 + p_pulse * 0.2 * sin(6.2831853 * 2.0 * U + PLAY * 6.2831853);
  float fan = 0.5 + 0.5 * sin(r * 8.0 - T * 2.2 + PLAY * 6.2831853);
  vec3 col = mix(c0, c1, smoothstep(0.0, 0.86, r));
  col = mix(col, c2, 0.3 * fan * (1.0 - smoothstep(0.15, 0.95, r)));
  float grey = (col.r + col.g + col.b) / 3.0;
  col = mix(col, vec3(grey), p_silver * 0.86);
  if (EDGE > 0.2) {
    float a = 0.58 * halo(r, 0.98) * breathe + 0.16 * p_ripple * halo(abs(r - 0.58 * breathe), 0.32);
    return vec4(col, clamp(a, 0.0, 1.0));
  }
  vec3 flatCol = mix(c0, c1, 0.55 * fan);
  flatCol = mix(flatCol, vec3((flatCol.r + flatCol.g + flatCol.b) / 3.0), p_silver * 0.86);
  float ringD = abs(r - 0.64 * breathe) - 0.1;
  float d = min(ringD, r - 0.32 * breathe);
  return vec4(inked(flatCol, d), fill(d));
}`,
});
