import { defineShape } from '../core/index.ts';

// A slab of faceted ice that closes a doorway. Flames lick up from the threshold
// and open a melting arch from the base: melt grows the heat front, crack deepens
// the fracture seams, and heat widens the glowing rim left on the ice.
export const meltDoorway = defineShape({
  name: 'melt-doorway',
  about: 'A pane of faceted ice blocking a doorway that melts open from the base with a glowing rim.',
  params: { span: 0.63, aspect: 0.646, melt: 0, grain: 3.2, crack: 0.65, heat: 0.85 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 p = vec2(uv.x * p_aspect, uv.y);
  float border = max(abs(uv.x) - p_span / p_aspect, abs(uv.y) - 0.952);
  vec2 src = vec2(0.0, -1.0);
  float wob = (fbm(p * 3.1 + vec2(SEED * 11.0, -p_melt * 0.7)) - 0.47) * 0.30
    + (fbm(p * 7.5 + vec2(SEED * 17.0, -p_melt * 1.1)) - 0.47) * 0.12;
  float front = length(vec2(p.x, (p.y - src.y) * 0.74)) + wob - p_melt * 1.95;
  float d = max(border, -front);
  float ice = step(0.0, front);
  // Crystalline blocks, warped off any regular grid, and their beveled edges.
  vec2 warp = vec2(fbm(p * 2.3 + vec2(SEED * 13.0, 5.1)), fbm(p * 2.3 + vec2(9.4, SEED * 13.0)));
  vec2 wp = rot2(0.42) * p + 0.16 * (warp - 0.47);
  vec2 g = wp * vec2(p_grain * 1.45, p_grain * 0.92) + vec2(SEED * 9.0, 0.0);
  vec2 gi = floor(g);
  vec2 gf = fract(g);
  float id = hash21(gi);
  float check = abs(step(0.5, gf.x) - step(0.5, gf.y));
  float edge = min(min(gf.x, 1.0 - gf.x), min(gf.y, 1.0 - gf.y));
  float bevel = (1.0 - smoothstep(0.004, 0.085, edge));
  float frost = fbm(p * 4.4 + vec2(SEED * 5.0, 2.3));
  float tone = clamp(0.20 + 0.40 * id + 0.20 * check + 0.32 * (frost - 0.47), 0.0, 1.0);
  vec3 rgb = mix(c1, c0, tone);
  rgb = mix(rgb, c2, 0.65 * bevel * (0.45 + 0.55 * id));
  // Melt runnels running down the face.
  float runnel = smoothstep(0.56, 0.86, fbm(vec2(p.x * 8.0, p.y * 1.1) + vec2(SEED * 7.0, 0.0)));
  rgb = mix(rgb, c2, 0.26 * runnel * (0.35 + 0.65 * p_crack));
  // Fracture seams reach ahead of the heat front.
  float fiss = fbm(p * p_grain * 1.35 + vec2(SEED * 23.0, 4.0));
  float seam = (1.0 - smoothstep(0.008, 0.052, abs(fiss - 0.5)));
  float nearHeat = (1.0 - smoothstep(0.0, 0.9, front));
  rgb = mix(rgb, c1, 0.62 * seam * p_crack);
  rgb = mix(rgb, c0, 0.70 * seam * p_crack * nearHeat);
  // A hot rim on the ice beside the melting edge, with a wet cooled edge at the hole.
  float rimW = max(0.05, 0.22 * p_heat);
  float rim = smoothstep(rimW, 0.012, front) * ice;
  rgb = mix(rgb, c0, 0.88 * rim);
  rgb = mix(rgb, c2, 0.55 * (1.0 - smoothstep(0.0, 0.05, front)) * ice);
  return vec4(inked(rgb, d), fillw(d, 0.55));
}`,
});

// One licking tongue of fire, rooted near the bottom of its quad and pointed at
// the top. Everything fades well inside the quad so it never clips at the edge.
export const meltFlame = defineShape({
  name: 'melt-flame',
  about: 'One tongue of fire with a hot core and a flickering tip, rooted at the bottom of its quad.',
  params: { width: 0.42, sway: 0.8, speed: 1 },
  glsl: `vec4 shape(vec2 uv) {
  float t = clamp((uv.y + 0.80) / 1.60, 0.0, 1.2);
  float phase = T * p_speed * 6.2831853 + SEED * 6.2831853;
  float bend = p_sway * (0.22 * sin(phase - 5.2 * t) + 0.09 * sin(2.0 * phase - 8.4 * t)) * pow(max(0.0, t), 1.15);
  float x = uv.x - bend;
  float foot = smoothstep(0.0, 0.14, t);
  float prof = sqrt(foot) * pow(max(0.0, 1.0 - t), 1.0) * 1.16;
  float n = fbm(vec2(uv.x * 4.2 + SEED * 23.0, t * 3.4 - phase * 0.55));
  float hw = p_width * (0.72 + 0.5 * n) * prof;
  float d = abs(x) - hw;
  float core = clamp((hw - abs(x)) / max(0.03, hw), 0.0, 1.0);
  float heat = core * 0.9 + (1.0 - t) * 0.35 + (n - 0.47) * 0.45;
  d = max(d, max(abs(uv.x) - 0.80, abs(uv.y) - 0.80));
  float s = 0.03 + 0.16 * EDGE;
  vec3 rgb = mix(c2, c1, smoothstep(0.14 - s, 0.14 + s, heat));
  rgb = mix(rgb, c0 * 1.2 + c1 * 0.22, smoothstep(0.56 - s, 0.56 + s, heat));
  float alpha = max(fillw(d, 0.45), EDGE * 0.35 * halo(max(d, 0.0), 0.08));
  return vec4(inked(rgb, d), alpha);
}`,
});
