// Shapes for water.shell-sediment: a ribbed fan shell with curved ridges, the pale silt that settles along
// those ridges, and the silt apron spreading on the seabed around its foot.
import { defineShape } from '../core/define.ts';

/** The ribbed fan shell: ridges radiating from a hinge, a scalloped rim and a small umbo at the foot. */
export const ribbedShell = defineShape({
  name: 'ribbed-shell',
  about: 'A fan shell with curved ribs, a scalloped rim and a hinge boss, shaded from c0 ridges over c1 grooves with c2 glints.',
  params: { ribs: 9, spread: 0.96, rim: 1.42, curl: 1.2, lobe: 1, seed: 0 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 q = uv * vec2(ASPECT, 1.0);
  vec2 hg = vec2(0.0, -0.62);
  vec2 dq = q - hg;
  float r = length(dq);
  float phi = atan(dq.x, dq.y + 1e-5);
  float bend = 1.0 - p_curl * 0.10 * clamp(r / 1.45, 0.0, 1.0);
  float ph = phi * bend;
  float pm = max(p_spread, 0.2);
  float side = (abs(ph) - pm) * r;
  float f = (ph / pm * 0.5 + 0.5) * max(p_ribs, 1.0);
  float fw = fract(f);
  float crest = 0.5 + 0.5 * cos((fw - 0.5) * 6.2831853);
  float slope = sin((fw - 0.5) * 6.2831853);
  float rimR = p_rim * (1.0 + p_lobe * 0.15 * (crest - 0.5));
  float dRim = r - rimR;
  float boss = length(q - vec2(0.0, -0.68)) - 0.17;
  float body = min(max(dRim, side), boss);
  float lit = clamp(0.5 - 0.5 * slope, 0.0, 1.0);
  float rings = 0.5 + 0.5 * sin(r * 22.0 + p_seed * 3.0 + ph * 2.0);
  vec3 col = mix(c1, c0, 0.42 + 0.50 * crest);
  col = mix(col, c1, 0.10 * rings);
  col = mix(col, INK, 0.28 * (1.0 - smoothstep(0.0, 0.60, lit)));
  float crestLine = smoothstep(0.55, 0.95, crest) * smoothstep(0.08, 0.85, r);
  float rimLine = (1.0 - smoothstep(0.0, 0.10, -dRim)) * smoothstep(-0.50, 0.10, crest);
  col = mix(col, c2, 0.30 * crestLine + 0.42 * rimLine);
  float speck = smoothstep(0.62, 0.92, vnoise(q * 17.0 + p_seed * 4.0));
  col = mix(col, c2, 0.13 * speck);
  col = mix(col, c2, 0.35 * (1.0 - smoothstep(-0.06, 0.05, boss)));
  body = max(body, max(abs(uv.x), abs(uv.y)) - 0.985);
  return vec4(inked(col, body), fill(body));
}`,
});

/** Pale silt settling along the curved ridges, filling the grooves and dusting the face from the hinge up. */
export const ridgeSilt = defineShape({
  name: 'ridge-silt',
  about: 'Silt laid along the shell ridges: bands on the crests, a patchy dusting over the face and piles at the scalloped rim, growing with deposit.',
  params: { ribs: 9, spread: 0.96, rim: 1.42, curl: 1.2, lobe: 1, deposit: 0, flat: 0, seed: 0 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 q = uv * vec2(ASPECT, 1.0);
  vec2 hg = vec2(0.0, -0.62);
  vec2 dq = q - hg;
  float r = length(dq);
  float phi = atan(dq.x, dq.y + 1e-5);
  float bend = 1.0 - p_curl * 0.10 * clamp(r / 1.45, 0.0, 1.0);
  float ph = phi * bend;
  float pm = max(p_spread, 0.2);
  float side = (abs(ph) - pm) * r;
  float f = (ph / pm * 0.5 + 0.5) * max(p_ribs, 1.0);
  float fw = fract(f);
  float crest = 0.5 + 0.5 * cos((fw - 0.5) * 6.2831853);
  float slope = sin((fw - 0.5) * 6.2831853);
  float rimR = p_rim * (1.0 + p_lobe * 0.15 * (crest - 0.5));
  float dRim = r - rimR;
  float boss = length(q - vec2(0.0, -0.68)) - 0.17;
  float body = min(max(dRim, side), boss);
  float s = clamp(p_deposit, 0.0, 2.0);
  float sc = clamp(s, 0.0, 1.0);
  // Bands of silt pack on the ridge crests and widen as more settles.
  float ridge = smoothstep(0.70 + 0.22 * (1.0 - sc), 0.94 + 0.30 * (1.0 - sc), crest);
  // A patchy dusting spreads over the face between the ridges.
  float n = fbm(q * 3.1 + vec2(p_seed, p_seed * 1.7));
  float dust = smoothstep(0.56 - 0.24 * s, 0.78 - 0.22 * s, n) * smoothstep(0.0, 0.30, s);
  // Piles gathered along the scalloped rim and around the hinge boss.
  float rimPile = smoothstep(-0.11, -0.01, dRim) * smoothstep(0.0, 0.45, s) * (0.55 + 0.45 * crest);
  float bossPile = (1.0 - smoothstep(-0.08, 0.03, boss)) * smoothstep(0.0, 0.4, s);
  float val = max(max(ridge, dust * 0.9), max(rimPile * 0.95, bossPile * 0.85)) * clamp(s * 1.5, 0.0, 1.0);
  float grit = vnoise(q * 27.0 + p_seed * 5.0);
  val -= (grit - 0.5) * 0.10 * smoothstep(0.0, 0.5, s);
  float covIn = mix(smoothstep(0.30, 0.56, val), step(0.40, val), p_flat);
  float sil = mix(fillw(body, 0.55), fill(body), p_flat);
  float cov = covIn * sil;
  float lit = clamp(0.5 - 0.5 * slope, 0.0, 1.0);
  vec3 col = mix(c0, c2, 0.55 * (1.0 - smoothstep(0.0, 0.55, lit)));
  col = mix(col, c1, clamp(0.80 * smoothstep(0.38, 0.90, ridge) + 0.30 * dust, 0.0, 1.0));
  float shade = clamp(0.25 * (grit - 0.5) + 0.20 * (1.0 - crest), 0.0, 1.0);
  col = mix(col, c2, shade);
  return vec4(col, cov);
}`,
});

/** A silt apron on the seabed: an irregular pool with ripple arcs and scattered grains. */
export const seabedSilt = defineShape({
  name: 'seabed-silt',
  about: 'An irregular pool of settled silt on the ground with ripple arcs and coarse grains, shaded c0 at the edge to c1 inside with c2 glints.',
  params: { seed: 0, flat: 0, fray: 1 },
  glsl: `vec4 shape(vec2 uv) {
  float r = length(uv);
  float ang = atan(uv.y, uv.x + 1e-5);
  float n = fbm(uv * 2.2 + vec2(p_seed, 2.3));
  float edge = r - (0.86 + (0.09 * n + 0.05 * sin(ang * 5.0 + p_seed)) * p_fray);
  float nn = fbm(uv * vec2(2.6, 3.4) + vec2(p_seed * 0.7, 0.0));
  float rip = 0.5 + 0.5 * sin(r * 15.0 + nn * 5.0 + p_seed);
  float grain = vnoise(uv * 19.0 + p_seed * 3.0);
  vec3 col = mix(c0, c1, 0.15 + 0.32 * smoothstep(0.15, 0.80, r) + 0.12 * (nn - 0.5));
  col = mix(col, c2, 0.20 * smoothstep(0.62, 0.92, rip) * smoothstep(0.10, 0.60, r));
  col = mix(col, c1, 0.18 * smoothstep(0.68, 0.95, grain));
  float cov = mix(fillw(edge, 0.60) * (0.55 + 0.35 * nn), fill(edge), p_flat);
  return vec4(col, cov);
}`,
});
