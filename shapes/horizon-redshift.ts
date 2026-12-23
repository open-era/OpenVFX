// Shapes for a gravitational redshift at the edge of an event horizon:
// - horizonVoid: the dark curved void below the rim
// - horizonRim: the glowing rim line that hugs the top of that void
// - horizonAfterglow: the faint reddened afterglow lingering above the rim
// - infallLight: the glowing blob of light that sinks toward the rim, slowing, stretching and reddening
//
// All four read the same curved rim (y = apex - curve * x * x in the quad's own uv), so they always line up.
// Every colour comes from c0, c1 and c2 (roles from the effect), never a fixed colour.
// Flat themes (EDGE <= 0.2) draw solid paint with no soft halo so they never turn into a grey ghost or checker dither.
import { defineShape } from '../core/define.ts';

/** The dark void below the curved horizon rim. c0 and c1 tint it; set glow 0 so it darkens what lies behind. */
export const horizonVoid = defineShape({
  name: 'horizon-redshift-void',
  about: 'The dark curved shadow band just below an event horizon rim: c0/c1 darkened, deepest at the rim, fading before the quad edges.',
  params: {
    /** Rim curvature: how far the rim drops across the quad, in uv units. */
    curve: 0.55,
    /** Rim apex height in the quad's uv units; the rim passes through (0, apex). */
    apex: 0.18,
    /** How deep the dark shadow reaches below the rim, in uv units. */
    depth: 0.26,
  },
  glsl: `vec4 shape(vec2 uv) {
  float x = uv.x;
  float d = uv.y - (p_apex - p_curve * x * x);
  float side = (1.0 - smoothstep(0.8, 1.0, abs(x)));
  float t = clamp(-d / max(p_depth, 0.001), 0.0, 1.0);
  float sideF = side;
  vec3 col;
  if (EDGE <= 0.2) {
    sideF = step(0.5, side);
    col = mix(c1 * 0.28, c0 * 0.17, t);
  } else {
    col = mix(c1 * 0.2, c0 * 0.12, t);
  }
  float body = fillw(max(d, -d - p_depth), 0.3) * sideF;
  return vec4(col, body);
}`,
});

/** The glowing rim line along the top of the void, hottest at the apex and reddening with the redshift. */
export const horizonRim = defineShape({
  name: 'horizon-redshift-rim',
  about: 'A glowing curved rim line on the horizon: c0/c1 hot edge and c2 the reddened highlight, with a soft bloom in soft themes.',
  params: {
    curve: 0.55,
    apex: 0.18,
    /** Half-thickness of the rim line in uv units. */
    rim: 0.06,
    /** Strength of the soft bloom in soft themes. */
    width: 1,
    /** How strongly the rim reddens toward c2, 0..1. */
    shift: 0.65,
    /** Per-play phase offset for the gentle shimmer. */
    phase: 0,
  },
  glsl: `vec4 shape(vec2 uv) {
  float x = uv.x;
  float d = uv.y - (p_apex - p_curve * x * x);
  float heat = exp(-x * x * 1.6);
  float side = (1.0 - smoothstep(0.78, 1.0, abs(x)));
  float rimW = p_rim * (0.55 + 0.9 * heat);
  float shimmer = 0.9 + 0.1 * cos(6.2831853 * (U + p_phase));
  vec3 hotEdge = mix(mix(c1, c0, 0.55), c2, clamp(p_shift * (0.35 + 0.65 * heat), 0.0, 1.0));
  if (EDGE <= 0.2) {
    float line = stroke(d, rimW) * side;
    float core = stroke(d, rimW * 0.42) * side;
    vec3 fc = mix(hotEdge, c0, core * 0.45 * (1.0 - 0.55 * p_shift));
    return vec4(fc, line);
  }
  float rimD = max(abs(d) - rimW, 0.0);
  float line = stroke(d, rimW) * side;
  float bloom = EDGE * 0.7 * p_width * halo(rimD, rimW * 2.4 + 0.07) * (0.35 + 0.65 * heat) * side;
  float a = clamp(max(line, bloom) * shimmer, 0.0, 1.0);
  vec3 col = mix(hotEdge * 0.72, mix(c0, c2, 0.32 * p_shift), clamp(line / max(a, 0.001), 0.0, 1.0));
  return vec4(col, a);
}`,
});

/** The faint lingering afterglow band that hangs above the rim after the light has sunk. */
export const horizonAfterglow = defineShape({
  name: 'horizon-redshift-afterglow',
  about: 'A soft band of lingering afterglow above the horizon rim: c2 at the rim, c1 higher and c0 at its top.',
  params: {
    curve: 0.55,
    apex: 0.18,
    /** Height of the afterglow band above the rim in uv units. */
    height: 0.39,
    /** How strongly the rim edge of the afterglow reddens toward c2, 0..1. */
    shift: 0.65,
    /** Per-play phase offset for the shimmer. */
    phase: 0,
  },
  glsl: `vec4 shape(vec2 uv) {
  float x = uv.x;
  float d = uv.y - (p_apex - p_curve * x * x);
  float side = (1.0 - smoothstep(0.62, 1.0, abs(x)));
  float wave = 0.018 * sin(x * 5.5 + 6.2831853 * (U + p_phase));
  float hd = d - wave;
  float h = max(p_height, 0.06);
  float t = clamp(hd / h, 0.0, 1.0);
  vec3 edgeCol = mix(c0, c2, clamp(p_shift * 1.2, 0.0, 1.0));
  vec3 lowCol = mix(edgeCol, c1, clamp(t * 2.4, 0.0, 1.0));
  vec3 col = mix(lowCol, c0, clamp(t * 2.0 - 1.1, 0.0, 1.0));
  if (EDGE <= 0.2) {
    float band = fillw(abs(hd - h * 0.56) - h * 0.26, 0.25);
    float inner = fillw(abs(hd - h * 0.52) - h * 0.11, 0.2);
    float endF = step(0.5, side);
    vec3 fc = mix(col, c0, inner * 0.45 * (1.0 - 0.4 * t));
    return vec4(fc, band * endF);
  }
  float body = smoothstep(-0.03, 0.07, hd) * (1.0 - smoothstep(0.74, 1.0, t));
  float n = 0.86 + 0.14 * sin(6.2831853 * (U + p_phase) + x * 4.5 + hd * 7.0);
  float a = clamp(body * n * side, 0.0, 1.0);
  return vec4(col, a);
}`,
});

/** The falling blob of light: a hot core in c0/c1 that cools and deepens to c2 as p_red rises. */
export const infallLight = defineShape({
  name: 'horizon-redshift-light',
  about: 'A glowing blob of falling light: hot c0 centre and c1 halo that reddens to c2 as p_red rises to 1.',
  params: {
    /** How reddened the blob is, 0 hot (c0/c1) to 1 deep red (c2). */
    red: 0,
  },
  glsl: `vec4 shape(vec2 uv) {
  float r = length(uv);
  float red = clamp(p_red, 0.0, 1.0);
  float hot = clamp(1.0 - r / 0.95, 0.0, 1.0);
  vec3 base = mix(c1, c0, smoothstep(0.02, 0.85, hot));
  vec3 deep = c2 * (0.58 + 0.58 * hot);
  vec3 col = mix(base, deep, red);
  if (EDGE <= 0.2) {
    float body = r - 0.54;
    float core = r - 0.3;
    vec3 fc = mix(col, mix(c0, c2, red * 0.75), fillw(core, 0.35));
    return vec4(fc, fillw(body, 0.3));
  }
  float glowA = halo(r, 0.96);
  float coreA = halo(r, 0.52);
  vec3 coreCol = mix(c0, c2, clamp(0.12 + red * 0.78, 0.0, 1.0));
  col = mix(col, coreCol, coreA * 0.5 * (1.0 - 0.3 * red));
  float bodyA = fillw(r - 0.48, 0.6);
  float a = max(bodyA, glowA * 0.72);
  return vec4(col, clamp(a, 0.0, 1.0));
}`,
});


/**
 * The 3D body of the horizon for volumetric hosts: no flat drawing at all (alpha 0, so a 2D host draws nothing
 * for it), while a ray-marched fx.volume takes its paint from c0/c1/c2 and its depth from the volume thickness.
 */
export const horizonBody = defineShape({
  name: 'horizon-redshift-body',
  about: 'The volumetric body of the horizon: no flat coverage; c0/c1 carry the body colour and c2 the reddened rim tint for fx.volume.',
  params: {},
  glsl: `vec4 shape(vec2 uv) {
  return vec4(c0, 0.0);
}`,
});
