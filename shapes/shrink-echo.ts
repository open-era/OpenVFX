// Shapes for a shrinking floor portal and the afterimage outlines it leaves behind:
// `shrinkWell` is the swirling vortex disc lying on the floor, `shrinkOutline` is a glowing portal outline whose
// inner ghost vortex draws in from the rim as it fades, leaving only the flickering outline.
// Both read T (seconds since the layer began) for their swirl, so each layer turns at its own offset phase.
import { defineShape } from '../core/define.ts';

/** The vortex body: spiral arms of c0 winding into a c2 pit over a c1 disc. Brightness is scaled by `level`. */
export const shrinkWell = defineShape({
  name: 'shrink-well',
  about:
    'The swirling body of a floor portal: c0 spiral arms winding into a c2 centre over a c1 disc, dimmed toward ' +
    'the deep colours as level falls. Draw with little glow, under its outline.',
  params: {
    /** Disc edge as a share of the quad half-size; leave margin outside for halos. */
    radius: 0.8,
    /** Dark centre, as a share of the disc radius. */
    hole: 0.32,
    /** Spiral arms, rounded to a whole number. */
    arms: 3,
    /** How tightly the arms wind. */
    twist: 5,
    /** Turns per second, signed. */
    spin: 0.9,
    /** Extra turn offset, in turns. */
    turn: 0,
    /** Per-play constant angle, in turns. */
    phase: 0,
    /** Flicker level 0..1: 1 full brightness, 0 dimmed toward the deep colours. */
    level: 1,
    /** Opacity of the body, 0..1. Keep it 1 in flat themes. */
    depth: 1,
  },
  glsl: `vec4 shape(vec2 uv) {
  float len = length(uv);
  float r = len / max(p_radius, 0.001);
  float ang = atan(uv.y, uv.x);
  float arms = max(1.0, floor(p_arms + 0.5));
  float rot = 6.2831853 * (p_spin * T + p_turn + p_phase);
  float wave = 0.5 + 0.5 * cos(arms * (ang - rot) + p_twist * log(max(r, 0.03)));
  float d = len - p_radius;
  float lvl = clamp(p_level, 0.0, 1.0);
  float inArms = smoothstep(p_hole * 0.65, p_hole * 1.75, r);
  float armA = smoothstep(0.5, 0.72, wave) * inArms;
  vec3 base = mix(c1, c2, (1.0 - smoothstep(0.1, 0.62, r)) * 0.8);
  vec3 col = mix(base, c0, armA * (0.5 + 0.35 * lvl));
  col = mix(c2, col, smoothstep(p_hole * 0.45, p_hole * 1.25, r));
  col = mix(col, mix(c2, c1, 0.45), (1.0 - lvl) * 0.5);
  return vec4(inked(col, d), fill(d) * clamp(p_depth, 0.0, 1.0));
}`,
});

/** A portal outline with a soft halo, a thin inner accent line and a ghost swirl that draws in from the rim. */
export const shrinkOutline = defineShape({
  name: 'shrink-outline',
  about:
    'A portal outline: a bright c0 ring line fading toward c1 as level falls, a thin c2 inner echo line, and a fading ' +
    'ghost vortex (c1/c2/c0) inside that draws in from the rim as ghost falls. Draw with glow, on the floor.',
  params: {
    /** Main ring radius, as a share of the quad half-size. */
    radius: 0.8,
    /** Main line full width, in quad half-size units. */
    width: 0.075,
    /** Strength of the thin inner echo line; 0 for none. */
    inner: 1.1,
    /** Ghost vortex fill: 1 full disc inside the ring, 0 none. */
    ghost: 0.8,
    /** Spiral arms of the ghost vortex, rounded to a whole number. */
    arms: 3,
    /** How tightly the ghost arms wind. */
    twist: 5,
    /** Ghost swirl turns per second, signed. */
    spin: 0.9,
    /** Extra turn offset, in turns, so echoes keep the portal's phase. */
    turn: 0,
    /** Per-play constant angle, in turns. */
    phase: 0,
    /** Dark centre of the ghost vortex, as a share of the ring radius. */
    hole: 0.32,
    /** Flicker level 0..1: bright c0 at 1, dimmer c1 at 0. */
    level: 1,
  },
  glsl: `vec4 shape(vec2 uv) {
  float len = length(uv);
  float ang = atan(uv.y, uv.x);
  float R = max(p_radius, 0.08);
  float w = max(p_width, 0.012);
  float lvl = clamp(p_level, 0.0, 1.0);
  float arms = max(1.0, floor(p_arms + 0.5));
  float rot = 6.2831853 * (p_spin * T + p_turn + p_phase);

  // Main line: a bright c0 core that dims toward c1 as the flicker falls.
  float d = abs(len - R) - w * 0.5;
  float lineA = fillw(d, 0.35);
  vec3 lineCol = mix(c1, c0, clamp(0.3 + 0.7 * lvl, 0.0, 1.0));
  // Ink scaled to the line width so a thin line keeps a coloured core and is not drawn all dark.
  float inkD = d * max(1.0, 0.14 / max(w, 0.001));

  // Soft halo around the line, only on glowing themes (EDGE is 0 in flat ones). Kept gentle so the rings stay crisp.
  float haloA = EDGE * 0.32 * halo(max(d, 0.0), w * 2.2 + 0.025) * (0.35 + 0.65 * lvl);
  vec3 haloCol = mix(c1, c0, 0.5 * lvl);

  // Ghost vortex inside: it draws in from the rim as ghost falls so a flat theme loses its fill by coverage.
  float bodyR = R * 0.95 * clamp(p_ghost, 0.0, 1.0);
  float holeR = R * clamp(p_hole, 0.02, 0.9) * 0.55;
  float dB = max(len - bodyR, holeR - len);
  float inside = p_ghost > 0.002 ? fillw(dB, 0.45) : 0.0;
  float r = len / max(bodyR, 0.05);
  float wave = 0.5 + 0.5 * cos(arms * (ang - rot) + p_twist * log(max(r, 0.03)));
  vec3 body = mix(c2, c1, smoothstep(0.0, 1.1, r));
  body = mix(body, c0, smoothstep(0.42, 0.86, wave) * 0.72);
  body = mix(body, mix(c2, c1, 0.6), (1.0 - lvl) * 0.4);
  body = inked(body, dB);

  // Thin inner accent echo line, just inside the main line.
  float r2 = R - w * 2.1;
  float w2 = max(w * 0.4, 0.014);
  float d2 = abs(len - r2) - w2 * 0.5;
  float innerA = p_inner > 0.002 ? fillw(d2, 0.25) * clamp(p_inner, 0.0, 1.5) * (0.35 + 0.65 * lvl) : 0.0;
  vec3 innerCol = mix(c2, c1, 0.35 * (1.0 - lvl));

  // Composite: halo, then ghost body, then the inner line, then the main line with its ink rim.
  vec3 rgb = mix(haloCol, body, inside);
  float a = max(haloA, inside);
  rgb = mix(rgb, innerCol, innerA);
  a = max(a, innerA);
  rgb = mix(rgb, inked(lineCol, inkD), lineA);
  a = max(a, lineA);
  return vec4(rgb, a);
}`,
});
