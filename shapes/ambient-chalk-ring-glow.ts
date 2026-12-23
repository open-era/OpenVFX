import { defineShape } from '../core/define.ts';

// The traced ring: a hand-drawn circle of dry chalk, with a fresh chalk tip and the whole line lighting up when closed.
export const chalkCircle = defineShape({
  name: 'chalk-circle',
  about: 'A ragged chalk ring traced around a slightly crooked circle, with grain, a dry side streak, a fresh tip and a lit seal.',
  params: { ring: 0.62, width: 0.15, grain: 1, seed: 1, start: 0.68, draw: 1, fresh: 0, lit: 0, wear: -0.1 },
  glsl: `vec4 shape(vec2 uv) {
  float R = p_ring;
  float r = length(uv);
  float ang = atan(uv.y, uv.x);
  float drift = vnoise(uv * 3.4 + vec2(p_seed, p_seed * 0.7)) - 0.5;
  float sway = 0.013 * sin(3.0 * ang + p_seed);
  float rr = r - R * (1.0 + 0.036 * drift + sway);
  float h = 0.5 * p_width * R;
  vec2 paper = uv * 25.0 + vec2(p_seed * 3.7, p_seed * 1.3);
  float tooth = vnoise(paper);
  float grit = hash21(floor(paper * 2.0 + 3.0));
  float porous = 0.52 * tooth + 0.48 * grit;
  float rough = p_grain * h * (0.9 * (tooth - 0.5) + 0.62 * (grit - 0.5));
  float body = abs(rr) - h + rough;
  // A thinner dry drag runs along one side in broken patches.
  float drag2 = abs(rr + 1.55 * h + 0.25 * h * drift) - 0.21 * h + 0.85 * rough;
  float broken = smoothstep(0.32, 0.5, vnoise(uv * 8.0 + p_seed * 4.0));
  drag2 += (1.0 - broken) * 0.24;
  float d = min(body, drag2);
  // The stroke runs counter-clockwise from p_start; head and tail are cut raggedly.
  float ua = fract((ang - p_start) / 6.2831853 + 1.0);
  float headCut = (ua - p_draw) * 6.2831853 * R + rough * 1.2;
  float tailCut = -ua * 6.2831853 * R + rough * 1.2;
  d = max(d, max(headCut, tailCut));
  // Chalk crumbles away along its porous surface at the end.
  float eaten = p_wear * 1.6 - (0.58 * porous + 0.42 * (0.5 + drift) + 0.18);
  d = max(d, 0.2 * eaten);
  // Freshness behind the head, wrapping around the seam so the closing tip lights both ends.
  float dh = abs(fract(p_draw - ua + 0.5) - 0.5);
  float hotTip = p_fresh * exp(-dh * 6.2831853 * R * 13.0);
  float side = clamp(rr / max(h, 1e-4), -1.2, 1.2);
  vec3 chalk = mix(c1, c0, smoothstep(-0.35, 0.75, side));
  float fleck = smoothstep(0.5, 0.94, porous + 0.3 * side);
  chalk = mix(chalk, c2, 0.66 * fleck);
  chalk = mix(chalk, c2, 0.24 * p_lit);
  chalk = mix(chalk, c2, 0.88 * hotTip);
  chalk = mix(chalk, c2, p_lit * 0.5 * (1.0 - smoothstep(0.1, 0.9, abs(rr) / max(h, 1e-4))));
  return vec4(inked(chalk, d * 6.0), fillw(d, 0.09));
}`,
});

// The light the completed ring gives off: a hot band over the chalk plus a soft halo in soft styles and a wider rim in flat ones.
export const chalkHalo = defineShape({
  name: 'chalk-halo',
  about: 'The glow of a lit chalk ring: a hot wobbly band over the line, a soft halo in soft styles and a wider bright rim in flat ones.',
  params: { ring: 0.62, width: 0.15, seed: 1, bloom: 1 },
  glsl: `vec4 shape(vec2 uv) {
  float R = p_ring;
  float r = length(uv);
  float ang = atan(uv.y, uv.x);
  float drift = vnoise(uv * 3.4 + vec2(p_seed, p_seed * 0.7)) - 0.5;
  float sway = 0.013 * sin(3.0 * ang + p_seed);
  float rr = r - R * (1.0 + 0.036 * drift + sway);
  float h = 0.5 * p_width * R * (0.42 + 0.1 * p_bloom);
  vec2 paper = uv * 25.0 + vec2(p_seed * 3.7, p_seed * 1.3);
  float tooth = vnoise(paper);
  float grit = hash21(floor(paper * 2.0 + 3.0));
  float rough = h * (0.55 * (tooth - 0.5) + 0.38 * (grit - 0.5));
  float d = abs(rr) - h + rough;
  float core = clamp(1.0 - abs(rr) / max(h * 1.5, 1e-4), 0.0, 1.0);
  vec3 rgb = mix(c0, c1, core);
  rgb = mix(rgb, c1, 0.4 * smoothstep(0.45, 0.9, 0.52 * tooth + 0.48 * grit));
  float reach = 0.07 + 0.11 * p_bloom;
  float soft = smoothstep(0.2, 0.6, EDGE) * 0.9 * p_bloom * halo(max(d, 0.0), reach) * (1.0 - smoothstep(0.82, 1.0, r));
  float cover = fillw(d, 0.1);
  // The soft bloom outside the chord falls to the deep secondary shade, so the whole ring paints all three roles.
  vec3 haloCol = mix(c2, rgb, smoothstep(0.0, 0.45, cover));
  return vec4(haloCol, max(cover, soft));
}`,
});

// The ring of light that runs outward from the seam when the ends meet.
export const chalkEcho = defineShape({
  name: 'chalk-echo',
  about: 'A thin bright ring that runs outward from a completed circle and closes.',
  params: { radius: 0.62, width: 0.05 },
  glsl: `vec4 shape(vec2 uv) {
  float r = length(uv);
  float d = abs(r - p_radius) - p_width * 0.5;
  float core = clamp(1.0 - abs(r - p_radius) / max(p_width * 0.7, 1e-4), 0.0, 1.0);
  float a = max(fillw(d, 0.08), smoothstep(0.2, 0.6, EDGE) * 0.55 * halo(max(d, 0.0), p_width * 1.5 + 0.02));
  return vec4(mix(c0, c1, core), a);
}`,
});
