// Shapes for weather.wind-bent-fog: a thick fog plume that rises at its source and bends sideways downwind,
// plus the low mist sheet it leaves on the floor. Both loop seamlessly through periodic noise cells.
import { defineShape } from '../core/define.ts';

const PERIODIC_NOISE = `
float wbHash(vec2 c, float per) {
  vec2 w = vec2(mod(c.x, per), mod(c.y, 32.0));
  return hash21(w + 19.3);
}
float wbNoise(vec2 p, float per) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  vec2 u = f * f * (3.0 - 2.0 * f);
  float a = wbHash(i, per);
  float b = wbHash(i + vec2(1.0, 0.0), per);
  float c = wbHash(i + vec2(0.0, 1.0), per);
  float d = wbHash(i + vec2(1.0, 1.0), per);
  return mix(mix(a, b, u.x), mix(c, d, u.x), u.y);
}
`;

export const bentFogPlume = defineShape({
  name: 'bent-fog-plume',
  about: 'A thick fog plume that climbs from its source and arches sideways downwind, with billowing vapour and a cozy bent edge.',
  params: {
    /** How sharply the plume arches over toward the right (0.4 to 1.8). */
    bend: 1,
    /** Thickness of the fog body (0.3 to 2). */
    thick: 1,
    /** Dissolution at release: 1 intact, 0 gone. */
    thin: 1,
    /** Per-play phase offset (0..1). */
    phase: 0,
    /** Whole billow cycles that travel right per loop (0 to 2). */
    scroll: 1,
  },
  glsl: `${PERIODIC_NOISE}
vec2 wbSpine(float s, float bend) {
  vec2 p0 = vec2(-0.62, -1.08);
  vec2 p1 = vec2(-0.60, 0.12 + 0.44 * bend);
  vec2 p2 = vec2(-0.28, 0.18 + 0.48 * bend);
  vec2 p3 = vec2(1.18, 0.40 - 0.34 * bend);
  float q = 1.0 - s;
  return q * q * q * p0 + 3.0 * q * q * s * p1 + 3.0 * q * s * s * p2 + s * s * s * p3;
}
float wbWidth(float s, float thick) {
  float swell = sin(3.1415927 * min(s * 1.18, 1.0));
  float taper = 1.0 - 0.32 * smoothstep(0.72, 1.0, s);
  return (0.30 + 0.15 * swell) * taper * (0.74 + 0.26 * thick);
}
vec4 shape(vec2 uv) {
  float bend = clamp(p_bend, 0.3, 1.9);
  float thick = clamp(p_thick, 0.25, 2.2);
  float thin = clamp(p_thin, 0.0, 1.0);
  float hard = EDGE < 0.2 ? 1.0 : 0.0;
  float ang = 6.2831853 * (U + p_phase);
  float cyc = clamp(floor(p_scroll + 0.5), 0.0, 3.0);

  // Nearest point on the bent plume spine: 8 samples along the curve.
  float dmin = 99.0;
  for (int i = 0; i < 8; i++) {
    float s = float(i) / 7.0;
    vec2 c = wbSpine(s, bend);
    float d = length(uv - c) - wbWidth(s, thick) * (0.35 + 0.65 * thin);
    dmin = min(dmin, d);
  }

  // Periodic billows that travel downwind along the plume.
  float drift = 6.0 * cyc * U;
  vec2 q1 = vec2(uv.x * 3.0 - drift, uv.y * 2.1 + 0.26 * sin(ang) + p_phase * 4.0);
  vec2 q2 = vec2(uv.x * 6.0 - 2.0 * drift + 2.3, uv.y * 4.2 - 0.34 * sin(ang + 1.1) + p_phase * 7.0);
  vec2 q3 = vec2(uv.x * 12.0 - 4.0 * drift + 5.1, uv.y * 8.0 + 0.5 * sin(ang + 2.2) + p_phase * 11.0);
  float billow = wbNoise(q1, 6.0) * 0.56 + wbNoise(q2, 12.0) * 0.30 + wbNoise(q3, 24.0) * 0.14;

  float edge = dmin - (billow - 0.5) * (0.34 + 0.16 * thick);
  // Feathered ends so the plume melts into the streaming puffs and never shows a quad edge.
  float ends = (1.0 - smoothstep(0.80, 1.0, uv.x)) * smoothstep(-1.0, -0.84, uv.x)
    * (1.0 - smoothstep(0.86, 1.0, uv.y)) * smoothstep(-1.0, -0.88, uv.y);
  edge += (1.0 - ends) * 0.5 + (1.0 - smoothstep(0.0, 0.35, thin)) * 0.4;

  if (hard > 0.5) {
    // Flat themes: opaque cel-shaded vapour with an ink rim; no see-through ghost.
    float d = edge * 1.15;
    float cover = fillw(d, 0.22);
    float shade = clamp((0.5 - uv.y) * 0.6 + (0.5 - billow) * 0.7 + 0.1, 0.0, 1.0);
    float belly = smoothstep(0.42, 0.74, shade);
    float crest = clamp((1.0 - smoothstep(0.02, 0.2, edge)) * smoothstep(-0.5, 0.4, uv.y) * 0.8
      + smoothstep(0.7, 0.92, billow) * 0.35, 0.0, 1.0);
    vec3 col = mix(c1, c0, belly * 0.9);
    col = mix(col, c2, crest * 0.45);
    return vec4(inked(col, d), cover);
  }

  // Soft themes: see-through thick vapour with a dense shaded belly and a pale crest.
  float a = (1.0 - smoothstep(-0.16, 0.18, edge)) * ends;
  a = clamp(a * 0.88 + halo(max(edge, 0.0), 0.30) * 0.20, 0.0, 1.0) * ends * smoothstep(0.0, 0.25, thin);
  float shade = clamp((0.55 - uv.y) * 0.55 + (0.5 - billow) * 0.85, 0.0, 1.0);
  float crest = clamp((1.0 - smoothstep(-0.02, 0.10, edge)) * smoothstep(-0.5, 0.5, uv.y) * 0.65
    + smoothstep(0.60, 0.86, billow) * 0.35, 0.0, 1.0);
  vec3 col = mix(c1, c0, smoothstep(0.25, 0.85, shade) * 0.85);
  col = mix(col, c2, crest * 0.5);
  return vec4(col, a);
}`,
});

export const floorFogPatch = defineShape({
  name: 'floor-fog-patch',
  about: 'A low mist sheet lying flat on the floor, billowing and creeping sideways downwind.',
  params: {
    /** Whole drift cycles that slide right per loop (1 to 3). */
    scroll: 1,
    /** Pattern scale of the billows (0.4 to 2.5). */
    scale: 1,
    /** Thickness of the mist sheet (0.25 to 2.2). */
    density: 1,
    /** Per-play phase offset (0..1). */
    phase: 0,
    /** Dissolution at release: 1 intact, 0 gone. */
    thin: 1,
  },
  glsl: `${PERIODIC_NOISE}
vec4 shape(vec2 uv) {
  float hard = EDGE < 0.2 ? 1.0 : 0.0;
  float thin = clamp(p_thin, 0.0, 1.0);
  float ang = 6.2831853 * (U + p_phase);
  float cyc = clamp(floor(p_scroll + 0.5), 1.0, 4.0);
  float sc = max(0.4, p_scale);

  // Periodic billows slide right along the floor, wrapping cleanly at the loop seam.
  float drift = 4.0 * cyc * U;
  vec2 q1 = vec2(uv.x * 2.0 * sc - drift, uv.y * 1.5 * sc + 0.18 * sin(ang) + p_phase * 3.0);
  vec2 q2 = vec2(uv.x * 4.0 * sc - 2.0 * drift + 2.1, uv.y * 3.0 * sc - 0.24 * sin(ang + 0.9) + p_phase * 5.0);
  float billow = wbNoise(q1, 4.0 * sc) * 0.62 + wbNoise(q2, 8.0 * sc) * 0.38;

  float rad = length(vec2(uv.x / 0.88, uv.y / 0.68));
  float r0 = 0.5 + 0.1 * clamp(p_density, 0.25, 2.2);
  float edge = (rad - r0 + (billow - 0.5) * 0.62) * 0.72;
  edge += (1.0 - smoothstep(0.0, 0.35, thin)) * 0.4;

  if (hard > 0.5) {
    float cover = fillw(edge, 0.22);
    float core = (1.0 - smoothstep(0.12, 0.62, rad));
    float shade = smoothstep(0.35, 0.85, billow * 0.8 + (0.4 - rad) * 0.35);
    vec3 col = mix(c0, c1, shade * 0.25);
    col = mix(col, c2, smoothstep(0.66, 0.9, billow) * 0.45 * (1.0 - core * 0.25));
    return vec4(inked(col, edge), cover);
  }
  float a = (1.0 - smoothstep(-0.16, 0.18, edge));
  a = clamp(a * 0.78 + halo(max(edge, 0.0), 0.28) * 0.24, 0.0, 1.0) * smoothstep(0.0, 0.25, thin);
  float core = (1.0 - smoothstep(0.12, 0.66, rad + (billow - 0.5) * 0.35));
  vec3 col = mix(c1, c0, clamp(0.35 + billow * 0.8, 0.0, 1.0));
  col = mix(col, c2, smoothstep(0.58, 0.88, billow) * 0.45);
  return vec4(col, a * (0.5 + 0.5 * core));
}`,
});
