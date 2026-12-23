// Shapes for vehicle.interlocking-vapor-rings: a billowing exhaust vapour body behind the linked loops and the hot
// thruster core at the nozzle. Both loop seamlessly: every travelling pattern is periodic in U.
import { defineShape } from '../core/index.ts';

const PERIODIC_NOISE = `
float ivHash(vec2 c, float per) {
  vec2 w = vec2(mod(c.x, per), mod(c.y, 32.0));
  return hash21(w + 23.7);
}
float ivNoise(vec2 p, float per) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  vec2 u = f * f * (3.0 - 2.0 * f);
  float a = ivHash(i, per);
  float b = ivHash(i + vec2(1.0, 0.0), per);
  float c = ivHash(i + vec2(0.0, 1.0), per);
  float d = ivHash(i + vec2(1.0, 1.0), per);
  return mix(mix(a, b, u.x), mix(c, d, u.x), u.y);
}
`;

export const vaporJet = defineShape({
  name: 'interlock-vapor-jet',
  about: 'A thick exhaust vapour cloud streaming along +x from a nozzle, billowing and thinning downrange.',
  params: {
    /** Per-play phase offset (0..1). */
    phase: 0,
    /** Whole billow cycles that travel right per loop (0 to 3). */
    scroll: 1,
    /** Envelope tightness: 1 full cloud, lower keeps the billows nearer the jet axis. */
    tight: 1,
  },
  glsl: `${PERIODIC_NOISE}
vec4 shape(vec2 uv) {
  float hard = EDGE < 0.2 ? 1.0 : 0.0;
  float ang = 6.2831853 * (U + p_phase);
  float cyc = clamp(floor(p_scroll + 0.5), 0.0, 3.0);
  float drift = 4.0 * cyc * U;

  // Billows roll right along the jet and wrap cleanly at the loop seam.
  vec2 q1 = vec2(uv.x * 2.0 - drift, uv.y * 1.7 + 0.22 * sin(ang) + p_phase * 3.0);
  vec2 q2 = vec2(uv.x * 4.0 - 2.0 * drift + 2.3, uv.y * 3.5 - 0.30 * sin(ang + 1.1) + p_phase * 5.0);
  vec2 q3 = vec2(uv.x * 8.0 - 4.0 * drift + 5.1, uv.y * 7.0 + 0.45 * sin(ang + 2.3) + p_phase * 11.0);
  float billow = ivNoise(q1, 4.0) * 0.54 + ivNoise(q2, 8.0) * 0.31 + ivNoise(q3, 16.0) * 0.15;

  // Envelope: narrow at the nozzle, swelling through the linked loops, feathering out downrange.
  float swell = smoothstep(-0.96, -0.34, uv.x);
  float tail = 1.0 - 0.62 * smoothstep(0.20, 0.95, uv.x);
  float tight = clamp(p_tight, 0.5, 1.3);
  float half1 = (0.12 + 0.46 * swell) * tail * tight;
  float edge = abs(uv.y) - half1 * (0.44 + 1.06 * billow);
  edge += 0.11 * (billow - 0.5) * (1.0 - 0.35 * swell);
  float ends = smoothstep(-1.0, -0.86, uv.x) * (1.0 - smoothstep(0.80, 1.0, uv.x))
    * (1.0 - smoothstep(0.84, 1.0, abs(uv.y)));
  edge += (1.0 - ends) * 0.58;

  float shade = clamp((0.42 - uv.y) * 0.58 + (0.5 - billow) * 0.95 + 0.16, 0.0, 1.0);
  float crest = clamp((1.0 - smoothstep(-0.04, 0.16, edge)) * smoothstep(-0.55, 0.5, uv.y) * 0.72
    + smoothstep(0.56, 0.86, billow) * 0.38, 0.0, 1.0);
  float hot = (1.0 - smoothstep(0.0, 0.58, abs(uv.y) + max(uv.x + 0.66, 0.0) * 0.48))
    * (0.55 + 0.45 * sin(ang * 2.0 + uv.x * 5.0)) * (1.0 - smoothstep(-0.05, 0.50, uv.x));

  if (hard > 0.5) {
    float d = edge * 1.08;
    float cover = fillw(d, 0.24);
    vec3 col = mix(c0, c1, clamp(0.34 + 0.66 * smoothstep(0.12, 0.72, shade), 0.0, 1.0));
    col = mix(col, c2, clamp(crest * 0.34 + hot * 0.40, 0.0, 1.0));
    return vec4(inked(col, d), cover);
  }

  float a = (1.0 - smoothstep(-0.14, 0.16, edge)) * ends;
  a = clamp(a * 0.70 + halo(max(edge, 0.0), 0.30) * 0.18, 0.0, 1.0) * ends;
  vec3 col = mix(c0, c1, smoothstep(0.10, 0.66, shade) * 0.94);
  col = mix(col, c2, clamp(crest * 0.40 + hot * 0.40, 0.0, 1.0));
  return vec4(col, a);
}`,
});

export const jetCore = defineShape({
  name: 'interlock-jet-core',
  about: 'The hot thruster throat and short core jet along +x: c0 hot core, c1 bright accent, c2 outer glow.',
  params: {
    /** Jet reach and heat (0.4 to 1.8). */
    power: 1,
    /** Per-play phase offset (0..1). */
    phase: 0,
  },
  glsl: `vec4 shape(vec2 uv) {
  float hard = EDGE < 0.2 ? 1.0 : 0.0;
  float powr = clamp(p_power, 0.4, 1.8);
  float ang = 6.2831853 * (U + p_phase);
  float flick = 0.5 + 0.5 * sin(ang * 3.0 + 1.3);
  float flick2 = 0.5 + 0.5 * sin(ang * 5.0 + 2.1);

  // Nozzle exit collar at the left edge of the quad.
  vec2 qn = vec2((uv.x + 0.70) / 0.15, uv.y / 0.31);
  float dn = abs(length(qn) - 1.0) * 0.15;
  float collar = fillw(dn - 0.030, 0.07);

  // Hot core plume extending downrange from the nozzle.
  float x0 = -0.70;
  float len = 1.50 * (0.52 + 0.48 * powr);
  float t = clamp((uv.x - x0) / len, 0.0, 1.0);
  float inside = step(x0 - 0.01, uv.x) * step(uv.x, x0 + len);
  float hw = (0.145 + 0.075 * powr) * pow(max(1.0 - t, 0.0), 0.9)
    * (0.86 + 0.14 * sin(ang * 2.0 + t * 6.5));
  float wav = 0.028 * sin(t * 9.0 - ang * 2.0) * t;
  float dp = abs(uv.y - wav) - hw;
  float dCore = mix(0.35, dp, inside);
  float body = fillw(dCore, 0.12);

  // Narrow white-hot throat inside the plume.
  float hwIn = hw * 0.46;
  float dInner = abs(uv.y - wav) - hwIn;
  float inner = fillw(mix(0.35, dInner, inside), 0.08);

  float ends = (1.0 - smoothstep(0.82, 1.0, abs(uv.x))) * (1.0 - smoothstep(0.86, 1.0, abs(uv.y)));
  vec3 rim = mix(c2, c1, clamp(0.5 + 0.5 * sin(ang * 2.0 + uv.x * 6.0), 0.0, 1.0));
  vec3 bodyC = mix(rim, c1, clamp(0.35 + 0.65 * (1.0 - t) * (0.6 + 0.4 * flick), 0.0, 1.0));
  bodyC = mix(bodyC, c0, clamp(inner + 0.35 * (1.0 - t) * flick2, 0.0, 1.0));
  vec3 collarC = mix(c2, c0, 0.35 + 0.45 * flick2);

  float cover = clamp(max(body, inner * 0.9) * inside + collar, 0.0, 1.0);
  if (hard > 0.5) {
    float d = min(mix(0.35, dp, inside), dn - 0.030);
    return vec4(inked(mix(bodyC, collarC, clamp(collar, 0.0, 1.0)), d), cover * ends);
  }
  float glow = halo(max(dCore, 0.0), 0.22) * 0.55 * inside;
  float a = clamp(cover + glow, 0.0, 1.0) * ends;
  return vec4(mix(bodyC, collarC, clamp(collar, 0.0, 1.0)), a);
}`,
});
