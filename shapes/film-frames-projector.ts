// Shapes for light.film-frames-circling-projector: a glowing film cell, a flat film-reel face for the solid reels'
// fallback, a hot lens flare, a floor light pool with a scrolling projected film strip, and a floor contact shadow.
import { defineShape } from '../core/define.ts';

/** A glowing film frame cell with sprocket holes and a small projected still inside. */
export const filmFrame = defineShape({
  name: 'film-frame',
  about:
    'A rounded film frame cell with sprocket perforations, an inner picture window showing a lit horizon and a soft halo: ' +
    'c0 film base and picture midtones, c1 sprocket holes and projected light, c2 picture shadow and frame shading.',
  params: {
    /** Which still is shown inside the frame (0..1); moves the sun spot and the horizon. */
    frame: 0,
    /** Brightness of the picture and of the outer glow halo (0..1.2). */
    lit: 1,
  },
  glsl: `
float ffBox(vec2 q, vec2 b, float r) {
  vec2 d = abs(q) - b;
  return length(max(d, 0.0)) + min(max(d.x, d.y), 0.0) - r;
}
vec4 shape(vec2 uv) {
  float lit = clamp(p_lit, 0.0, 1.2);
  float var = fract(p_frame);
  float px = PIXEL;

  // Film cell body with room around it for the halo.
  float dCell = ffBox(uv, vec2(0.66, 0.50), 0.06);
  float cellA = fill(dCell);
  float glowA = EDGE * 0.55 * lit * halo(max(dCell, 0.0), 0.16);

  // Picture window in the middle of the frame.
  float dPic = ffBox(uv, vec2(0.48, 0.26), 0.03);
  float inPic = fillw(dPic, 0.35);

  // Sprocket perforations along the top and bottom bands; in pixel themes they merge into two solid bands.
  float hc = abs(fract((uv.x + 0.45) / 0.30 + 0.5) - 0.5) * 0.30;
  float hw = max(0.052, 0.42 * px);
  float hh = max(0.036, 0.42 * px);
  float dHole = ffBox(vec2(hc, abs(uv.y) - 0.43), vec2(hw, hh), 0.015);
  float dBand = max(abs(abs(uv.y) - 0.43) - 0.042, abs(uv.x) - 0.57);
  float dSprocket = mix(dHole, dBand, step(0.01, px));

  // The still inside the frame: a projected light spot with one ray over a low horizon, varied per frame.
  vec2 p = uv / vec2(0.48, 0.26);
  vec2 sun = vec2(mix(-0.42, 0.42, var), 0.12 + 0.10 * sin(var * 6.2831 + U * 6.2831 * 2.0));
  float rSun = length(p - sun);
  vec3 img = mix(c0, c2, clamp(0.55 - 0.45 * p.y, 0.0, 1.0));
  float dRay = abs(p.y - sun.y - (p.x - sun.x) * 0.38);
  float ray = (1.0 - smoothstep(0.0, 0.26, dRay)) * step(0.0, p.x - sun.x);
  img = mix(img, c2, clamp(ray * (0.35 + 0.35 * lit), 0.0, 1.0));
  img = mix(img, c1, fillw(rSun - 0.26, 0.4) * 0.92);
  float dHill = p.y + 0.62 - 0.16 * sin(p.x * 2.2 + var * 5.0);
  img = mix(img, c2, fillw(dHill, 0.3) * 0.88);

  // Compose the cell: film base, inner bevel line, picture, sprocket holes.
  vec3 col = mix(c0, c2, 0.30 * clamp(0.5 - 0.5 * uv.y, 0.0, 1.0));
  col = mix(col, c2, fillw(abs(dPic + 0.036) - 0.015, 0.15) * 0.85);
  col = mix(col, img, inPic);
  col = mix(col, c1, fillw(dSprocket, 0.12) * 0.95);

  float a = max(cellA, glowA);
  return vec4(inked(col, dCell), clamp(a, 0.0, 1.0));
}`,
});

/** A flat film reel face: spoked rim, coiled film pack and hub, drawn in 2D hosts where the solid reels are seen edge-on. */
export const filmReel = defineShape({
  name: 'film-reel',
  about:
    'A film reel face with spoked rim, coiled film pack and hub: c0 rim and spokes, c1 hub highlight, c2 coiled film pack.',
  params: {
    /** Number of spokes around the reel (1..8). */
    spokes: 6,
    /** Outer radius of the coiled film pack, as a share of the reel radius (0.35..0.8). */
    coil: 0.62,
  },
  glsl: `vec4 shape(vec2 uv) {
  float r = length(uv);
  float ang = atan(uv.y, uv.x);
  float dOuter = r - 0.88;
  float a = fill(dOuter);
  float glowA = EDGE * 0.3 * halo(max(dOuter, 0.0), 0.10);

  // Base plate, shaded from top to bottom.
  vec3 col = mix(c0, c2, 0.30 + 0.35 * clamp(0.5 - 0.5 * uv.y, 0.0, 1.0));

  // Coiled film pack inside the rim.
  float dCoil = max(r - p_coil * 0.9, 0.27 - r);
  float rings = 0.5 + 0.5 * cos(r * 42.0);
  col = mix(col, mix(c2, c0, 0.35 + 0.45 * rings), fillw(dCoil, 0.35) * 0.90);

  // Radial spokes from hub to rim.
  float sp = abs(sin(ang * p_spokes * 0.5 + 0.35));
  float bars = (1.0 - smoothstep(0.26, 0.42, sp)) * step(0.24, r) * step(r, 0.80);
  col = mix(col, c0, bars * 0.85);

  // Rim ring, hub and hub hole.
  float dRim = abs(r - 0.79) - 0.06;
  col = mix(col, c0, fillw(dRim, 0.25));
  col = mix(col, c1, fillw(r - 0.24, 0.35));
  col = mix(col, c2, fillw(r - 0.085, 0.35));

  return vec4(inked(col, dOuter), clamp(max(a, glowA), 0.0, 1.0));
}`,
});

/** A hot lens flare: a round core with four tapered star arms and a soft bloom. */
export const lensFlare = defineShape({
  name: 'projector-flare',
  about:
    'A lens flare with a round hot core and four tapered star arms: c0 core, c1 accent arms, c2 outer bloom.',
  params: {
    /** Radius of the round core (0.05..0.8). */
    core: 0.30,
    /** Reach of the star arms (0.2..1). */
    arm: 0.92,
    /** Half-thickness of the arms at the centre (0.01..0.3). */
    thin: 0.075,
    /** Strength of the soft bloom outside the core (0..2). */
    bloom: 1,
  },
  glsl: `vec4 shape(vec2 uv) {
  float r = length(uv);
  float dCore = r - p_core;
  float ay = abs(uv.y) - p_thin * max(1.0 - abs(uv.x) / p_arm, 0.0);
  float ax = abs(uv.x) - p_thin * max(1.0 - abs(uv.y) / p_arm, 0.0);
  float dStar = min(max(ay, abs(uv.x) - p_arm), max(ax, abs(uv.y) - p_arm));
  float d = min(dCore, dStar);
  float a = max(fillw(d, 0.4), EDGE * p_bloom * 0.7 * halo(max(dCore, 0.0), 0.62));
  vec3 col = mix(c2, c1, fillw(dStar, 0.25));
  col = mix(col, c0, fillw(dCore, 0.45));
  return vec4(col, clamp(a, 0.0, 1.0));
}`,
});

/** A soft floor light pool with a projected film strip scrolling across it. */
export const floorPool = defineShape({
  name: 'projector-floor-pool',
  about:
    'A soft elliptical floor light pool with a scrolling projected film strip: c0 bright pool, c1 projected frames and ' +
    'hot centre, c2 outer falloff.',
  params: {
    /** Radius of the pool inside the quad (0.3..1). */
    radius: 0.84,
    /** Scroll of the projected film strip, in whole strips per loop (0..4). */
    scroll: 0,
    /** Strength of the light pool and its glow (0..1.5). */
    glow: 1,
  },
  glsl: `vec4 shape(vec2 uv) {
  float r = length(uv);
  float dPool = r - p_radius;
  float fall = clamp(1.0 - r / max(p_radius, 0.05), 0.0, 1.0);
  float aPool = max(fill(dPool), EDGE * 0.55 * p_glow * halo(max(dPool, 0.0), 0.12));

  // Base pool colour: bright primary at the centre, secondary at the rim.
  vec3 col = mix(c2, c0, clamp(0.20 + 0.95 * fall, 0.0, 1.0));
  col = mix(col, c1, smoothstep(0.55, 1.0, fall) * 0.50);

  // A projected film strip sliding across the pool.
  float ang = 0.42;
  float ca = cos(ang), sa = sin(ang);
  float along = (uv.x * ca + uv.y * sa) * 1.75 - p_scroll * 3.0;
  float across = -uv.x * sa + uv.y * ca;
  float tw = fract(along);
  float dFrame = max(abs(tw - 0.5) - 0.34, abs(across) - 0.21);
  float dInner = max(abs(tw - 0.5) - 0.22, abs(across) - 0.11);
  float strip = fillw(dFrame, 0.22) * (1.0 - 0.78 * fillw(dInner, 0.22));
  col = mix(col, c1, clamp(strip * (0.35 + 0.65 * fall) * p_glow, 0.0, 1.0));

  // A faint bright rim near the pool edge.
  float dRim = abs(r - p_radius * 0.80) - 0.022;
  col = mix(col, c0, fillw(dRim, 0.15) * 0.45);
  return vec4(col, clamp(aPool, 0.0, 1.0));
}`,
});

/** A soft contact shadow on the floor under the projector stand. */
export const contactShadow = defineShape({
  name: 'projector-contact',
  about: 'A soft dark contact shadow ellipse for the floor under the projector stand: c0 shadow colour.',
  params: {
    /** Radius of the shadow ellipse inside the quad (0.3..1). */
    radius: 0.8,
    /** Opacity of the shadow in soft themes (0..1); flat themes draw it solid. */
    strength: 0.55,
  },
  glsl: `vec4 shape(vec2 uv) {
  float r = length(uv);
  float d = r - p_radius;
  float a = max(fill(d), EDGE * 0.65 * halo(max(d, 0.0), 0.17));
  float solidA = mix(p_strength, 1.0, step(EDGE, 0.25));
  return vec4(c0, clamp(a * solidA, 0.0, 1.0));
}`,
});
