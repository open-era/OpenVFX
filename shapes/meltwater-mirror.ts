import { defineShape } from '../core/define.ts';

/** Organic puddle outline in the layer's -1..1 space, seeded per puddle. */
const RIM = `float puddleRim(float a, float s) {
  return 0.80 + 0.060 * sin(3.0 * a + s) + 0.040 * cos(5.0 * a - 2.0 * s + 1.3) + 0.022 * sin(8.0 * a + 3.0 * s);
}`;

export const meltPuddle = defineShape({
  name: 'melt-puddle',
  about: 'A small meltwater puddle lying on the ground, growing outward with a damp fringe and a bright meniscus.',
  params: { seed: 0.17, grow: 1, shimmer: 1, flat: 0 },
  glsl: `${RIM}
vec4 shape(vec2 uv) {
  float a = atan(uv.y, uv.x + 0.00001);
  float s = p_seed * 6.2831853;
  float rim = puddleRim(a, s);
  float d = length(uv) - rim * p_grow;
  float win = 1.0 - smoothstep(0.9, 1.0, max(abs(uv.x), abs(uv.y)));
  float shown = mix(smoothstep(0.0, 0.06, p_grow), step(0.02, p_grow), p_flat);
  float body = fillw(d, 0.15);
  float damp = fillw(d - 0.035, 0.16);
  float lit = smoothstep(-0.85, 0.85, uv.y + 0.08 * sin(uv.x * 5.0 + s + T * 2.2) * p_shimmer);
  vec3 water = mix(c1, c0, 0.22 + 0.56 * lit);
  float cap = mix(smoothstep(0.42, 0.68, uv.y + 0.10 * sin(uv.x * 5.0 + s + T * 2.2) * p_shimmer), step(0.52, uv.y), p_flat);
  water = mix(water, c2, 0.76 * cap * body);
  float gl = fillw(abs(fract(uv.y * 4.5 + uv.x * 1.7 + s * 0.31 + T * 0.25) - 0.5) - 0.03, 0.08) * p_shimmer;
  water = mix(water, c2, 0.42 * gl * body);
  water = mix(water, c2, 0.80 * fillw(abs(d + 0.055) - 0.018, 0.055));
  water = mix(water, c0, 0.42 * fillw(-d - 0.04, 0.10));
  vec3 col = mix(mix(c0, c1, 0.35), water, body);
  return vec4(inked(col, d), damp * win * shown);
}`,
});

export const meltPool = defineShape({
  name: 'melt-pool',
  about: 'The merged meltwater pool on the ground: rough wavy water that smooths and brightens as it calms.',
  params: { seed: 0.33, grow: 1, rough: 1, calm: 0, flat: 0 },
  glsl: `${RIM}
vec4 shape(vec2 uv) {
  float a = atan(uv.y, uv.x + 0.00001);
  float s = p_seed * 6.2831853;
  float rim = puddleRim(a, s);
  float d = length(uv) - rim * p_grow;
  float win = 1.0 - smoothstep(0.9, 1.0, max(abs(uv.x), abs(uv.y)));
  float shown = mix(smoothstep(0.0, 0.05, p_grow), step(0.02, p_grow), p_flat);
  float body = fillw(d, 0.15);
  float damp = fillw(d - 0.04, 0.16);
  float calm = clamp(p_calm, 0.0, 1.0);
  float amp = p_rough * (1.0 - 0.72 * calm);
  float band = sin(uv.y * 7.0 + uv.x * 2.4 + s * 0.5 + T * 2.4) * 0.5 + 0.5;
  float band2 = sin(uv.y * 13.0 - uv.x * 3.7 - T * 3.6 + s) * 0.5 + 0.5;
  float lit = smoothstep(-0.9, 0.9, uv.y + (band - 0.5) * 0.20 * amp + (band2 - 0.5) * 0.10 * amp);
  vec3 deep = mix(c1, c0, 0.18 + 0.58 * lit);
  float waveHi = mix(smoothstep(0.52, 0.66, band), step(0.58, band), p_flat);
  deep = mix(deep, c2, 0.78 * waveHi * (0.35 + 0.65 * amp));
  float sheen = smoothstep(-0.25, 0.95, uv.y) * calm;
  deep = mix(deep, c2, 0.35 * sheen);
  float streak = fillw(abs(fract(uv.y * 5.2 + uv.x * 0.9 + s * 0.2 + T * 0.3) - 0.5) - 0.045, 0.11) * band * amp;
  deep = mix(deep, c2, 0.38 * streak);
  deep = mix(deep, c1, 0.52 * fillw(-d - 0.075, 0.13));
  deep = mix(deep, c2, 0.80 * fillw(abs(d + 0.06) - 0.018, 0.05));
  vec3 col = mix(mix(c0, c1, 0.30), deep, body);
  return vec4(inked(col, d), damp * win * shown);
}`,
});

export const meltMirror = defineShape({
  name: 'melt-mirror',
  about: 'The mirror finish settling over the merged pool: crisp reflected sky bands, a glare streak and the inverted melting ice.',
  params: { seed: 0.33, grow: 1, clarity: 0, wobble: 0.55, iceX: 0.05, iceY: 0.03, iceH: 0.62, iceW: 0.12, hasIce: 1, flat: 0 },
  glsl: `${RIM}
vec4 shape(vec2 uv) {
  float a = atan(uv.y, uv.x + 0.00001);
  float s = p_seed * 6.2831853;
  float rim = puddleRim(a, s);
  float d = length(uv) - rim * p_grow;
  float win = 1.0 - smoothstep(0.9, 1.0, max(abs(uv.x), abs(uv.y)));
  float inside = fillw(d, 0.14) * win;
  float c = clamp(p_clarity, 0.0, 1.0);
  float wob = (1.0 - c) * p_wobble + 0.022 * p_wobble;
  float wave = wob * (sin(uv.y * 8.0 + T * 3.0 + s) * 0.7 + sin(uv.y * 15.0 - uv.x * 4.0 - T * 4.2) * 0.3);
  vec2 w = vec2(uv.x + wave * 0.16, uv.y + wave * 0.04);
  float sky = smoothstep(-0.75, 0.80, w.y + 0.16 * sin(w.x * 3.0 + s));
  float skyBand = exp(-pow((w.y - 0.24) * 5.5, 2.0)) * (0.55 + 0.45 * smoothstep(0.85, 0.10, abs(w.x)));
  float sweepX = 0.34 - 0.12 * sin(T * 0.8 + s);
  float glare = exp(-pow((w.x + w.y * 0.42 - sweepX) * 7.0, 2.0)) * 0.45;
  float horizon = fillw(abs(w.y - 0.18 + 0.035 * sin(w.x * 4.5 + s)) - 0.014, 0.05);
  float hasI = clamp(p_hasIce, 0.0, 1.0);
  float dy = p_iceY - w.y;
  float t = clamp(dy / max(p_iceH, 0.001), 0.0, 1.0);
  float bend = wave * 0.07 * t;
  float wid = p_iceW * (1.0 - 0.86 * t) + 0.010;
  float spike = max(abs(w.x - p_iceX - bend) - wid, max(-dy, dy - p_iceH));
  float baseD = max(abs(w.x - p_iceX - bend) - p_iceW * 1.45 * (1.0 - 0.65 * clamp(dy / 0.10, 0.0, 1.0)), max(dy - 0.10, -dy));
  float iceD = min(spike, baseD);
  float iceM = fillw(iceD, 0.055) * hasI;
  float halo = exp(-max(iceD, 0.0) * 16.0) * 0.35 * hasI;
  float skyZone = mix(smoothstep(0.34, 0.52, sky), step(0.46, sky), p_flat);
  vec3 base = mix(c1, c2, 0.10 + 0.78 * skyZone);
  base = mix(base, c1, 0.35 * smoothstep(-0.05, -0.75, w.y));
  base = mix(base, c0, clamp(0.05 * sky + 0.36 * skyBand + 0.42 * glare + 0.20 * halo + 0.60 * horizon, 0.0, 1.0));
  vec3 iceCol = mix(c1, c0, 0.68 + 0.26 * (1.0 - t));
  iceCol = inked(iceCol, iceD);
  vec3 col = mix(base, iceCol, iceM);
  col = inked(col, d);
  return vec4(col, inside * mix(c, step(0.45, c), p_flat));
}`,
});

export const meltRipples = defineShape({
  name: 'melt-ripples',
  about: 'Concentric rings spreading over the pool as the puddles merge and damping out as the surface settles.',
  params: { seed: 0.33, radius: 0.22, width: 0.03, flat: 0 },
  thin: 'width',
  glsl: `${RIM}
vec4 shape(vec2 uv) {
  float a = atan(uv.y, uv.x + 0.00001);
  float s = p_seed * 6.2831853;
  float rim = puddleRim(a, s);
  float inside = fillw(length(uv) - rim + 0.04, 0.12) * (1.0 - smoothstep(0.9, 1.0, max(abs(uv.x), abs(uv.y))));
  float dd = length(uv);
  float ring = 0.0;
  for (int i = 0; i < 3; i++) {
    float k = 1.0 - 0.28 * float(i);
    float w = p_width * (1.0 - 0.20 * float(i));
    float line = abs(dd - p_radius * k) - w;
    ring = max(ring, fillw(line, 0.06) * (1.0 - 0.22 * float(i)));
  }
  ring *= smoothstep(0.0, 0.012, p_width);
  float rr = clamp(ring, 0.0, 1.0);
  vec3 col = mix(c2, c1, 0.65 + 0.35 * rr);
  col = mix(col, c0, 0.30 * rr);
  float cov = mix(clamp(ring * inside, 0.0, 1.0), step(0.35, ring) * inside, p_flat);
  return vec4(col, cov);
}`,
});
