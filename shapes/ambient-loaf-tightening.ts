// Shapes for ambient.loaf-tightening: a round dough loaf whose loose, pleated skin tightens into a smooth taut
// dome, and a single fingertip dimple pressed into that skin.
import { defineShape } from '../core/define.ts';

/**
 * A domed round loaf resting on its base. Loose pleats gather around its shoulder at first, then smooth away as
 * the skin turns taut and glossy, with a lit shoulder crescent and a bright window highlight on the upper-left.
 * c0 = body (primary), c1 = lit shoulder, gloss and bounce rim (accent), c2 = deep shade and pleat valleys (secondary).
 */
export const loafDome = defineShape({
  name: 'loaf-dome',
  about:
    'A domed round loaf with a slightly flattened base, shaded from upper-left: loose pleats gather around the ' +
    'shoulder while the skin is slack, then smooth away as it pulls taut and catches a glossy highlight.',
  params: {
    /** Dome radius as a share of the quad half-size; the rest leaves room for the halo and ink edge. */
    radius: 0.74,
    /** How taut and glossy the skin is: 0 slack and matte, 1 pulled tight. */
    taut: 1,
    /** Strength of the loose pleats gathered round the dough: 1 at the start, 0 once pulled smooth. */
    crease: 1,
    /** Number of loose pleats around the loaf. */
    pleats: 5,
    /** Phase of the pleats as the skin pulls across the surface, 0..1. */
    pull: 0,
    /** How much deeper the shaded side is than the lit face. */
    shade: 1,
    /** Strength of the glossy highlight on the taut skin. */
    shine: 1,
    /** 1 draws banded flat shading for flat themes; 0 smooth shading for soft themes. */
    solid: 0,
    /** 1 suppresses the outer soft halo on rear 3D depth slices. */
    noHalo: 0,
  },
  glsl: `vec4 shape(vec2 uv) {
  float R = max(p_radius, 0.05);
  // Flatten the base a little so the dome sits like a loaf instead of a round ball.
  float ys = 1.0 + 0.30 * (1.0 - smoothstep(-0.55, 0.15, uv.y));
  vec2 p = vec2(uv.x, uv.y * ys);
  float len = length(p);
  float rr = clamp(len / R, 0.0, 1.0);
  float d = len - R;
  float ang = atan(p.y, p.x) + 6.2831853 * PLAY;
  float pleats = max(p_pleats, 1.0);

  // Loose pleats gathered around the shoulder: they slide as the skin is pulled and fade once it is smooth.
  float pleat = 0.5 + 0.5 * sin(ang * pleats + p_pull * 2.4 + 0.9 * sin(rr * 3.5 + ang * 2.0));
  float pleatArea = smoothstep(0.34, 0.56, rr) * (1.0 - smoothstep(0.82, 0.96, rr));
  float creaseAmt = clamp(p_crease, 0.0, 1.0) * pleatArea;
  float valley = smoothstep(0.42, 0.72, pleat);
  float ridge = 1.0 - smoothstep(0.18, 0.50, pleat);

  // Dome normal, lit from upper-left.
  float h = sqrt(max(1.0 - rr * rr, 0.0));
  vec3 n = normalize(vec3(p.x / R * 0.95, p.y / R * 0.95, h + 0.20));
  float ndl = clamp(dot(n, normalize(vec3(-0.42, 0.60, 0.68))), 0.0, 1.0);

  // Deep shade on the side away from the light; pleat valleys sink and ridges lift a little.
  float shade = smoothstep(0.16, 0.52, 1.0 - ndl) * clamp(p_shade, 0.3, 1.5);
  shade = clamp(shade + valley * creaseAmt * 0.45 - ridge * creaseAmt * 0.20, 0.0, 1.0);
  shade = mix(shade, floor(shade * 3.0 + 0.5) / 3.0, p_solid);

  vec3 col = mix(c0, c2, shade);

  // Lit shoulder crescent: a cel highlight on the upper-left that comes in as the skin pulls taut.
  float taut = clamp(p_taut, 0.0, 1.0);
  float lit = smoothstep(0.69, 0.84, ndl);
  lit = mix(lit, step(0.77, ndl), p_solid);
  lit *= taut;
  col = mix(col, c1, clamp(lit, 0.0, 1.0) * 0.85);

  // Taut-skin gloss: a soft tilted window highlight on the upper-left that sharpens as the skin tightens.
  vec2 hp = p / R - vec2(-0.30, 0.36);
  float hd = length(vec2(hp.x * 0.78, hp.y * 1.55)) - 0.185;
  float gloss = fillw(hd * R, 0.22) * clamp(p_shine, 0.0, 1.0) * (0.08 + 0.92 * taut);
  col = mix(col, c1, gloss * 0.95);

  // A thin bounce rim along the lower-right edge of the taut dome.
  float side = dot(p / max(len, 0.001), vec2(0.66, -0.75));
  float rim = smoothstep(0.80, 0.97, rr) * smoothstep(0.15, 0.80, side) * taut;
  rim = mix(rim, step(0.5, rim), p_solid);
  col = mix(col, c1, rim * 0.55);

  float cover = fillw(d, max(0.14, PIXEL * 1.3));
  float haloA = (1.0 - p_noHalo) * EDGE * 0.16 * halo(max(d, 0.0), 0.12);
  vec3 outCol = inked(col, d);
  float a = max(cover, haloA);
  return vec4(mix(c0, outCol, cover), a);
}`,
});

/**
 * One fingertip dimple pressed into dough: a shaded bowl whose near inner wall sits deep in shadow and whose far
 * inner wall catches a thin crescent of light, with a soft compression halo in soft themes. depth 0 draws nothing.
 * c0 = dough in the bowl (primary), c1 = lit far inner wall (core), c2 = shadowed bowl (secondary).
 */
export const dimplePress = defineShape({
  name: 'dimple-press',
  about:
    'A pressed fingertip dimple in a dough surface: a shadowed bowl with a bright crescent on its far inner wall, ' +
    'shrinking away as the press releases.',
  params: {
    /** Press depth, 0 (not pressed, nothing drawn) to 1.6 (deep press). */
    depth: 1,
    /** Strength of the bright inner wall. */
    shine: 1,
    /** 1 draws banded flat shading for flat themes; 0 smooth shading for soft themes. */
    solid: 0,
  },
  glsl: `vec4 shape(vec2 uv) {
  float dep = clamp(p_depth, 0.0, 1.6);
  float on = clamp(dep * 7.0, 0.0, 1.0);
  float r = length(uv);
  vec2 dir = uv / max(r, 0.001);
  // + faces the light at upper-left; the inner wall there is in shadow, the far wall catches light.
  float along = dot(dir, normalize(vec2(-0.50, 0.65)));
  float rn = r / 0.5;
  float d = r - 0.5;
  float cover = fillw(d, 0.42) * on;

  float lip = smoothstep(0.28, 0.52, rn) * (1.0 - smoothstep(0.78, 1.0, rn));
  float nearWall = smoothstep(-0.05, 0.85, along);
  float farWall = smoothstep(0.20, 0.95, -along);

  float shade = clamp(0.36 + 0.26 * rn + 0.46 * nearWall * lip * (0.55 + 0.45 * dep), 0.0, 1.0);
  shade = mix(shade, floor(shade * 3.0 + 0.5) / 3.0, p_solid);
  vec3 col = mix(c0, c2, shade);

  float hi = clamp(farWall * lip * (0.60 + 0.40 * dep) * p_shine, 0.0, 1.0);
  hi = mix(hi, floor(hi * 3.0 + 0.5) / 3.0, p_solid);
  col = mix(col, c1, hi * 0.92);

  float haloA = EDGE * 0.10 * halo(max(r - 0.5, 0.0), 0.38) * on;
  vec3 outCol = inked(col, d);
  return vec4(mix(c0, outCol, cover), max(cover, haloA));
}`,
});
