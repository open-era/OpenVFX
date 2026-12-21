// Shapes for nature.peeling-husk-core: a splitting husk pod, the glowing core inside it and its flare of rays.
import { defineShape } from '../core/define.ts';

/**
 * An egg-shaped husk split down the middle into two halves that swing open around a low hinge and shift apart.
 * c0 is the outer shell plate, c1 its grooves and shaded flank, c2 the hot light leaking along the inner seam lip.
 */
export const huskPod = defineShape({
  name: 'husk-pod',
  about: 'A ribbed egg-shaped husk split into two halves that peel open outward around a low hinge.',
  params: {
    width: 0.33,
    height: 0.5,
    open: 0,
    crack: 0.6,
    ribs: 5,
    spread: 0.08,
    bloom: 1,
  },
  thin: 'width',
  glsl: `vec4 shape(vec2 uv) {
  vec2 q = vec2(abs(uv.x), uv.y);
  float w = max(p_width, 0.08);
  float hh = max(p_height, 0.12);
  float pivotY = -hh * 0.85;
  float ang = p_open;
  float cs = cos(ang);
  float sn = sin(ang);
  vec2 rel = vec2(q.x - p_spread * p_open, q.y - pivotY);
  vec2 p = vec2(rel.x * cs + rel.y * sn, -rel.x * sn + rel.y * cs);
  p.y += pivotY;

  // Egg profile: fuller near the base, narrower toward the crown.
  float yn = clamp(p.y / hh, -1.15, 1.15);
  float egg = 1.0 - 0.18 * yn;
  vec2 e = vec2(p.x / (w * egg), p.y / hh);
  float dEgg = (length(e) - 1.0) * min(w, hh) * 0.85;
  float dInner = 0.024 - p.x;
  float dShell = max(dEgg, dInner);

  float solid = fill(dShell);

  // Ribbed shell plate with a fine longitudinal grain.
  float ridge = 0.5 + 0.5 * sin(yn * p_ribs * 3.14159 + p.x * 2.2);
  float groove = smoothstep(0.72, 0.98, ridge);
  float flank = smoothstep(0.02, w * 0.95, p.x);
  float grain = 0.5 + 0.5 * sin(yn * 26.0 + p.x * 3.0 + PLAY * 6.2831853);
  vec3 plate = mix(c0, c1, clamp(0.08 + 0.42 * groove + 0.36 * flank + 0.08 * grain, 0.0, 1.0));

  // Hot light leaking along the freshly parted inner lip.
  float crack = clamp(p_crack, 0.0, 1.0);
  float lipW = 0.075 + 0.11 * crack;
  float lip = (1.0 - smoothstep(0.0, lipW, p.x - 0.024)) * crack;
  vec3 col = mix(plate, c2, clamp(lip * 0.95, 0.0, 1.0));

  float glowA = EDGE * p_bloom * 0.28 * halo(max(dShell, 0.0), 0.11) * (1.0 - smoothstep(0.84, 1.0, length(uv)));
  float cover = max(solid, glowA);
  vec3 ink = inked(col, dShell);
  vec3 glowCol = mix(c2, c0, 0.6);
  vec3 rgb = mix(glowCol, ink, clamp(solid / max(cover, 1e-4), 0.0, 1.0));
  return vec4(rgb, cover);
}`,
});

/**
 * The glowing core hidden inside the husk: a hot rippling orb with swirling surface bands and a soft halo.
 * c0 is the cool rim, c1 the warm middle and halo tint, c2 the white-hot heart and bright rim band.
 */
export const glowCore = defineShape({
  name: 'glow-core',
  about: 'A hot glowing orb with a rippled edge, swirling surface bands, a bright rim and a soft halo.',
  params: {
    radius: 0.62,
    pulse: 0,
    twist: 0,
    bloom: 1,
  },
  glsl: `vec4 shape(vec2 uv) {
  float r = length(uv);
  float a = atan(uv.y, uv.x) - p_twist * 6.2831853;
  float R = max(p_radius, 0.08);
  float wob = 1.0 + (0.03 + 0.022 * clamp(p_pulse, 0.0, 1.0)) * sin(a * 5.0 + PLAY * 6.2831853)
    + 0.024 * sin(a * 8.0 - T * 3.1);
  float rr = r / (R * wob);
  float d = (rr - 1.0) * R;

  float swirl = 0.5 + 0.5 * sin(a * 4.0 + rr * 5.0 - T * 2.3 + PLAY * 9.0);
  vec3 col = mix(c0, c1, 1.0 - smoothstep(0.5, 1.0, rr));
  float hot = 1.0 - smoothstep(0.0, 0.72, rr);
  col = mix(col, c2, clamp(hot * (0.62 + 0.3 * swirl) + 0.12 * swirl, 0.0, 1.0));
  float rim = smoothstep(0.8, 0.92, rr) * (1.0 - smoothstep(0.92, 1.0, rr));
  col = mix(col, mix(c1, c2, 0.35), rim * 0.5);

  float solid = fill(d);
  float haloA = EDGE * p_bloom * 0.7 * halo(max(d, 0.0), R * 0.8) * (1.0 - smoothstep(0.88, 1.0, r));
  float cover = max(solid, haloA);
  vec3 haloCol = mix(c0, c1, 0.5);
  vec3 rgb = mix(haloCol, inked(col, d), clamp(solid / max(cover, 1e-4), 0.0, 1.0));
  return vec4(rgb, cover);
}`,
});

/**
 * A ring of tapered light rays flaring around the core, varied in length ray by ray and slowly turning.
 * c0 is the hot ray base, c1 its cooler tip and the soft halo tint.
 */
export const huskRays = defineShape({
  name: 'husk-rays',
  about: 'Tapered light rays fanning out from the centre, each ray a slightly different length.',
  params: {
    rays: 10,
    length: 0.9,
    inner: 0.3,
    twist: 0,
    sharp: 2.1,
    bloom: 1,
  },
  thin: 'length',
  glsl: `vec4 shape(vec2 uv) {
  float r = length(uv);
  float ang = atan(uv.y, uv.x) - p_twist * 6.2831853;
  float n = max(floor(p_rays + 0.5), 1.0);
  float cell = 6.2831853 / n;
  float sector = (ang + cell * 0.5) / cell;
  float idx = mod(floor(sector), n);
  float local = abs(fract(sector) - 0.5) * 2.0;
  float vary = 0.64 + 0.36 * hash21(vec2(idx + 0.5, floor(PLAY * 53.0) + 1.0));
  float taper = pow(max(1.0 - local, 0.0), p_sharp);
  float inner = max(p_inner, 0.02);
  float reach = inner + max(p_length - inner, 0.0) * vary;
  float edge = inner + (reach - inner) * taper;
  float d = max(r - edge, inner - r);

  float solid = fillw(d, 0.35);
  float side = smoothstep(0.0, 0.5, 1.0 - local);
  float alive = step(0.004, reach - inner);
  float glowA = EDGE * p_bloom * 0.4 * halo(max(d, 0.0), 0.085) * side * alive
    * (1.0 - smoothstep(0.88, 1.0, r));
  float cover = max(solid, glowA);

  float t = clamp((r - inner) / max(reach - inner, 0.01), 0.0, 1.0);
  vec3 col = mix(c0, c1, t);
  vec3 rgb = mix(c1, col, clamp(solid / max(cover, 1e-4), 0.0, 1.0));
  return vec4(rgb, cover);
}`,
});
