// Shapes for energy.scream-spiral-wave: a spiral sonic wavefront spreading on the floor and a rising swirl of scream breath.
import { defineShape } from '../core/define.ts';

/**
 * A multi-arm Archimedean spiral wavefront that lies on the floor and expands outward.
 * Colours: c0 = outer wavefront body (primary), c1 = inner trailing arms (secondary), c2 = hot leading tips (accent).
 */
export const screamSpiral = defineShape({
  name: 'scream-spiral',
  about: 'Winding spiral sonic wave bands expanding outward across the floor, hot at their leading tips.',
  params: {
    /** Number of spiral arms. */
    arms: 3,
    /** Turns of twist from the centre to the rim. */
    wind: 1.35,
    /** Radial reach of the spiral wavefront in uv half-size, 0..1. */
    front: 0.9,
    /** Half-width of each spiral wave band in uv units. */
    width: 0.09,
    /** Angular spin offset in radians. */
    spin: 0,
  },
  thin: 'width',
  glsl: `vec4 shape(vec2 uv) {
  float r = length(uv);
  float a = atan(uv.y, uv.x);
  float A = max(1.0, floor(p_arms + 0.5));
  float seg = 6.2831853 / A;
  float k = 6.2831853 * p_wind;
  // Slow shudder along the arms keeps the wavefront alive without breaking the spiral.
  float phi = a - k * r - p_spin + 0.028 * sin(r * 11.0 - T * 8.5);
  float dAng = abs(mod(phi + seg * 0.5, seg) - seg * 0.5);
  float d = r * dAng;
  float f = max(p_front, 1e-3);
  float grow = 0.42 + 0.58 * smoothstep(0.0, f, r);
  float w = max(p_width * grow, 1e-3);
  float inside = fill(r - f);
  float body = stroke(d, w) * inside;
  float bloom = EDGE * 0.85 * halo(max(d - w, 0.0), w * 2.4 + 0.03) * inside * grow;
  float cov = clamp(max(body, bloom), 0.0, 1.0) * smoothstep(0.015, 0.05, r);
  float frontProx = smoothstep(0.0, f, r);
  vec3 col = mix(c1, c0, smoothstep(0.45, 0.74, frontProx));
  col = mix(col, c2, smoothstep(0.78, 0.99, frontProx) * 0.92);
  float inkD = (d - w) * max(1.0, 0.10 / max(w, 1e-4));
  vec3 rgb = inked(col, inkD);
  return vec4(rgb, cov);
}`,
});

/**
 * Upright swirling cloud of scream breath: spiral arms of billowing vapour winding around a bright hot hub.
 * Used as the fallback of the fx.volume breath column.
 * Colours: c0 = hot hub (core), c1 = swirling body (primary), c2 = outer wisps (accent).
 */
export const screamSwirl = defineShape({
  name: 'scream-swirl',
  about: 'A rising swirl of scream vapour: spiral puffs of breath winding outward around a glowing hub.',
  params: {
    /** Number of vapour arms. */
    arms: 3,
    /** Tightness of the vapour spiral. */
    curl: 3.2,
    /** Angular spin offset in radians. */
    spin: 0,
    /** Speed of the upward billow drift. */
    rise: 1,
    /** Width of the vapour arms in uv units. */
    width: 0.32,
    /** Overall size scale of the puff, 1 is full. */
    spread: 1,
  },
  thin: 'width',
  glsl: `vec4 shape(vec2 uv) {
  vec2 q = uv / max(p_spread, 0.25);
  float r = length(q);
  float a = atan(q.y, q.x);
  float A = max(1.0, floor(p_arms + 0.5));
  float seg = 6.2831853 / A;
  float phi = a - p_curl * r - p_spin;
  float dAng = abs(mod(phi + seg * 0.5, seg) - seg * 0.5);
  float d = r * dAng;
  float grow = p_width * (0.22 + 0.95 * smoothstep(0.02, 0.85, r));
  float n = fbm(q * 2.3 + vec2(0.0, -T * p_rise * 0.55));
  float wav = grow * (0.60 + 0.74 * n);
  float arms = 1.0 - smoothstep(wav * 0.66, wav * 1.12, d);
  float rim = 1.0 - smoothstep(0.74, 0.97, r);
  float hub = 1.0 - smoothstep(0.10, 0.36, r);
  float heat = clamp(arms * rim * (0.55 + 0.6 * n) + hub * (0.58 + 0.35 * n), 0.0, 1.0);
  float soft = smoothstep(0.15, 0.4, EDGE);
  float cov = mix(step(0.22, heat), smoothstep(0.16, 0.44, heat), soft);
  float rr = clamp(r, 0.0, 1.0);
  vec3 col = mix(c0, c1, smoothstep(0.08, 0.46, rr));
  col = mix(col, c2, smoothstep(0.50, 0.95, rr) * (0.55 + 0.45 * n));
  return vec4(col, cov * (0.74 + 0.26 * soft));
}`,
});
