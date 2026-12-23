import { defineShape } from '../core/define.ts';

/** A squared timber beam running along x: planed lit arris, wandering grain, a knot and sawn end grain. */
export const timberBeam = defineShape({
  name: 'timber-beam',
  about: 'A squared timber beam with growth lines, a knot and ringed end grain, laid along a long quad.',
  params: { wear: 0.6 },
  glsl: `vec4 shape(vec2 uv) {
  // Work in half-thickness units so the grain, outline and end caps stay even on long and short beams.
  float hx = 0.92 * ASPECT;
  float hy = 0.76;
  vec2 pt = vec2(uv.x * ASPECT, uv.y);
  vec2 q = abs(pt) - vec2(hx, hy) + 0.10;
  float d = length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - 0.10;

  float ph = PLAY * 6.2831853;
  // Growth lines wander along the beam and bend around a knot.
  float wander = 0.10 * sin(pt.x * 0.42 + ph) + 0.045 * sin(pt.x * 1.10 + 1.9 + ph * 0.7);
  float ky = mix(-0.22, 0.22, fract(PLAY * 7.31 + 0.4));
  float kx = mix(-0.55, 0.55, fract(PLAY * 4.13 + 0.17)) * hx;
  vec2 kd = vec2((pt.x - kx) * 0.34, pt.y - ky);
  float kr = length(kd);
  float grain = pt.y + wander + 0.22 * p_wear * (pt.y - ky) / (0.10 + kr * kr);
  float groove = 0.5 + 0.5 * sin(grain * 9.5 + 1.3 * sin(pt.x * 0.75 + ph));
  float streak = 0.5 + 0.5 * sin(grain * 24.0 + 0.6 * sin(pt.x * 1.8 + ph * 1.3));
  float knot = 1.0 - smoothstep(0.07, 0.24, kr);
  float ring = 1.0 - smoothstep(0.035, 0.10, abs(kr - 0.30));

  // Light across the thickness: planed top face bright, the belly in shade.
  float face = smoothstep(-0.85, 0.85, uv.y);
  float topBand = smoothstep(0.12, 0.52, uv.y);
  float underBand = 1.0 - smoothstep(-0.72, -0.20, uv.y);
  float rim = 1.0 - smoothstep(-0.78, -0.60, uv.y);
  float shade = clamp(0.34 + 0.42 * face + 0.24 * streak - 0.20 * groove, 0.0, 1.0);
  vec3 wood = mix(c1, c0, 0.22 + 0.78 * shade);
  wood = mix(wood, c1 * 0.62, (1.0 - groove) * 0.50 * p_wear);
  wood = mix(wood, c1 * 0.46, max(knot * 0.85, ring * 0.70) * p_wear);
  wood = mix(wood, c2, topBand * (0.62 + 0.24 * streak));
  wood = mix(wood, c1 * 0.78, underBand * 0.62);
  wood = mix(wood, mix(c2, c1, 0.35), rim * 0.5);

  // Sawn end grain: growth rings on the cut ends of the timber.
  float cap = (1.0 - smoothstep(0.06, 0.17, hx - abs(pt.x)));
  vec2 ec = vec2((abs(pt.x) - (hx - 0.12)) * 0.55, pt.y - ky * 0.4);
  float er = length(ec);
  float ering = 0.5 + 0.5 * sin(er * 26.0 + 1.2 * sin(er * 7.0 + ph));
  vec3 capWood = mix(c2, mix(c0, c1, 0.4 + 0.45 * ering), 0.26 + 0.34 * face);
  wood = mix(wood, capWood, cap * 0.88);

  return vec4(inked(wood, d * 0.17), fillw(d, 0.26));
}`,
});
