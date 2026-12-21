import { defineShape } from '../core/define.ts';

/** A patch of star-shaped reflections cast on the floor around one ice cube, laid flat on the ground. */
export const starCast = defineShape({
  name: 'star-cast',
  about: 'A ground patch of spiked star reflections around a cube: long rays, hot cores and a soft bloom.',
  params: { n: 4, base: 0, near: 0.35, far: 0.68, star: 0.2, phase: 0, spikes: 4, tw: 1, calm: 1, turn: 0 },
  glsl: `vec4 shape(vec2 uv) {
  vec3 col = vec3(0.0);
  float alpha = 0.0;
  float pk = p_phase;
  for (int j = 0; j < 8; j++) {
    if (float(j) < p_n) {
      float fj = p_base + float(j);
      float fr = fract(0.37 + fj * 0.6180339 + pk * 0.117);
      float fa = fract(0.21 + fj * 0.7548777 + pk * 0.083);
      float ang = pk + fj * 2.3999632 + 0.26 * sin(fj * 1.31 + pk * 2.0);
      float dist = mix(p_near, p_far, fr);
      vec2 center = vec2(cos(ang), sin(ang)) * dist;
      float twk = 0.5 + 0.5 * sin(6.2831853 * (p_tw * U + fract(pk * 0.371 + fj * 0.213)));
      float live = mix(0.88, 0.55 + 0.45 * twk, p_calm);
      float rad = max(p_star * (0.82 + 0.45 * fa) * (0.74 + 0.26 * live), 1e-4);
      vec2 d = (uv - center) / rad;
      // Lay the rays on a gentle turning diagonal so each star keeps its own glint.
      float ra = p_turn + fj * 0.63 + 0.24 * sin(fj * 0.9 + 6.2831853 * U);
      float ca = cos(ra), sa = sin(ra);
      vec2 lp = vec2(d.x * ca + d.y * sa, -d.x * sa + d.y * ca);
      float r = length(lp);
      float la = atan(lp.y, lp.x);
      float lobe = max(cos(la * p_spikes), 0.0);
      float edge = 0.95 * (0.16 + 0.84 * pow(lobe, 2.8));
      float sd = r - edge;
      float cov = fillw(sd, 0.3);
      float bloom = EDGE * 0.62 * halo(max(sd, 0.0), 0.34) * live;
      float ak = max(cov, bloom);
      float k = clamp(r / 0.95, 0.0, 1.0);
      vec3 sc = mix(c2, c1, smoothstep(0.02, 0.26, k));
      sc = mix(sc, c0, smoothstep(0.5, 0.92, k));
      sc = mix(sc, c2, (1.0 - smoothstep(0.0, 0.3, k)) * 0.85 * live);
      col = mix(col, inked(sc, sd), clamp(ak, 0.0, 1.0));
      alpha = max(alpha, ak);
    }
  }
  return vec4(col, alpha);
}`,
});

/** Tiny four-point glints twinkling in place across a patch of floor. */
export const glintDust = defineShape({
  name: 'glint-dust',
  about: 'Small spiked glints twinkling in place on a grid across a patch of ground.',
  params: { grid: 6, amount: 0.5, size: 0.85, tw: 1, calm: 1, phase: 0 },
  glsl: `vec4 shape(vec2 uv) {
  vec3 col = vec3(0.0);
  float alpha = 0.0;
  vec2 p = uv * 0.5 + 0.5;
  float g = max(p_grid, 1.0);
  vec2 cell = floor(p * g);
  float cs = 1.0 / g;
  for (int cy = -1; cy <= 1; cy++) {
    for (int cx = -1; cx <= 1; cx++) {
      vec2 id = cell + vec2(float(cx), float(cy));
      float pick = hash21(id + vec2(3.1, 7.7) + p_phase);
      float picked = step(1.0 - p_amount, pick);
      vec2 jit = vec2(hash21(id + vec2(1.3, 4.1)), hash21(id + vec2(8.7, 2.3)));
      vec2 gc = (id + 0.25 + 0.5 * jit) * cs;
      vec2 dp = (p - gc) * 2.0;
      float ph = hash21(id + vec2(5.9, 0.3) + p_phase);
      float twk = 0.5 + 0.5 * sin(6.2831853 * (p_tw * U + ph));
      float live = mix(0.88, 0.5 + 0.5 * twk, p_calm);
      float rad = (2.0 / g) * (0.1 + 0.14 * p_size) * (0.72 + 0.38 * hash21(id + vec2(2.7, 9.1))) * (0.62 + 0.38 * live);
      float rr = length(dp) / max(rad, 1e-4);
      float la = atan(dp.y, dp.x);
      float lobe = max(cos(la * 4.0), 0.0);
      float edge = 0.9 * (0.28 + 0.72 * pow(lobe, 2.2));
      float cov = picked * fillw(rr - edge, 0.35) * (0.4 + 0.6 * live);
      vec3 sc = mix(c2, c1, smoothstep(0.0, 0.45, rr));
      sc = mix(sc, c0, smoothstep(0.5, 0.95, rr));
      col = mix(col, inked(sc, rr - edge), cov);
      alpha = max(alpha, cov);
    }
  }
  return vec4(col, alpha);
}`,
});

/** A soft pool of refracted light on the floor with a faint four-ray caustic across its centre. */
export const icePool = defineShape({
  name: 'ice-pool',
  about: 'A soft pool of refracted light on the floor, bright at the heart with a four-ray caustic sparkle.',
  params: { reach: 0.86, rays: 0.72, lobes: 4 },
  glsl: `vec4 shape(vec2 uv) {
  float r = length(uv);
  float a = atan(uv.y, uv.x);
  float k = clamp(r / max(p_reach, 0.01), 0.0, 1.0);
  float lobe = pow(max(cos(a * p_lobes), 0.0), 3.0);
  float arm = p_rays * lobe * (1.0 - smoothstep(0.05, 0.95, k));
  vec3 col = mix(c1, c0, smoothstep(0.05, 0.92, k));
  col = mix(col, c2, clamp(arm, 0.0, 1.0) * 0.55);
  col = mix(col, c2, (1.0 - smoothstep(0.0, 0.3, k)) * 0.5);
  float body = r - p_reach;
  float alpha = max(fill(body), EDGE * 0.45 * halo(max(body, 0.0), 0.22));
  return vec4(col, alpha);
}`,
});

/** A faceted ice block seen from a corner: a bright diamond cap over two shaded walls. Used as the 2D fallback of the cube meshes. */
export const iceBlock = defineShape({
  name: 'ice-block',
  about: 'A faceted ice block from a corner: a bright diamond cap, two shaded walls, frosted bevels and inner frost veins.',
  params: { bevel: 0.09, gleam: 0.6, frost: 0.5 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 p = uv;
  float ax = abs(p.x);
  // Pointy-top hexagon hull of the cube silhouette.
  float hull = max(ax - 0.735, max(abs(0.5 * p.x + 0.8660254 * p.y), abs(-0.5 * p.x + 0.8660254 * p.y)) - 0.735);
  // Diamond cap above the two side walls, meeting at the front ridge through the centre.
  float cap = p.y - 0.578 * ax;
  vec3 cTop = mix(c0, c2, 0.42 + 0.22 * p.y);
  vec3 cLeft = mix(c1, c0, 0.34);
  vec3 cRight = mix(c1, c0, 0.10);
  vec3 face = cap > 0.0 ? cTop : (p.x < 0.0 ? cLeft : cRight);
  // A diagonal facet plane catches light across the faces.
  float stripe = fract(p.x * 1.4 + p.y * 1.9 + 0.25 + PLAY * 0.6);
  face = mix(face, c2, 0.2 * step(0.58, stripe));
  // Frosted bevel along every edge.
  float edge = 1.0 - smoothstep(-p_bevel, 0.0, hull);
  face = mix(face, mix(c2, c0, 0.35), 0.62 * edge);
  // Inner frost veins.
  float vx = fract(p.x * 2.3 + p.y * 0.8 + PLAY * 0.9);
  float vy = fract(p.y * 2.7 - p.x * 1.1 + PLAY * 0.4);
  float vein = max(fillw(abs(vx - 0.5) - 0.03, 0.08), fillw(abs(vy - 0.5) - 0.025, 0.07));
  vein *= fillw(hull + p_bevel * 1.8, 0.2);
  face = mix(face, mix(c0, c2, 0.4), 0.42 * p_frost * vein);
  // Upper corner gleam.
  float gl = smoothstep(0.55, 0.95, p_gleam) * fillw(length(p - vec2(-0.18, 0.62)) - 0.2, 0.2);
  face = mix(face, c2, 0.35 * gl * p_gleam);
  return vec4(face, fillw(hull, 0.2));
}`,
});
