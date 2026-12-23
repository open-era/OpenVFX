import { defineShape } from '../core/define.ts';

/** A rain-soaked wool fleece hung by its neck: a shaggy wet body bowing low under water load, rivulets and a swelling drip bead at its lowest tip. */
export const soakedFleece = defineShape({
  name: 'soaked-fleece',
  about: 'A shaggy soaked fleece hanging from its pegged neck, bowing low with wet sheen streaks and a swelling drip bead at the lowest tip.',
  params: { sag: 0.58, flare: 1, shag: 0.55, wet: 0.8, sheen: 0.7, sway: 0, phase: 0.5, drip: 0 },
  glsl: `float oval(vec2 p, vec2 c, vec2 r) {
  return (length((p - c) / r) - 1.0) * min(r.x, r.y);
}
float smin(float a, float b, float k) {
  float h = clamp(0.5 + 0.5 * (b - a) / k, 0.0, 1.0);
  return mix(b, a, h) - k * h * (1.0 - h);
}
vec4 shape(vec2 point) {
  float t = clamp((0.84 - point.y) / 1.7, 0.0, 1.0);
  float bend = clamp(p_sway * t * t, -0.28, 0.28);
  vec2 q = vec2(point.x - bend, point.y);
  float f = clamp(p_flare, 0.7, 1.2);
  float s = clamp(p_sag, 0.0, 1.0);
  float drop = 0.10 * s;
  float neck = oval(q, vec2(0.0, 0.84), vec2(0.085, 0.12));
  float crown = oval(q, vec2(0.0, 0.52 - drop * 0.3), vec2(0.42 * f, 0.30));
  float torso = oval(q, vec2(0.0, 0.10 - drop), vec2(0.58 * f, 0.46 + 0.06 * s));
  float bellyL = oval(q, vec2(-0.27 * f, -0.16 - 0.22 * s), vec2(0.31 * f, 0.33 + 0.07 * s));
  float bellyR = oval(q, vec2(0.27 * f, -0.16 - 0.22 * s), vec2(0.31 * f, 0.33 + 0.07 * s));
  float lobeL = oval(q, vec2(-0.11 * f, -0.34 - 0.24 * s), vec2(0.18 * f, 0.17 + 0.05 * s));
  float lobeR = oval(q, vec2(0.15 * f, -0.31 - 0.22 * s), vec2(0.16 * f, 0.15 + 0.05 * s));
  float d = smin(torso, crown, 0.16);
  d = smin(d, neck, 0.10);
  d = smin(d, bellyL, 0.17);
  d = smin(d, bellyR, 0.17);
  d = smin(d, lobeL, 0.12);
  d = smin(d, lobeR, 0.12);
  // Shaggy wool fringe along the lower belly and sides, smooth wool at the shoulders.
  float away = 1.0 - smoothstep(0.30, 0.78, q.y);
  float ruffle = 0.52 * sin(q.x * 21.0 + q.y * 8.0 + p_phase * 6.2832)
               + 0.34 * sin(q.y * 26.0 - q.x * 11.0 + 1.3 + p_phase * 2.7)
               + 0.14 * sin(q.x * 39.0 + q.y * 31.0 + 2.1);
  d -= p_shag * 0.065 * ruffle * away;
  float edge = smoothstep(-0.18, 0.012, d);
  float soaked = clamp(p_wet, 0.0, 1.0);
  float low = 1.0 - smoothstep(-0.52, 0.30, q.y);
  float curl = sin(q.x * 13.0 + sin(q.y * 9.0 + p_phase * 6.2832) * 1.8);
  float curl2 = sin(q.y * 16.0 - q.x * 6.5 + 1.9 + p_phase * 3.0);
  float wool = 0.5 + 0.5 * curl * curl2;
  vec3 col = mix(c0, c1, clamp(0.08 + 0.34 * edge + 0.34 * low * (0.45 + 0.55 * soaked) + 0.30 * (1.0 - wool), 0.0, 1.0));
  // Wet cord tie knotted around the neck at the line.
  float tie = (1.0 - smoothstep(0.030, 0.058, abs(q.y - 0.80))) * (1.0 - smoothstep(0.13, 0.20, abs(q.x)));
  col = mix(col, c1, 0.65 * tie * smoothstep(-0.08, 0.02, d));
  // Wet rivulets running down the soaked belly.
  float rivA = 1.0 - smoothstep(0.042, 0.105, abs(q.x + 0.15 * sin(q.y * 5.2 + p_phase * 6.2832)));
  float rivB = 1.0 - smoothstep(0.036, 0.092, abs(q.x - 0.21 * f + 0.12 * sin(q.y * 4.4 + 1.5 + p_phase * 6.2832)));
  float rivC = 1.0 - smoothstep(0.034, 0.086, abs(q.x + 0.30 * f + 0.09 * sin(q.y * 4.8 + 0.64 + p_phase * 6.2832)));
  float rivet = max(rivA, max(rivB, rivC)) * (1.0 - smoothstep(0.12, 0.42, q.y)) * (1.0 - smoothstep(-0.80, -0.44, q.y));
  rivet *= smoothstep(-0.16, 0.0, d);
  col = mix(col, c2, clamp(0.28 + 0.60 * p_sheen, 0.0, 0.92) * rivet * (0.4 + 0.6 * soaked));
  // Damp sheen band across the upper flank.
  float sheenBand = smoothstep(0.55, 0.96, 0.5 + 0.5 * sin(q.x * 8.5 - q.y * 5.0 + p_phase * 6.2832));
  float bellyMask = smoothstep(-0.30, 0.02, d) * (1.0 - smoothstep(0.24, 0.76, q.y));
  col = mix(col, c2, 0.46 * p_sheen * sheenBand * bellyMask);
  // Swelling drip bead hanging from the lowest tip.
  vec2 bc = vec2(0.02 * f + bend * 0.85, -0.46 - 0.30 * s - 0.05 * p_drip);
  float bead = oval(q, bc, vec2(0.082 + 0.035 * p_drip, 0.098 + 0.05 * p_drip));
  float isBead = 1.0 - smoothstep(-0.025, 0.012, bead);
  vec3 beadCol = mix(c2, c0, 0.36 + 0.34 * (1.0 - smoothstep(-0.06, 0.02, bead)));
  col = mix(col, beadCol, isBead);
  float silhouette = min(d, bead);
  return vec4(inked(col, silhouette), fillw(silhouette, 0.46));
}`,
});

/** A row of round ground puddles beneath the hanging fleeces, each with slow expanding ripple rings and a wet glint. */
export const fleecePuddleRow = defineShape({
  name: 'fleece-puddle-row',
  about: 'A row of round puddles under the dripping fleeces, each with slow concentric ripple rings and a soft wet glint.',
  params: { halfW: 1.6, halfH: 0.5, count: 4, spread: 1.3, radius: 0.42, ripple: 0.85, sheen: 0.7, phase: 0.5, seed: 0.5 },
  glsl: `vec4 shape(vec2 point) {
  vec2 w = vec2(point.x * p_halfW, point.y * p_halfH);
  float n = max(2.0, p_count);
  vec4 res = vec4(0.0);
  for (int i = 0; i < 5; i++) {
    float fi = float(i);
    float on = 1.0 - step(n - 0.5, fi);
    float t = (fi / (n - 1.0)) * 2.0 - 1.0;
    float cx = t * p_spread;
    float vary = 0.84 + 0.24 * fract(sin(fi * 12.9898 + p_seed * 78.233) * 43758.5453);
    float rr = max(0.05, p_radius * vary);
    vec2 lp = (w - vec2(cx, 0.0)) / rr;
    float r = length(lp);
    float ang = atan(lp.y, lp.x);
    float wob = fract(sin(fi * 39.346 + p_seed * 11.135) * 24634.6345);
    float bl = 0.75 + 0.06 * sin(ang * 3.0 + wob * 6.2832 + p_phase * 6.2832) + 0.04 * sin(ang * 5.0 - 1.7 + wob * 3.1);
    float d = (r - bl) * 0.60;
    float depthF = clamp(r / 0.80, 0.0, 1.0);
    vec3 col = mix(c0, c1, 0.10 + 0.86 * depthF);
    // Expanding concentric ripple rings from drips landing in the puddle.
    float ringPhase = r * 14.0 - (U * 2.0 + fract(wob + p_phase)) * 6.2831853;
    float rings = 0.5 + 0.5 * sin(ringPhase);
    float ringBand = smoothstep(0.80, 0.95, rings);
    ringBand *= smoothstep(0.10, 0.24, r) * (1.0 - smoothstep(0.58, 0.72, r));
    col = mix(col, c2, clamp(p_ripple, 0.0, 1.0) * ringBand * 0.95);
    // Soft wet glint off-centre.
    float glint = 1.0 - smoothstep(0.0, 0.16, length(lp - vec2(-0.22, 0.24)));
    col = mix(col, c2, 0.5 * p_sheen * glint);
    // Thin darker rim ring.
    float rim = smoothstep(0.60, 0.67, r) * (1.0 - smoothstep(0.67, 0.74, r));
    col = mix(col, c1, 0.45 * rim);
    vec4 c = vec4(inked(col, d), fillw(d, 0.50) * on);
    float oa = res.a;
    float na = c.a + oa * (1.0 - c.a);
    vec3 nrgb = (c.rgb * c.a + res.rgb * oa * (1.0 - c.a)) / max(na, 1e-4);
    res = vec4(nrgb, na);
  }
  return res;
}`,
});
