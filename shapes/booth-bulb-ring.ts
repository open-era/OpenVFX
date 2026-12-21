// Custom shapes for light.booth-bulb-ring: the fixed marquee bulb ring, its housing hoop and the floor light pool.
import { defineShape } from '../core/define.ts';

/** Fixed ring of round booth bulbs. Each bulb swells and whitens on its cheer beat; flat themes draw crisp inked bulbs with an accent ring. */
export const bulbRing = defineShape({
  name: 'booth-bulb-ring',
  about: 'A fixed ring of round booth bulbs that pulse and whiten with travelling cheer waves.',
  params: { count: 14, ringR: 0.746, bulb: 0.082, turn: 0, phase: 0, chase: 1, flare: 0.78, shift: 0, glow: 0.85 },
  glsl: `vec4 shape(vec2 uv) {
  float pitch = 6.2831853 / p_count;
  float ang = atan(uv.y, uv.x + 0.00001);
  float slot = (ang - p_turn) / pitch;
  float nearest = floor(slot + 0.5);
  float k = mod(nearest, p_count);
  float ca = nearest * pitch + p_turn;
  vec2 center = vec2(cos(ca), sin(ca)) * p_ringR;
  float dB = length(uv - center);
  float h = hash21(vec2(k, 7.3));
  float h2 = hash21(vec2(k, 21.7));
  float phaseK = p_phase - (k / p_count) * p_chase;
  float wave = 0.5 + 0.5 * cos(6.2831853 * phaseK + p_shift + (h - 0.5) * 0.36);
  float pop = wave * wave;
  float shimmer = 0.5 + 0.5 * cos(12.56637 * p_phase + h2 * 6.2831853);
  float lit = clamp(0.14 + p_flare * (0.9 * pop + 0.16 * shimmer * pop), 0.0, 1.2);
  float rb = p_bulb * (0.66 + 0.44 * lit);
  float d = dB - rb;
  float body = fillw(d, p_bulb * 1.8);
  float hot = 1.0 - smoothstep(rb * 0.12, rb, dB);
  vec3 col = mix(c0, c1, clamp(hot * (0.12 + 0.88 * lit), 0.0, 1.0));
  if (EDGE > 0.2) {
    float haloR = rb * (1.2 + 1.0 * lit);
    float glowA = halo(max(d, 0.0), haloR) * (0.04 + 0.68 * lit) * p_glow;
    float a = max(body, glowA * (1.0 - body));
    vec3 gc = mix(c2, c1, 0.2 + 0.4 * lit);
    vec3 rgb = mix(gc, col, clamp(body / max(a, 1e-4), 0.0, 1.0));
    return vec4(rgb, a);
  }
  float inkD = d * max(1.0, 0.26 / max(p_bulb, 0.02));
  vec3 flatCol = inked(col, inkD);
  float ringR = rb * (1.42 + 0.22 * lit);
  float rw = max(p_bulb * 0.24, 0.5 * PIXEL);
  float ringA = fillw(abs(dB - ringR) - rw, p_bulb * 1.8) * smoothstep(0.42, 0.72, lit) * p_glow;
  float a = max(body, ringA * (1.0 - body));
  vec3 rgb = mix(c2, flatCol, clamp(body / max(a, 1e-4), 0.0, 1.0));
  return vec4(rgb, a);
}`,
});

/** The marquee channel hoop behind the bulbs, with socket collars and travelling trim glints. */
export const bulbHousing = defineShape({
  name: 'booth-bulb-housing',
  about: 'The marquee channel hoop behind the bulbs, with socket collars and travelling trim glints.',
  params: { count: 14, ringR: 0.746, bulb: 0.082, band: 0.053, turn: 0, phase: 0, chase: 1, shift: 0, glow: 0.75 },
  glsl: `vec4 shape(vec2 uv) {
  float r = length(uv);
  float raw = atan(uv.y, uv.x + 0.00001);
  float ang = raw / 6.2831853;
  float travel = 0.5 + 0.5 * cos(6.2831853 * (p_phase - ang * p_chase) + p_shift);
  float dBand = abs(r - p_ringR) - p_band;
  float bandA = fillw(dBand, p_band * 2.0);
  vec3 bandCol = mix(c0, c1, 0.12 + 0.48 * travel * travel);

  float railW = max(p_band * 0.17, 0.6 * PIXEL);
  float railOut = abs(r - (p_ringR + p_band * 0.86)) - railW;
  float railIn = abs(r - (p_ringR - p_band * 0.86)) - railW;
  float trimA = fillw(min(railOut, railIn), p_band * 2.0);
  vec3 trimCol = mix(c1, c2, pow(travel, 3.0));

  float pitch = 6.2831853 / p_count;
  float slot = (raw - p_turn) / pitch;
  float nearest = floor(slot + 0.5);
  float ca = nearest * pitch + p_turn;
  vec2 center = vec2(cos(ca), sin(ca)) * p_ringR;
  float dB = length(uv - center);
  float collarR = p_bulb * 1.32;
  float collarW = max(p_bulb * 0.3, 0.6 * PIXEL);
  float collarA = fillw(abs(dB - collarR) - collarW, p_bulb * 1.8);
  vec3 collarCol = mix(c0, c2, 0.42);

  vec3 col = mix(bandCol, collarCol, collarA);
  col = mix(col, trimCol, trimA);
  float inkD = dBand * max(1.0, 0.24 / max(p_band, 0.01));
  col = inked(col, inkD);
  float a = max(bandA, max(collarA, trimA));
  if (EDGE > 0.2) {
    float glowA = halo(max(dBand, 0.0), p_band * 3.2) * (0.06 + 0.2 * travel) * p_glow;
    a = max(a, glowA);
  }
  return vec4(col, a);
}`,
});

/** Soft pool of warm light on the floor under the booth ring; a crisp stepped pool in flat themes. */
export const floorLight = defineShape({
  name: 'booth-floor-light',
  about: 'Soft pool of warm light on the floor under the booth ring; crisp stepped pool in flat themes.',
  params: { beat: 0.5, level: 0.82 },
  glsl: `vec4 shape(vec2 uv) {
  float r = length(uv);
  float reach = 0.82 + 0.1 * clamp(p_beat, 0.0, 1.0);
  if (EDGE > 0.2) {
    float x = clamp(1.0 - r / reach, 0.0, 1.0);
    float g = pow(x, 1.7);
    vec3 col = mix(c0, c1, x * (0.55 + 0.45 * p_beat));
    return vec4(col, g * p_level);
  }
  // Flat themes: two crisp spill rings on the floor, so the pool reads as light without a solid blob.
  float outerR = reach * (0.86 + 0.08 * p_beat);
  float innerR = reach * (0.42 + 0.12 * p_beat);
  float dOut = abs(r - outerR) - reach * 0.085;
  float dIn = abs(r - innerR) - reach * 0.055;
  float outer = fillw(dOut, 1.0);
  float inner = fillw(dIn, 1.0);
  vec3 col = mix(c1, c0, outer);
  return vec4(inked(col, dOut * 1.6), max(outer, inner));
}`,
});
