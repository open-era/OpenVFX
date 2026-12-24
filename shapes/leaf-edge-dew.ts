import { defineShape } from '../core/define.ts';

// Geometry of the leaf blade, shared so the margin beads, the margin ribbon and the drawn blade line up exactly.
// All of it is in units of the blade quad: uv.x in [-1, 1] across the half-width, uv.y in [-1, 1] up the half-height.
// The effect imports these numbers and passes the axis numbers to leafBlade as parameters; keep them in step.
export const LEAF_NORM = 0.72;
export const LEAF_POW_T = 0.78;
export const LEAF_POW_S = 0.85;
export const LEAF_AXIS_A = 0.06;
export const LEAF_AXIS_B = 0.03;
export const LEAF_WAVE = 0.05;
export const LEAF_LOBES = 5.5;
/** Vertical share of the blade quad the leaf fills: 0.88 leaves a margin above the tip and below the base. */
export const LEAF_YFIT = 0.88;

/** Half-width of the blade outline at t (0 base, 1 tip), in uv.x units before the margin undulation. */
export function leafProfile(t: number): number {
  const s = Math.sin(Math.PI * Math.pow(Math.max(t, 1e-4), LEAF_POW_T));
  return Math.pow(Math.max(s, 0), LEAF_POW_S);
}

/** Bent centre line of the blade at t, in uv.x units. */
export function leafAxis(t: number): number {
  return LEAF_AXIS_A * Math.sin(Math.PI * t) + LEAF_AXIS_B * t * t;
}

/** Signed half-width of the blade at t, in uv.x units, with the gentle margin undulation. */
export function leafEdge(t: number): number {
  const wave = 1 + LEAF_WAVE * Math.sin(2 * Math.PI * LEAF_LOBES * t + 0.55) * Math.sin(Math.PI * t);
  return LEAF_NORM * leafProfile(t) * wave;
}

/** Whole leaf blade: pointed tip, gentle bend, lit inner blade, midrib, sweeping veins and a wet rim sheen. */
export const leafBlade = defineShape({
  name: 'leaf-edge-blade',
  about: 'A pointed leaf blade standing upright, lit along its inner blade, with a midrib, side veins and a wet bright rim. c0 body, c1 inner blade and midrib, c2 veins and rim sheen.',
  params: {
    norm: LEAF_NORM, powT: LEAF_POW_T, powS: LEAF_POW_S, yfit: LEAF_YFIT,
    axisA: LEAF_AXIS_A, axisB: LEAF_AXIS_B, wave: LEAF_WAVE, lobes: LEAF_LOBES, veins: 7,
  },
  glsl: `vec4 shape(vec2 uv) {
  float t = clamp(uv.y * 0.5 / p_yfit + 0.5, 0.0, 1.0);
  float prof = pow(max(sin(3.14159265 * pow(max(t, 1e-4), p_powT)), 0.0), p_powS);
  float wave = 1.0 + p_wave * sin(6.2831853 * p_lobes * t + 0.55) * sin(3.14159265 * t);
  float b = p_norm * prof * wave;
  float ax = p_axisA * sin(3.14159265 * t) + p_axisB * t * t;
  float x = uv.x - ax;
  float d = (abs(x) - b) * ASPECT;
  float body = fill(d);
  float xr = clamp(abs(x) / max(b, 1e-3), 0.0, 1.0);
  // inner blade brighter, margins deeper so beads along the rim read against it
  vec3 col = mix(c1, c0, smoothstep(0.05, 0.62, xr));
  // midrib
  float mid = abs(x) * ASPECT;
  float rib = stroke(mid, 0.016 + 0.012 * (1.0 - t));
  col = mix(col, c0, rib * 0.75);
  // side veins sweeping up and out from the midrib
  float sv = fract(t * p_veins - xr * 0.42 + 0.5);
  float vd = abs(sv - 0.5);
  float ve = 1.0 - smoothstep(0.0, 0.105, vd);
  float vf = smoothstep(0.04, 0.24, xr) * (1.0 - smoothstep(0.80, 1.0, xr)) * (1.0 - smoothstep(0.84, 1.0, t));
  col = mix(col, c2, ve * vf * 0.5);
  // wet rim sheen along both margins
  float rim = smoothstep(0.78, 1.0, xr) * (1.0 - smoothstep(0.985, 1.02, xr));
  col = mix(col, c2, rim * 0.55);
  vec3 fin = mix(col, inked(col, d), body);
  float bloom = EDGE * 0.15 * halo(max(d, 0.0), 0.08) * smoothstep(0.02, 0.28, t) * (1.0 - smoothstep(0.94, 1.0, t));
  return vec4(fin, max(body, bloom));
}`,
});

/** A glossy dew bead with a refraction crescent, specular highlight and a twinkling four-point star gleam. */
export const dewBead = defineShape({
  name: 'leaf-edge-bead',
  about: 'A glassy dew bead: shaded body, refracted light crescent, upper-left specular highlight and a four-point star gleam whose strength is the glint parameter. c0 body, c1 shade, c2 highlight and star.',
  params: { radius: 0.52, glint: 0.7 },
  glsl: `vec4 shape(vec2 uv) {
  float R = max(p_radius, 0.08);
  float r = length(uv);
  float d = r - R;
  float body = fill(d);
  vec2 n = uv / R;
  float ln = clamp(length(n), 0.0, 1.0);
  float lit = clamp(0.5 + 0.5 * dot(n, vec2(-0.58, 0.62)), 0.0, 1.0);
  vec3 col = mix(c1, c0, smoothstep(0.08, 0.92, lit));
  // glassy crescent of refracted light low on the bead
  float cres = smoothstep(0.42, 0.96, ln) * smoothstep(0.05, 0.85, 0.5 - 0.5 * dot(n, vec2(-0.55, 0.55)));
  col = mix(col, c2, cres * 0.5);
  // thick darker rim along the upper-left shoulder
  float shade = smoothstep(0.72, 1.0, ln) * smoothstep(0.25, 0.9, 0.5 + 0.5 * dot(n, vec2(-0.62, 0.52)));
  col = mix(col, c1, shade * 0.55);
  // specular highlight
  float spec = 1.0 - smoothstep(0.0, 0.30, length(n - vec2(-0.38, 0.42)));
  col = mix(col, c2, spec * 0.95);
  // small inner glint, lower right
  float gl = 1.0 - smoothstep(0.0, 0.14, length(n - vec2(0.42, -0.38)));
  col = mix(col, c2, gl * 0.45);
  // twinkling four-point star gleam
  float gc = clamp(max(p_glint, 0.0), 0.0, 1.2);
  vec2 q = uv - vec2(-0.38, 0.42) * R;
  float L = R * (0.55 + 0.80 * gc);
  float w = R * (0.17 + 0.07 * min(gc, 1.0));
  float sx = 1.0 - abs(q.x) / max(L, 1e-3) - abs(q.y) / max(w, 1e-3);
  float sy = 1.0 - abs(q.y) / max(L, 1e-3) - abs(q.x) / max(w, 1e-3);
  float star = smoothstep(0.0, 0.55, max(sx, sy)) * gc;
  vec3 outC = mix(col, c2, clamp(star * 1.5, 0.0, 1.0));
  vec3 fin = mix(outC, inked(outC, d), body);
  float a = max(body, clamp(star, 0.0, 1.0));
  a = max(a, EDGE * 0.28 * halo(max(d, 0.0), R * 0.7) * (0.3 + 0.7 * min(gc, 1.0)));
  return vec4(fin, a);
}`,
});
