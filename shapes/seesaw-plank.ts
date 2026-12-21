// Custom SDF shapes for light.rocking-seesaw-glints: a long red seesaw plank, the twinkling star
// glints strung along it, and the soft pool of bounced light lying on the floor beneath it.
import { defineShape } from '../core/define.ts';

/**
 * A long rounded plank with capped ends, a central pivot hub and a sliding specular sheen.
 * The stadium sits inside 70% of the quad so the glow never clips at the quad border, even as it shrinks.
 * c0: lit plank face (primary), c1: shaded lower face and cap bands (secondary), c2: sheen and hub pin (accent).
 */
export const seesawBoard = defineShape({
  name: 'seesaw-board',
  about: 'A long rounded red plank with capped ends, a pivot hub and a sliding sheen band.',
  params: { sheen: 0, sheenWidth: 0.3, hub: 1, ink: 7 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 p = vec2(uv.x * ASPECT, uv.y) / 0.7;
  float ah = max(ASPECT - 1.0, 0.001);
  vec2 q = abs(p) - vec2(ah, 0.0);
  float d = length(max(q, vec2(0.0))) + min(max(q.x, q.y), 0.0) - 1.0;
  float soft = step(0.2, EDGE);

  // Painted grip bands near the two rounded ends.
  float capBand = 1.0 - smoothstep(0.05, 0.15, abs(abs(p.x) - (ASPECT - 0.42)));
  // Central pivot hub and its bright pin.
  float hubD = length(p) - 0.62;
  float pinD = length(p) - 0.26;
  float hubSoft = 1.0 - smoothstep(-0.04, 0.06, hubD);
  float pinSoft = 1.0 - smoothstep(-0.03, 0.05, pinD);

  // Sliding specular band along the board as it rocks.
  float sCoord = p.x / max(ASPECT, 0.01) - p_sheen;
  float sheen = max(0.0, 1.0 - abs(sCoord) / max(p_sheenWidth, 0.05));

  // Soft themes: lit upper bevel, shaded underside, soft sheen and round hub.
  float bevel = smoothstep(-0.85, 0.35, p.y);
  vec3 softCol = mix(c1, c0, bevel);
  softCol = mix(softCol, c2, capBand * 0.45);
  softCol = mix(softCol, c2, sheen * sheen * 0.8);
  softCol = mix(softCol, c1, hubSoft * p_hub);
  softCol = mix(softCol, c2, pinSoft * p_hub);

  // Flat themes: crisp two-tone paint, hard sheen band and solid hub.
  vec3 flatCol = mix(c1, c0, step(-0.05, p.y));
  flatCol = mix(flatCol, c2, capBand * 0.8);
  flatCol = mix(flatCol, c2, step(0.45, sheen));
  flatCol = mix(flatCol, c1, step(hubD, 0.0) * p_hub);
  flatCol = mix(flatCol, c2, step(pinD, 0.0) * p_hub);

  vec3 col = mix(flatCol, softCol, soft);
  col = inked(col, d / max(p_ink, 0.1));

  float edgeFade = 1.0 - smoothstep(0.72, 0.9, max(abs(uv.x), abs(uv.y)));
  float glowOut = soft * EDGE * halo(max(d, 0.0), 0.35) * 0.4 * edgeFade;
  float a = max(fill(d), glowOut);
  return vec4(col, a);
}`,
});

/**
 * Four-point star glints strung along the rocking board, each twinkling on its own phase.
 * c0: hot star core (core), c1: coloured sparkle body (accent), c2: outer tip shade (primary).
 */
export const seesawGlints = defineShape({
  name: 'seesaw-glints',
  about: 'Twinkling four-point star glints strung along a rocking board, each on its own phase.',
  params: { count: 4, size: 0.16, turns: 2, spread: 0.8, cross: 0.55 },
  glsl: `vec4 shape(vec2 uv) {
  float px = max(PIXEL, 0.7071 * length(fwidth(uv)));
  float soft = step(0.2, EDGE);
  float seed = floor(PLAY * 89.0) + 3.0;
  float best = 0.0;
  float glowBest = 0.0;
  vec3 col = c1;
  float spacing = p_spread / max(p_count, 1.0);
  float maxArm = spacing * 1.15;
  for (int i = 0; i < 6; i++) {
    float fi = float(i);
    if (fi < p_count) {
      float h1 = hash21(vec2(fi * 3.17 + 1.3, seed + 1.0));
      float h2 = hash21(vec2(fi * 5.23 + 7.1, seed + 2.0));
      float h3 = hash21(vec2(fi * 9.41 + 2.7, seed + 3.0));
      float gx = mix(-p_spread, p_spread, (fi + 0.5 + 0.3 * (h1 - 0.5)) / max(p_count, 1.0));
      float gy = (h2 - 0.5) * 0.16;
      float ph = fract(U * max(p_turns, 1.0) + h3);
      float tw = pow(max(sin(ph * 6.2831853), 0.0), 2.5);
      float armSize = min(p_size, maxArm) * mix(1.0, 1.35, 1.0 - soft);
      float arm = max(armSize * (0.45 + 0.55 * tw), 1.5 * px);
      float thin = max(arm * mix(0.22, 0.3, 1.0 - soft), 0.9 * px);
      vec2 q = uv - vec2(gx, gy);
      float qr = length(q);
      // Horizontal and vertical ellipse arms make the four-point star.
      float dh = (length(q / vec2(arm, thin)) - 1.0) * thin;
      float dv = (length(q / vec2(thin, arm)) - 1.0) * thin;
      // Short diagonal arms give the sparkle its cross sweep.
      vec2 qd = rot2(0.785398) * q;
      float arm2 = max(arm * 0.5 * p_cross, 1.2 * px);
      float thin2 = max(thin * 0.8, 0.7 * px);
      float dh2 = (length(qd / vec2(arm2, thin2)) - 1.0) * thin2;
      float dv2 = (length(qd / vec2(thin2, arm2)) - 1.0) * thin2;
      float dc = qr - thin * 1.8;
      float d = min(dc, min(min(dh, dv), min(dh2, dv2)));
      float cov = fillw(d, max(arm * 1.15, 0.04));
      float glow = soft * EDGE * halo(max(d, 0.0), max(arm * 0.42, 0.02)) * (0.18 + 0.3 * tw);
      float core = 1.0 - smoothstep(thin * 0.35, thin * 2.2, qr);
      vec3 gc = mix(c1, c0, clamp(0.12 + 0.3 * tw, 0.0, 0.5));
      gc = mix(gc, c0, core * 0.9);
      gc = mix(gc, c2, (1.0 - tw) * 0.3);
      if (cov > best) { best = cov; col = gc; }
      if (glow > glowBest) glowBest = glow;
    }
  }
  float a = soft > 0.5 ? clamp(max(best, glowBest), 0.0, 1.0) : step(0.5, best);
  return vec4(col, a);
}`,
});

/**
 * A soft oval pool of bounced light on the floor under the seesaw, which stretches as it rocks.
 * c0: bright inner pool (primary), c1: wider outer pool (secondary).
 */
export const seesawPool = defineShape({
  name: 'seesaw-pool',
  about: 'A soft oval pool of bounced light on the floor under a rocking board.',
  params: { radius: 0.88, power: 2.2 },
  glsl: `vec4 shape(vec2 uv) {
  float rad = max(p_radius, 0.05);
  float soft = step(0.2, EDGE);
  float r = length(uv) / rad;
  float x = clamp(1.0 - r, 0.0, 1.0);
  float fall = pow(x, max(p_power, 0.4));
  vec3 softCol = mix(c1, c0, fall);
  float aSoft = fall * 0.8;

  // Flat themes have no soft light: draw a thin crisp ground ring around the seesaw instead.
  float bandD = max(r - 1.02, 0.82 - r) * rad;
  float cov = fill(bandD);
  vec3 flatCol = mix(c0, c2, step(r, 0.92));
  flatCol = inked(flatCol, bandD);

  vec3 col = mix(flatCol, softCol, soft);
  float a = mix(cov, aSoft, soft);
  return vec4(col, a);
}`,
});
