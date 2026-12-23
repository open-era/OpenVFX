// Shapes for ambient.maldives-atolls: a ring reef seen from high above. They share one signed distance to the reef's
// outer edge (a wobbling circle), so the reef flat, the lagoon, the swells and the breakers all follow the same coast.
// Every shape repeats its swells a whole number of times per layer period (`n`), so a looping layer closes exactly.
import { defineShape } from '../core/define.ts';

/** Signed distance to the reef's outer edge in uv units (negative inside). irr is how far the edge wobbles; ph a per-play phase. */
const COAST = `float atollD(vec2 uv, float R, float irr, float ph) {
  float th = atan(uv.y, uv.x);
  float wob = 1.0 + irr * (0.07 * sin(3.0 * th + ph) + 0.035 * sin(5.0 * th + ph * 2.1) + 0.018 * sin(9.0 * th + ph * 3.7));
  return length(uv) - R * wob;
}`;

/**
 * The reef flat: a filled disc, pale (c0) where it is deepest in the reef, going to c1 toward its outer edge, with
 * patches of coral (c2). The lagoon is drawn over its middle, so what shows is the ring of shallows.
 */
export const atollReef = defineShape({
  name: 'atoll-reef',
  about: 'The ring of shallows round an atoll seen from above: c0 pale sand, c1 shallow water toward the edge, c2 coral patches.',
  params: { r: 0.48, irr: 0.5, rim: 0.1, coral: 1 },
  glsl: `${COAST}
vec4 shape(vec2 uv) {
  float d = atollD(uv, p_r, p_irr, PLAY * 6.2831853);
  vec3 col = mix(c0, c1, smoothstep(-p_rim * 1.2, 0.0, d));
  float n = vnoise(uv * 15.0 + PLAY * 20.0);
  float blot = EDGE > 0.2 ? smoothstep(0.58, 0.72, n) : step(0.64, n);
  col = mix(col, c2, blot * clamp(p_coral, 0.0, 1.0) * 0.8);
  return vec4(inked(col, d), fill(d));
}`,
});

/**
 * The lagoon: the water inside the reef flat, c1 in the shallows at its edge to c0 in the deep middle, banded in flat
 * styles, with a net of bright lines (c2) that slides about in the light and closes every period.
 */
export const atollLagoon = defineShape({
  name: 'atoll-lagoon',
  about: 'Lagoon water inside the reef: c1 shallow at the edge to c0 deep in the middle, with a loop-closing shimmer of c2 lines.',
  params: { r: 0.48, irr: 0.5, rim: 0.1, caustic: 1 },
  glsl: `${COAST}
vec4 shape(vec2 uv) {
  float d = atollD(uv, p_r, p_irr, PLAY * 6.2831853) + p_rim;
  float depth = clamp(-d / max(p_r * 0.8, 0.05), 0.0, 1.0);
  float t = EDGE > 0.2 ? smoothstep(0.0, 1.0, depth) : floor(depth * 3.0 + 0.5) / 3.0;
  vec3 col = mix(c1, c0, t);
  float ang = U * 6.2831853;
  float n = vnoise(uv * 9.0 + vec2(cos(ang), sin(ang)) * 1.3);
  float line = EDGE > 0.2 ? 1.0 - smoothstep(0.0, 0.1, abs(n - 0.5)) : step(abs(n - 0.5), 0.045);
  col = mix(col, c2, line * clamp(p_caustic, 0.0, 1.5) * (EDGE > 0.2 ? 0.3 : 0.55));
  return vec4(inked(col, d), fill(d));
}`,
});

/**
 * Swells running in over the open water and across the shallows. Crests are bands that move toward the lagoon, broken
 * into arcs that differ from swell to swell; they build as they near the reef edge, run on across the reef flat and
 * die before the lagoon. `n` crests pass each point per layer period and `crests` are in view across the reach.
 */
export const atollSwells = defineShape({
  name: 'atoll-swells',
  about: 'Swell crests crossing the water round an atoll toward its lagoon: c0 hot crest centre, c1 its sides; n whole swells per period.',
  params: { r: 0.48, irr: 0.5, rim: 0.1, reach: 0.4, crests: 3, n: 2, swell: 0.02 },
  glsl: `${COAST}
vec4 shape(vec2 uv) {
  float d = atollD(uv, p_r, p_irr, PLAY * 6.2831853);
  float span = p_reach + p_rim;
  float rr = (d + p_rim) / span;
  if (rr <= 0.0 || rr >= 1.0) return vec4(0.0);
  float rr0 = p_rim / span;
  float x = rr * p_crests + U * p_n;
  float f = fract(x);
  float dist = abs(f - 0.5) * span / p_crests;
  float th = atan(uv.y, uv.x);
  float k = mod(floor(x), p_n);
  float arc = sin(th * 3.0 + k * 2.3 + PLAY * 6.2831853) + 0.8 * sin(th * 5.0 - k * 1.7 + 1.0);
  float mask = EDGE > 0.2 ? smoothstep(-0.9, -0.2, arc) : step(-0.6, arc);
  float outer = (1.0 - smoothstep(0.55, 1.0, rr)) * (0.55 + 0.45 * smoothstep(rr0 + 0.3, rr0, rr));
  float inside = rr < rr0 ? smoothstep(0.0, 1.0, rr / rr0) : 1.0;
  float hw = p_swell * outer * inside;
  float a = fillw(dist - hw, 0.1) * mask;
  float bloom = EDGE * 0.5 * halo(max(dist - hw, 0.0), hw * 2.5 + 0.01) * mask * outer * inside;
  vec3 col = mix(c1, c0, smoothstep(0.0, max(hw, 0.001), hw - dist));
  return vec4(col, max(a, bloom));
}`,
});

/**
 * The breakers along the reef's outer edge: a white band that flashes wide as each swell arrives, at a slightly
 * different moment along the coast, then thins to lace until the next. c0 is the white of the burst, c1 the lace.
 */
export const atollBreakers = defineShape({
  name: 'atoll-breakers',
  about: 'Surf breaking along an atoll\'s outer reef edge: a band that bursts wide as each swell lands, c0 white, c1 lace; n whole swells per period.',
  params: { r: 0.48, irr: 0.5, rim: 0.1, reach: 0.4, crests: 3, n: 2, foam: 0.025, lace: 0.3 },
  glsl: `${COAST}
vec4 shape(vec2 uv) {
  float d = atollD(uv, p_r, p_irr, PLAY * 6.2831853);
  float th = atan(uv.y, uv.x);
  float rr0 = p_rim / (p_reach + p_rim);
  float arrive = fract(0.5 - rr0 * p_crests);
  float off = 0.14 * sin(th * 2.0 + PLAY * 6.2831853) + 0.08 * sin(th * 5.0 + 1.3);
  float pulse = fract(U * p_n - arrive + off);
  float burst = pow(1.0 - pulse, 2.2) * smoothstep(0.0, 0.08, pulse);
  float w = p_foam * (p_lace + (1.0 - p_lace) * burst);
  float tex = vnoise(uv * 34.0 + PLAY * 10.0);
  float pits = EDGE > 0.2 ? smoothstep(0.2, 0.45, tex) : step(0.3, tex);
  float dd = abs(d + w * 0.35) - w;
  float a = fillw(dd, 0.12) * mix(1.0, pits, 0.5 * (1.0 - burst));
  vec3 col = mix(c1, c0, clamp(burst * 1.4, 0.0, 1.0));
  float bloom = EDGE * 0.45 * halo(max(dd, 0.0), w * 2.0 + 0.01) * burst;
  return vec4(col, max(a, bloom));
}`,
});
