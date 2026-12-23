// Shapes for footstep.hurling-ball-hop: the shaded ball used where a host draws the 2D fallback, the ground
// scuff each running footfall leaves on turf, and the low dust ring kicked out where the ball touches down.
// Every colour comes from c0, c1 and c2 so themes, elements and game recolours reach all of them.
import { defineShape } from '../core/define.ts';

/** A leather ball seen as a shaded sphere: c1 shade, c0 lit body, c2 raised seams and sheen. */
export const hurledBall = defineShape({
  name: 'hurled-ball',
  about: 'A round leather ball shaded from c1 on its lower right to c0 on its lit upper left, crossed by c2 seams that turn with the seam angle.',
  params: { radius: 0.86, seam: 0, seamWidth: 0.085, gloss: 0.7 },
  glsl: `vec4 shape(vec2 uv) {
  float R = max(p_radius, 0.16);
  vec2 q = uv / R;
  float rr = length(q);
  float edge = (rr - 1.0) * R;
  float cov = fill(edge);
  if (cov <= 0.002) return vec4(0.0);
  float nz = sqrt(max(1.0 - rr * rr, 0.0));
  vec3 n = vec3(q.x, q.y, nz);
  vec3 L = normalize(vec3(-0.45, 0.58, 0.68));
  float diff = clamp(dot(n, L), 0.0, 1.0);
  vec3 col = mix(c1, c0, 0.10 + 0.90 * smoothstep(0.04, 0.92, diff));
  float ca = cos(p_seam), sa = sin(p_seam);
  vec2 rq = vec2(q.x * ca + q.y * sa, q.y * ca - q.x * sa);
  float span = sqrt(max(1.0 - rq.y * rq.y, 0.0));
  float sd = min(abs(abs(rq.x) - 0.72 * span), abs(rq.x));
  float seam = 1.0 - smoothstep(p_seamWidth * 0.35, p_seamWidth, sd);
  seam *= step(rr, 1.0);
  col = mix(col, c2, seam * 0.9);
  float spec = pow(diff, 18.0) * p_gloss;
  col = mix(col, c2, spec * 0.32 * (1.0 - seam));
  col = mix(col, c1, smoothstep(0.6, 1.0, rr) * 0.35);
  col = inked(clamp(col, 0.0, 1.0), edge);
  return vec4(col, cov);
}`,
});

/** A ragged ground smear of kicked turf and dust lying behind a running foot, with its heavy end toward +x. */
export const turfScuff = defineShape({
  name: 'turf-scuff',
  about: 'A torn oval skid of dust and turf pressed onto the floor behind a footfall, ragged at its trailing -x tail.',
  params: { press: 1, length: 0.62, width: 0.3, streak: 0.5 },
  thin: '',
  glsl: `vec4 shape(vec2 uv) {
  float sc = clamp(p_press, 0.0, 1.25);
  if (sc <= 0.005) return vec4(0.0);
  float edgeFade = (1.0 - smoothstep(0.78, 0.99, max(abs(uv.x), abs(uv.y))));
  float L = max(p_length, 0.15);
  float W = max(p_width, 0.08);
  vec2 q = (uv - vec2(-0.18, 0.0)) / vec2(L * sc, W * sc);
  float rr = length(q);
  float n = vnoise(vec2(uv.x * 5.0 + PLAY * 7.0, uv.y * 8.0 + PLAY * 3.0)) - 0.5;
  float span = min(L * sc, W * sc) * 0.62;
  float d = (rr - 0.84 + n * clamp(p_streak, 0.0, 1.5) * 0.42) * span;
  float cov = fill(d) * edgeFade;
  if (cov <= 0.002) return vec4(0.0);
  float heel = smoothstep(-1.0, 0.9, q.x);
  vec3 col = mix(c1, c0, 0.22 + 0.78 * heel);
  float streak = vnoise(vec2(q.x * 2.2 + PLAY * 11.0, q.y * 9.0)) - 0.5;
  col = mix(col, c2, clamp(streak * 1.6, 0.0, 1.0) * 0.34);
  col = inked(clamp(col, 0.0, 1.0), d);
  return vec4(col, cov);
}`,
});

/** A low ground burst of dust and turf thrown out radially where the ball lands. */
export const turfBurst = defineShape({
  name: 'turf-burst',
  about: 'A ragged ring of landing dust with a brighter c0 core, c1 body and c2 grit flecks on the floor.',
  params: { radius: 0.6, width: 0.34, grit: 0.6, scatter: 0.5 },
  thin: '',
  glsl: `vec4 shape(vec2 uv) {
  float r = length(uv);
  float a = atan(uv.y, uv.x);
  float ringR = max(p_radius, 0.08);
  float w = max(p_width, 0.03);
  float wob = vnoise(vec2(cos(a) * 3.2 + PLAY * 12.0, sin(a) * 3.2 + PLAY * 4.0)) - 0.5;
  float wob2 = vnoise(vec2(cos(a) * 7.0 + PLAY * 19.0, sin(a) * 7.0 + PLAY * 6.0)) - 0.5;
  float sc = clamp(p_scatter, 0.0, 1.2);
  float rr = r - ringR * (1.0 + wob * 0.3 * sc);
  float d = abs(rr) - w * (0.5 + 0.35 * wob2);
  float cov = fill(d);
  if (cov <= 0.002) return vec4(0.0);
  float core = 1.0 - smoothstep(w * 0.1, w * 0.55, abs(rr));
  float rays = smoothstep(0.15, 0.7, vnoise(vec2(a * 6.0 + PLAY * 19.0, r * 5.0)));
  vec3 col = mix(c1, c0, core * 0.9);
  col = mix(col, c2, core * rays * clamp(p_grit, 0.0, 1.2) * 0.8);
  col = inked(clamp(col, 0.0, 1.0), d);
  return vec4(col, cov);
}`,
});
